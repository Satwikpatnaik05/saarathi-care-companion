/**
 * SAARATHI - AMBULANCE BOOKING LIFECYCLE, ACCOUNT SWITCHING & PROVIDER PORTAL DATA
 * Automated Test Suite for 10 Key Scenarios:
 * 
 * Scenario 1: Ravi Verma books an ambulance, completes trip, pays successfully via UPI/cash, submits feedback.
 * Scenario 2: Books a second ambulance consecutively without logging out; form fields and previous ride states cleared.
 * Scenario 3: First ride appears only in history, second ride appears in active rides.
 * Scenario 4: User 1 logs out, User 2 logs in; User 2 dashboard contains only their own data.
 * Scenario 5: Switch between two saved accounts; verify no data leaks between them.
 * Scenario 6: Newly registered provider with no bookings; verify empty requests, 0 trips, and 0 earnings (no mock data).
 * Scenario 7: Create real ambulance request; verify only ambulance providers receive it, while bike providers do not.
 * Scenario 8: Two providers attempt to accept the same request; verify only one succeeds (200) and second gets 409 Conflict.
 * Scenario 9: Complete a ride; verify it disappears from active rides and appears in history.
 * Scenario 10: Refresh application; verify ride statuses remain correct and old completed rides are never restored to active.
 */

const assert = require('assert');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const dbPath = path.join(__dirname, 'saarathi.db');
const db = new DatabaseSync(dbPath);

const BASE_URL = 'http://localhost:5000';

async function postJson(endpoint, data, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data)
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data: json };
}

async function getJson(endpoint, token = null) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'GET',
    headers
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data: json };
}

let testPassed = 0;
let testFailed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name}`);
    testPassed++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}:`, err.message);
    testFailed++;
  }
}

async function main() {
  console.log('\n============================================================');
  console.log('  SAARATHI - AMBULANCE, MULTI-ACCOUNT & PROVIDER PORTAL TEST');
  console.log('============================================================\n');

  const timestamp = Date.now();
  let user1Token = null;
  let user1Id = null;
  let user2Token = null;
  let user2Id = null;
  let ambProviderToken = null;
  let ambProviderId = null;
  let bikeProviderToken = null;
  let bikeProviderId = null;
  let ambProvider2Token = null;
  let ambProvider2Id = null;
  let firstRideId = null;
  let firstRideOtp = null;
  let secondRideId = null;

  // SETUP: Create User 1 (Ravi Verma)
  const phone1 = `9100${String(timestamp).slice(-6)}`;
  const reg1 = await postJson('/api/auth/register', {
    name: 'Ravi Verma',
    phone: phone1,
    role: 'customer'
  });
  assert(reg1.ok, 'Failed to register User 1 (Ravi Verma)');
  user1Token = reg1.data.token;
  user1Id = reg1.data.user.id;

  // SETUP: Create User 2 (Anand Kumar)
  const phone2 = `9200${String(timestamp).slice(-6)}`;
  const reg2 = await postJson('/api/auth/register', {
    name: 'Anand Kumar',
    phone: phone2,
    role: 'customer'
  });
  assert(reg2.ok, 'Failed to register User 2 (Anand Kumar)');
  user2Token = reg2.data.token;
  user2Id = reg2.data.user.id;

  // SETUP: Create Ambulance Provider 1
  const ambPhone1 = `9300${String(timestamp).slice(-6)}`;
  const ambReg1 = await postJson('/api/provider/auth/register', {
    fullName: 'Dr. Ramesh EMS',
    phone: ambPhone1,
    categoryCode: 'ambulance',
    serviceModule: 'MOVE',
    vehicleNumber: 'AP 16 AMB 108',
    licenseNumber: 'DL-AP-AMB-01'
  });
  assert(ambReg1.ok, `Failed to register Ambulance Provider 1: ${JSON.stringify(ambReg1.data)}`);
  ambProviderToken = ambReg1.data.token;
  ambProviderId = ambReg1.data.provider.id;
  // Mark verified in DB and go online
  db.prepare(`UPDATE providers SET verification_status = 'verified' WHERE id = ?`).run(ambProviderId);
  await postJson('/api/provider/toggle-online', { providerId: ambProviderId, isOnline: true }, ambProviderToken);

  // SETUP: Create Bike Provider
  const bikePhone = `9400${String(timestamp).slice(-6)}`;
  const bikeReg = await postJson('/api/provider/auth/register', {
    fullName: 'Suresh Bike Rider',
    phone: bikePhone,
    categoryCode: 'bike',
    serviceModule: 'MOVE',
    vehicleNumber: 'AP 16 BK 9999',
    licenseNumber: 'DL-AP-BK-02'
  });
  assert(bikeReg.ok, `Failed to register Bike Provider: ${JSON.stringify(bikeReg.data)}`);
  bikeProviderToken = bikeReg.data.token;
  bikeProviderId = bikeReg.data.provider.id;
  db.prepare(`UPDATE providers SET verification_status = 'verified' WHERE id = ?`).run(bikeProviderId);
  await postJson('/api/provider/toggle-online', { providerId: bikeProviderId, isOnline: true }, bikeProviderToken);

  // SETUP: Create Ambulance Provider 2 (for concurrency test)
  const ambPhone2 = `9500${String(timestamp).slice(-6)}`;
  const ambReg2 = await postJson('/api/provider/auth/register', {
    fullName: 'Apollo EMS Driver',
    phone: ambPhone2,
    categoryCode: 'ambulance',
    serviceModule: 'MOVE',
    vehicleNumber: 'AP 16 AMB 555',
    licenseNumber: 'DL-AP-AMB-03'
  });
  assert(ambReg2.ok, `Failed to register Ambulance Provider 2: ${JSON.stringify(ambReg2.data)}`);
  ambProvider2Token = ambReg2.data.token;
  ambProvider2Id = ambReg2.data.provider.id;
  db.prepare(`UPDATE providers SET verification_status = 'verified' WHERE id = ?`).run(ambProvider2Id);
  await postJson('/api/provider/toggle-online', { providerId: ambProvider2Id, isOnline: true }, ambProvider2Token);

  // -------------------------------------------------------------
  // SCENARIO 1: Ravi Verma books an ambulance, completes trip, pays, submits feedback
  // -------------------------------------------------------------
  await runTest('Scenario 1: Ravi Verma books ambulance, completes trip, pays UPI, submits feedback', async () => {
    // 1. Request ambulance
    const bookRes = await postJson('/api/rides/request', {
      serviceType: 'ambulance',
      categoryCode: 'ambulance',
      pickupAddress: 'MG Road, Vijayawada, Andhra Pradesh',
      pickupLat: 16.5062,
      pickupLng: 80.6480,
      dropAddress: 'GGH Hospital, Vijayawada, Andhra Pradesh',
      dropLat: 16.5162,
      dropLng: 80.6580,
      estimatedFare: 450,
      patientName: 'K. Satish',
      patientCondition: 'Oxygen Support Required'
    }, user1Token);

    assert.strictEqual(bookRes.status, 200, `Expected 200 OK, got ${bookRes.status}`);
    assert(bookRes.data.bookingId, 'Missing bookingId');
    firstRideId = bookRes.data.bookingId;
    firstRideOtp = bookRes.data.otp;
    assert(firstRideOtp, 'Missing OTP for ambulance booking');

    // 2. Ambulance Provider 1 accepts
    const acceptRes = await postJson('/api/provider/rides/accept', {
      bookingId: firstRideId
    }, ambProviderToken);
    assert.strictEqual(acceptRes.status, 200, 'Provider failed to accept ride');

    // 3. Provider marks arrived
    const arrivedRes = await postJson('/api/rides/arrived', {
      bookingId: firstRideId
    }, ambProviderToken);
    assert.strictEqual(arrivedRes.status, 200, 'Provider failed to mark arrived');

    // 4. Verify OTP and start trip
    const startRes = await postJson('/api/rides/verify-otp', {
      bookingId: firstRideId,
      otp: firstRideOtp
    }, ambProviderToken);
    assert.strictEqual(startRes.status, 200, 'OTP verification failed');

    // 5. Complete ride
    const completeRes = await postJson('/api/rides/complete', {
      bookingId: firstRideId,
      paymentMethod: 'upi',
      amount: 450
    }, ambProviderToken);
    assert.strictEqual(completeRes.status, 200, 'Provider failed to complete ride');

    // 6. Customer pays via UPI
    const orderRes = await postJson('/api/payments/create-order', {
      bookingId: firstRideId,
      method: 'upi',
      amount: 450
    }, user1Token);
    assert.strictEqual(orderRes.status, 200, 'Failed to create payment order');

    const verifyPay = await postJson('/api/payments/verify', {
      bookingId: firstRideId,
      orderId: orderRes.data.orderId,
      paymentId: `pay_amb_${Date.now()}`,
      signature: 'valid_mock_signature'
    }, user1Token);
    assert.strictEqual(verifyPay.status, 200, 'Payment verification failed');
    assert.strictEqual(verifyPay.data.paymentStatus, 'paid');

    // 7. Customer submits feedback
    const ratingRes = await postJson('/api/ratings', {
      bookingId: firstRideId,
      rating: 5,
      comment: 'Excellent prompt ambulance response and life support.'
    }, user1Token);
    assert.strictEqual(ratingRes.status, 200, 'Feedback submission failed');
  });

  // -------------------------------------------------------------
  // SCENARIO 2: Consecutive Ambulance Booking without logout
  // -------------------------------------------------------------
  await runTest('Scenario 2: Consecutive ambulance booking without logout with duplicate tap prevention', async () => {
    // A rapid duplicate submission of the identical booking within 3 seconds should be rejected
    const dupRes = await postJson('/api/rides/request', {
      serviceType: 'ambulance',
      categoryCode: 'ambulance',
      pickupAddress: 'MG Road, Vijayawada, Andhra Pradesh',
      pickupLat: 16.5062,
      pickupLng: 80.6480,
      dropAddress: 'GGH Hospital, Vijayawada, Andhra Pradesh',
      dropLat: 16.5162,
      dropLng: 80.6580,
      estimatedFare: 450
    }, user1Token);
    // Rapid duplicate should be blocked with 429
    assert.strictEqual(dupRes.status, 429, 'Expected rapid duplicate prevention 429');

    // Legitimate second consecutive ambulance booking with fresh patient & destination
    const secondBook = await postJson('/api/rides/request', {
      serviceType: 'ambulance',
      categoryCode: 'ambulance',
      pickupAddress: 'Benz Circle, Vijayawada, Andhra Pradesh',
      pickupLat: 16.5000,
      pickupLng: 80.6500,
      dropAddress: 'Manipal Hospital, Tadepalle, Andhra Pradesh',
      dropLat: 16.4800,
      dropLng: 80.6100,
      estimatedFare: 650,
      patientName: 'Mrs. Lakshmi',
      patientCondition: 'Stretcher / ICU transfer'
    }, user1Token);

    assert.strictEqual(secondBook.status, 200, `Consecutive booking failed with ${secondBook.status}`);
    secondRideId = secondBook.data.bookingId;
    assert.notStrictEqual(secondRideId, firstRideId, 'Second ride must have unique ID');
    assert.notStrictEqual(secondBook.data.otp, firstRideOtp, 'Second ride must have fresh unique OTP');
  });

  // -------------------------------------------------------------
  // SCENARIO 3: First ride in history, second ride in active rides
  // -------------------------------------------------------------
  await runTest('Scenario 3: First ride appears only in history, second ride appears in active rides', async () => {
    // 1. Check active ride for User 1
    const activeRes = await getJson('/api/rides/active', user1Token);
    assert.strictEqual(activeRes.status, 200);
    assert(activeRes.data.active, 'Expected active ride for User 1');
    assert.strictEqual(activeRes.data.booking.id, secondRideId, 'Active ride must be the second ride');
    assert.notStrictEqual(activeRes.data.booking.id, firstRideId, 'Completed first ride must NOT appear in active rides');

    // 2. Check ride history for User 1
    const historyRes = await getJson('/api/rides/history', user1Token);
    assert.strictEqual(historyRes.status, 200);
    const historyList = historyRes.data.history || historyRes.data;
    assert(Array.isArray(historyList), 'Expected history array');
    const hasFirst = historyList.some(r => r.id === firstRideId);
    assert(hasFirst, 'Completed first ride must appear in ride history');
  });

  // -------------------------------------------------------------
  // SCENARIO 4: User 1 logs out, User 2 logs in -> clean dashboard isolation
  // -------------------------------------------------------------
  await runTest('Scenario 4: User 2 logs in and receives completely isolated dashboard data', async () => {
    // User 2 queries active ride
    const u2Active = await getJson('/api/rides/active', user2Token);
    assert.strictEqual(u2Active.status, 200);
    assert.strictEqual(u2Active.data.active, false, 'User 2 must NOT inherit User 1 active ride');
    assert.strictEqual(u2Active.data.booking, null, 'User 2 booking must be null');

    // User 2 queries history
    const u2History = await getJson('/api/rides/history', user2Token);
    assert.strictEqual(u2History.status, 200);
    const u2List = u2History.data.history || u2History.data;
    assert(Array.isArray(u2List) && u2List.length === 0, 'User 2 must have empty history, no data leaks');
  });

  // -------------------------------------------------------------
  // SCENARIO 5: Multi-account switching data isolation
  // -------------------------------------------------------------
  await runTest('Scenario 5: Multi-account switching maintains full isolation between saved accounts', async () => {
    // User 2 creates a ride
    const u2Ride = await postJson('/api/rides/request', {
      serviceType: 'ride',
      categoryCode: 'auto',
      pickupAddress: 'Governorpet, Vijayawada',
      dropAddress: 'Bus Station, Vijayawada',
      estimatedFare: 80
    }, user2Token);
    assert.strictEqual(u2Ride.status, 200);
    const u2RideId = u2Ride.data.bookingId;

    // Switch back to User 1 -> User 1 has User 1's active ride
    const u1Active = await getJson('/api/rides/active', user1Token);
    assert.strictEqual(u1Active.data.booking.id, secondRideId);
    assert.notStrictEqual(u1Active.data.booking.id, u2RideId);

    // Switch back to User 2 -> User 2 has User 2's active ride
    const u2Check = await getJson('/api/rides/active', user2Token);
    assert.strictEqual(u2Check.data.booking.id, u2RideId);
    assert.notStrictEqual(u2Check.data.booking.id, secondRideId);
  });

  // -------------------------------------------------------------
  // SCENARIO 6: Newly registered provider has 0 trips, 0 earnings, and empty requests
  // -------------------------------------------------------------
  await runTest('Scenario 6: Newly registered provider has zero mock data, 0 trips, 0 earnings', async () => {
    const newProvPhone = `9600${String(timestamp).slice(-6)}`;
    const newProvReg = await postJson('/api/provider/auth/register', {
      fullName: 'Fresh Partner',
      phone: newProvPhone,
      categoryCode: 'bike',
      serviceModule: 'MOVE',
      vehicleNumber: 'AP 16 NW 0001'
    });
    assert.strictEqual(newProvReg.status, 201);
    const newProvToken = newProvReg.data.token;

    const dashRes = await getJson('/api/provider/dashboard', newProvToken);
    assert.strictEqual(dashRes.status, 200);
    assert.strictEqual(dashRes.data.provider.totalTrips, 0, 'New provider must have 0 total trips');
    assert.strictEqual(dashRes.data.provider.totalEarnings, 0, 'New provider must have 0 earnings');
    assert.strictEqual(dashRes.data.provider.rating, 5.0, 'Default rating 5.0');
    assert.deepStrictEqual(dashRes.data.availableRequests, [], 'New unverified provider must have empty requests');
  });

  // -------------------------------------------------------------
  // SCENARIO 7: Category matching - ambulance requests only go to ambulance providers
  // -------------------------------------------------------------
  await runTest('Scenario 7: Real ambulance requests only routed to ambulance providers, not bike providers', async () => {
    // 1. Check bike provider dashboard for available requests
    const bikeDash = await getJson('/api/provider/dashboard', bikeProviderToken);
    assert.strictEqual(bikeDash.status, 200);
    const bikeRequests = bikeDash.data.availableRequests || [];
    const hasAmbulance = bikeRequests.some(r => r.id === secondRideId || r.category_code === 'ambulance');
    assert.strictEqual(hasAmbulance, false, 'Bike provider MUST NOT see ambulance ride requests');

    // 2. Check ambulance provider dashboard
    const ambDash = await getJson('/api/provider/dashboard', ambProviderToken);
    assert.strictEqual(ambDash.status, 200);
    const ambRequests = ambDash.data.availableRequests || [];
    const foundSecond = ambRequests.some(r => r.id === secondRideId);
    assert(foundSecond, 'Ambulance provider MUST see the ambulance ride request');
  });

  // -------------------------------------------------------------
  // SCENARIO 8: Atomic ride acceptance prevents race conditions (409 Conflict)
  // -------------------------------------------------------------
  await runTest('Scenario 8: Atomic ride acceptance - only one provider succeeds, second gets 409 Conflict', async () => {
    // Both Ambulance Provider 1 and Ambulance Provider 2 try to accept secondRideId
    const res1 = await postJson('/api/provider/rides/accept', {
      bookingId: secondRideId
    }, ambProviderToken);

    const res2 = await postJson('/api/provider/rides/accept', {
      bookingId: secondRideId
    }, ambProvider2Token);

    // One must succeed (200), one must fail with 409 Conflict
    const statuses = [res1.status, res2.status];
    assert(statuses.includes(200), 'One provider must successfully accept ride with 200');
    assert(statuses.includes(409), 'Second provider must be rejected with 409 Conflict');
  });

  // -------------------------------------------------------------
  // SCENARIO 9: Completed ride disappears from active rides and appears in history
  // -------------------------------------------------------------
  await runTest('Scenario 9: Ride completion removes ride from active rides and updates provider history', async () => {
    // Complete secondRideId
    const compRes = await postJson('/api/rides/complete', {
      bookingId: secondRideId,
      paymentMethod: 'cash',
      amount: 650
    }, ambProviderToken);
    assert.strictEqual(compRes.status, 200);

    // Confirm cash payment by provider
    const payRes = await postJson('/api/provider/rides/confirm-payment', {
      bookingId: secondRideId,
      paymentMethod: 'cash'
    }, ambProviderToken);
    assert.strictEqual(payRes.status, 200);

    // Customer active rides must now be empty
    const custActive = await getJson('/api/rides/active', user1Token);
    assert.strictEqual(custActive.data.active, false, 'Ride must disappear from active rides');

    // Provider ride history must contain both rides
    const provHist = await getJson('/api/provider/rides/history', ambProviderToken);
    assert.strictEqual(provHist.status, 200);
    const provList = provHist.data.rides || provHist.data;
    assert(provList.some(r => r.id === secondRideId), 'Provider history must contain completed ride');
  });

  // -------------------------------------------------------------
  // SCENARIO 10: Refresh application maintains exact state without ghost restores
  // -------------------------------------------------------------
  await runTest('Scenario 10: State persistence across multiple refreshes without ghost restores', async () => {
    for (let i = 0; i < 3; i++) {
      const checkActive = await getJson('/api/rides/active', user1Token);
      assert.strictEqual(checkActive.data.active, false, `Refresh #${i + 1}: Completed rides must not reappear in active`);

      const provCheck = await getJson('/api/provider/dashboard', ambProviderToken);
      assert.strictEqual(provCheck.data.activeRide, null, `Refresh #${i + 1}: Provider active ride must remain null`);
    }

    // Check unauthenticated request never leaks another user's ride
    const anonActive = await getJson('/api/rides/active');
    assert.strictEqual(anonActive.data.active, false, 'Unauthenticated user must never see other users bookings');
  });

  console.log('\n============================================================');
  console.log(`  AMBULANCE & PROVIDER PORTAL TEST SUMMARY: ${testPassed} PASSED, ${testFailed} FAILED`);
  console.log('============================================================\n');

  if (testFailed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
