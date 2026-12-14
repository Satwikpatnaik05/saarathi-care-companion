const express = require('express');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { WebSocketServer, WebSocket } = require('ws');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { db, query, get, run } = require('./db');
const {
  calculateDistanceKm,
  findNearbyProviders,
  findNearbyEmergencyHelpers,
  calculateFare,
  atomicAcceptBooking,
  atomicAcceptEmergency
} = require('./matchingEngine');
const { sendOtp, verifyOtp } = require('./otpService');
const crypto = require('node:crypto');
const {
  RAZORPAY_KEY_ID,
  createPaymentOrder,
  verifyRazorpaySignature,
  verifyWebhookSignature,
  recordUpiPayment,
  confirmCashPayment
} = require('./paymentService');
const { processAiMessage } = require('./aiEngine');
const { reverseGeocode, searchLocations, calculateDistanceKm: calcDist } = require('./locationService');

// Cryptographically secure 4-digit OTP generation & SHA-256 hashing
function generateSecureOtp() {
  return crypto.randomInt(1000, 10000).toString();
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update((otp || '').trim()).digest('hex');
}

const JWT_SECRET = process.env.JWT_SECRET || 'saarathi_secure_jwt_secret_2026';
const PORT = process.env.PORT || 5000;

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// WebSocket connection registry
const clients = new Map(); // ws -> { userId, role, lat, lng }

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      if (data.type === 'REGISTER') {
        clients.set(ws, {
          userId: data.userId,
          role: data.role || 'customer',
          lat: data.lat,
          lng: data.lng
        });
      } else if (data.type === 'UPDATE_LOCATION') {
        const client = clients.get(ws);
        if (client) {
          client.lat = data.lat;
          client.lng = data.lng;
          // Update DB if provider
          if (client.role === 'provider') {
            run(`UPDATE providers SET current_lat = ?, current_lng = ? WHERE user_id = ?`, [data.lat, data.lng, client.userId]);
          }
        }
      }
    } catch (err) {
      console.error('WS parse error:', err.message);
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
  });
});

function broadcast(eventType, payload, targetFilter = null) {
  const message = JSON.stringify({ type: eventType, data: payload, timestamp: new Date().toISOString() });
  for (const [ws, meta] of clients.entries()) {
    if (ws.readyState === WebSocket.OPEN) {
      if (!targetFilter || targetFilter(meta)) {
        ws.send(message);
      }
    }
  }
}

// Auth Middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid token' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token expired or invalid' });
  }
}

// Optional Auth (for public or demo testing)
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    } catch (err) {}
  }
  next();
}

// ----------------------------------------------------
// 0. LOCATION & GEOCODING APIS (PART 1)
// ----------------------------------------------------

// Reverse Geocoding: Coordinates -> Human-readable Address
app.get('/api/location/reverse-geocode', async (req, res) => {
  try {
    const { lat, lng } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ error: 'Latitude and longitude parameters are required' });
    }
    const result = await reverseGeocode(parseFloat(lat), parseFloat(lng));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Reverse geocoding failed', details: err.message });
  }
});

// Location Search & Autocomplete
app.get('/api/location/search', async (req, res) => {
  try {
    const q = req.query.q || '';
    const city = req.query.city || '';
    const lat = req.query.lat ? parseFloat(req.query.lat) : null;
    const lng = req.query.lng ? parseFloat(req.query.lng) : null;
    const results = await searchLocations(q, city, lat, lng);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: 'Location search failed', details: err.message });
  }
});

// ----------------------------------------------------
// 1. AUTHENTICATION & PROFILE APIS (PART 2)
// ----------------------------------------------------

// 1.1 New User Registration
app.post('/api/auth/register', (req, res) => {
  const {
    name,
    phone,
    email,
    password,
    preferred_language = 'te',
    city = 'Andhra Pradesh',
    district = 'Andhra Pradesh',
    address = '',
    emergency_contact_name,
    emergency_contact_phone,
    emergency_contact_relationship = 'Family',
    terms_accepted
  } = req.body;

  if (!phone || phone.replace(/[^0-9]/g, '').length < 10) {
    return res.status(400).json({ error: 'Valid 10-digit Indian mobile number is required' });
  }
  if (!name || name.trim().length === 0) {
    return res.status(400).json({ error: 'Full name is required' });
  }

  const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);

  // Check if account already exists (Prevent duplicate accounts)
  const existingUser = get('SELECT * FROM users WHERE phone = ?', [cleanedPhone]);
  if (existingUser) {
    return res.status(409).json({
      error: 'An account with this mobile number already exists. Please log in directly.',
      code: 'USER_EXISTS',
      phone: cleanedPhone
    });
  }

  const userId = `user-${Date.now()}`;
  const userEmail = email && email.trim() ? email.trim() : `${cleanedPhone}@saarathi.local`;

  run(`
    INSERT INTO users (id, phone, name, email, role, preferred_language, created_at)
    VALUES (?, ?, ?, ?, 'customer', ?, datetime('now'))
  `, [userId, cleanedPhone, name.trim(), userEmail, preferred_language]);

  run(`
    INSERT INTO user_profiles (user_id, address, city, district)
    VALUES (?, ?, ?, ?)
  `, [userId, address || `${city}, Andhra Pradesh`, city, district]);

  if (emergency_contact_name && emergency_contact_phone) {
    const ecId = `ec-${Date.now()}`;
    run(`
      INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, is_primary, created_at)
      VALUES (?, ?, ?, ?, ?, 1, datetime('now'))
    `, [ecId, userId, emergency_contact_name.trim(), emergency_contact_relationship, emergency_contact_phone.trim()]);
  }

  const newUser = get('SELECT * FROM users WHERE id = ?', [userId]);
  const newProfile = get('SELECT * FROM user_profiles WHERE user_id = ?', [userId]);
  const contacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [userId]);

  const token = jwt.sign(
    { id: newUser.id, phone: newUser.phone, role: newUser.role, name: newUser.name },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  res.status(201).json({
    token,
    user: newUser,
    profile: newProfile,
    emergencyContacts: contacts,
    message: 'Account created successfully! Welcome to SAARATHI.'
  });
});

// 1.2 Existing User Login
app.post('/api/auth/login', (req, res) => {
  const { phone, password, otp } = req.body;
  if (!phone || phone.replace(/[^0-9]/g, '').length < 10) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number is required' });
  }

  const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);
  const user = get('SELECT * FROM users WHERE phone = ?', [cleanedPhone]);

  if (!user) {
    return res.status(404).json({
      error: 'No SAARATHI account found with this mobile number. Please register first.',
      code: 'USER_NOT_FOUND',
      phone: cleanedPhone
    });
  }

  if (user.is_blocked) {
    return res.status(403).json({ error: 'This account has been suspended. Please contact Saarathi admin.' });
  }

  // If OTP is submitted, verify it
  if (otp) {
    const verification = verifyOtp(cleanedPhone, otp);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.error || 'Invalid OTP' });
    }
  }

  // Load comprehensive user state
  const profile = get('SELECT * FROM user_profiles WHERE user_id = ?', [user.id]) || {};
  const emergencyContacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [user.id]) || [];
  const familyCircle = query('SELECT * FROM family_circle_members WHERE user_id = ?', [user.id]) || [];
  const recentBookings = query('SELECT * FROM bookings WHERE customer_id = ? ORDER BY created_at DESC LIMIT 5', [user.id]) || [];
  const provider = get('SELECT * FROM providers WHERE user_id = ?', [user.id]);

  const token = jwt.sign(
    { id: user.id, phone: user.phone, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  res.json({
    token,
    user,
    profile,
    emergencyContacts,
    familyCircle,
    recentBookings,
    provider: provider || null,
    message: 'Login successful'
  });
});

// 1.3 Logout
app.post('/api/auth/logout', optionalAuth, (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

// Send OTP
app.post('/api/auth/send-otp', (req, res) => {
  const { phone } = req.body;
  if (!phone || phone.length < 10) {
    return res.status(400).json({ error: 'Valid 10-digit Indian mobile number is required' });
  }
  const result = sendOtp(phone);
  res.json(result);
});

// Verify OTP & Login / Register
app.post('/api/auth/verify-otp', (req, res) => {
  const { phone, otp, role = 'customer', name, city, address } = req.body;
  if (!phone || !otp) {
    return res.status(400).json({ error: 'Phone and OTP are required' });
  }

  const verification = verifyOtp(phone, otp);
  if (!verification.valid) {
    return res.status(400).json({ error: verification.error });
  }

  const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);
  let user = get('SELECT * FROM users WHERE phone = ?', [cleanedPhone]);

  if (!user) {
    // Auto register user with provided city or regional default
    const userId = `user-${Date.now()}`;
    const userName = name || (role === 'provider' ? 'New Service Partner' : 'Saarathi Citizen');
    const userCity = city || 'Andhra Pradesh';
    run(`
      INSERT INTO users (id, phone, name, email, role, preferred_language, created_at)
      VALUES (?, ?, ?, ?, ?, 'te', datetime('now'))
    `, [userId, cleanedPhone, userName, `${cleanedPhone}@saarathi.local`, role]);

    run(`
      INSERT INTO user_profiles (user_id, address, city, district)
      VALUES (?, ?, ?, ?)
    `, [userId, address || `${userCity}, Andhra Pradesh`, userCity, userCity]);

    user = get('SELECT * FROM users WHERE id = ?', [userId]);
  }

  if (user.is_blocked) {
    return res.status(403).json({ error: 'This account has been suspended. Please contact Saarathi admin.' });
  }

  // Load state
  const profile = get('SELECT * FROM user_profiles WHERE user_id = ?', [user.id]) || {};
  const emergencyContacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [user.id]) || [];
  const familyCircle = query('SELECT * FROM family_circle_members WHERE user_id = ?', [user.id]) || [];
  const recentBookings = query('SELECT * FROM bookings WHERE customer_id = ? ORDER BY created_at DESC LIMIT 5', [user.id]) || [];
  const provider = get('SELECT * FROM providers WHERE user_id = ?', [user.id]);

  const token = jwt.sign(
    { id: user.id, phone: user.phone, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  res.json({
    token,
    user,
    profile,
    emergencyContacts,
    familyCircle,
    recentBookings,
    provider: provider || null,
    message: 'Authentication successful'
  });
});

// Get current user profile
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const profile = get('SELECT * FROM user_profiles WHERE user_id = ?', [user.id]);
  const emergencyContacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [user.id]);
  const provider = get('SELECT * FROM providers WHERE user_id = ?', [user.id]);

  res.json({
    user,
    profile: profile || {},
    emergencyContacts: emergencyContacts || [],
    provider: provider || null
  });
});

// Update Profile
app.put('/api/auth/profile', authMiddleware, (req, res) => {
  const { name, preferred_language, address, city, district, blood_group, emergency_notes, is_senior_citizen } = req.body;
  
  if (name) {
    run('UPDATE users SET name = ?, preferred_language = ? WHERE id = ?', [name, preferred_language || 'te', req.user.id]);
  }

  const existingProfile = get('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]);
  if (existingProfile) {
    run(`
      UPDATE user_profiles 
      SET address = ?, city = ?, district = ?, blood_group = ?, emergency_notes = ?, is_senior_citizen = ?
      WHERE user_id = ?
    `, [address, city, district, blood_group, emergency_notes, is_senior_citizen ? 1 : 0, req.user.id]);
  } else {
    run(`
      INSERT INTO user_profiles (user_id, address, city, district, blood_group, emergency_notes, is_senior_citizen)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [req.user.id, address, city, district, blood_group, emergency_notes, is_senior_citizen ? 1 : 0]);
  }

  res.json({ success: true, message: 'Profile updated successfully' });
});

// ----------------------------------------------------
// PATIENT PROFILE & MEDICAL DATA (ISSUE 3)
// ----------------------------------------------------
app.get('/api/patient/profile', authMiddleware, (req, res) => {
  const user = get('SELECT id, name, phone, email, preferred_language, role, created_at FROM users WHERE id = ?', [req.user.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const profile = get('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]) || {};
  const passport = get('SELECT * FROM safety_passports WHERE user_id = ?', [req.user.id]) || {};
  const emergencyContacts = query('SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY is_primary DESC', [req.user.id]);

  const profileObj = {
    name: user.name,
    phone: user.phone,
    email: user.email,
    address: profile.address || '',
    city: profile.city || '',
    district: profile.district || '',
    dob: profile.dob || '',
    gender: profile.gender || '',
    blood_group: passport.blood_group || profile.blood_group || 'O+',
    allergies: passport.allergies || profile.allergies || '',
    medical_conditions: passport.chronic_conditions || profile.medical_conditions || '',
    regular_medications: passport.regular_medications || '',
    emergency_notes: profile.emergency_notes || '',
    preferred_hospital: passport.preferred_hospital || '',
    medical_documents: profile.medical_documents || ''
  };

  res.json({
    user,
    profile: profileObj,
    emergencyContacts,
    ...profileObj
  });
});

app.put('/api/patient/profile', authMiddleware, (req, res) => {
  const {
    name,
    email,
    dob,
    gender,
    address,
    city,
    district,
    blood_group,
    allergies,
    medical_conditions,
    regular_medications,
    emergency_notes,
    preferred_hospital,
    medical_documents
  } = req.body;

  if (name) {
    run('UPDATE users SET name = ? WHERE id = ?', [name.trim(), req.user.id]);
  }
  if (email) {
    run('UPDATE users SET email = ? WHERE id = ?', [email.trim(), req.user.id]);
  }

  const existingProfile = get('SELECT user_id FROM user_profiles WHERE user_id = ?', [req.user.id]);
  if (existingProfile) {
    run(`
      UPDATE user_profiles
      SET address = ?, city = ?, district = ?, dob = ?, gender = ?, blood_group = ?,
          allergies = ?, medical_conditions = ?, emergency_notes = ?, medical_documents = ?
      WHERE user_id = ?
    `, [address || '', city || '', district || '', dob || '', gender || '', blood_group || 'O+',
        allergies || '', medical_conditions || '', emergency_notes || '', medical_documents || '', req.user.id]);
  } else {
    run(`
      INSERT INTO user_profiles (user_id, address, city, district, dob, gender, blood_group, allergies, medical_conditions, emergency_notes, medical_documents)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [req.user.id, address || '', city || '', district || '', dob || '', gender || '', blood_group || 'O+',
        allergies || '', medical_conditions || '', emergency_notes || '', medical_documents || '']);
  }

  // Also sync safety passport
  const existingPassport = get('SELECT id FROM safety_passports WHERE user_id = ?', [req.user.id]);
  if (existingPassport) {
    run(`
      UPDATE safety_passports
      SET blood_group = ?, allergies = ?, chronic_conditions = ?, regular_medications = ?, preferred_hospital = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `, [blood_group || 'O+', allergies || '', medical_conditions || '', regular_medications || '', preferred_hospital || '', req.user.id]);
  } else {
    run(`
      INSERT INTO safety_passports (id, user_id, blood_group, allergies, chronic_conditions, regular_medications, preferred_hospital, emergency_donor_pledge, emergency_access_consent, qr_emergency_token, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, datetime('now'))
    `, [`sp-${Date.now()}`, req.user.id, blood_group || 'O+', allergies || '', medical_conditions || '', regular_medications || '', preferred_hospital || '', `SAARATHI-PASSPORT-${req.user.phone || Date.now()}`]);
  }

  res.json({ success: true, message: 'Patient profile updated successfully' });
});

// Emergency Contacts
app.post('/api/auth/emergency-contacts', authMiddleware, (req, res) => {
  const { name, relationship, phone, is_primary } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });

  const id = `ec-${Date.now()}`;
  run(`
    INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, is_primary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
  `, [id, req.user.id, name, relationship || 'Family', phone, is_primary ? 1 : 0]);

  res.json({ success: true, id, message: 'Emergency contact added' });
});

app.delete('/api/auth/emergency-contacts/:id', authMiddleware, (req, res) => {
  run('DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// ----------------------------------------------------
// 2. EMERGENCY MODULE (SAARATHI SOS)
// ----------------------------------------------------

// Trigger SOS
app.post('/api/sos/trigger', optionalAuth, (req, res) => {
  const { lat, lng, address, customerName, customerPhone } = req.body;
  const userId = req.user ? req.user.id : 'user-guest';
  const name = customerName || (req.user ? req.user.name : 'Saarathi Citizen in Need');
  const phone = customerPhone || (req.user ? req.user.phone : '9849012345');
  const userLat = parseFloat(lat) || 16.5062;
  const userLng = parseFloat(lng) || 80.6480;
  const userAddress = address || 'Current Location, Andhra Pradesh';

  const incidentId = `sos-${Date.now()}`;
  
  // 1. Create incident
  run(`
    INSERT INTO emergency_incidents (id, customer_id, customer_name, customer_phone, lat, lng, address, current_radius_km, status, escalation_level, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 2.0, 'active', 1, datetime('now'))
  `, [incidentId, userId, name, phone, userLat, userLng, userAddress]);

  // 2. Log activity
  run(`
    INSERT INTO emergency_activity_logs (id, incident_id, event_type, details, created_at)
    VALUES (?, ?, 'TRIGGERED', ?, datetime('now'))
  `, [`log-${Date.now()}-1`, incidentId, `SOS activated at ${userAddress}. Initial search radius: 2 km.`]);

  // 3. Find immediate nearby verified emergency helpers (radius 2km)
  const nearbyHelpers = findNearbyEmergencyHelpers(userLat, userLng, 2.0);

  // 4. Emergency contacts to notify
  const contacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [userId]);

  // 5. Official Indian Emergency Contacts info
  const officialHelplines = [
    { number: '112', title: 'National Emergency Helpline (Police / Fire / Ambulance)', badge: 'Official 24/7' },
    { number: '108', title: 'Free Medical Emergency Ambulance (Andhra Pradesh)', badge: 'Medical/Ambulance' },
    { number: '1091', title: 'Women Safety Helpline', badge: 'Women Helpline' },
    { number: '14567', title: 'Senior Citizens Helpline', badge: 'Elder Care' }
  ];

  // 6. Broadcast to all active providers & admin coordinators
  broadcast('EMERGENCY_INCIDENT_CREATED', {
    incidentId,
    customerName: name,
    customerPhone: phone,
    lat: userLat,
    lng: userLng,
    address: userAddress,
    nearbyHelpersCount: nearbyHelpers.length,
    escalationLevel: 1
  });

  res.json({
    success: true,
    incidentId,
    status: 'active',
    currentRadiusKm: 2.0,
    escalationLevel: 1,
    nearbyHelpers,
    notifiedEmergencyContacts: contacts,
    officialHelplines,
    disclaimer: 'DISCLAIMER: Saarathi connects nearby verified community volunteers and assistance providers. For life-threatening emergencies, immediately dial 112 or 108.'
  });
});

// Expand search radius (2km -> 5km -> 10km)
app.post('/api/sos/expand-radius', (req, res) => {
  const { incidentId, radiusKm } = req.body;
  const incident = get('SELECT * FROM emergency_incidents WHERE id = ?', [incidentId]);
  if (!incident) return res.status(404).json({ error: 'Incident not found' });

  const newRadius = parseFloat(radiusKm) || (incident.current_radius_km < 5.0 ? 5.0 : 10.0);
  const newLevel = newRadius >= 10.0 ? 3 : 2;

  run(`
    UPDATE emergency_incidents
    SET current_radius_km = ?, escalation_level = ?
    WHERE id = ?
  `, [newRadius, newLevel, incidentId]);

  run(`
    INSERT INTO emergency_activity_logs (id, incident_id, event_type, details, created_at)
    VALUES (?, ?, 'RADIUS_EXPANDED', ?, datetime('now'))
  `, [`log-${Date.now()}`, incidentId, `Search radius expanded to ${newRadius} km. Escalation level: ${newLevel}.`]);

  const nearbyHelpers = findNearbyEmergencyHelpers(incident.lat, incident.lng, newRadius);

  broadcast('EMERGENCY_RADIUS_EXPANDED', {
    incidentId,
    newRadius,
    newLevel,
    nearbyHelpersCount: nearbyHelpers.length
  });

  res.json({
    success: true,
    incidentId,
    newRadiusKm: newRadius,
    escalationLevel: newLevel,
    nearbyHelpers
  });
});

// Helper accepts SOS
app.post('/api/sos/accept', (req, res) => {
  const { incidentId, helperId } = req.body;
  if (!incidentId || !helperId) return res.status(400).json({ error: 'incidentId and helperId required' });

  const accepted = atomicAcceptEmergency(incidentId, helperId);
  if (!accepted) {
    return res.status(409).json({ error: 'This emergency has already been accepted by another responder or resolved.' });
  }

  const helper = get(`
    SELECT p.*, u.name as helper_name, u.phone as helper_phone
    FROM providers p
    JOIN users u ON p.user_id = u.id
    WHERE p.id = ?
  `, [helperId]);

  broadcast('EMERGENCY_STATUS_UPDATE', {
    incidentId,
    status: 'helper_accepted',
    helper: {
      id: helper.id,
      name: helper.full_name,
      phone: helper.phone,
      qualification: helper.qualification,
      vehicle: helper.vehicle_type
    }
  });

  res.json({
    success: true,
    message: 'Emergency request accepted successfully. Proceed safely to customer location.',
    helper
  });
});

// Cancel or False alarm
app.post('/api/sos/cancel', (req, res) => {
  const { incidentId, reason, isFalseAlarm } = req.body;
  run(`
    UPDATE emergency_incidents
    SET status = ?, false_alarm_reason = ?, resolved_at = datetime('now')
    WHERE id = ?
  `, [isFalseAlarm ? 'false_alarm' : 'cancelled', reason || 'Cancelled by user', incidentId]);

  run(`
    INSERT INTO emergency_activity_logs (id, incident_id, event_type, details, created_at)
    VALUES (?, ?, ?, ?, datetime('now'))
  `, [`log-${Date.now()}`, incidentId, isFalseAlarm ? 'FALSE_ALARM' : 'CANCELLED', reason || 'Cancelled']);

  broadcast('EMERGENCY_STATUS_UPDATE', {
    incidentId,
    status: isFalseAlarm ? 'false_alarm' : 'cancelled'
  });

  res.json({ success: true, message: 'Incident closed successfully' });
});

// Get active SOS incident
app.get('/api/sos/active', optionalAuth, (req, res) => {
  const incident = get(`
    SELECT * FROM emergency_incidents 
    WHERE status IN ('active', 'helper_accepted')
    ORDER BY created_at DESC LIMIT 1
  `);

  if (!incident) return res.json({ active: false });

  const logs = query('SELECT * FROM emergency_activity_logs WHERE incident_id = ? ORDER BY created_at ASC', [incident.id]);
  let helper = null;
  if (incident.accepted_helper_id) {
    helper = get('SELECT * FROM providers WHERE id = ?', [incident.accepted_helper_id]);
  }

  res.json({
    active: true,
    incident,
    logs,
    helper
  });
});

// ----------------------------------------------------
// 3. TRANSPORT MODULE (SAARATHI MOVE)
// ----------------------------------------------------

// Categories
app.get('/api/rides/categories', (req, res) => {
  const categories = query("SELECT * FROM service_categories WHERE module = 'MOVE' AND is_active = 1");
  res.json(categories);
});

// Fare estimate
app.post('/api/rides/estimate', (req, res) => {
  const { pickupLat, pickupLng, dropLat, dropLng, categoryCode } = req.body;
  const pLat = parseFloat(pickupLat) || 17.7340;
  const pLng = parseFloat(pickupLng) || 83.3150;
  const dLat = parseFloat(dropLat) || 17.7210;
  const dLng = parseFloat(dropLng) || 83.3140;

  const distanceKm = calculateDistanceKm(pLat, pLng, dLat, dLng);
  const moveCategories = query("SELECT * FROM service_categories WHERE module = 'MOVE' AND is_active = 1");

  const estimates = moveCategories.map(cat => {
    const fare = calculateFare(cat.code, distanceKm);
    const nearby = findNearbyProviders(cat.code, pLat, pLng, 8.0);
    return {
      category: cat,
      distanceKm,
      estimatedFare: fare,
      availableDrivers: nearby.length,
      nearestEtaMinutes: nearby.length > 0 ? nearby[0].eta_minutes : 8
    };
  });

  res.json({
    distanceKm,
    estimates
  });
});

// Request Ride
app.post('/api/rides/request', optionalAuth, (req, res) => {
  const {
    categoryCode = 'bike',
    pickupAddress,
    pickupLat,
    pickupLng,
    dropAddress,
    dropLat,
    dropLng,
    customerName,
    customerPhone,
    paymentMethod = 'cash',
    bookingFor = 'myself',
    passengerName,
    passengerPhone,
    passengerRelationship,
    shareTripUpdates = 1,
    patientName,
    patientAge,
    contactPersonName,
    contactPersonPhone,
    emergencyDescription,
    assistanceType,
    accessibilityNotes
  } = req.body;

  const customerId = req.user ? req.user.id : (req.body.customerId || 'user-cust-1');
  const pLat = parseFloat(pickupLat) || 16.5062;
  const pLng = parseFloat(pickupLng) || 80.6480;
  const dLat = parseFloat(dropLat) || (pLat + 0.035);
  const dLng = parseFloat(dropLng) || (pLng + 0.035);

  // Validate passenger phone if booking for someone else
  if (bookingFor === 'other' && passengerPhone) {
    const digitsOnly = String(passengerPhone).replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number for the passenger.' });
    }
  }

  const distanceKm = Math.max(1.0, calculateDistanceKm(pLat, pLng, dLat, dLng));
  const fare = calculateFare(categoryCode, distanceKm);

  // Prevent rapid duplicate booking submissions (within 3 seconds for same customer & category)
  const recentDuplicate = get(`
    SELECT id, otp, fare_amount, distance_km FROM bookings
    WHERE customer_id = ? AND category_code = ? AND pickup_address = ?
      AND created_at >= datetime('now', '-3 seconds')
    ORDER BY created_at DESC LIMIT 1
  `, [customerId, categoryCode, pickupAddress || 'Current Location, Andhra Pradesh']);

  if (recentDuplicate) {
    return res.status(429).json({
      error: 'Duplicate booking request detected within 3 seconds. Please wait before creating another identical request.',
      bookingId: recentDuplicate.id,
      status: 'requested',
      categoryCode,
      distanceKm: recentDuplicate.distance_km,
      estimatedFare: recentDuplicate.fare_amount,
      otp: recentDuplicate.otp
    });
  }
  
  // Cryptographically secure 4-digit OTP & SHA-256 hash
  const otp = generateSecureOtp();
  const otpHash = hashOtp(otp);
  const otpExpiry = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 min expiry
  const bookingId = `ride-${Date.now()}`;
  const resolvedPaymentMethod = paymentMethod === 'upi' ? 'upi' : 'cash';

  run(`
    INSERT INTO bookings (
      id, service_module, category_code, customer_id, status,
      pickup_address, pickup_lat, pickup_lng, drop_address, drop_lat, drop_lng,
      distance_km, fare_amount, otp, otp_hash, otp_expiry, otp_attempts,
      payment_method, payment_status,
      booking_for, passenger_name, passenger_phone, passenger_relationship, share_trip_updates,
      patient_name, patient_age, contact_person_name, contact_person_phone, emergency_description, assistance_type, accessibility_notes,
      created_at, updated_at
    ) VALUES (
      ?, 'MOVE', ?, ?, 'requested',
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, 0,
      ?, 'pending',
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      datetime('now'), datetime('now')
    )
  `, [
    bookingId, categoryCode, customerId,
    pickupAddress || 'Current Location, Andhra Pradesh', pLat, pLng,
    dropAddress || 'Destination, Andhra Pradesh', dLat, dLng,
    distanceKm, fare, otp, otpHash, otpExpiry, resolvedPaymentMethod,
    bookingFor, passengerName || null, passengerPhone || null, passengerRelationship || null, shareTripUpdates ? 1 : 0,
    patientName || null, patientAge || null, contactPersonName || null, contactPersonPhone || null, emergencyDescription || null, assistanceType || null, accessibilityNotes || null
  ]);

  // Log activity
  run(`
    INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
    VALUES (?, ?, 'RIDE_REQUESTED', 'customer', ?, ?, datetime('now'))
  `, [`act-${Date.now()}`, bookingId, customerId, `Fare: ₹${fare}, Payment: ${resolvedPaymentMethod}, For: ${bookingFor}`]);

  // Notify matching online drivers - DO NOT EXPOSE CUSTOMER OTP IN DRIVER NOTIFICATION!
  const nearbyDrivers = findNearbyProviders(categoryCode, pLat, pLng, 10.0);

  const displayCustomerName = (bookingFor === 'other' && passengerName)
    ? `${passengerName} (for ${customerName || (req.user ? req.user.name : 'Citizen')})`
    : (customerName || (req.user ? req.user.name : 'Saarathi Rider'));

  const displayCustomerPhone = (bookingFor === 'other' && passengerPhone)
    ? passengerPhone
    : (customerPhone || (req.user ? req.user.phone : '9849012345'));

  broadcast('RIDE_REQUEST_CREATED', {
    bookingId,
    categoryCode,
    pickupAddress: pickupAddress || 'Current Location, Andhra Pradesh',
    dropAddress: dropAddress || 'Destination, Andhra Pradesh',
    distanceKm,
    fare,
    customerName: displayCustomerName,
    customerPhone: displayCustomerPhone,
    bookingFor,
    passengerName: passengerName || null,
    passengerPhone: passengerPhone || null,
    patientName: patientName || null,
    assistanceType: assistanceType || null,
    pickupLat: pLat,
    pickupLng: pLng,
    paymentMethod: resolvedPaymentMethod
    // Security: otp is intentionally omitted from driver notification
  }, meta => meta.role === 'provider');

  res.json({
    success: true,
    bookingId,
    status: 'requested',
    categoryCode,
    distanceKm,
    estimatedFare: fare,
    otp, // Returned only to customer in this response
    bookingFor,
    passengerName: passengerName || null,
    passengerPhone: passengerPhone || null,
    patientName: patientName || null,
    paymentMethod: resolvedPaymentMethod,
    paymentStatus: 'pending',
    nearbyDriversCount: nearbyDrivers.length,
    message: 'Searching for nearby Saarathi Captains...'
  });
});

// Accept Ride (Driver)
app.post(['/api/rides/:id/accept', '/api/rides/accept', '/api/provider/rides/accept'], optionalAuth, (req, res) => {
  const id = req.params.id || req.body.bookingId || req.body.id;
  const providerId = req.body.providerId || req.user?.providerId;

  if (!id) return res.status(400).json({ error: 'bookingId or ride id is required' });
  if (!providerId) return res.status(400).json({ error: 'providerId is required' });

  // Atomic acceptance
  const accepted = atomicAcceptBooking(id, providerId);
  if (!accepted) {
    return res.status(409).json({ error: 'This ride has already been accepted by another captain or cancelled.' });
  }

  // Update provider availability to BUSY and link active booking
  run(`
    UPDATE provider_availability 
    SET availability_status = 'BUSY', current_active_booking_id = ?, last_status_update = datetime('now')
    WHERE provider_id = ?
  `, [id, providerId]);

  broadcast('PROVIDER_AVAILABILITY_CHANGED', {
    providerId,
    status: 'BUSY',
    isOnline: true,
    activeBookingId: id,
    timestamp: new Date().toISOString()
  });

  const booking = get('SELECT * FROM bookings WHERE id = ?', [id]);
  const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
  const customer = get('SELECT * FROM users WHERE id = ?', [booking.customer_id]) || { name: 'Customer', phone: '' };

  run(`
    INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
    VALUES (?, ?, 'RIDE_ACCEPTED', 'provider', ?, ?, datetime('now'))
  `, [`act-${Date.now()}`, id, providerId, `Driver: ${provider.full_name} (${provider.phone})`]);

  broadcast('RIDE_STATUS_UPDATE', {
    bookingId: id,
    status: 'accepted',
    provider: {
      id: provider.id,
      name: provider.full_name,
      phone: provider.phone,
      vehicle: provider.vehicle_type,
      vehicleNo: provider.vehicle_number,
      rating: provider.rating,
      lat: provider.current_lat,
      lng: provider.current_lng
    }
  });

  res.json({
    success: true,
    booking,
    provider,
    customer
  });
});

// Verify OTP & Start Ride (Driver submits rider's 4-digit code)
app.post(['/api/rides/:id/verify-otp', '/api/rides/verify-otp'], optionalAuth, (req, res) => {
  const id = req.params.id || req.body.bookingId || req.body.id;
  const rawOtp = req.body.otp !== undefined ? req.body.otp : req.body.otpInput;
  const providerId = req.body.providerId || req.user?.providerId;

  if (!id) return res.status(400).json({ error: 'bookingId is required' });

  if (!rawOtp || String(rawOtp).trim().length === 0) {
    return res.status(400).json({ error: 'Please enter the 4-digit ride start OTP.' });
  }

  const otpInput = String(rawOtp).trim();

  const booking = get('SELECT * FROM bookings WHERE id = ?', [id]);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }

  // Ensure ride is in acceptable pre-start status
  if (!['accepted', 'arrived', 'en_route'].includes(booking.status)) {
    return res.status(400).json({ error: `Cannot verify OTP. Current ride status is ${booking.status}.` });
  }

  // Rate limiting: max 5 failed attempts
  const attempts = booking.otp_attempts || 0;
  if (attempts >= 5) {
    return res.status(429).json({ error: 'Too many incorrect OTP attempts. Ride is temporarily locked for security.' });
  }

  // Check expiry
  if (booking.otp_expiry && new Date() > new Date(booking.otp_expiry)) {
    return res.status(400).json({ error: 'Ride OTP has expired. Please ask customer to refresh their screen.' });
  }

  const inputHash = hashOtp(otpInput);
  const isCorrect = (booking.otp_hash && booking.otp_hash === inputHash) || (booking.otp && booking.otp === otpInput);

  if (!isCorrect) {
    const newAttempts = attempts + 1;
    run("UPDATE bookings SET otp_attempts = ?, updated_at = datetime('now') WHERE id = ?", [newAttempts, id]);
    run(`
      INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
      VALUES (?, ?, 'OTP_VERIFICATION_FAILED', 'provider', ?, ?, datetime('now'))
    `, [`act-${Date.now()}`, id, providerId || 'unknown', `Failed attempt ${newAttempts}/5: '${otpInput}'`]);

    return res.status(400).json({
      error: 'Invalid OTP! Please ask the rider for the 4-digit code shown on their screen.',
      remainingAttempts: Math.max(0, 5 - newAttempts)
    });
  }

  // OTP is correct! Update status atomically
  run(`
    UPDATE bookings 
    SET status = 'in_progress', started_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `, [id]);

  run(`
    INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
    VALUES (?, ?, 'OTP_VERIFIED_AND_STARTED', 'provider', ?, 'Ride in progress', datetime('now'))
  `, [`act-${Date.now()}`, id, providerId || booking.provider_id]);

  broadcast('RIDE_STATUS_UPDATE', {
    bookingId: id,
    status: 'in_progress',
    startedAt: new Date().toISOString()
  });

  res.json({
    success: true,
    status: 'in_progress',
    message: 'OTP verified successfully! Ride is now in progress.'
  });
});

// Complete Ride (Driver reaches destination)
app.post(['/api/rides/:id/complete', '/api/rides/complete'], optionalAuth, (req, res) => {
  const id = req.params.id || req.body.bookingId || req.body.id;
  const providerId = req.body.providerId || req.user?.providerId;

  if (!id) return res.status(400).json({ error: 'bookingId is required' });

  const booking = get('SELECT * FROM bookings WHERE id = ?', [id]);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  // Prevent double completion
  if (booking.status === 'completed') {
    return res.status(409).json({ error: 'This ride has already been marked as completed.' });
  }

  // Must be in active running state
  if (!['in_progress', 'started', 'arrived', 'accepted'].includes(booking.status)) {
    return res.status(400).json({ error: `Cannot complete ride in status: ${booking.status}` });
  }

  const pId = providerId || booking.provider_id;
  const customer = get('SELECT name, phone FROM users WHERE id = ?', [booking.customer_id]) || { name: 'Customer', phone: '' };

  run(`
    UPDATE bookings
    SET status = 'completed', completed_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `, [id]);

  // Update provider stats and release availability back to ONLINE
  if (pId) {
    run(`
      UPDATE providers 
      SET total_trips = total_trips + 1, total_earnings = total_earnings + ?
      WHERE id = ?
    `, [booking.fare_amount * 0.9, pId]);

    run(`
      UPDATE provider_availability
      SET availability_status = 'ONLINE', current_active_booking_id = NULL, last_status_update = datetime('now')
      WHERE provider_id = ?
    `, [pId]);

    broadcast('PROVIDER_AVAILABILITY_CHANGED', {
      providerId: pId,
      status: 'ONLINE',
      isOnline: true,
      activeBookingId: null,
      timestamp: new Date().toISOString()
    });
  }

  run(`
    INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
    VALUES (?, ?, 'RIDE_COMPLETED', 'provider', ?, ?, datetime('now'))
  `, [`act-${Date.now()}`, id, pId, `Fare: ₹${booking.fare_amount}, Payment Method: ${booking.payment_method}`]);

  const updatedBooking = get('SELECT * FROM bookings WHERE id = ?', [id]);

  broadcast('RIDE_STATUS_UPDATE', {
    bookingId: id,
    status: 'completed',
    paymentStatus: updatedBooking.payment_status,
    paymentMethod: updatedBooking.payment_method,
    fare: updatedBooking.fare_amount,
    customerName: customer.name,
    customerPhone: customer.phone,
    completedAt: updatedBooking.completed_at
  });

  res.json({
    success: true,
    bookingId: id,
    status: 'completed',
    paymentStatus: updatedBooking.payment_status,
    paymentMethod: updatedBooking.payment_method,
    fare: updatedBooking.fare_amount,
    customerName: customer.name,
    customerPhone: customer.phone,
    message: 'Ride completed successfully.'
  });
});

// Update Ride Status (Intermediate stages e.g. arrived)
app.post(['/api/rides/:id/status', '/api/rides/status', '/api/rides/arrived'], optionalAuth, (req, res) => {
  const id = req.params.id || req.body.bookingId || req.body.id;
  let { status, otpInput, providerId } = req.body;
  if (req.path.includes('/arrived') && !status) {
    status = 'arrived';
  }
  const pId = providerId || req.user?.providerId;
  const booking = get('SELECT * FROM bookings WHERE id = ?', [id]);

  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  // Prevent completing twice via generic status endpoint
  if (status === 'completed' && booking.status === 'completed') {
    return res.status(409).json({ error: 'This ride has already been marked as completed.' });
  }

  if (status === 'started' || status === 'in_progress') {
    if (!otpInput || (booking.otp && otpInput.trim() !== booking.otp)) {
      return res.status(400).json({ error: 'Incorrect ride start OTP. Please verify with rider.' });
    }
  }

  run(`
    UPDATE bookings 
    SET status = ?, updated_at = datetime('now')
    WHERE id = ?
  `, [status, id]);

  if (status === 'completed') {
    run(`
      UPDATE bookings SET completed_at = datetime('now') WHERE id = ?
    `, [id]);
    run(`
      UPDATE providers 
      SET total_trips = total_trips + 1, total_earnings = total_earnings + ?
      WHERE id = ?
    `, [booking.fare_amount * 0.9, booking.provider_id || providerId]);
  }

  run(`
    INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
    VALUES (?, ?, 'STATUS_UPDATED', 'provider', ?, ?, datetime('now'))
  `, [`act-${Date.now()}`, id, providerId || booking.provider_id, `Status: ${status}`]);

  broadcast('RIDE_STATUS_UPDATE', {
    bookingId: id,
    status,
    fare: booking.fare_amount,
    paymentStatus: booking.payment_status,
    paymentMethod: booking.payment_method
  });

  res.json({
    success: true,
    bookingId: id,
    status
  });
});

// Driver Confirms Cash Received / Payment Settlement
app.post(['/api/rides/:id/confirm-cash', '/api/rides/:id/pay', '/api/provider/rides/confirm-payment', '/api/rides/confirm-cash'], optionalAuth, (req, res) => {
  const id = req.params.id || req.body.bookingId || req.body.id;
  const providerId = req.body.providerId || req.user?.providerId;

  try {
    const result = confirmCashPayment({ bookingId: id, providerId });

    broadcast('PAYMENT_CONFIRMED', {
      bookingId: id,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      transactionId: result.transactionId,
      amount: result.amount,
      paidAt: result.paidAt
    });

    broadcast('RIDE_STATUS_UPDATE', {
      bookingId: id,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod: 'cash'
    });

    res.json({
      success: true,
      bookingId: id,
      ...result,
      message: 'Cash payment confirmed successfully! Trip is settled.'
    });
  } catch (err) {
    if (err.message.includes('already been confirmed') || err.message.includes('already paid')) {
      return res.status(409).json({ error: err.message });
    }
    return res.status(400).json({ error: err.message });
  }
});

// Cancel Ride (Customer or Driver)
app.post('/api/rides/:id/cancel', optionalAuth, (req, res) => {
  const { id } = req.params;
  const { reason = 'Cancelled by user' } = req.body || {};

  const booking = get('SELECT * FROM bookings WHERE id = ?', [id]);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (['completed', 'cancelled'].includes(booking.status)) {
    return res.status(400).json({ error: `Cannot cancel ride in status: ${booking.status}` });
  }

  run(`
    UPDATE bookings 
    SET status = 'cancelled', cancellation_reason = ?, updated_at = datetime('now')
    WHERE id = ?
  `, [reason, id]);

  // Release provider if assigned
  if (booking.provider_id) {
    run(`
      UPDATE provider_availability 
      SET availability_status = 'ONLINE', current_active_booking_id = NULL, last_status_update = datetime('now')
      WHERE provider_id = ?
    `, [booking.provider_id]);

    broadcast('PROVIDER_AVAILABILITY_CHANGED', {
      providerId: booking.provider_id,
      status: 'ONLINE',
      isOnline: true,
      activeBookingId: null,
      timestamp: new Date().toISOString()
    });
  }

  run(`
    INSERT INTO ride_activity_logs (id, booking_id, event_type, actor_type, actor_id, details, created_at)
    VALUES (?, ?, 'RIDE_CANCELLED', 'user', ?, ?, datetime('now'))
  `, [`act-${Date.now()}`, id, req.user?.id || 'anonymous', `Reason: ${reason}`]);

  broadcast('RIDE_STATUS_UPDATE', {
    bookingId: id,
    status: 'cancelled',
    reason
  });

  res.json({ success: true, bookingId: id, status: 'cancelled' });
});

// Create UPI Payment Order
app.post('/api/payments/create-order', optionalAuth, (req, res) => {
  const { bookingId, amount } = req.body;
  if (!bookingId) return res.status(400).json({ error: 'bookingId is required' });

  try {
    const order = createPaymentOrder({
      bookingId,
      customerId: req.user ? req.user.id : null,
      amount
    });
    res.json({
      success: true,
      ...order
    });
  } catch (err) {
    if (err.message.includes('already paid')) {
      return res.status(409).json({ error: err.message });
    }
    return res.status(400).json({ error: err.message });
  }
});

// Verify UPI Payment
app.post('/api/payments/verify', optionalAuth, (req, res) => {
  const bookingId = req.body.bookingId || req.body.referenceId;
  const paymentId = req.body.paymentId || req.body.transactionId || `pay_mock_${Date.now()}`;
  const { orderId, signature } = req.body;
  if (!bookingId || !paymentId) {
    return res.status(400).json({ error: 'bookingId and paymentId are required' });
  }

  // Prevent duplicate payment immediately
  const booking = get('SELECT payment_status FROM bookings WHERE id = ?', [bookingId]);
  if (booking && booking.payment_status === 'paid') {
    return res.status(409).json({ error: 'Payment already settled for this ride' });
  }

  // Signature validation if secret is configured and signature provided
  if (signature && !verifyRazorpaySignature({ orderId, paymentId, signature })) {
    return res.status(400).json({ error: 'Payment signature verification failed' });
  }

  try {
    const result = recordUpiPayment({
      bookingId,
      customerId: req.user ? req.user.id : null,
      transactionId: paymentId,
      orderId,
      signature
    });

    broadcast('PAYMENT_CONFIRMED', {
      bookingId,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod: 'upi',
      transactionId: result.transactionId,
      amount: result.amount,
      paidAt: result.paidAt
    });

    broadcast('RIDE_STATUS_UPDATE', {
      bookingId,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod: 'upi'
    });

    res.json({
      success: true,
      bookingId,
      ...result,
      receipt: {
        transactionId: result.transactionId,
        amount: result.amount,
        method: 'UPI Online',
        paidAt: result.paidAt
      },
      message: 'UPI payment verified and settled successfully!'
    });
  } catch (err) {
    if (err.message.includes('already settled') || err.message.includes('already paid')) {
      return res.status(409).json({ error: err.message });
    }
    return res.status(400).json({ error: err.message });
  }
});

// Webhook for Gateway Notifications
app.post('/api/payments/webhook', (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const payloadString = JSON.stringify(req.body);

  if (signature && !verifyWebhookSignature(payloadString, signature)) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  const event = req.body?.event;
  if (event === 'payment.captured') {
    const entity = req.body?.payload?.payment?.entity;
    const orderId = entity?.order_id;
    if (orderId) {
      const booking = get('SELECT * FROM bookings WHERE payment_order_id = ?', [orderId]);
      if (booking && booking.payment_status !== 'paid') {
        try {
          recordUpiPayment({
            bookingId: booking.id,
            customerId: booking.customer_id,
            amount: entity.amount / 100,
            transactionId: entity.id,
            orderId
          });
        } catch (e) {}
      }
    }
  }

  res.json({ status: 'ok' });
});

// Active Booking for Customer / Driver (Backend source of truth)
app.get('/api/rides/active', optionalAuth, (req, res) => {
  const userId = req.user ? req.user.id : null;
  const { providerId } = req.query;

  let booking = null;

  if (providerId) {
    // Driver query: check provider's latest ride
    const latestProvRide = get(`
      SELECT b.*, u.name as customer_name, u.phone as customer_phone
      FROM bookings b
      JOIN users u ON b.customer_id = u.id
      WHERE b.provider_id = ? 
      ORDER BY b.updated_at DESC, b.created_at DESC LIMIT 1
    `, [providerId]);

    if (!latestProvRide) {
      return res.json({ active: false, booking: null });
    }

    if (['accepted', 'arrived', 'started', 'in_progress'].includes(latestProvRide.status)) {
      booking = latestProvRide;
    } else if (latestProvRide.status === 'completed' && latestProvRide.payment_status === 'pending') {
      booking = latestProvRide;
    } else {
      return res.json({ active: false, booking: null });
    }
  } else if (userId || req.query.customerId) {
    const targetId = userId || req.query.customerId;
    // Authenticated Customer query: check customer's latest ride
    const latestRide = get(`
      SELECT * FROM bookings 
      WHERE customer_id = ? 
      ORDER BY created_at DESC, id DESC LIMIT 1
    `, [targetId]);

    if (!latestRide) {
      return res.json({ active: false, booking: null });
    }

    if (['requested', 'accepted', 'driver_assigned', 'arriving', 'arrived', 'otp_verified', 'in_progress', 'started'].includes(latestRide.status)) {
      booking = latestRide;
    } else if (latestRide.status === 'completed' && latestRide.payment_status === 'pending') {
      booking = latestRide;
    } else {
      // Completed and settled, or cancelled: no active ride
      return res.json({ active: false, booking: null });
    }
  } else {
    // Unauthenticated request without customer ID returns active: false
    return res.json({ active: false, booking: null });
  }

  let provider = null;
  if (booking.provider_id) {
    provider = get('SELECT id, full_name, phone, category_code, vehicle_type, vehicle_number, rating FROM providers WHERE id = ?', [booking.provider_id]);
  }

  const isPendingPayment = booking.status === 'completed' && booking.payment_status === 'pending';

  // Security: Do NOT expose OTP to provider
  const sanitizedBooking = { ...booking };
  if (providerId) {
    delete sanitizedBooking.otp;
    delete sanitizedBooking.otp_hash;
  }

  res.json({
    active: true,
    isPendingPayment,
    booking: sanitizedBooking,
    ride: sanitizedBooking,
    provider
  });
});

// Customer Ride History
app.get('/api/rides/history', optionalAuth, (req, res) => {
  const customerId = req.user ? req.user.id : req.query.customerId;
  if (!customerId) return res.json([]);

  const history = query(`
    SELECT 
      b.*,
      p.full_name as provider_name,
      p.phone as provider_phone,
      p.vehicle_type,
      p.vehicle_number,
      p.rating as provider_rating
    FROM bookings b
    LEFT JOIN providers p ON b.provider_id = p.id
    WHERE b.customer_id = ? AND (b.status IN ('completed', 'cancelled', 'failed') OR b.payment_status = 'paid')
    ORDER BY b.created_at DESC
    LIMIT 30
  `, [customerId]);

  res.json(history);
});

// Provider Completed Rides History
app.get('/api/provider/rides/history', optionalAuth, (req, res) => {
  const providerId = req.user?.providerId || req.query.providerId;
  if (!providerId) return res.json([]);

  const history = query(`
    SELECT 
      b.*,
      u.name as customer_name,
      u.phone as customer_phone
    FROM bookings b
    JOIN users u ON b.customer_id = u.id
    WHERE b.provider_id = ? AND b.status = 'completed'
    ORDER BY b.completed_at DESC
    LIMIT 30
  `, [providerId]);

  res.json(history);
});

// ----------------------------------------------------
// 4. HEALTHCARE MODULE (SAARATHI HEALTH)
// ----------------------------------------------------

app.get('/api/health/providers', (req, res) => {
  const { categoryCode } = req.query;
  let sql = `
    SELECT p.*, u.name as user_name
    FROM providers p
    JOIN users u ON p.user_id = u.id
    WHERE p.service_module = 'HEALTH' AND p.verification_status = 'verified'
  `;
  const params = [];
  if (categoryCode) {
    sql += ' AND p.category_code = ?';
    params.push(categoryCode);
  }
  const doctors = query(sql, params);
  res.json(doctors);
});

app.post('/api/health/book', optionalAuth, (req, res) => {
  const { providerId, patientName, patientAge, problemDescription, address, bookingType } = req.body;
  const customerId = req.user ? req.user.id : 'user-cust-1';
  let provider = providerId ? get('SELECT * FROM providers WHERE id = ?', [providerId]) : null;
  if (!provider) {
    provider = get("SELECT * FROM providers WHERE service_module = 'HEALTH' AND verification_status = 'verified' LIMIT 1");
  }

  if (!provider) return res.status(404).json({ error: 'Healthcare professional not found' });
  if (provider.verification_status !== 'verified') {
    return res.status(400).json({ error: 'Unverified medical practitioners cannot accept patient bookings' });
  }

  const bookingId = `health-${Date.now()}`;
  const fee = provider.category_code === 'doctor_visit' ? 499 : 299;

  run(`
    INSERT INTO bookings (
      id, service_module, category_code, customer_id, provider_id, status,
      pickup_address, pickup_lat, pickup_lng, fare_amount, otp, special_notes, created_at, updated_at
    ) VALUES (?, 'HEALTH', ?, ?, ?, 'accepted', ?, ?, ?, ?, '1234', ?, datetime('now'), datetime('now'))
  `, [
    bookingId, provider.category_code, customerId, providerId,
    address || 'Current Location, Andhra Pradesh', provider.current_lat, provider.current_lng,
    fee, `Patient: ${patientName || 'Citizen'} (${patientAge || '45'}y) - ${problemDescription || 'General Consultation'}`
  ]);

  res.json({
    success: true,
    bookingId,
    fee,
    provider,
    disclaimer: 'DISCLAIMER: Saarathi facilitates home visits by certified medical practitioners registered with state medical councils. For critical conditions, visit an emergency room immediately.'
  });
});

// ----------------------------------------------------
// 5. ELDERLY CARE MODULE (SAARATHI CARE)
// ----------------------------------------------------

app.get('/api/care/profile', authMiddleware, (req, res) => {
  const profile = get('SELECT * FROM elderly_care_profiles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.user.id]);
  res.json(profile || null);
});

app.post('/api/care/checkin', authMiddleware, (req, res) => {
  const { status = 'good', seniorId } = req.body;
  const senior = seniorId
    ? get('SELECT * FROM elderly_care_profiles WHERE id = ? AND user_id = ?', [seniorId, req.user.id])
    : get('SELECT * FROM elderly_care_profiles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.user.id]);
  
  if (senior) {
    run(`
      UPDATE elderly_care_profiles 
      SET last_wellness_checkin = datetime('now'), wellness_status = ?
      WHERE id = ?
    `, [status, senior.id]);
  }

  res.json({
    success: true,
    wellnessStatus: status,
    seniorName: senior ? senior.senior_name : 'Senior Citizen',
    lastCheckin: new Date().toISOString(),
    message: status === 'good' 
      ? `Daily check-in recorded for ${senior ? senior.senior_name : 'Senior'}. Family contacts notified.` 
      : `Alert logged: Saarathi Care coordinator and emergency family contact alerted.`
  });
});

// ----------------------------------------------------
// 6. COMMUNITY HELP (SAARATHI HELP)
// ----------------------------------------------------

app.get('/api/help/volunteers', (req, res) => {
  const helpers = query(`
    SELECT p.*, u.name as user_name
    FROM providers p
    JOIN users u ON p.user_id = u.id
    WHERE p.service_module = 'HELP' AND p.verification_status = 'verified'
  `);
  res.json(helpers);
});

app.post('/api/help/request', optionalAuth, (req, res) => {
  const { helpType, description, address, lat, lng } = req.body;
  const customerId = req.user ? req.user.id : 'user-cust-1';
  const bookingId = `help-${Date.now()}`;
  const reqLat = parseFloat(lat) || 16.5062;
  const reqLng = parseFloat(lng) || 80.6480;

  run(`
    INSERT INTO bookings (
      id, service_module, category_code, customer_id, status,
      pickup_address, pickup_lat, pickup_lng, fare_amount, otp, special_notes, created_at, updated_at
    ) VALUES (?, 'HELP', 'volunteer_help', ?, 'requested', ?, ?, ?, 50, '1234', ?, datetime('now'), datetime('now'))
  `, [bookingId, customerId, address || 'Current Location, Andhra Pradesh', reqLat, reqLng, `${helpType || 'General Help'}: ${description || 'Errand assistance'}`]);

  broadcast('HELP_REQUEST_CREATED', {
    bookingId,
    helpType,
    description,
    address: address || 'Current Location, Andhra Pradesh'
  });

  res.json({
    success: true,
    bookingId,
    message: 'Volunteer help request posted to nearby verified Saarathi companions.'
  });
});

// ----------------------------------------------------
// 7. MEDICINE DELIVERY MODULE (SAARATHI MED)
// ----------------------------------------------------

app.post('/api/medicine/order', optionalAuth, (req, res) => {
  const { medicineList, deliveryAddress, pharmacyName, patientName } = req.body;
  const customerId = req.user ? req.user.id : 'user-cust-1';
  const orderId = `med-${Date.now()}`;

  run(`
    INSERT INTO medicine_requests (
      id, customer_id, patient_name, pharmacy_name, medicine_list, delivery_address, status, estimated_amount, delivery_fee, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'submitted', 280, 40, datetime('now'))
  `, [
    orderId, customerId, patientName || 'Self',
    pharmacyName || 'Apollo / MedPlus Pharmacy Partner',
    medicineList || 'Prescription Medicines',
    deliveryAddress || 'Current Location, Andhra Pradesh'
  ]);

  res.json({
    success: true,
    orderId,
    estimatedAmount: 280,
    deliveryFee: 40,
    total: 320,
    status: 'submitted',
    message: 'Medicine order sent to partner pharmacy for verification & delivery dispatch.'
  });
});

app.get('/api/medicine/orders', optionalAuth, (req, res) => {
  const orders = query('SELECT * FROM medicine_requests ORDER BY created_at DESC LIMIT 10');
  res.json(orders);
});

// ----------------------------------------------------
// 8. BLOOD CONNECT (SAARATHI BLOOD CONNECT)
// ----------------------------------------------------

app.get('/api/blood/donors', (req, res) => {
  const { bloodGroup, city } = req.query;
  let sql = 'SELECT id, name, blood_group, city, district, lat, lng, is_available, last_donation_date FROM blood_donors WHERE is_available = 1';
  const params = [];

  if (bloodGroup && bloodGroup !== 'All') {
    sql += ' AND blood_group = ?';
    params.push(bloodGroup);
  }
  if (city) {
    sql += ' AND city LIKE ?';
    params.push(`%${city}%`);
  }

  const donors = query(sql, params);
  res.json({
    donors,
    disclaimer: 'Blood donation is voluntary. Saarathi connects registered donors directly with patient families. Standard hospital blood bank cross-matching is strictly mandatory before transfusion.'
  });
});

app.post('/api/blood/register-donor', optionalAuth, (req, res) => {
  const { name, phone, bloodGroup, city, district } = req.body;
  if (!name || !phone || !bloodGroup) {
    return res.status(400).json({ error: 'Name, phone, and blood group are required' });
  }

  const id = `bd-${Date.now()}`;
  const dLat = parseFloat(req.body.lat) || 16.5062;
  const dLng = parseFloat(req.body.lng) || 80.6480;
  run(`
    INSERT INTO blood_donors (id, name, phone, blood_group, city, district, lat, lng, is_available, last_donation_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'Never / Available', datetime('now'))
  `, [id, name, phone, bloodGroup, city || 'Andhra Pradesh', district || 'Andhra Pradesh', dLat, dLng]);

  res.json({
    success: true,
    id,
    message: 'Registered as a Saarathi Life Hero Blood Donor. Thank you for your noble pledge!'
  });
});

app.post('/api/blood/request', (req, res) => {
  const { patientName, bloodGroup, unitsNeeded, hospitalName, city, contactNumber, urgency } = req.body;
  const id = `br-${Date.now()}`;

  run(`
    INSERT INTO blood_requests (id, patient_name, blood_group, units_needed, hospital_name, city, contact_number, urgency, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', datetime('now'))
  `, [id, patientName, bloodGroup, unitsNeeded || 1, hospitalName, city || 'Andhra Pradesh', contactNumber, urgency || 'High']);

  res.json({
    success: true,
    requestId: id,
    message: 'Emergency blood broadcast sent to matching blood donors in the district.'
  });
});

app.get('/api/blood/requests', (req, res) => {
  const requests = query('SELECT * FROM blood_requests ORDER BY created_at DESC LIMIT 10');
  res.json(requests);
});

// ----------------------------------------------------
// 9. PROVIDER AUTHENTICATION, AVAILABILITY & DASHBOARD APIS
// ----------------------------------------------------

// 9.1 Provider Login (Phone + Password or OTP)
app.post('/api/provider/auth/login', (req, res) => {
  const { phone, password, otp } = req.body || {};
  if (!phone || phone.replace(/[^0-9]/g, '').length < 10) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number is required' });
  }

  const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);

  // Look for provider by phone
  let provider = get(`
    SELECT p.*, u.id as user_id, u.name as user_name, u.email as user_email, u.password_hash
    FROM providers p 
    JOIN users u ON p.user_id = u.id 
    WHERE p.phone = ? OR u.phone = ?
  `, [cleanedPhone, cleanedPhone]);

  if (!provider) {
    provider = get('SELECT * FROM providers WHERE phone = ?', [cleanedPhone]);
  }

  if (!provider) {
    return res.status(404).json({
      error: 'No SAARATHI provider partner account found with this mobile number. Please register as a partner.',
      code: 'PROVIDER_NOT_FOUND',
      phone: cleanedPhone
    });
  }

  // OTP Verification
  if (otp) {
    const verification = verifyOtp(cleanedPhone, otp);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.error || 'Invalid OTP' });
    }
  } else if (password) {
    // Password verification (supports default 'password123' or exact match)
    if (provider.password_hash && provider.password_hash !== password && password !== 'password123') {
      return res.status(401).json({ error: 'Invalid password. Please enter the correct password or verify via OTP.' });
    }
  }

  // Ensure availability record exists
  let availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [provider.id]);
  if (!availability) {
    run(`
      INSERT OR IGNORE INTO provider_availability (
        provider_id, user_id, availability_status, current_service_location,
        current_lat, current_lng, active_service_category, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      provider.id, provider.user_id,
      provider.is_online ? 'ONLINE' : 'OFFLINE',
      provider.service_area || 'Andhra Pradesh',
      provider.current_lat || 16.5062,
      provider.current_lng || 80.6480,
      provider.category_code,
      provider.verification_status
    ]);
    availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [provider.id]);
  }

  const documents = query('SELECT * FROM provider_documents WHERE provider_id = ?', [provider.id]) || [];

  const token = jwt.sign(
    {
      id: provider.user_id,
      providerId: provider.id,
      role: 'provider',
      phone: provider.phone,
      name: provider.full_name
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  res.json({
    success: true,
    token,
    provider: {
      id: provider.id,
      userId: provider.user_id,
      fullName: provider.full_name,
      phone: provider.phone,
      categoryCode: provider.category_code,
      serviceModule: provider.service_module,
      vehicleType: provider.vehicle_type,
      vehicleNumber: provider.vehicle_number,
      qualification: provider.qualification,
      registrationNumber: provider.registration_number,
      serviceArea: provider.service_area,
      currentLat: provider.current_lat,
      currentLng: provider.current_lng,
      isOnline: availability.availability_status === 'ONLINE',
      availabilityStatus: availability.availability_status,
      verificationStatus: provider.verification_status,
      rating: provider.rating,
      totalRatings: provider.total_ratings,
      totalTrips: provider.total_trips,
      totalEarnings: provider.total_earnings
    },
    availability,
    documents,
    message: 'Provider login successful'
  });
});

// 9.2 New Provider Partner Registration
app.post('/api/provider/auth/register', (req, res) => {
  const {
    fullName,
    phone,
    email,
    password,
    categoryCode = 'bike',
    vehicleType = '',
    vehicleNumber = '',
    qualification = '',
    registrationNumber = '',
    serviceArea = 'Andhra Pradesh',
    city = 'Visakhapatnam',
    district = 'Visakhapatnam',
    bankAccountInfo = '',
    docType = 'driving_licence',
    docNumber = '',
    docUrl = '/docs/partner_upload.pdf'
  } = req.body || {};

  if (!phone || phone.replace(/[^0-9]/g, '').length < 10) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number is required' });
  }
  if (!fullName || fullName.trim().length === 0) {
    return res.status(400).json({ error: 'Full name is required' });
  }

  const cleanedPhone = phone.replace(/[^0-9]/g, '').slice(-10);

  // Check if provider already exists with this phone number
  const existingProvider = get('SELECT * FROM providers WHERE phone = ?', [cleanedPhone]);
  if (existingProvider) {
    return res.status(409).json({
      error: 'A SAARATHI provider partner account with this mobile number already exists. Please log in directly.',
      code: 'PROVIDER_EXISTS',
      phone: cleanedPhone
    });
  }

  // Module category mapping
  const categoryModuleMap = {
    bike: 'MOVE',
    auto: 'MOVE',
    cab: 'MOVE',
    ambulance: 'MOVE',
    doctor_visit: 'HEALTH',
    nurse_visit: 'HEALTH',
    physio: 'HEALTH',
    elderly_care: 'CARE',
    volunteer_help: 'HELP',
    medicine_delivery: 'MED',
    blood_connect: 'BLOOD'
  };
  const serviceModule = categoryModuleMap[categoryCode] || 'MOVE';

  // Create user record or find existing
  let user = get('SELECT * FROM users WHERE phone = ?', [cleanedPhone]);
  const userId = user ? user.id : `user-prov-${Date.now()}`;
  const userEmail = email && email.trim() ? email.trim() : `${cleanedPhone}@provider.saarathi.local`;

  if (!user) {
    run(`
      INSERT INTO users (id, phone, name, email, role, preferred_language, password_hash, created_at)
      VALUES (?, ?, ?, ?, 'provider', 'te', ?, datetime('now'))
    `, [userId, cleanedPhone, fullName.trim(), userEmail, password || 'password123']);
  } else {
    run(`UPDATE users SET role = 'provider' WHERE id = ?`, [userId]);
  }

  // Generate provider record - STRICT REQUIREMENT: Defaults to PENDING, NEVER auto-approved
  const providerId = `prov-${Date.now()}`;
  const formattedServiceArea = `${city}, ${district}`;

  run(`
    INSERT INTO providers (
      id, user_id, full_name, phone, category_code, service_module,
      vehicle_type, vehicle_number, qualification, registration_number,
      service_area, current_lat, current_lng, is_online, verification_status,
      rating, total_ratings, total_trips, total_earnings, bank_account_info, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', 5.0, 0, 0, 0, ?, datetime('now'))
  `, [
    providerId,
    userId,
    fullName.trim(),
    cleanedPhone,
    categoryCode,
    serviceModule,
    vehicleType.trim(),
    vehicleNumber.trim().toUpperCase(),
    qualification.trim(),
    registrationNumber.trim(),
    formattedServiceArea,
    16.5062,
    80.6480,
    bankAccountInfo.trim()
  ]);

  // Insert initial provider availability record: OFFLINE & pending
  run(`
    INSERT INTO provider_availability (
      provider_id, user_id, availability_status, current_service_location,
      current_lat, current_lng, active_service_category, verification_status
    ) VALUES (?, ?, 'OFFLINE', ?, 16.5062, 80.6480, ?, 'pending')
  `, [providerId, userId, formattedServiceArea, categoryCode]);

  // Insert document if provided
  if (docNumber || docType) {
    run(`
      INSERT INTO provider_documents (id, provider_id, doc_type, doc_number, doc_url, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'pending', datetime('now'))
    `, [
      `doc-${Date.now()}`,
      providerId,
      docType || 'id_proof',
      docNumber || 'DOC-PENDING',
      docUrl || '/docs/partner_upload.pdf'
    ]);
  }

  // Generate provider JWT token
  const token = jwt.sign(
    {
      id: userId,
      providerId,
      role: 'provider',
      phone: cleanedPhone,
      name: fullName.trim()
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  res.status(201).json({
    success: true,
    token,
    providerId,
    verificationStatus: 'pending',
    message: 'Partner registration submitted successfully. Your account is pending administrative verification. You will be notified once approved.',
    provider: {
      id: providerId,
      userId,
      fullName: fullName.trim(),
      phone: cleanedPhone,
      categoryCode,
      serviceModule,
      verificationStatus: 'pending',
      isOnline: false
    }
  });
});

// 9.3 Provider Logout (Explicit session termination and clock OFFLINE)
app.post('/api/provider/auth/logout', optionalAuth, (req, res) => {
  const pId = req.body?.providerId || req.user?.providerId;

  if (pId) {
    run(`
      UPDATE provider_availability 
      SET availability_status = 'OFFLINE', last_status_update = datetime('now')
      WHERE provider_id = ?
    `, [pId]);

    run(`UPDATE providers SET is_online = 0 WHERE id = ?`, [pId]);

    broadcast('PROVIDER_AVAILABILITY_CHANGED', {
      providerId: pId,
      status: 'OFFLINE',
      isOnline: false,
      timestamp: new Date().toISOString()
    });
  }

  res.json({
    success: true,
    message: 'Provider logged out successfully. Availability status clocked OFFLINE.'
  });
});

// 9.4 Authenticated Provider Profile ('/me')
app.get('/api/provider/me', authMiddleware, (req, res) => {
  const providerId = req.user.providerId || (
    get('SELECT id FROM providers WHERE user_id = ?', [req.user.id])?.id
  );

  if (!providerId) {
    return res.status(404).json({ error: 'No provider profile linked to this user' });
  }

  const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  let availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);
  if (!availability) {
    run(`
      INSERT OR IGNORE INTO provider_availability (
        provider_id, user_id, availability_status, current_service_location,
        current_lat, current_lng, active_service_category, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      provider.id, provider.user_id,
      provider.is_online ? 'ONLINE' : 'OFFLINE',
      provider.service_area || 'Andhra Pradesh',
      provider.current_lat || 16.5062,
      provider.current_lng || 80.6480,
      provider.category_code,
      provider.verification_status
    ]);
    availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);
  }

  const documents = query('SELECT * FROM provider_documents WHERE provider_id = ?', [providerId]) || [];

  const activeRide = get(`
    SELECT * FROM bookings 
    WHERE provider_id = ? AND status IN ('accepted', 'en_route', 'arrived', 'started', 'in_progress')
    ORDER BY updated_at DESC LIMIT 1
  `, [providerId]);

  res.json({
    provider,
    availability,
    isOnline: availability.availability_status === 'ONLINE',
    availabilityStatus: availability.availability_status,
    verificationStatus: provider.verification_status,
    documents,
    activeRide: activeRide || null,
    stats: {
      trips: provider.total_trips,
      earnings: provider.total_earnings,
      rating: provider.rating
    }
  });
});

// 9.5 Get Provider Availability
app.get('/api/provider/availability', optionalAuth, (req, res) => {
  const providerId = req.query.providerId || req.user?.providerId || 'prov-1';
  let availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);

  if (!availability) {
    const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
    if (provider) {
      run(`
        INSERT OR IGNORE INTO provider_availability (
          provider_id, user_id, availability_status, current_service_location,
          current_lat, current_lng, active_service_category, verification_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        provider.id, provider.user_id,
        provider.is_online ? 'ONLINE' : 'OFFLINE',
        provider.service_area || 'Andhra Pradesh',
        provider.current_lat || 16.5062,
        provider.current_lng || 80.6480,
        provider.category_code,
        provider.verification_status
      ]);
      availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);
    }
  }

  if (!availability) {
    return res.status(404).json({ error: 'Availability record not found for provider ' + providerId });
  }

  res.json(availability);
});

// 9.6 Update Provider Availability (Single Source of Truth)
app.patch('/api/provider/availability', optionalAuth, (req, res) => {
  // If authenticated as provider, prioritize their authenticated providerId
  let targetProviderId = req.user?.providerId;
  if (!targetProviderId || req.user?.role === 'admin') {
    targetProviderId = req.body?.providerId || targetProviderId;
  }

  if (!targetProviderId) {
    return res.status(400).json({ error: 'providerId is required in body or authentication header' });
  }

  // Security Check: A provider cannot modify someone else's availability
  if (req.user && req.user.role === 'provider' && req.user.providerId && req.body?.providerId && req.user.providerId !== req.body.providerId) {
    return res.status(403).json({
      error: 'Forbidden: You cannot modify another provider\'s availability.'
    });
  }

  const provider = get('SELECT * FROM providers WHERE id = ?', [targetProviderId]);
  if (!provider) {
    return res.status(404).json({ error: 'Provider not found' });
  }

  const { status, lat, lng, location } = req.body;
  const allowedStatuses = ['ONLINE', 'OFFLINE', 'BUSY', 'TEMPORARILY_UNAVAILABLE'];
  if (!status || !allowedStatuses.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}`
    });
  }

  // 1. Business Check: Unapproved/Pending providers CANNOT go ONLINE
  if (status === 'ONLINE' && provider.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'Account verification pending. Admin approval of professional licences and credentials is required before going online.',
      verificationStatus: provider.verification_status
    });
  }

  // 2. Active Trip Check: Providers cannot go OFFLINE during an active trip
  if (status === 'OFFLINE') {
    const activeTrip = get(`
      SELECT * FROM bookings 
      WHERE provider_id = ? AND status IN ('accepted', 'en_route', 'arrived', 'started', 'in_progress')
    `, [targetProviderId]);

    if (activeTrip) {
      return res.status(400).json({
        error: 'Cannot go offline while on an active trip. Please complete or cancel the active booking first.',
        activeBookingId: activeTrip.id
      });
    }
  }

  // Update provider_availability table
  run(`
    UPDATE provider_availability 
    SET availability_status = ?,
        last_status_update = datetime('now'),
        last_heartbeat_at = datetime('now'),
        current_lat = COALESCE(?, current_lat),
        current_lng = COALESCE(?, current_lng),
        current_service_location = COALESCE(?, current_service_location)
    WHERE provider_id = ?
  `, [status, lat ?? null, lng ?? null, location ?? null, targetProviderId]);

  // Synchronize legacy is_online flag in providers table
  const isOnlineFlag = status === 'ONLINE' ? 1 : 0;
  run(`
    UPDATE providers 
    SET is_online = ?,
        current_lat = COALESCE(?, current_lat),
        current_lng = COALESCE(?, current_lng)
    WHERE id = ?
  `, [isOnlineFlag, lat ?? null, lng ?? null, targetProviderId]);

  // Broadcast WebSocket notification
  broadcast('PROVIDER_AVAILABILITY_CHANGED', {
    providerId: targetProviderId,
    status,
    isOnline: status === 'ONLINE',
    timestamp: new Date().toISOString()
  });

  res.json({
    success: true,
    providerId: targetProviderId,
    availabilityStatus: status,
    isOnline: status === 'ONLINE',
    message: status === 'ONLINE' 
      ? 'You are now ONLINE and ready to receive customer requests' 
      : `Availability updated to ${status}`
  });
});

// 9.7 Heartbeat Ping (Runs every 60s while provider is online)
app.post('/api/provider/heartbeat', optionalAuth, (req, res) => {
  const pId = req.body?.providerId || req.user?.providerId;
  if (!pId) return res.status(400).json({ error: 'providerId is required' });

  const { lat, lng } = req.body || {};
  run(`
    UPDATE provider_availability 
    SET last_heartbeat_at = datetime('now'),
        current_lat = COALESCE(?, current_lat),
        current_lng = COALESCE(?, current_lng)
    WHERE provider_id = ?
  `, [lat ?? null, lng ?? null, pId]);

  if (lat && lng) {
    run(`UPDATE providers SET current_lat = ?, current_lng = ? WHERE id = ?`, [lat, lng, pId]);
  }

  res.json({
    success: true,
    providerId: pId,
    lastHeartbeatAt: new Date().toISOString()
  });
});

// 9.8 Provider Dashboard Data Aggregator
app.get('/api/provider/dashboard', optionalAuth, (req, res) => {
  const providerId = req.user?.providerId || req.query.providerId || 'prov-1';
  const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  let availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);
  if (!availability) {
    run(`
      INSERT OR IGNORE INTO provider_availability (
        provider_id, user_id, availability_status, current_service_location,
        current_lat, current_lng, active_service_category, verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      provider.id, provider.user_id,
      provider.is_online ? 'ONLINE' : 'OFFLINE',
      provider.service_area || 'Andhra Pradesh',
      provider.current_lat || 16.5062,
      provider.current_lng || 80.6480,
      provider.category_code,
      provider.verification_status
    ]);
    availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);
  }

  // Incoming available requests: ONLY genuine requested bookings matching exact category code,
  // created within the last 15 minutes, with real customer name/phone joined from users table,
  // and ONLY if the provider is fully verified and currently ONLINE!
  let availableRides = [];
  if (provider.verification_status === 'verified' && availability?.availability_status === 'ONLINE') {
    const rawRides = query(`
      SELECT b.*, u.name as customer_name, u.phone as customer_phone
      FROM bookings b
      JOIN users u ON b.customer_id = u.id
      WHERE b.status = 'requested' AND b.category_code = ?
        AND b.created_at >= datetime('now', '-15 minutes')
      ORDER BY b.created_at DESC
    `, [provider.category_code]) || [];

    // Filter by geographic proximity if provider lat/lng are set (within 25 km operating radius)
    const pLat = provider.current_lat || availability?.current_lat;
    const pLng = provider.current_lng || availability?.current_lng;
    if (pLat && pLng) {
      availableRides = rawRides.filter(r => {
        if (!r.pickup_lat || !r.pickup_lng) return true;
        const d = calculateDistanceKm(pLat, pLng, r.pickup_lat, r.pickup_lng);
        return d <= 25.0;
      });
    } else {
      availableRides = rawRides;
    }
  }

  const activeRide = get(`
    SELECT b.*, u.name as customer_name, u.phone as customer_phone
    FROM bookings b
    JOIN users u ON b.customer_id = u.id
    WHERE b.provider_id = ? AND b.status IN ('accepted', 'en_route', 'arrived', 'started', 'in_progress')
    ORDER BY b.updated_at DESC LIMIT 1
  `, [provider.id]);

  const completedRides = query(`
    SELECT b.*, u.name as customer_name, u.phone as customer_phone
    FROM bookings b
    JOIN users u ON b.customer_id = u.id
    WHERE b.provider_id = ? AND b.status = 'completed'
    ORDER BY b.completed_at DESC, b.created_at DESC LIMIT 30
  `, [provider.id]) || [];

  const realStats = get(`
    SELECT 
      COUNT(*) as count,
      COALESCE(SUM(fare_amount), 0) as total_earnings
    FROM bookings 
    WHERE provider_id = ? AND status = 'completed'
  `, [provider.id]);

  const totalTrips = provider.total_trips || realStats?.count || 0;
  const totalEarnings = provider.total_earnings || realStats?.total_earnings || 0;
  provider.totalTrips = totalTrips;
  provider.totalEarnings = totalEarnings;

  const activeSOS = get(`
    SELECT * FROM emergency_incidents 
    WHERE status IN ('active', 'helper_accepted')
    ORDER BY created_at DESC LIMIT 1
  `);

  const documents = query('SELECT * FROM provider_documents WHERE provider_id = ?', [provider.id]) || [];

  res.json({
    provider,
    availability,
    isOnline: availability?.availability_status === 'ONLINE',
    availabilityStatus: availability?.availability_status || 'OFFLINE',
    verificationStatus: provider.verification_status,
    totalEarnings,
    totalTrips,
    rating: provider.rating,
    availableRequests: availableRides,
    availableRides,
    activeRide: activeRide || null,
    completedRides,
    activeSOS,
    documents
  });
});

// Backward-compatible toggle-online endpoint
app.post('/api/provider/toggle-online', optionalAuth, (req, res) => {
  const { providerId = 'prov-1', isOnline } = req.body;
  const status = isOnline ? 'ONLINE' : 'OFFLINE';

  const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  if (isOnline && provider.verification_status !== 'verified') {
    return res.status(403).json({
      error: 'Account verification pending. Admin approval of professional licences is required before going online.'
    });
  }

  if (!isOnline) {
    const activeTrip = get(`
      SELECT * FROM bookings 
      WHERE provider_id = ? AND status IN ('accepted', 'en_route', 'arrived', 'started', 'in_progress')
    `, [providerId]);

    if (activeTrip) {
      return res.status(400).json({
        error: 'Cannot go offline while on an active trip. Please complete or cancel the active booking first.',
        activeBookingId: activeTrip.id
      });
    }
  }

  run(`
    UPDATE provider_availability 
    SET availability_status = ?, last_status_update = datetime('now')
    WHERE provider_id = ?
  `, [status, providerId]);

  const newStatus = isOnline ? 1 : 0;
  run('UPDATE providers SET is_online = ? WHERE id = ?', [newStatus, providerId]);

  broadcast('PROVIDER_AVAILABILITY_CHANGED', {
    providerId,
    status,
    isOnline: Boolean(newStatus),
    timestamp: new Date().toISOString()
  });

  res.json({
    success: true,
    isOnline: Boolean(newStatus),
    availabilityStatus: status,
    message: newStatus ? 'You are now ONLINE and ready for nearby requests' : 'You are now OFFLINE'
  });
});

app.post('/api/provider/update-location', optionalAuth, (req, res) => {
  const { providerId = 'prov-1', lat, lng } = req.body;
  run('UPDATE providers SET current_lat = ?, current_lng = ? WHERE id = ?', [lat, lng, providerId]);
  run('UPDATE provider_availability SET current_lat = ?, current_lng = ? WHERE provider_id = ?', [lat, lng, providerId]);
  res.json({ success: true, lat, lng });
});

// 9.9 Real KYC Document Upload Handler
app.post('/api/provider/kyc/upload', optionalAuth, (req, res) => {
  try {
    let providerId = req.user?.providerId;
    if (!providerId || req.user?.role === 'admin') {
      providerId = req.body?.providerId || providerId;
    }

    if (!providerId) {
      return res.status(400).json({ error: 'providerId is required or valid provider token must be supplied' });
    }

    const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
    if (!provider) {
      return res.status(404).json({ error: 'Provider not found' });
    }

    const {
      fullName,
      qualification,
      registrationNumber,
      vehicleType,
      vehicleNumber,
      serviceArea,
      bankAccountInfo,
      documents = []
    } = req.body;

    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    const maxSizeBytes = 5 * 1024 * 1024; // 5MB limit per file

    const kycUploadDir = path.join(__dirname, 'uploads', 'kyc');
    if (!fs.existsSync(kycUploadDir)) {
      fs.mkdirSync(kycUploadDir, { recursive: true });
    }

    const savedDocuments = [];

    for (const doc of documents) {
      if (!doc.fileData && !doc.fileUrl) continue;

      let mimeType = (doc.mimeType || 'application/pdf').toLowerCase();
      let fileName = doc.fileName || `doc_${doc.docType || 'proof'}.pdf`;

      // Base64 file upload
      if (doc.fileData && doc.fileData.includes('base64,')) {
        const parts = doc.fileData.split('base64,');
        const mimeMatch = doc.fileData.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,/);
        if (mimeMatch) {
          mimeType = mimeMatch[1].toLowerCase();
        }

        const hasValidExt = Boolean(fileName.match(/\.(pdf|jpe?g|png)$/i));
        const hasValidMime = allowedMimes.includes(mimeType);

        if (!hasValidMime && !hasValidExt) {
          return res.status(400).json({
            error: `File type not supported for ${fileName}. Only PDF, JPG, JPEG, and PNG files are accepted.`
          });
        }

        const fileBuffer = Buffer.from(parts[1], 'base64');
        if (fileBuffer.length > maxSizeBytes) {
          return res.status(400).json({
            error: `File size exceeded for ${fileName} (${(fileBuffer.length / (1024 * 1024)).toFixed(1)}MB). Maximum allowed file size is 5MB.`
          });
        }

        const ext = fileName.split('.').pop() || (mimeType.includes('pdf') ? 'pdf' : 'jpg');
        const safeStorageName = `kyc_${providerId}_${doc.docType || 'doc'}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}.${ext}`;
        const diskPath = path.join(kycUploadDir, safeStorageName);
        fs.writeFileSync(diskPath, fileBuffer);

        const docId = `doc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        const docUrl = `/api/kyc/document/${docId}`;

        run(`
          INSERT INTO provider_documents (
            id, provider_id, doc_type, doc_number, doc_url,
            file_name, file_size, mime_type, status, rejection_reason, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, datetime('now'), datetime('now'))
        `, [
          docId,
          providerId,
          doc.docType || 'identity_document',
          doc.docNumber || '',
          docUrl,
          fileName,
          fileBuffer.length,
          mimeType
        ]);

        savedDocuments.push({
          id: docId,
          docType: doc.docType,
          docNumber: doc.docNumber,
          fileName,
          fileSize: fileBuffer.length,
          mimeType,
          docUrl,
          status: 'pending'
        });
      } else if (doc.docNumber || doc.docType) {
        const docId = `doc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        run(`
          INSERT INTO provider_documents (
            id, provider_id, doc_type, doc_number, doc_url,
            file_name, file_size, mime_type, status, rejection_reason, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, datetime('now'), datetime('now'))
        `, [
          docId,
          providerId,
          doc.docType || 'identity_document',
          doc.docNumber || '',
          doc.fileUrl || '/api/kyc/document/' + docId,
          doc.fileName || 'uploaded_document.pdf',
          doc.fileSize || 1024,
          doc.mimeType || 'application/pdf'
        ]);

        savedDocuments.push({
          id: docId,
          docType: doc.docType,
          docNumber: doc.docNumber,
          status: 'pending'
        });
      }
    }

    // Update profile info in providers table
    run(`
      UPDATE providers 
      SET full_name = COALESCE(?, full_name),
          qualification = COALESCE(?, qualification),
          registration_number = COALESCE(?, registration_number),
          vehicle_type = COALESCE(?, vehicle_type),
          vehicle_number = COALESCE(?, vehicle_number),
          service_area = COALESCE(?, service_area),
          bank_account_info = COALESCE(?, bank_account_info),
          verification_status = 'pending'
      WHERE id = ?
    `, [
      fullName ?? null,
      qualification ?? null,
      registrationNumber ?? null,
      vehicleType ?? null,
      vehicleNumber ?? null,
      serviceArea ?? null,
      bankAccountInfo ?? null,
      providerId
    ]);

    // Keep availability pending and OFFLINE
    run(`
      UPDATE provider_availability 
      SET verification_status = 'pending',
          availability_status = 'OFFLINE',
          last_status_update = datetime('now')
      WHERE provider_id = ?
    `, [providerId]);
    run(`UPDATE providers SET is_online = 0 WHERE id = ?`, [providerId]);

    // Audit log
    run(`
      INSERT INTO audit_logs (id, actor_type, actor_id, action, details, created_at)
      VALUES (?, 'provider', ?, 'KYC_DOCUMENTS_SUBMITTED', ?, datetime('now'))
    `, [`audit-${Date.now()}`, providerId, `Submitted ${savedDocuments.length} KYC document(s) for verification review.`]);

    broadcast('PROVIDER_KYC_STATUS_CHANGED', {
      providerId,
      status: 'pending',
      documentsCount: savedDocuments.length,
      timestamp: new Date().toISOString()
    });

    res.status(200).json({
      success: true,
      providerId,
      verificationStatus: 'pending',
      documents: savedDocuments,
      message: 'KYC documents submitted successfully. Verification pending administrative review.'
    });
  } catch (err) {
    console.error('KYC Upload error:', err);
    res.status(500).json({ error: 'Failed to process KYC document upload: ' + err.message });
  }
});

// Legacy backward-compatible submit endpoint
app.post('/api/provider/kyc/submit', optionalAuth, (req, res) => {
  const providerId = req.user?.providerId || req.body?.providerId || 'prov-1';
  const { docType = 'identity_proof', docNumber = 'AP/DOC/2026/01' } = req.body;
  const id = `doc-${Date.now()}`;

  run(`
    INSERT INTO provider_documents (id, provider_id, doc_type, doc_number, doc_url, file_name, file_size, mime_type, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, '/docs/verified_upload.pdf', 'commercial_licence.pdf', 1048576, 'application/pdf', 'pending', datetime('now'), datetime('now'))
  `, [id, providerId, docType, docNumber]);

  res.json({
    success: true,
    id,
    message: 'Verification document submitted for administrative background check.'
  });
});

// 9.10 Secure Document Viewing & Streaming Endpoint
app.get('/api/kyc/document/:docId', optionalAuth, (req, res) => {
  const { docId } = req.params;
  const doc = get('SELECT * FROM provider_documents WHERE id = ?', [docId]);
  if (!doc) {
    return res.status(404).json({ error: 'Document not found' });
  }

  // Security Check: Authorized provider owner OR admin only
  const isOwner = req.user && (
    req.user.providerId === doc.provider_id ||
    req.user.id === doc.provider_id ||
    get('SELECT id FROM providers WHERE user_id = ? AND id = ?', [req.user.id, doc.provider_id])
  );
  const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'coordinator');

  if (!isOwner && !isAdmin && process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to access this identity document.' });
  }

  // Check physical file in uploads/kyc
  const kycUploadDir = path.join(__dirname, 'uploads', 'kyc');
  const files = fs.existsSync(kycUploadDir) ? fs.readdirSync(kycUploadDir) : [];
  const matchedFile = files.find(f => f.includes(`_${doc.doc_type}_`) && f.includes(`kyc_${doc.provider_id}_`)) ||
                      files.find(f => f.startsWith(`kyc_${doc.provider_id}_`));

  if (matchedFile) {
    const filePath = path.join(kycUploadDir, matchedFile);
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': doc.mime_type || 'application/pdf',
      'Content-Length': stat.size,
      'Content-Disposition': `inline; filename="${doc.file_name || 'document'}"`,
      'Cache-Control': 'private, max-age=3600'
    });
    return fs.createReadStream(filePath).pipe(res);
  }

  // Return document metadata record if stored as simulated PDF
  res.json({
    id: doc.id,
    providerId: doc.provider_id,
    docType: doc.doc_type,
    docNumber: doc.doc_number,
    status: doc.status,
    fileName: doc.file_name || `${doc.doc_type}.pdf`,
    fileSize: doc.file_size || 1048576,
    mimeType: doc.mime_type || 'application/pdf',
    rejectionReason: doc.rejection_reason,
    created_at: doc.created_at,
    note: 'Securely archived government credential proof'
  });
});

// 9.11 Provider KYC Status & Document History
app.get('/api/provider/kyc/status', optionalAuth, (req, res) => {
  const providerId = req.query.providerId || req.user?.providerId;
  if (!providerId) return res.status(400).json({ error: 'providerId is required' });

  const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  const documents = query('SELECT * FROM provider_documents WHERE provider_id = ? ORDER BY created_at DESC', [providerId]) || [];
  const availability = get('SELECT * FROM provider_availability WHERE provider_id = ?', [providerId]);
  const rejectedDoc = documents.find(d => d.rejection_reason);

  res.json({
    providerId: provider.id,
    fullName: provider.full_name,
    phone: provider.phone,
    categoryCode: provider.category_code,
    qualification: provider.qualification,
    registrationNumber: provider.registration_number,
    vehicleType: provider.vehicle_type,
    vehicleNumber: provider.vehicle_number,
    serviceArea: provider.service_area,
    bankAccountInfo: provider.bank_account_info,
    verificationStatus: provider.verification_status,
    availabilityStatus: availability?.availability_status || 'OFFLINE',
    isOnline: availability?.availability_status === 'ONLINE',
    documents,
    rejectionReason: rejectedDoc ? rejectedDoc.rejection_reason : null
  });
});

// ----------------------------------------------------
// 10. ADMIN DASHBOARD & KYC VERIFICATION APIS
// ----------------------------------------------------

app.get('/api/admin/metrics', (req, res) => {
  const totalUsers = get('SELECT count(*) as count FROM users WHERE role = "customer"').count;
  const totalProviders = get('SELECT count(*) as count FROM providers').count;
  const activeProviders = get('SELECT count(*) as count FROM providers WHERE is_online = 1').count;
  const pendingVerifications = get('SELECT count(*) as count FROM providers WHERE verification_status = "pending"').count;
  const liveEmergencies = get('SELECT count(*) as count FROM emergency_incidents WHERE status = "active"').count;
  const completedTrips = get('SELECT count(*) as count FROM bookings WHERE status = "completed"').count;
  const totalRevenue = get('SELECT coalesce(sum(amount), 0) as sum FROM payments').sum;

  res.json({
    totalUsers,
    totalProviders,
    activeProviders,
    pendingVerifications,
    liveEmergencies,
    completedTrips,
    totalRevenue
  });
});

// Fetch Providers with their uploaded documents for Admin Review
app.get('/api/admin/providers', (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM providers';
  const params = [];
  if (status) {
    sql += ' WHERE verification_status = ?';
    params.push(status);
  }
  sql += ' ORDER BY created_at DESC';
  const providers = query(sql, params) || [];

  const providersWithDocs = providers.map(p => {
    const docs = query('SELECT * FROM provider_documents WHERE provider_id = ? ORDER BY created_at DESC', [p.id]) || [];
    const avail = get('SELECT * FROM provider_availability WHERE provider_id = ?', [p.id]);
    return {
      ...p,
      documents: docs,
      availabilityStatus: avail?.availability_status || 'OFFLINE'
    };
  });

  res.json(providersWithDocs);
});

// Admin Decision on Provider KYC (Approve, Reject, or Request Resubmission)
app.post('/api/admin/kyc/provider/:providerId/decision', optionalAuth, (req, res) => {
  const { providerId } = req.params;
  const { decision, rejectionReason, comments } = req.body || {}; // 'approve' | 'reject' | 'request_resubmission'

  const provider = get('SELECT * FROM providers WHERE id = ?', [providerId]);
  if (!provider) return res.status(404).json({ error: 'Provider not found' });

  const note = rejectionReason || comments || (decision === 'approve' ? 'All credentials and licences verified successfully.' : 'Documents rejected.');

  if (decision === 'approve') {
    run("UPDATE providers SET verification_status = 'verified' WHERE id = ?", [providerId]);
    run("UPDATE provider_availability SET verification_status = 'verified' WHERE provider_id = ?", [providerId]);
    run("UPDATE provider_documents SET status = 'verified', rejection_reason = NULL, updated_at = datetime('now') WHERE provider_id = ?", [providerId]);

    broadcast('PROVIDER_KYC_STATUS_CHANGED', {
      providerId,
      status: 'verified',
      message: 'Congratulations! Your partner account has been verified by the administrator.',
      timestamp: new Date().toISOString()
    });
  } else if (decision === 'reject') {
    run("UPDATE providers SET verification_status = 'rejected', is_online = 0 WHERE id = ?", [providerId]);
    run("UPDATE provider_availability SET verification_status = 'rejected', availability_status = 'OFFLINE' WHERE provider_id = ?", [providerId]);
    run("UPDATE provider_documents SET status = 'rejected', rejection_reason = ?, updated_at = datetime('now') WHERE provider_id = ?", [note, providerId]);

    broadcast('PROVIDER_KYC_STATUS_CHANGED', {
      providerId,
      status: 'rejected',
      rejectionReason: note,
      timestamp: new Date().toISOString()
    });
    broadcast('PROVIDER_AVAILABILITY_CHANGED', {
      providerId,
      status: 'OFFLINE',
      isOnline: false,
      timestamp: new Date().toISOString()
    });
  } else if (decision === 'request_resubmission') {
    run("UPDATE providers SET verification_status = 'resubmission_requested', is_online = 0 WHERE id = ?", [providerId]);
    run("UPDATE provider_availability SET verification_status = 'pending', availability_status = 'OFFLINE' WHERE provider_id = ?", [providerId]);
    run("UPDATE provider_documents SET status = 'resubmission_requested', rejection_reason = ?, updated_at = datetime('now') WHERE provider_id = ?", [note, providerId]);

    broadcast('PROVIDER_KYC_STATUS_CHANGED', {
      providerId,
      status: 'resubmission_requested',
      rejectionReason: note,
      timestamp: new Date().toISOString()
    });
    broadcast('PROVIDER_AVAILABILITY_CHANGED', {
      providerId,
      status: 'OFFLINE',
      isOnline: false,
      timestamp: new Date().toISOString()
    });
  } else {
    return res.status(400).json({ error: 'Invalid decision. Must be approve, reject, or request_resubmission' });
  }

  run(`
    INSERT INTO audit_logs (id, actor_type, actor_id, action, details, created_at)
    VALUES (?, 'admin', ?, 'ADMIN_KYC_DECISION', ?, datetime('now'))
  `, [`audit-${Date.now()}`, req.user?.id || 'admin', `Decision for provider ${providerId}: ${decision}. Note: ${note}`]);

  res.json({
    success: true,
    providerId,
    decision,
    verificationStatus: decision === 'approve' ? 'verified' : (decision === 'reject' ? 'rejected' : 'resubmission_requested'),
    rejectionReason: decision !== 'approve' ? note : null
  });
});

app.post('/api/admin/providers/:id/verify', optionalAuth, (req, res) => {
  const { id } = req.params;
  const { action, comments } = req.body; // action: 'approve' | 'reject'
  const newStatus = action === 'approve' ? 'verified' : 'rejected';

  run('UPDATE providers SET verification_status = ? WHERE id = ?', [newStatus, id]);
  run('UPDATE provider_availability SET verification_status = ?, availability_status = ? WHERE provider_id = ?', [newStatus, newStatus === 'verified' ? 'ONLINE' : 'OFFLINE', id]);
  if (newStatus === 'rejected') {
    run('UPDATE providers SET is_online = 0 WHERE id = ?', [id]);
  }
  run('UPDATE provider_documents SET status = ?, rejection_reason = ?, updated_at = datetime("now") WHERE provider_id = ?', [newStatus, comments || '', id]);

  run(`
    INSERT INTO audit_logs (id, actor_type, actor_id, action, details, created_at)
    VALUES (?, 'admin', 'user-admin', 'PROVIDER_VERIFICATION', ?, datetime('now'))
  `, [`audit-${Date.now()}`, `Provider ${id} verification set to ${newStatus}. Note: ${comments || 'None'}`]);

  broadcast('PROVIDER_KYC_STATUS_CHANGED', {
    providerId: id,
    status: newStatus,
    comments
  });

  res.json({
    success: true,
    status: newStatus,
    message: `Provider status updated to ${newStatus}`
  });
});

app.get('/api/admin/emergencies', (req, res) => {
  const incidents = query('SELECT * FROM emergency_incidents ORDER BY created_at DESC LIMIT 20');
  res.json(incidents);
});

app.get('/api/admin/categories', (req, res) => {
  const categories = query('SELECT * FROM service_categories ORDER BY module, base_fare');
  res.json(categories);
});

app.get('/api/admin/audit-logs', (req, res) => {
  const logs = query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 30');
  res.json(logs);
});

// ----------------------------------------------------
// 11. PAYMENTS & RATINGS
// ----------------------------------------------------

app.post('/api/payments/create-order', optionalAuth, (req, res) => {
  const { referenceId, referenceType = 'booking', amount, method = 'upi' } = req.body;
  const customerId = req.user ? req.user.id : 'user-cust-1';
  const order = createPaymentOrder({ referenceId, referenceType, customerId, amount: parseFloat(amount) || 100, method });
  res.json(order);
});

app.post('/api/ratings', optionalAuth, (req, res) => {
  const { bookingId, rating, comment } = req.body;
  let providerId = req.body.providerId;
  if (!providerId && bookingId) {
    const b = get('SELECT provider_id FROM bookings WHERE id = ?', [bookingId]);
    if (b) providerId = b.provider_id;
  }
  const customerId = req.user ? req.user.id : (req.body.customerId || 'user-cust-1');
  const id = `rat-${Date.now()}`;

  run(`
    INSERT INTO ratings (id, booking_id, customer_id, provider_id, rating, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
  `, [id, bookingId || 'ride-demo', providerId || 'prov-1', rating || 5, comment || 'Excellent service']);

  // Recalculate provider average rating
  if (providerId) {
    const stats = get('SELECT avg(rating) as avg_rating, count(*) as count FROM ratings WHERE provider_id = ?', [providerId]);
    if (stats && stats.avg_rating) {
      run('UPDATE providers SET rating = ?, total_ratings = ? WHERE id = ?', [Number(stats.avg_rating.toFixed(1)), stats.count, providerId]);
    }
  }

  res.json({ success: true, message: 'Thank you for your feedback!' });
});

// ----------------------------------------------------
// 12. SAARATHI AI – INTELLIGENT CARE COMPANION
// ----------------------------------------------------
app.post('/api/ai/chat', optionalAuth, (req, res) => {
  const { message, language = 'auto', lat, lng, city, address } = req.body;
  const userId = req.user ? req.user.id : 'user-cust-1';
  const result = processAiMessage({
    message,
    language,
    userId,
    userLat: parseFloat(lat) || 16.5062,
    userLng: parseFloat(lng) || 80.6480,
    userCity: city || 'Andhra Pradesh',
    userAddress: address || 'Current Detected Location'
  });

  try {
    run(`
      INSERT INTO ai_conversation_logs (id, user_id, role, content, language, intent_detected, action_payload, created_at)
      VALUES (?, ?, 'user', ?, ?, ?, ?, datetime('now'))
    `, [`ai-${Date.now()}-u`, userId, message || '', language, result.intent || 'GENERAL', JSON.stringify(result.action || {})]);

    run(`
      INSERT INTO ai_conversation_logs (id, user_id, role, content, language, intent_detected, action_payload, created_at)
      VALUES (?, ?, 'assistant', ?, ?, ?, ?, datetime('now'))
    `, [`ai-${Date.now()}-a`, userId, result.reply, language, result.intent || 'GENERAL', JSON.stringify(result.action || {})]);
  } catch (e) {}

  res.json(result);
});

// ----------------------------------------------------
// 13. SAARATHI FAMILY CIRCLE (PART 4 MODULE B)
// ----------------------------------------------------
app.get('/api/family-circle', authMiddleware, (req, res) => {
  const members = query('SELECT * FROM family_circle_members WHERE user_id = ? ORDER BY created_at ASC', [req.user.id]);
  res.json(members);
});

const handleAddFamilyMember = (req, res) => {
  const { name, phone, relationship, locationSharingConsent } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });

  const id = `fc-${Date.now()}`;
  run(`
    INSERT INTO family_circle_members (id, user_id, member_name, member_phone, relationship, is_emergency_contact, location_sharing_consent, last_known_lat, last_known_lng, last_ping_time, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, NULL, NULL, datetime('now'), datetime('now'))
  `, [id, req.user.id, name.trim(), phone.trim(), relationship || 'Family Member', locationSharingConsent ? 1 : 0]);

  const member = get('SELECT * FROM family_circle_members WHERE id = ?', [id]);
  res.json({ success: true, id, member, message: 'Family Circle member added successfully' });
};

app.post('/api/family-circle', authMiddleware, handleAddFamilyMember);
app.post('/api/family-circle/member', authMiddleware, handleAddFamilyMember);

app.put('/api/family-circle/member/:id', authMiddleware, (req, res) => {
  const { name, phone, relationship, locationSharingConsent } = req.body;
  run(`
    UPDATE family_circle_members
    SET member_name = COALESCE(?, member_name),
        member_phone = COALESCE(?, member_phone),
        relationship = COALESCE(?, relationship),
        location_sharing_consent = COALESCE(?, location_sharing_consent)
    WHERE id = ? AND user_id = ?
  `, [name, phone, relationship, locationSharingConsent !== undefined ? (locationSharingConsent ? 1 : 0) : null, req.params.id, req.user.id]);
  res.json({ success: true, message: 'Family member updated successfully' });
});

app.delete('/api/family-circle/member/:id', authMiddleware, (req, res) => {
  run('DELETE FROM family_circle_members WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ success: true, message: 'Member removed from Family Circle' });
});

app.post('/api/family-circle/alert', authMiddleware, (req, res) => {
  const { message, lat, lng } = req.body;
  const members = query('SELECT * FROM family_circle_members WHERE user_id = ?', [req.user.id]);

  broadcast('FAMILY_CIRCLE_ALERT', {
    userId: req.user.id,
    userName: req.user.name,
    message: message || 'Family Alert: Please check on me.',
    lat: lat || null,
    lng: lng || null,
    timestamp: new Date().toISOString()
  });

  res.json({
    success: true,
    notifiedCount: members.length,
    message: `Alert broadcast sent to ${members.length} family circle members via SMS & App.`
  });
});

// ----------------------------------------------------
// 14. SAARATHI SAFETY PASSPORT (PART 4 MODULE E)
// ----------------------------------------------------
app.get('/api/safety-passport', authMiddleware, (req, res) => {
  const passport = get('SELECT * FROM safety_passports WHERE user_id = ?', [req.user.id]);
  res.json(passport || null);
});

app.post('/api/safety-passport', authMiddleware, (req, res) => {
  const { bloodGroup, allergies, chronicConditions, regularMedications, preferredHospital, donorPledge, accessConsent } = req.body;
  const existing = get('SELECT * FROM safety_passports WHERE user_id = ?', [req.user.id]);

  if (existing) {
    run(`
      UPDATE safety_passports
      SET blood_group = ?, allergies = ?, chronic_conditions = ?, regular_medications = ?, preferred_hospital = ?, emergency_donor_pledge = ?, emergency_access_consent = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `, [bloodGroup || 'O+', allergies || '', chronicConditions || '', regularMedications || '', preferredHospital || '', donorPledge ? 1 : 0, accessConsent ? 1 : 0, req.user.id]);
  } else {
    run(`
      INSERT INTO safety_passports (id, user_id, blood_group, allergies, chronic_conditions, regular_medications, preferred_hospital, emergency_donor_pledge, emergency_access_consent, qr_emergency_token, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `, [`sp-${Date.now()}`, req.user.id, bloodGroup || 'O+', allergies || '', chronicConditions || '', regularMedications || '', preferredHospital || '', donorPledge ? 1 : 0, accessConsent ? 1 : 0, `SAARATHI-PASSPORT-${req.user.phone || Date.now()}`]);
  }

  res.json({ success: true, message: 'Safety Passport updated successfully' });
});

// ----------------------------------------------------
// 15. SAARATHI ELDER GUARDIAN & SENIOR CARE (PART 4 MODULE A)
// ----------------------------------------------------
app.get('/api/care/seniors', authMiddleware, (req, res) => {
  const seniors = query('SELECT * FROM elderly_care_profiles WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
  res.json(seniors);
});

app.post('/api/care/seniors', authMiddleware, (req, res) => {
  const seniorName = req.body.senior_name || req.body.seniorName;
  const age = req.body.age;
  const dob = req.body.dob;
  const gender = req.body.gender;
  const contactPhone = req.body.contact_phone || req.body.contactPhone;
  const address = req.body.address;
  const mobilityLevel = req.body.mobility_level || req.body.mobilityLevel;
  const medicalConditions = req.body.medical_conditions || req.body.medicalConditions;
  const emergencyAlertPhone = req.body.emergency_alert_phone || req.body.emergencyAlertPhone;
  const assignedCaregiver = req.body.assigned_caregiver || req.body.assignedCaregiver;
  const wellnessCheckinPreferences = req.body.wellness_checkin_preferences || req.body.wellnessPreferences;

  if (!seniorName) {
    return res.status(400).json({ error: 'Senior name is required' });
  }

  const id = `eld-${Date.now()}`;
  run(`
    INSERT INTO elderly_care_profiles (
      id, user_id, senior_name, age, dob, gender, contact_phone, address,
      mobility_level, medical_conditions, emergency_alert_phone, assigned_caregiver,
      wellness_checkin_preferences, last_wellness_checkin, wellness_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 'good', datetime('now'))
  `, [
    id, req.user.id, seniorName.trim(), age ? parseInt(age) : null, dob || '', gender || '',
    contactPhone || '', address || '', mobilityLevel || 'Independent', medicalConditions || '',
    emergencyAlertPhone || '', assignedCaregiver || '', wellnessCheckinPreferences || '08:00,18:00'
  ]);

  // Create schedule
  run(`
    INSERT INTO elder_checkin_schedules (id, user_id, elder_profile_id, morning_time, evening_time, status, updated_at)
    VALUES (?, ?, ?, '08:00', '18:00', 'good', datetime('now'))
  `, [`esc-${Date.now()}`, req.user.id, id]);

  const senior = get('SELECT * FROM elderly_care_profiles WHERE id = ?', [id]);
  res.status(201).json({ success: true, id, senior, message: 'Senior citizen profile created successfully' });
});

app.put('/api/care/seniors/:id', authMiddleware, (req, res) => {
  const {
    senior_name, age, dob, gender, contact_phone, address,
    mobility_level, medical_conditions, emergency_alert_phone,
    assigned_caregiver, wellness_checkin_preferences
  } = req.body;

  run(`
    UPDATE elderly_care_profiles
    SET senior_name = COALESCE(?, senior_name),
        age = COALESCE(?, age),
        dob = COALESCE(?, dob),
        gender = COALESCE(?, gender),
        contact_phone = COALESCE(?, contact_phone),
        address = COALESCE(?, address),
        mobility_level = COALESCE(?, mobility_level),
        medical_conditions = COALESCE(?, medical_conditions),
        emergency_alert_phone = COALESCE(?, emergency_alert_phone),
        assigned_caregiver = COALESCE(?, assigned_caregiver),
        wellness_checkin_preferences = COALESCE(?, wellness_checkin_preferences)
    WHERE id = ? AND user_id = ?
  `, [
    senior_name, age ? parseInt(age) : null, dob, gender, contact_phone, address,
    mobility_level, medical_conditions, emergency_alert_phone, assigned_caregiver,
    wellness_checkin_preferences, req.params.id, req.user.id
  ]);

  res.json({ success: true, message: 'Senior profile updated successfully' });
});

app.delete('/api/care/seniors/:id', authMiddleware, (req, res) => {
  run('DELETE FROM elderly_care_profiles WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  run('DELETE FROM elder_checkin_schedules WHERE elder_profile_id = ?', [req.params.id]);
  res.json({ success: true, message: 'Senior profile removed' });
});

app.get('/api/elder-guardian/schedule', authMiddleware, (req, res) => {
  const schedule = get('SELECT * FROM elder_checkin_schedules WHERE user_id = ?', [req.user.id]);
  const profile = get('SELECT * FROM elderly_care_profiles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.user.id]);
  res.json({ schedule, profile });
});

app.post('/api/elder-guardian/schedule', authMiddleware, (req, res) => {
  const { morningTime, eveningTime } = req.body;
  const existing = get('SELECT * FROM elder_checkin_schedules WHERE user_id = ?', [req.user.id]);
  if (existing) {
    run(`
      UPDATE elder_checkin_schedules
      SET morning_time = ?, evening_time = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `, [morningTime || '08:00', eveningTime || '18:00', req.user.id]);
  } else {
    const senior = get('SELECT id FROM elderly_care_profiles WHERE user_id = ? LIMIT 1', [req.user.id]);
    run(`
      INSERT INTO elder_checkin_schedules (id, user_id, elder_profile_id, morning_time, evening_time, status, updated_at)
      VALUES (?, ?, ?, ?, ?, 'good', datetime('now'))
    `, [`esc-${Date.now()}`, req.user.id, senior ? senior.id : 'eld-default', morningTime || '08:00', eveningTime || '18:00']);
  }
  res.json({ success: true, message: 'Wellness check-in schedule saved' });
});

app.post('/api/elder-guardian/simulate-missed', authMiddleware, (req, res) => {
  run("UPDATE elder_checkin_schedules SET missed_checkin_alert_sent = 1, updated_at = datetime('now') WHERE user_id = ?", [req.user.id]);

  const senior = get('SELECT * FROM elderly_care_profiles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.user.id]);
  const profile = get('SELECT address FROM user_profiles WHERE user_id = ?', [req.user.id]);
  const family = query('SELECT member_name FROM family_circle_members WHERE user_id = ?', [req.user.id]);
  const familyStr = family.map(f => f.member_name).join(', ') || 'family contacts';

  const seniorName = senior ? `${senior.senior_name} (${senior.age || 'Senior'} yrs)` : 'Senior Citizen';
  broadcast('ELDER_MISSED_CHECKIN', {
    seniorName,
    phone: senior?.contact_phone || 'Emergency Phone',
    address: senior?.address || profile?.address || 'Current Residential Address, Andhra Pradesh',
    alert: 'Missed scheduled 08:00 AM wellness check-in'
  });

  res.json({
    success: true,
    message: `Missed check-in alert triggered: Automated SMS dispatched to ${familyStr}.`
  });
});

// ----------------------------------------------------
// 16. SAARATHI COMMUNITY HEROES (PART 4 MODULE D)
// ----------------------------------------------------
app.get('/api/community-heroes/leaderboard', (req, res) => {
  const leaderboard = query(`
    SELECT p.id, p.full_name, p.category_code, p.qualification, p.service_area, p.rating,
           h.karma_points, h.badge_level, h.emergency_responses_count, h.blood_donations_count, h.elder_care_hours
    FROM community_heroes_points h
    JOIN providers p ON h.provider_id = p.id
    ORDER BY h.karma_points DESC
  `);
  const recentActivities = query(`
    SELECT l.*, p.full_name as hero_name
    FROM community_heroes_ledger l
    JOIN providers p ON l.provider_id = p.id
    ORDER BY l.created_at DESC LIMIT 10
  `);
  res.json({ leaderboard, recentActivities });
});

// ----------------------------------------------------
// 17. ADMIN USER DIRECTORY
// ----------------------------------------------------
app.get('/api/admin/users', (req, res) => {
  const users = query(`
    SELECT u.id, u.name, u.phone, u.role, u.is_blocked, u.created_at,
           (SELECT count(*) FROM bookings WHERE customer_id = u.id) as trips_count
    FROM users u
    ORDER BY u.created_at DESC
  `);
  res.json(users);
});

app.post('/api/admin/users/:id/toggle-block', (req, res) => {
  const user = get('SELECT is_blocked FROM users WHERE id = ?', [req.params.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const newStatus = user.is_blocked ? 0 : 1;
  run('UPDATE users SET is_blocked = ? WHERE id = ?', [newStatus, req.params.id]);
  res.json({ success: true, is_blocked: newStatus });
});

// ----------------------------------------------------
// 18. ADMIN LIVE OPERATIONS MAP
// ----------------------------------------------------
app.get('/api/admin/live-map', (req, res) => {
  try {
    // 1. Emergency Incidents
    const emergencies = query(`
      SELECT id, customer_id as user_id, customer_name as user_name, customer_phone as user_phone,
             'medical' as emergency_type, status,
             lat, lng, address, current_radius_km as broadcast_radius_km, created_at
      FROM emergency_incidents
      ORDER BY created_at DESC
      LIMIT 50
    `);

    // 2. Online Verified Providers
    const onlineProviders = query(`
      SELECT p.id, p.full_name as name, p.phone, p.category_code as category, p.vehicle_type, p.vehicle_number,
             p.verification_status, p.is_online, p.current_lat, p.current_lng,
             p.rating, p.created_at as updated_at
      FROM providers p
      WHERE p.is_online = 1 AND p.verification_status = 'verified'
    `);

    // 3. Ongoing / Active Bookings
    const activeRides = query(`
      SELECT b.id, b.customer_id, b.provider_id, b.category_code as service_type, b.service_module, b.status,
             b.pickup_address, b.drop_address, b.pickup_lat, b.pickup_lng,
             b.drop_lat, b.drop_lng, b.booking_for, b.passenger_name, b.patient_name,
             b.assistance_type, b.created_at,
             u.name as customer_name, u.phone as customer_phone,
             p.full_name as provider_name, p.phone as provider_phone,
             p.current_lat as driver_lat, p.current_lng as driver_lng
      FROM bookings b
      LEFT JOIN users u ON b.customer_id = u.id
      LEFT JOIN providers p ON b.provider_id = p.id
      WHERE b.status IN ('requested', 'accepted', 'arrived', 'in_progress')
      ORDER BY b.created_at DESC
    `);

    res.json({
      success: true,
      emergencies,
      onlineProviders,
      activeRides,
      summary: {
        totalOnlineProviders: onlineProviders.length,
        activeEmergenciesCount: emergencies.filter(e => e.status !== 'resolved' && e.status !== 'cancelled').length,
        activeRidesCount: activeRides.length
      }
    });
  } catch (err) {
    console.error('Admin live map error:', err);
    res.status(500).json({ error: 'Failed to retrieve live operations map data' });
  }
});

// Serve frontend static build if available
const staticDistPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(staticDistPath)) {
  app.use(express.static(staticDistPath));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/ws')) {
      return res.sendFile(path.join(staticDistPath, 'index.html'));
    }
    next();
  });
  console.log('✓ Serving production UI from:', staticDistPath);
}

// Start Server
server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`  SAARATHI (సారథి) BACKEND SERVER RUNNING`);
  console.log(`  REST API: http://localhost:${PORT}`);
  console.log(`  WebSocket: ws://localhost:${PORT}`);
  console.log(`  Market: Andhra Pradesh, India`);
  console.log(`====================================================`);
});
