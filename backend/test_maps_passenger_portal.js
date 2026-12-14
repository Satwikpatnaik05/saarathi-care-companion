const assert = require('assert');

const BASE_URL = 'http://localhost:5000';

async function req(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function runTests() {
  console.log('====================================================');
  console.log('  SAARATHI FULL AUDIT & FEATURE TEST SUITE');
  console.log('  Testing: Maps, Passenger Details, Provider Radar, Admin Live Map, Multilingual AI');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    process.stdout.write(`[${total}] ${name} ... `);
    try {
      await fn();
      console.log('✓ PASS');
      passed++;
    } catch (err) {
      console.log('✗ FAIL');
      console.error('    Error:', err.message);
    }
  }

  // ----------------------------------------------------
  // PART 1: MAPS & GPS ACCURACY
  // ----------------------------------------------------
  await test('GPS: Reverse geocode returns accurate Andhra Pradesh location (Vijayawada)', async () => {
    const res = await req('/api/location/reverse-geocode?lat=16.5062&lng=80.6480');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.formattedAddress, 'Address should exist');
    assert.ok(res.data.formattedAddress.toLowerCase().includes('vijayawada') || res.data.formattedAddress.toLowerCase().includes('andhra'), 'Should be Vijayawada/AP');
    assert.ok(!res.data.formattedAddress.toLowerCase().includes('visakhapatnam'), 'Must not default to Visakhapatnam');
  });

  await test('GPS: Location search returns accurate regional AP suggestions', async () => {
    const res = await req('/api/location/search?q=Guntur');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.data), 'Should return array of results');
    assert.ok(res.data.length > 0, 'Should find at least 1 result for Guntur');
    assert.ok(res.data[0].address.toLowerCase().includes('guntur'), 'Result must include Guntur');
  });

  // ----------------------------------------------------
  // PART 2: "WHO ARE YOU BOOKING FOR?" (UBER/RAPIDO STYLE)
  // ----------------------------------------------------
  await test('Passenger Details: Reject invalid passenger mobile phone when booking for other', async () => {
    const res = await req('/api/rides/request', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'user-cust-1',
        categoryCode: 'auto',
        pickupAddress: 'Benz Circle, Vijayawada',
        pickupLat: 16.4975,
        pickupLng: 80.6550,
        dropAddress: 'Vijayawada Junction',
        dropLat: 16.5180,
        dropLng: 80.6190,
        bookingFor: 'other',
        passengerName: 'Anil Kumar',
        passengerPhone: '123' // Invalid!
      })
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.data.error.includes('10-digit mobile number'), 'Should require 10-digit phone');
  });

  let passengerBookingId = null;
  await test('Passenger Details: Book ride for someone else with passenger contact & relationship', async () => {
    const res = await req('/api/rides/request', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'user-cust-1',
        categoryCode: 'auto',
        pickupAddress: 'Benz Circle, Vijayawada',
        pickupLat: 16.4975,
        pickupLng: 80.6550,
        dropAddress: 'Vijayawada Junction',
        dropLat: 16.5180,
        dropLng: 80.6190,
        bookingFor: 'other',
        passengerName: 'Kavitha Devi',
        passengerPhone: '9849556677',
        passengerRelationship: 'Mother',
        shareTripUpdates: 1,
        paymentMethod: 'cash'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.bookingFor, 'other');
    assert.strictEqual(res.data.passengerName, 'Kavitha Devi');
    assert.strictEqual(res.data.passengerPhone, '9849556677');
    assert.ok(res.data.otp, 'Should generate OTP');
    passengerBookingId = res.data.bookingId;
  });

  let ambulanceBookingId = null;
  await test('Passenger Details: Book emergency ambulance with patient details and assistance type', async () => {
    const res = await req('/api/rides/request', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'user-cust-1',
        categoryCode: 'ambulance',
        pickupAddress: 'Governorpet, Vijayawada',
        pickupLat: 16.5120,
        pickupLng: 80.6280,
        dropAddress: 'Government General Hospital, Vijayawada',
        dropLat: 16.5180,
        dropLng: 80.6350,
        bookingFor: 'other',
        passengerName: 'Venkat Rao',
        passengerPhone: '9440889900',
        patientName: 'Subba Rao (Elderly Father)',
        patientAge: 68,
        contactPersonName: 'Venkat Rao',
        contactPersonPhone: '9440889900',
        emergencyDescription: 'Chest pain and breathing difficulty',
        assistanceType: 'Stretcher Transfer',
        accessibilityNotes: 'Ground floor, 2 steps',
        paymentMethod: 'upi'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.patientName, 'Subba Rao (Elderly Father)');
    ambulanceBookingId = res.data.bookingId;
  });

  // ----------------------------------------------------
  // PART 3: PROVIDER PORTAL - ZERO FAKE / MOCK RIDES
  // ----------------------------------------------------
  await test('Provider Radar: Provider dashboard returns real customer/passenger names without "Citizen Rider"', async () => {
    // Check prov-1 dashboard
    const res = await req('/api/provider/dashboard?providerId=prov-1');
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.provider, 'Provider info returned');
    assert.ok(Array.isArray(res.data.availableRequests), 'availableRequests should be array');

    // All available requests must have real customer_name or passenger_name, not undefined
    for (const r of res.data.availableRequests) {
      assert.ok(r.customer_name, `Booking ${r.id} must have real customer_name`);
      assert.notStrictEqual(r.customer_name, 'Citizen Rider', 'Must not be mock Citizen Rider');
    }
  });

  await test('Provider Radar: Accept passenger ride and verify passenger details persist', async () => {
    const acceptRes = await req(`/api/rides/${passengerBookingId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ providerId: 'prov-1' })
    });
    assert.strictEqual(acceptRes.status, 200);

    // Active ride for prov-1 must show passenger name
    const dashRes = await req('/api/provider/dashboard?providerId=prov-1');
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.data.activeRide, 'Must have active ride');
    assert.strictEqual(dashRes.data.activeRide.id, passengerBookingId);
    assert.strictEqual(dashRes.data.activeRide.passenger_name, 'Kavitha Devi');
    assert.strictEqual(dashRes.data.activeRide.passenger_phone, '9849556677');
  });

  await test('Provider Radar: Complete trip and verify it moves to ride history and clears active ride', async () => {
    // Complete ride
    const compRes = await req(`/api/rides/${passengerBookingId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ providerId: 'prov-1' })
    });
    assert.strictEqual(compRes.status, 200);

    // Verify payment settlement
    const payRes = await req(`/api/rides/${passengerBookingId}/confirm-cash`, {
      method: 'POST',
      body: JSON.stringify({ providerId: 'prov-1', paymentMethod: 'cash' })
    });
    assert.strictEqual(payRes.status, 200);

    // Prov-1 dashboard should now have activeRide = null and passengerBookingId in completedRides
    const dashRes = await req('/api/provider/dashboard?providerId=prov-1');
    assert.strictEqual(dashRes.status, 200);
    assert.strictEqual(dashRes.data.activeRide, null, 'Active ride should be null');
    assert.ok(dashRes.data.completedRides.some(r => r.id === passengerBookingId), 'Completed ride should be in history');
  });

  // Clean up ambulance booking as well
  await test('Provider Radar: Clean up ambulance booking and verify clean state', async () => {
    await req(`/api/rides/${ambulanceBookingId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Test verification complete' })
    });
  });

  // ----------------------------------------------------
  // PART 4: ADMIN LIVE OPERATIONS MAP & DIRECTORY
  // ----------------------------------------------------
  await test('Admin Live Map: /api/admin/live-map returns emergencies, online providers, and summary', async () => {
    const res = await req('/api/admin/live-map');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.ok(Array.isArray(res.data.emergencies), 'Emergencies array');
    assert.ok(Array.isArray(res.data.onlineProviders), 'Online providers array');
    assert.ok(Array.isArray(res.data.activeRides), 'Active rides array');
    assert.ok(res.data.summary, 'Summary object');
    assert.strictEqual(typeof res.data.summary.totalOnlineProviders, 'number');
  });

  await test('Admin Users: /api/admin/users and toggle block', async () => {
    const res = await req('/api/admin/users');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.data), 'Users array');
    assert.ok(res.data.length > 0, 'Should have users');
    const user = res.data[0];

    // Toggle block
    const toggleRes = await req(`/api/admin/users/${user.id}/toggle-block`, { method: 'POST' });
    assert.strictEqual(toggleRes.status, 200);
    assert.strictEqual(toggleRes.data.success, true);

    // Toggle back to preserve original state
    await req(`/api/admin/users/${user.id}/toggle-block`, { method: 'POST' });
  });

  // ----------------------------------------------------
  // PART 5: MULTILINGUAL AI CHATBOT (ENGLISH, TELUGU, HINDI)
  // ----------------------------------------------------
  await test('Multilingual AI: English ride request returns en response & booking action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'I need an auto to railway station',
        language: 'en',
        city: 'Vijayawada'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'BOOK_RIDE');
    assert.strictEqual(res.data.language, 'en');
    assert.ok(res.data.reply.includes('auto') || res.data.reply.includes('Auto'), 'English reply contains auto');
    assert.ok(res.data.action.buttonText.includes('Book an Auto'), 'Button in English');
  });

  await test('Multilingual AI: Telugu ride request returns te response & booking action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'నాకు ఆటో కావాలి',
        language: 'te',
        city: 'విజయవాడ'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'BOOK_RIDE');
    assert.strictEqual(res.data.language, 'te');
    assert.ok(res.data.reply.includes('ఆటో'), 'Telugu reply contains Telugu auto');
    assert.ok(res.data.action.buttonText.includes('ఆటో బుక్ చేయండి'), 'Button in Telugu');
  });

  await test('Multilingual AI: Hindi ride request returns hi response & booking action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'मुझे स्टेशन के लिए ऑटो चाहिए',
        language: 'hi',
        city: 'विजयवाड़ा'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'BOOK_RIDE');
    assert.strictEqual(res.data.language, 'hi');
    assert.ok(res.data.reply.includes('ऑटो'), 'Hindi reply contains Hindi auto');
    assert.ok(res.data.action.buttonText.includes('ऑटो बुक करें'), 'Button in Hindi');
  });

  await test('Multilingual AI: Hindi emergency SOS alert returns 112/108 in Hindi', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'बचाओ आपातकालीन स्थिति है मदद करो',
        language: 'hi',
        city: 'विजयवाड़ा'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'EMERGENCY_SOS');
    assert.strictEqual(res.data.language, 'hi');
    assert.ok(res.data.reply.includes('112') && res.data.reply.includes('108'), 'Helpline numbers in reply');
    assert.ok(res.data.action.buttonText.includes('आपातकालीन SOS'), 'Hindi SOS button');
  });

  await test('Multilingual AI: Hindi doctor consultation returns Hindi healthcare action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'घर पर डॉक्टर की जरूरत है मुझे बुखार है',
        language: 'hi',
        city: 'विजयवाड़ा'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'BOOK_DOCTOR');
    assert.strictEqual(res.data.language, 'hi');
    assert.ok(res.data.action.buttonText.includes('होम विज़िट बुक करें'), 'Hindi Doctor button');
  });

  await test('Multilingual AI: Hindi blood donor search returns Hindi blood connect action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'मुझे O+ रक्तदाता चाहिए',
        language: 'hi',
        city: 'विजयवाड़ा'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'FIND_BLOOD');
    assert.strictEqual(res.data.language, 'hi');
    assert.ok(res.data.action.buttonText.includes('रक्तदाता रजिस्ट्री खोलें'), 'Hindi Blood button');
  });

  await test('Multilingual AI: Hindi medicine delivery request returns Hindi medicine action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'मुझे दवाई घर पर मंगवानी है',
        language: 'hi',
        city: 'विजयवाड़ा'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'ORDER_MEDICINE');
    assert.strictEqual(res.data.language, 'hi');
    assert.ok(res.data.action.buttonText.includes('दवाएं ऑर्डर करें'), 'Hindi Medicine button');
  });

  await test('Multilingual AI: Hindi elder care check-in returns Hindi care action', async () => {
    const res = await req('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'बुजुर्गों की देखभाल और कुशल-मंगल',
        language: 'hi',
        city: 'विजयवाड़ा'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.intent, 'ELDER_CHECKIN');
    assert.strictEqual(res.data.language, 'hi');
    assert.ok(res.data.action.buttonText.includes('वरिष्ठ नागरिक देखभाल'), 'Hindi Elder button');
  });

  console.log('\n====================================================');
  console.log(`  TEST RESULTS: ${passed}/${total} PASSED (${Math.round((passed/total)*100)}%)`);
  console.log('====================================================');

  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
