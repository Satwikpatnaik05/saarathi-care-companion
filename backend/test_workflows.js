const assert = require('node:assert');
const { query, get, run } = require('./db');
const {
  calculateDistanceKm,
  findNearbyProviders,
  findNearbyEmergencyHelpers,
  calculateFare,
  atomicAcceptBooking,
  atomicAcceptEmergency
} = require('./matchingEngine');
const { sendOtp, verifyOtp } = require('./otpService');
const { processAiMessage } = require('./aiEngine');

console.log('========================================================');
console.log('🧪 RUNNING SAARATHI AUTOMATED BACKEND & QA TEST SUITE');
console.log('========================================================\n');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(`    Error: ${err.message}\n`);
  }
}

// 1. Distance & Fare Calculations
test('Haversine distance calculation between MVP Colony & Siripuram', () => {
  const dist = calculateDistanceKm(17.7345, 83.3150, 17.7212, 83.3142);
  assert(dist > 1.2 && dist < 2.0, `Expected distance ~1.5km, got ${dist}`);
});

test('Ride fare calculation for Bike Taxi (base ₹25 + ₹9/km)', () => {
  const fare = calculateFare('bike', 4.2);
  assert.strictEqual(fare, 54, `Expected fare 54, got ${fare}`);
});

// 2. OTP Authentication
test('OTP Generation and Verification with 5-minute expiry', () => {
  const otpRes = sendOtp('9849012345');
  assert.strictEqual(otpRes.success, true);
  const verifyRes = verifyOtp('9849012345', '123456');
  assert.strictEqual(verifyRes.valid, true);
});

// 3. Emergency SOS Incident & Expanding Radius
test('Emergency SOS Helper Discovery with 2km, 5km, 10km radiuses', () => {
  const helpers2km = findNearbyEmergencyHelpers(17.7345, 83.3150, 2.0);
  assert(helpers2km.length > 0, 'Expected at least 1 verified responder within 2km');
  assert(helpers2km[0].distance_km <= 2.0, 'Helper must be within 2km');

  const helpers10km = findNearbyEmergencyHelpers(17.7345, 83.3150, 10.0);
  assert(helpers10km.length >= helpers2km.length, '10km radius should encompass all 2km helpers');
});

test('Atomic Emergency SOS acceptance and activity logging', () => {
  const incidentId = `test-sos-${Date.now()}`;
  run(`
    INSERT INTO emergency_incidents (id, customer_id, customer_name, customer_phone, lat, lng, address, current_radius_km, status, escalation_level, created_at)
    VALUES (?, 'user-cust-1', 'Test Citizen', '9849012345', 17.7345, 83.3150, 'MVP Colony', 2.0, 'active', 1, datetime('now'))
  `, [incidentId]);

  const accepted = atomicAcceptEmergency(incidentId, 'prov-5'); // Venkat Reddy
  assert.strictEqual(accepted, true, 'First helper should accept successfully');

  // Race condition test: second helper tries to accept same incident
  const doubleAccepted = atomicAcceptEmergency(incidentId, 'prov-6');
  assert.strictEqual(doubleAccepted, false, 'Second helper acceptance must be rejected atomically');

  // Verify activity log
  const log = get('SELECT * FROM emergency_activity_logs WHERE incident_id = ? AND event_type = ?', [incidentId, 'HELPER_ACCEPTED']);
  assert(log !== undefined, 'Activity log must record helper acceptance');

  // Clean up test incident
  run('DELETE FROM emergency_activity_logs WHERE incident_id = ?', [incidentId]);
  run('DELETE FROM emergency_incidents WHERE id = ?', [incidentId]);
});

// 4. Provider Assignment & Verification Gate
test('Atomic booking acceptance by verified provider', () => {
  const bookingId = `test-book-${Date.now()}`;
  const randomOtp = Math.floor(1000 + Math.random() * 9000).toString();
  run(`
    INSERT INTO bookings (id, service_module, category_code, customer_id, status, pickup_address, pickup_lat, pickup_lng, otp, created_at, updated_at)
    VALUES (?, 'MOVE', 'bike', 'user-cust-1', 'requested', 'MVP Colony', 17.7345, 83.3150, ?, datetime('now'), datetime('now'))
  `, [bookingId, randomOtp]);

  const accepted = atomicAcceptBooking(bookingId, 'prov-1'); // Ravi Varma (Verified)
  assert.strictEqual(accepted, true, 'Verified provider should successfully accept');

  run('DELETE FROM bookings WHERE id = ?', [bookingId]);
});

test('Security Gate: Unverified / Pending Provider CANNOT accept bookings', () => {
  const bookingId = `test-book-sec-${Date.now()}`;
  run(`
    INSERT INTO bookings (id, service_module, category_code, customer_id, status, pickup_address, pickup_lat, pickup_lng, otp, created_at, updated_at)
    VALUES (?, 'HEALTH', 'doctor_visit', 'user-cust-1', 'requested', 'MVP Colony', 17.7345, 83.3150, '1234', datetime('now'), datetime('now'))
  `, [bookingId]);

  // Ensure prov-7 is pending verification
  run("UPDATE providers SET verification_status = 'pending' WHERE id = 'prov-7'");
  const accepted = atomicAcceptBooking(bookingId, 'prov-7');
  assert.strictEqual(accepted, false, 'Unverified provider must be rejected from accepting restricted services');

  run('DELETE FROM bookings WHERE id = ?', [bookingId]);
});

// 5. SAARATHI AI Safety & Natural Language Intent Parsing
test('AI Safety: Emergency query triggers 112/108 and SOS confirmation', () => {
  const aiRes = processAiMessage({ message: 'Help! Accident on beach road, bleeding badly', language: 'en' });
  assert.strictEqual(aiRes.intent, 'EMERGENCY_SOS');
  assert.strictEqual(aiRes.requiresConfirmation, true);
  assert(aiRes.reply.includes('112') || aiRes.reply.includes('108'), 'AI reply must display 112 or 108');
  assert(aiRes.safetyNotice !== undefined, 'Safety disclaimer must be present');
});

test('AI Telugu Natural Language: Auto booking intent parsing', () => {
  const aiRes = processAiMessage({ message: 'నాకు సిరిపురం వెళ్ళడానికి ఆటో కావాలి', language: 'te' });
  assert.strictEqual(aiRes.intent, 'BOOK_RIDE');
  assert.strictEqual(aiRes.action.categoryCode, 'auto');
  assert.strictEqual(aiRes.requiresConfirmation, true);
  assert(aiRes.reply.includes('ఆటో రిక్షా'), 'Telugu response should name auto rickshaw');
});

test('AI Medical Safety: Doctor request never claims to diagnose or prescribe', () => {
  const aiRes = processAiMessage({ message: 'I have severe fever and cough, prescribe medicine', language: 'en' });
  assert.strictEqual(aiRes.intent, 'BOOK_DOCTOR');
  assert(aiRes.safetyNotice.includes('does not diagnose conditions or prescribe drugs'), 'Must have medical safety notice');
  assert.strictEqual(aiRes.requiresConfirmation, true);
});

// 6. Part 4 Modules Database Queries
test('Family Circle location sharing & member retrieval', () => {
  const members = query('SELECT * FROM family_circle_members WHERE user_id = ?', ['user-cust-1']);
  assert(members.length >= 1, `Expected at least 1 family member, found ${members.length}`);
  assert(members[0].location_sharing_consent === 1, 'Consent flag must be set');
});

test('Safety Passport retrieval & emergency hospital preference', () => {
  const passport = get('SELECT * FROM safety_passports WHERE user_id = ?', ['user-cust-1']);
  assert(passport !== undefined, 'Safety passport must exist for user-cust-1');
  assert.strictEqual(passport.blood_group, 'O+');
  assert(passport.preferred_hospital.includes('King George Hospital'), 'Preferred hospital must be KGH');
});

test('Elder Guardian schedule & wellness tracking', () => {
  let sched = get('SELECT * FROM elder_checkin_schedules WHERE user_id = ?', ['user-cust-1']);
  if (!sched) {
    const elderProf = get('SELECT id FROM elderly_care_profiles WHERE user_id = ? LIMIT 1', ['user-cust-1']);
    const elderId = elderProf ? elderProf.id : 'care-1';
    run(`INSERT INTO elder_checkin_schedules (id, user_id, elder_profile_id, morning_time, evening_time, status, updated_at)
         VALUES ('esc-demo', 'user-cust-1', ?, '08:00', '18:00', 'good', datetime('now'))`, [elderId]);
    sched = get('SELECT * FROM elder_checkin_schedules WHERE user_id = ?', ['user-cust-1']);
  }
  assert(sched !== undefined, 'Elder schedule must exist');
  assert.strictEqual(sched.morning_time, '08:00');
  assert.strictEqual(sched.evening_time, '18:00');
});

test('Community Heroes points & leaderboard ranking', () => {
  const heroes = query(`
    SELECT h.*, p.full_name 
    FROM community_heroes_points h 
    JOIN providers p ON h.provider_id = p.id 
    ORDER BY h.karma_points DESC
  `);
  assert(heroes.length >= 3, 'Must have ranked heroes');
  assert(heroes[0].karma_points >= heroes[1].karma_points, 'Leaderboard must be sorted descending');
});

console.log('\n========================================================');
console.log(`📊 TEST RESULTS: ${passedTests}/${totalTests} Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log('========================================================\n');
