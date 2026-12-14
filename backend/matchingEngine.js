const { query, get, run } = require('./db');

/**
 * Calculates Haversine distance between two coordinates in Kilometers
 */
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 === lat2 && lon1 === lon2) return 0;
  const radlat1 = (Math.PI * lat1) / 180;
  const radlat2 = (Math.PI * lat2) / 180;
  const theta = lon1 - lon2;
  const radtheta = (Math.PI * theta) / 180;
  let dist =
    Math.sin(radlat1) * Math.sin(radlat2) +
    Math.cos(radlat1) * Math.cos(radlat2) * Math.cos(radtheta);
  if (dist > 1) dist = 1;
  dist = Math.acos(dist);
  dist = (dist * 180) / Math.PI;
  dist = dist * 60 * 1.1515 * 1.609344;
  return Number(dist.toFixed(2));
}

/**
 * Finds eligible nearby providers for standard bookings
 */
function findNearbyProviders(categoryCode, lat, lng, maxRadiusKm = 10) {
  // Only online and verified providers (checked against both providers.is_online and provider_availability)
  const providers = query(`
    SELECT p.*, u.name as user_name, u.avatar
    FROM providers p
    JOIN users u ON p.user_id = u.id
    LEFT JOIN provider_availability pa ON p.id = pa.provider_id
    WHERE p.category_code = ? 
      AND p.is_online = 1 
      AND (pa.availability_status = 'ONLINE' OR (pa.availability_status IS NULL AND p.is_online = 1))
      AND p.verification_status = 'verified'
      AND u.is_blocked = 0
  `, [categoryCode]);

  return providers
    .map(p => {
      const distance = calculateDistanceKm(lat, lng, p.current_lat, p.current_lng);
      return {
        ...p,
        distance_km: distance,
        eta_minutes: Math.max(2, Math.round(distance * 3 + 2))
      };
    })
    .filter(p => p.distance_km <= maxRadiusKm)
    .sort((a, b) => a.distance_km - b.distance_km);
}

/**
 * Finds nearby emergency helpers for SOS with expanding search radius
 * Radius stages: 2km -> 5km -> 10km
 */
function findNearbyEmergencyHelpers(lat, lng, radiusKm = 2.0) {
  // Emergency helpers can be volunteers, ambulance drivers, doctors, nurses, or nearby captains
  const eligibleProviders = query(`
    SELECT p.*, u.name as user_name, u.phone as user_phone
    FROM providers p
    JOIN users u ON p.user_id = u.id
    LEFT JOIN provider_availability pa ON p.id = pa.provider_id
    WHERE p.is_online = 1 
      AND (pa.availability_status = 'ONLINE' OR (pa.availability_status IS NULL AND p.is_online = 1))
      AND p.verification_status = 'verified'
      AND u.is_blocked = 0
  `);

  return eligibleProviders
    .map(p => {
      const distance = calculateDistanceKm(lat, lng, p.current_lat, p.current_lng);
      return {
        id: p.id,
        user_id: p.user_id,
        full_name: p.full_name,
        phone: p.phone,
        category_code: p.category_code,
        qualification: p.qualification,
        distance_km: distance,
        eta_minutes: Math.max(1, Math.round(distance * 2.5 + 1)),
        is_ambulance: p.category_code === 'ambulance',
        is_medical: ['doctor_visit', 'nurse_visit'].includes(p.category_code),
        is_volunteer: p.category_code === 'volunteer_help'
      };
    })
    .filter(p => p.distance_km <= radiusKm)
    .sort((a, b) => {
      // Prioritize ambulances and medical professionals, then closest volunteers
      if (a.is_ambulance && !b.is_ambulance) return -1;
      if (!a.is_ambulance && b.is_ambulance) return 1;
      return a.distance_km - b.distance_km;
    });
}

/**
 * Calculates estimated fare for a journey
 */
function calculateFare(categoryCode, distanceKm) {
  const cat = get('SELECT * FROM service_categories WHERE code = ?', [categoryCode]);
  if (!cat) return 50;
  const base = cat.base_fare || 0;
  const perKm = cat.per_km_rate || 0;
  const estimated = base + Math.max(0, distanceKm - 1) * perKm;
  return Math.round(Math.max(base, estimated));
}

/**
 * Atomic assignment for booking to prevent race conditions
 * Strictly validates that provider is verified before assigning
 */
function atomicAcceptBooking(bookingId, providerId) {
  const provider = get('SELECT verification_status FROM providers WHERE id = ?', [providerId]);
  if (!provider || provider.verification_status !== 'verified') {
    return false;
  }

  const result = run(`
    UPDATE bookings 
    SET provider_id = ?, status = 'accepted', updated_at = datetime('now')
    WHERE id = ? AND status = 'requested'
  `, [providerId, bookingId]);

  return result.changes > 0;
}

/**
 * Atomic acceptance for Emergency Incident
 */
function atomicAcceptEmergency(incidentId, helperId) {
  const result = run(`
    UPDATE emergency_incidents
    SET accepted_helper_id = ?, status = 'helper_accepted'
    WHERE id = ? AND status = 'active'
  `, [helperId, incidentId]);

  if (result.changes > 0) {
    run(`
      INSERT INTO emergency_activity_logs (id, incident_id, event_type, details, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `, [`log-${Date.now()}`, incidentId, 'HELPER_ACCEPTED', `Helper ${helperId} accepted emergency dispatch`]);
    return true;
  }
  return false;
}

module.exports = {
  calculateDistanceKm,
  findNearbyProviders,
  findNearbyEmergencyHelpers,
  calculateFare,
  atomicAcceptBooking,
  atomicAcceptEmergency
};
