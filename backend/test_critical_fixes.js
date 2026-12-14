// Comprehensive Integration Test Suite for Critical Saarathi Fixes
// Tests AI Action Navigation, Location Autocomplete, Patient Data Isolation, 
// Family Circle Isolation, Multi-Senior Profiles, and Regional Andhra Pradesh Support.

const http = require('http');

const API_BASE = 'http://localhost:5000';

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API_BASE);
    const reqOptions = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, data: json });
        } catch (e) {
          resolve({ status: res.statusCode, data, raw: true });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('   RUNNING SAARATHI CRITICAL VERIFICATION TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${testName} ${details ? '- ' + details : ''}`);
      failed++;
    }
  }

  // -------------------------------------------------------------------------
  // TEST SUITE A: SAARATHI AI ACTION-ENABLED NAVIGATION & PREFILL PAYLOADS
  // -------------------------------------------------------------------------
  console.log('\n--- TEST A: SAARATHI AI ACTION NAVIGATION & PREFILL ---');

  const aiQueries = [
    {
      query: 'I want to book a bike to Railway Station',
      expectedDest: 'ride',
      expectedVehicle: 'bike',
      label: 'Bike Taxi'
    },
    {
      query: 'I need an auto to RTC Complex',
      expectedDest: 'ride',
      expectedVehicle: 'auto',
      label: 'Auto Rickshaw'
    },
    {
      query: 'Book a comfortable cab for 4 people to airport',
      expectedDest: 'ride',
      expectedVehicle: 'cab',
      label: 'Comfort Cab'
    },
    {
      query: 'Need an ambulance urgently for patient',
      expectedDest: 'ride',
      expectedVehicle: 'ambulance',
      label: 'Ambulance Support'
    },
    {
      query: 'I need a doctor home consultation for fever and cough',
      expectedDest: 'health',
      expectedCategory: 'doctor',
      label: 'Doctor Home Visit'
    },
    {
      query: 'Need a registered nurse for wound dressing and injection',
      expectedDest: 'health',
      expectedCategory: 'nurse',
      label: 'Nurse Home Care'
    },
    {
      query: 'Emergency SOS! Need immediate help',
      expectedDest: 'sos',
      label: 'Emergency SOS'
    },
    {
      query: 'I need O positive blood donors urgently',
      expectedDest: 'blood',
      expectedBloodGroup: 'O+',
      label: 'Blood Connect'
    },
    {
      query: 'Please deliver prescription paracetamol tablets and syrup',
      expectedDest: 'medicine',
      label: 'Medicine Delivery'
    },
    {
      query: 'Need a verified community volunteer helper for hospital accompaniment',
      expectedDest: 'help',
      label: 'Local Volunteer Helper'
    },
    {
      query: 'Elderly father wellness check-in',
      expectedDest: 'care',
      label: 'Elder Guardian Care'
    }
  ];

  for (const t of aiQueries) {
    const res = await request('POST', '/api/ai/chat', {
      message: t.query,
      language: 'en',
      userCity: 'Rajamahendravaram',
      userAddress: 'Danavaipeta, Rajamahendravaram, Andhra Pradesh',
      userLat: 16.9891,
      userLng: 81.7840
    });

    assert(res.status === 200, `AI query (${t.label}) responded 200`);
    assert(res.data.action && res.data.action.destinationModal === t.expectedDest,
      `AI returns action.destinationModal = "${t.expectedDest}" for ${t.label}`,
      `Got: ${res.data.action?.destinationModal}`
    );
    assert(res.data.requiresConfirmation === true,
      `AI enforces explicit confirmation before booking for ${t.label}`
    );

    if (t.expectedVehicle) {
      const v = res.data.action.categoryCode || res.data.action.serviceCategory || res.data.action.prefill?.vehicle;
      assert(v === t.expectedVehicle, `AI prefilled vehicle="${t.expectedVehicle}" for ${t.label}`, `Got: ${v}`);
    }
    if (t.expectedCategory) {
      assert(res.data.action.serviceCategory === t.expectedCategory, `AI category="${t.expectedCategory}" for ${t.label}`);
    }
    if (t.expectedBloodGroup) {
      assert(res.data.action.bloodGroup === t.expectedBloodGroup, `AI blood group="${t.expectedBloodGroup}" for ${t.label}`);
    }
  }

  // -------------------------------------------------------------------------
  // TEST SUITE B: AUTOCOMPLETE LOCATION SEARCH & REGIONAL AP BIASING
  // -------------------------------------------------------------------------
  console.log('\n--- TEST B: LOCATION SEARCH & PROXIMITY BIASING ---');

  // Search in Rajamahendravaram
  const searchRjy = await request('GET', '/api/location/search?q=station&city=Rajamahendravaram&lat=16.9891&lng=81.7840');
  assert(searchRjy.status === 200, 'Search in Rajamahendravaram returns 200');
  assert(Array.isArray(searchRjy.data) && searchRjy.data.length > 0, 'Found results for "station" in Rajamahendravaram');
  assert(searchRjy.data[0].distanceKm !== undefined, 'Search results include distanceKm badge');
  const firstRjy = searchRjy.data[0];
  assert(firstRjy.formattedAddress.includes('Rajamahendravaram') || firstRjy.formattedAddress.includes('Rajahmundry'),
    'Rajamahendravaram location ranked first with location bias',
    `First was: ${firstRjy.formattedAddress}`
  );

  // Search in Kakinada
  const searchKak = await request('GET', '/api/location/search?q=ggh&city=Kakinada&lat=16.9890&lng=82.2475');
  assert(searchKak.status === 200, 'Search in Kakinada returns 200');
  assert(searchKak.data.length > 0, 'Found results for "ggh" in Kakinada');
  assert(searchKak.data[0].formattedAddress.includes('Kakinada'),
    'Kakinada GGH ranked top when searching from Kakinada',
    `First was: ${searchKak.data[0].formattedAddress}`
  );

  // Reverse geocode
  const revGeo = await request('GET', '/api/location/reverse-geocode?lat=16.5062&lng=80.6480');
  assert(revGeo.status === 200, 'Reverse geocode Vijayawada returns 200');
  assert(revGeo.data.city === 'Vijayawada', 'Reverse geocode correctly identified Vijayawada', `Got: ${revGeo.data.city}`);

  // -------------------------------------------------------------------------
  // TEST SUITE C: USER ISOLATION & PATIENT MEDICAL DATA PRIVACY
  // -------------------------------------------------------------------------
  console.log('\n--- TEST C: PATIENT MEDICAL DATA PRIVACY & ISOLATION ---');

  const ts = Date.now().toString().slice(-6);
  const phoneA = `9849${ts}1`;
  const phoneB = `9849${ts}2`;

  // Register User A
  const regA = await request('POST', '/api/auth/register', {
    name: 'Sita Ramanjaneyulu',
    phone: phoneA,
    password: 'Password@123',
    city: 'Rajamahendravaram',
    address: 'Main Road, Danavaipeta, Rajamahendravaram',
    preferred_language: 'te'
  });
  assert((regA.status === 200 || regA.status === 201) && regA.data.token, 'Registered User A successfully');
  const tokenA = regA.data.token;
  const userA = regA.data.user;

  // Register User B
  const regB = await request('POST', '/api/auth/register', {
    name: 'Venkata Satyanarayana',
    phone: phoneB,
    password: 'Password@123',
    city: 'Kakinada',
    address: 'Bhanugudi Junction, Kakinada',
    preferred_language: 'en'
  });
  assert((regB.status === 200 || regB.status === 201) && regB.data.token, 'Registered User B successfully');
  const tokenB = regB.data.token;
  const userB = regB.data.user;

  // User A gets patient profile (initial)
  const getProfAInitial = await request('GET', '/api/patient/profile', null, { Authorization: `Bearer ${tokenA}` });
  assert(getProfAInitial.status === 200, 'User A retrieves initial patient profile');
  assert(getProfAInitial.data.name === 'Sita Ramanjaneyulu', 'Initial profile matches User A name');

  // User A updates medical details
  const updateProfA = await request('PUT', '/api/patient/profile', {
    name: 'Sita Ramanjaneyulu',
    dob: '1988-06-15',
    gender: 'Female',
    blood_group: 'B+',
    allergies: 'Penicillin, Sulfa drugs',
    medical_conditions: 'Type 2 Diabetes, Mild Hypertension',
    regular_medications: 'Metformin 500mg OD, Telmisartan 40mg',
    address: 'Danavaipeta, Rajamahendravaram',
    city: 'Rajamahendravaram',
    district: 'East Godavari'
  }, { Authorization: `Bearer ${tokenA}` });
  assert(updateProfA.status === 200, 'User A updated patient profile successfully');

  // User B queries their patient profile -> MUST NOT HAVE USER A'S DATA
  const getProfB = await request('GET', '/api/patient/profile', null, { Authorization: `Bearer ${tokenB}` });
  assert(getProfB.status === 200, 'User B retrieves their own patient profile');
  assert(getProfB.data.name === 'Venkata Satyanarayana', 'User B profile has User B name');
  assert(getProfB.data.blood_group !== 'B+' || getProfB.data.allergies !== 'Penicillin, Sulfa drugs',
    'User B CANNOT see User A medical data (Strict Isolation verified)'
  );
  assert(!getProfB.data.allergies, 'User B allergies field is empty / not inherited from User A');

  // Verify User A medical data persisted intact
  const verifyProfA = await request('GET', '/api/patient/profile', null, { Authorization: `Bearer ${tokenA}` });
  assert(verifyProfA.data.allergies === 'Penicillin, Sulfa drugs', 'User A allergies persisted correctly');
  assert(verifyProfA.data.blood_group === 'B+', 'User A blood group B+ persisted correctly');

  // -------------------------------------------------------------------------
  // TEST SUITE D: FAMILY CIRCLE ISOLATION (NO DEFAULT ANAND FAMILY)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST D: FAMILY CIRCLE ISOLATION ---');

  // User B (brand new) checks family circle -> must be empty!
  const famBInitial = await request('GET', '/api/family-circle', null, { Authorization: `Bearer ${tokenB}` });
  assert(famBInitial.status === 200, 'User B retrieves family circle');
  assert(Array.isArray(famBInitial.data) && famBInitial.data.length === 0,
    'Brand new User B sees 0 family members (Empty list verified, No Anand family leakage)'
  );

  // User A adds a family member
  const addFamA = await request('POST', '/api/family-circle', {
    name: 'Suresh Ramanjaneyulu',
    phone: '9849112233',
    relationship: 'Brother',
    locationSharingConsent: true
  }, { Authorization: `Bearer ${tokenA}` });
  assert(addFamA.status === 200 && addFamA.data.member, 'User A added family member Suresh');

  // User B checks family circle again -> MUST STILL BE 0!
  const famBAfterA = await request('GET', '/api/family-circle', null, { Authorization: `Bearer ${tokenB}` });
  assert(famBAfterA.data.length === 0, 'User B still has 0 family members after User A added a member');

  // User A checks family circle -> must have 1
  const famAList = await request('GET', '/api/family-circle', null, { Authorization: `Bearer ${tokenA}` });
  assert(famAList.data.length === 1 && (famAList.data[0].member_name === 'Suresh Ramanjaneyulu' || famAList.data[0].name === 'Suresh Ramanjaneyulu'),
    'User A has exactly 1 family member (Suresh Ramanjaneyulu)'
  );

  // -------------------------------------------------------------------------
  // TEST SUITE E: MULTI-SENIOR CITIZEN PROFILES & WELLNESS CHECK-INS
  // -------------------------------------------------------------------------
  console.log('\n--- TEST E: MULTI-SENIOR PROFILES & WELLNESS CHECK-INS ---');

  // User B checks senior list -> must be empty
  const seniorsBInitial = await request('GET', '/api/care/seniors', null, { Authorization: `Bearer ${tokenB}` });
  assert(seniorsBInitial.status === 200, 'User B retrieves senior list');
  assert(Array.isArray(seniorsBInitial.data) && seniorsBInitial.data.length === 0,
    'Brand new User B sees 0 seniors (Empty list verified, No Subba Rao default leakage)'
  );

  // User A adds Senior 1 (Father)
  const addSenior1 = await request('POST', '/api/care/seniors', {
    seniorName: 'Narayana Murthy',
    relationship: 'Father',
    age: 74,
    gender: 'Male',
    contactPhone: '9440123456',
    address: 'Danavaipeta, Rajamahendravaram',
    mobilityLevel: 'assisted',
    medicalConditions: 'Parkinsons, Hypertension',
    assignedCaregiver: 'Sita Ramanjaneyulu',
    wellnessPreferences: 'Morning 8:00 AM, Evening 6:00 PM'
  }, { Authorization: `Bearer ${tokenA}` });
  assert((addSenior1.status === 200 || addSenior1.status === 201) && addSenior1.data.senior, 'User A registered Senior 1 (Narayana Murthy, Father)');
  const senior1Id = addSenior1.data.senior?.id || addSenior1.data.id;

  // User A adds Senior 2 (Mother) - Verifying multi-senior support for same user!
  const addSenior2 = await request('POST', '/api/care/seniors', {
    seniorName: 'Lakshmi Devi',
    relationship: 'Mother',
    age: 70,
    gender: 'Female',
    contactPhone: '9440654321',
    address: 'Danavaipeta, Rajamahendravaram',
    mobilityLevel: 'independent',
    medicalConditions: 'Mild Osteoarthritis',
    assignedCaregiver: 'Sita Ramanjaneyulu',
    wellnessPreferences: 'Morning 9:00 AM'
  }, { Authorization: `Bearer ${tokenA}` });
  assert((addSenior2.status === 200 || addSenior2.status === 201) && addSenior2.data.senior, 'User A registered Senior 2 (Lakshmi Devi, Mother) under same account');
  const senior2Id = addSenior2.data.senior?.id || addSenior2.data.id;

  // User A lists seniors -> must see 2
  const seniorsAList = await request('GET', '/api/care/seniors', null, { Authorization: `Bearer ${tokenA}` });
  assert(seniorsAList.data.length === 2, 'User A successfully manages multiple senior profiles (Count: 2)');

  // Daily check-in for Senior 1
  const checkinSenior1 = await request('POST', '/api/care/checkin', {
    status: 'good',
    seniorId: senior1Id
  }, { Authorization: `Bearer ${tokenA}` });
  assert(checkinSenior1.status === 200, 'Recorded wellness check-in for Senior 1');
  assert(checkinSenior1.data.seniorName === 'Narayana Murthy', 'Check-in response references correct Senior 1 name');

  // User B still has 0 seniors
  const seniorsBCheck = await request('GET', '/api/care/seniors', null, { Authorization: `Bearer ${tokenB}` });
  assert(seniorsBCheck.data.length === 0, 'User B has 0 seniors (Isolation between accounts verified)');

  // -------------------------------------------------------------------------
  // TEST SUITE F: NON-VIZAG LOCATION ACROSS SERVICES (RAJAHMUNDRY & KAKINADA)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST F: REGIONAL SERVICES BOOKING (RAJAHMUNDRY & KAKINADA) ---');

  // Book a ride with Rajamahendravaram coordinates
  const rideRes = await request('POST', '/api/rides/request', {
    categoryCode: 'auto',
    pickupAddress: 'Danavaipeta, Rajamahendravaram',
    pickupLat: 16.9891,
    pickupLng: 81.7840,
    dropAddress: 'Kotipalli Bus Stand, Rajamahendravaram',
    dropLat: 16.9940,
    dropLng: 81.7760
  }, { Authorization: `Bearer ${tokenA}` });
  assert(rideRes.status === 200, 'Requested auto ride in Rajamahendravaram');
  assert(rideRes.data.distanceKm > 0, 'Distance calculated dynamically for Rajamahendravaram trip');
  assert(rideRes.data.estimatedFare > 0, 'Fare estimated correctly without Vizag fallback');

  // Book doctor visit with Kakinada address
  const docRes = await request('POST', '/api/health/book', {
    category: 'doctor',
    providerId: 'prov-3',
    patientName: 'Venkata Satyanarayana',
    patientAge: 42,
    symptoms: 'Seasonal allergic rhinitis and mild bronchial wheezing',
    address: 'Bhanugudi Junction, Kakinada, Andhra Pradesh',
    scheduledTime: 'Today 5:00 PM'
  }, { Authorization: `Bearer ${tokenB}` });
  assert(docRes.status === 200, 'Booked doctor consultation in Kakinada successfully');

  // -------------------------------------------------------------------------
  // FINAL RESULTS SUMMARY
  // -------------------------------------------------------------------------
  console.log('\n====================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('====================================================\n');

  if (failed === 0) {
    console.log('🎉 ALL CRITICAL FUNCTIONALITY & INTEGRATION TESTS PASSED!');
    process.exit(0);
  } else {
    console.error(`❌ ${failed} TESTS FAILED! Inspect errors above.`);
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
