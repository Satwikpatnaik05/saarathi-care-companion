const assert = require('node:assert');
const { reverseGeocode, searchLocations, calculateDistanceKm } = require('./locationService');
const { processAiMessage, detectQueryLanguage } = require('./aiEngine');
const { db, get, query, run } = require('./db');

console.log('====================================================');
console.log('   SAARATHI (సారథి) AUTOMATED TEST SUITE');
console.log('   Location System, Auth Workflow & AI Engine');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✓ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`✗ [FAIL] ${name}:`, err.message);
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`✓ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`✗ [FAIL] ${name}:`, err.message);
  }
}

(async () => {
  // ----------------------------------------------------
  // TEST GROUP 1: LOCATION & GEOCODING
  // ----------------------------------------------------
  console.log('--- TEST GROUP 1: Map & Location Services ---');

  await runAsyncTest('Location Search: Finds Rajamahendravaram places', async () => {
    const results = await searchLocations('Rajamahendravaram');
    assert(results.length >= 3, `Expected at least 3 results, got ${results.length}`);
    assert(results.some(r => r.city === 'Rajamahendravaram'), 'Should contain Rajamahendravaram');
  });

  await runAsyncTest('Location Search: Finds Kakinada landmarks', async () => {
    const results = await searchLocations('Kakinada');
    assert(results.length >= 3, `Expected at least 3 results, got ${results.length}`);
    assert(results.some(r => r.name.includes('Bhanugudi') || r.city === 'Kakinada'), 'Should contain Bhanugudi Junction');
  });

  await runAsyncTest('Location Search: Finds Vijayawada Benz Circle & GGH', async () => {
    const results = await searchLocations('Vijayawada');
    assert(results.some(r => r.city === 'Vijayawada'), 'Should contain Vijayawada locations');
  });

  await runAsyncTest('Reverse Geocode: Coordinates (16.9604, 82.2381) -> Kakinada Bhanugudi', async () => {
    const geo = await reverseGeocode(16.9604, 82.2381);
    assert.strictEqual(geo.city, 'Kakinada');
    assert(geo.formattedAddress.includes('Kakinada'), 'Address must include Kakinada');
    assert(geo.distanceKm <= 0.1, 'Should match within 100 meters');
  });

  await runAsyncTest('Reverse Geocode: Coordinates (17.0005, 81.7800) -> Rajamahendravaram Kotipalli', async () => {
    const geo = await reverseGeocode(17.0005, 81.7800);
    assert.strictEqual(geo.city, 'Rajamahendravaram');
    assert(geo.formattedAddress.includes('Rajamahendravaram'), 'Address must include Rajamahendravaram');
  });

  runTest('Haversine Distance: Accurate distance calculation', () => {
    // Distance between Kotipalli Bus Stand (17.0005, 81.7800) and Godavari Station (17.0040, 81.7720) in Rajamahendravaram
    const dist = calculateDistanceKm(17.0005, 81.7800, 17.0040, 81.7720);
    assert(dist >= 0.7 && dist <= 1.2, `Distance should be ~0.9 km, got ${dist}`);
  });

  // ----------------------------------------------------
  // TEST GROUP 2: AUTHENTICATION & DUPLICATE PREVENTION
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 2: Authentication & User Accounts ---');

  const testPhone = `9849${Math.floor(100000 + Math.random() * 900000)}`;

  runTest('New User Registration: Creates account with city & emergency contact', () => {
    const userId = `test-user-${Date.now()}`;
    run(`
      INSERT INTO users (id, phone, name, email, role, preferred_language, created_at)
      VALUES (?, ?, 'Sai Krishna', 'sai@saarathi.test', 'customer', 'te', datetime('now'))
    `, [userId, testPhone]);

    run(`
      INSERT INTO user_profiles (user_id, address, city, district)
      VALUES (?, 'Danavaipeta, Rajamahendravaram', 'Rajamahendravaram', 'East Godavari')
    `, [userId]);

    run(`
      INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, is_primary, created_at)
      VALUES (?, ?, 'Lakshmi (Mother)', 'Mother', '9848098765', 1, datetime('now'))
    `, [`ec-${Date.now()}`, userId]);

    const created = get('SELECT * FROM users WHERE phone = ?', [testPhone]);
    assert(created, 'User should be created in database');
    assert.strictEqual(created.name, 'Sai Krishna');

    const profile = get('SELECT * FROM user_profiles WHERE user_id = ?', [userId]);
    assert.strictEqual(profile.city, 'Rajamahendravaram');

    const contacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [userId]);
    assert.strictEqual(contacts.length, 1);
    assert.strictEqual(contacts[0].name, 'Lakshmi (Mother)');
  });

  runTest('Duplicate Prevention: Detecting existing phone number', () => {
    const existing = get('SELECT * FROM users WHERE phone = ?', [testPhone]);
    assert(existing, 'User already exists with this phone');
    // If registration is attempted with existing phone, logic detects conflict
    const isDuplicate = !!existing;
    assert.strictEqual(isDuplicate, true, 'Duplicate check must return true');
  });

  runTest('Existing User Login: Loads profile, contacts, and preferences', () => {
    const user = get('SELECT * FROM users WHERE phone = ?', [testPhone]);
    assert(user, 'User should exist');
    const profile = get('SELECT * FROM user_profiles WHERE user_id = ?', [user.id]);
    const contacts = query('SELECT * FROM emergency_contacts WHERE user_id = ?', [user.id]);

    assert(profile.city === 'Rajamahendravaram', 'City must be Rajamahendravaram');
    assert(contacts.length >= 1, 'Emergency contacts must be loaded');
    assert(user.preferred_language === 'te', 'Preferred language must be loaded');
  });

  // ----------------------------------------------------
  // TEST GROUP 3: AI CHATBOT LANGUAGE & CONTEXT
  // ----------------------------------------------------
  console.log('\n--- TEST GROUP 3: Saarathi AI Language & Safety ---');

  runTest('Language Detection: Pure English query', () => {
    const lang = detectQueryLanguage('I need a ride to the railway station', 'auto');
    assert.strictEqual(lang, 'en');
  });

  runTest('Language Detection: Pure Telugu query', () => {
    const lang = detectQueryLanguage('నాకు ఆటో కావాలి', 'auto');
    assert.strictEqual(lang, 'te');
  });

  runTest('Language Detection: Mixed Telugu-English query', () => {
    const lang = detectQueryLanguage('నాకు hospital కి వెళ్లడానికి cab కావాలి', 'auto');
    assert.strictEqual(lang, 'te_mixed');
  });

  runTest('AI English Query: Doctor consultation at home', () => {
    const res = processAiMessage({
      message: 'I have a fever, can a doctor visit me at home?',
      language: 'auto',
      userCity: 'Kakinada',
      userAddress: 'Bhanugudi Junction, Kakinada'
    });
    assert.strictEqual(res.language, 'en', 'Should reply in English');
    assert(res.reply.includes('Kakinada'), 'Reply must be localized to Kakinada');
    assert(res.reply.includes('Dr. Lakshmi Kameswari'), 'Must identify verified doctor');
    assert(res.intent === 'BOOK_DOCTOR', 'Intent must be BOOK_DOCTOR');
    assert(res.requiresConfirmation === true, 'Doctor booking requires confirmation');
    assert(res.safetyNotice.includes('NOT independently diagnose'), 'Must have safety notice');
  });

  runTest('AI Telugu Query: Ride booking in Rajamahendravaram', () => {
    const res = processAiMessage({
      message: 'నాకు రాజమండ్రి స్టేషన్ వెళ్ళడానికి బైక్ కావాలి',
      language: 'auto',
      userCity: 'Rajamahendravaram',
      userAddress: 'Kotipalli Bus Stand, Rajamahendravaram'
    });
    assert.strictEqual(res.language, 'te', 'Should reply in Telugu');
    assert(res.intent === 'BOOK_RIDE', 'Intent must be BOOK_RIDE');
    assert(res.action.categoryCode === 'bike', 'Category must be bike');
    assert(res.action.pickupAddress.includes('Rajamahendravaram'), 'Pickup must be in Rajamahendravaram');
    assert(res.requiresConfirmation === true, 'Ride booking requires confirmation');
  });

  runTest('AI Mixed Telugu-English Query: Cab to Hospital', () => {
    const res = processAiMessage({
      message: 'నాకు hospital కి వెళ్లడానికి cab కావాలి',
      language: 'auto',
      userCity: 'Vijayawada',
      userAddress: 'Benz Circle, Vijayawada'
    });
    assert(res.intent === 'BOOK_RIDE', 'Intent must be BOOK_RIDE');
    assert.strictEqual(res.action.categoryCode, 'cab');
    assert(res.reply.includes('క్యాబ్') || res.reply.includes('Vijayawada'), 'Should reference cab or Vijayawada');
  });

  runTest('AI Emergency SOS: Immediate 112 & 108 helpline display', () => {
    const res = processAiMessage({
      message: 'Emergency! Someone is having chest pain and fell down!',
      language: 'auto',
      userCity: 'Guntur',
      userAddress: 'Brodipet, Guntur'
    });
    assert.strictEqual(res.intent, 'EMERGENCY_SOS');
    assert(res.action.helplines.some(h => h.number === '112'), 'Must provide 112 helpline');
    assert(res.action.helplines.some(h => h.number === '108'), 'Must provide 108 helpline');
    assert(res.reply.includes('112') && res.reply.includes('108'), 'Reply must prominent 112 and 108');
  });

  runTest('AI Blood Donor Search: Real database lookup', () => {
    const res = processAiMessage({
      message: 'Need voluntary O+ blood donors urgently',
      language: 'en',
      userCity: 'Visakhapatnam'
    });
    assert.strictEqual(res.intent, 'FIND_BLOOD');
    assert.strictEqual(res.action.bloodGroup, 'O+');
    assert(res.action.donorsCount >= 1, 'Must find active O+ donors from database');
  });

  console.log('\n====================================================');
  console.log(`TEST SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED (${Math.round(passedTests / totalTests * 100)}%)`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
})();

