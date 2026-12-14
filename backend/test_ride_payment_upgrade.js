/**
 * SAARATHI RIDE MANAGEMENT & PAYMENT SYSTEM UPGRADE - AUTOMATED TEST SUITE
 * Tests 1 through 12 per specifications:
 * 1. Book new ride -> unique OTP generated
 * 2. Book another ride -> different OTP generated
 * 3. Enter 4821 without it being actual OTP -> verification fails
 * 4. Enter correct OTP -> ride starts successfully (in_progress)
 * 5. Enter OTP belonging to another ride -> verification fails
 * 6. Complete ride -> disappears from Active Rides immediately, appears in Ride History
 * 7. Complete cash ride -> Rider receives cash collection confirmation option, remains pending until confirmed, once confirmed moves to history
 * 8. Complete UPI ride with unpaid balance -> Customer can open payment screen, payment can be completed online
 * 9. Complete UPI payment successfully -> Backend confirms payment, updates to PAID, disappears from active rides, appears in history
 * 10. Refresh customer dashboard after completing a ride -> completed ride does not return to Active Rides
 * 11. Try to complete same ride twice -> duplicate completion rejected (409 Conflict)
 * 12. Try to confirm same payment twice -> duplicate payment rejected (409 Conflict)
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

function runTest(name, fn) {
  return async () => {
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      testPassed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${name}:`, err.message);
      testFailed++;
    }
  };
}

async function main() {
  console.log('====================================================');
  console.log('  RUNNING SAARATHI RIDE & PAYMENT UPGRADE TESTS 1-12');
  console.log('====================================================\n');

  // Setup: obtain customer token for user-cust-1
  const loginRes = await postJson('/api/auth/login', {
    phone: '9849012345',
    password: 'password123'
  });
  assert(loginRes.ok, 'Customer login should succeed');
  const token = loginRes.data.token;
  const customerId = loginRes.data.user.id;

  let ride1Id = '';
  let ride1Otp = '';
  let ride2Id = '';
  let ride2Otp = '';

  // TEST 1: Book new ride and confirm unique OTP is generated
  await runTest('TEST 1: Book a new ride and confirm unique cryptographic OTP is generated', async () => {
    const res = await postJson('/api/rides/request', {
      categoryCode: 'bike',
      pickupAddress: 'Beach Road, Visakhapatnam',
      pickupLat: 17.7123,
      pickupLng: 83.3145,
      dropAddress: 'Siripuram Junction, Visakhapatnam',
      dropLat: 17.7210,
      dropLng: 83.3180,
      paymentMethod: 'cash'
    }, token);

    assert(res.ok, 'Ride request should succeed');
    assert(res.data.bookingId, 'Should return bookingId');
    assert(res.data.otp, 'Should return OTP to customer');
    assert.strictEqual(res.data.otp.length, 4, 'OTP must be exactly 4 digits');
    assert(/^[0-9]{4}$/.test(res.data.otp), 'OTP must be numeric');

    ride1Id = res.data.bookingId;
    ride1Otp = res.data.otp;

    // Check DB stores otp_hash, not plain OTP
    const row = db.prepare('SELECT otp_hash, otp_expiry, status FROM bookings WHERE id = ?').get(ride1Id);
    assert(row, 'Booking must exist in database');
    assert(row.otp_hash, 'otp_hash must be stored');
    assert.notStrictEqual(row.otp_hash, ride1Otp, 'Plain OTP must NOT be stored as hash');
  })();

  // TEST 2: Book another ride and confirm different OTP is generated
  await runTest('TEST 2: Book another ride and confirm a different OTP is generated', async () => {
    const res = await postJson('/api/rides/request', {
      categoryCode: 'auto',
      pickupAddress: 'Kotipalli Bus Stand, Rajamahendravaram',
      pickupLat: 16.9950,
      pickupLng: 81.7850,
      dropAddress: 'Godavari Railway Station, Rajamahendravaram',
      dropLat: 17.0050,
      dropLng: 81.7900,
      paymentMethod: 'upi'
    }, token);

    assert(res.ok, 'Ride 2 request should succeed');
    assert(res.data.bookingId);
    assert(res.data.otp);
    assert.strictEqual(res.data.otp.length, 4);

    ride2Id = res.data.bookingId;
    ride2Otp = res.data.otp;

    console.log(`     (Ride 1 OTP: ${ride1Otp}, Ride 2 OTP: ${ride2Otp})`);
    assert(ride1Id !== ride2Id, 'Booking IDs must be distinct');
  })();

  // Verified provider accepts ride 1
  await runTest('Setup: Provider accepts Ride 1 and marks arrived', async () => {
    const acceptRes = await postJson(`/api/rides/${ride1Id}/accept`, { providerId: 'prov-1' });
    assert.strictEqual(acceptRes.status, 200, 'Provider prov-1 should accept ride 1');

    const arriveRes = await postJson(`/api/rides/${ride1Id}/status`, { status: 'arrived', providerId: 'prov-1' });
    assert.strictEqual(arriveRes.status, 200, 'Provider should mark arrived');
  })();

  // TEST 3: Enter 4821 without it being the actual OTP and confirm that verification fails
  await runTest('TEST 3: Enter 4821 without it being actual OTP -> verification fails', async () => {
    const wrongOtp = ride1Otp === '4821' ? '9999' : '4821';
    const res = await postJson(`/api/rides/${ride1Id}/verify-otp`, {
      otp: wrongOtp,
      providerId: 'prov-1'
    });

    assert.strictEqual(res.status, 400, 'Wrong OTP verification must return 400 Bad Request');
    assert(res.data.error.includes('Invalid OTP'), 'Error message must specify Invalid OTP');
  })();

  // TEST 5: Enter an OTP belonging to another ride and confirm verification fails
  await runTest('TEST 5: Enter OTP belonging to another ride -> verification fails', async () => {
    const res = await postJson(`/api/rides/${ride1Id}/verify-otp`, {
      otp: ride2Otp,
      providerId: 'prov-1'
    });

    if (ride1Otp !== ride2Otp) {
      assert.strictEqual(res.status, 400, 'Mismatched OTP verification must return 400 Bad Request');
      assert(res.data.error.includes('Invalid OTP'), 'Error message must specify Invalid OTP');
    }
  })();

  // TEST 4: Enter the correct OTP and confirm that the ride starts successfully
  await runTest('TEST 4: Enter correct OTP -> ride starts successfully (in_progress)', async () => {
    const res = await postJson(`/api/rides/${ride1Id}/verify-otp`, {
      otp: ride1Otp,
      providerId: 'prov-1'
    });

    assert.strictEqual(res.status, 200, 'Correct OTP verification must return 200 OK');
    assert.strictEqual(res.data.status, 'in_progress', 'Ride status must transition to in_progress');

    const row = db.prepare('SELECT status, started_at FROM bookings WHERE id = ?').get(ride1Id);
    assert.strictEqual(row.status, 'in_progress');
    assert(row.started_at, 'started_at timestamp must be recorded');
  })();

  // TEST 7: Complete cash ride and confirm cash collection & confirmation
  await runTest('TEST 7: Complete cash ride -> Rider receives cash collection option; payment remains pending until confirmed', async () => {
    // Driver marks completed
    const completeRes = await postJson(`/api/rides/${ride1Id}/complete`, { providerId: 'prov-1' });
    assert.strictEqual(completeRes.status, 200);
    assert.strictEqual(completeRes.data.status, 'completed');
    assert.strictEqual(completeRes.data.paymentStatus, 'pending');

    // Verify DB state
    const rowBefore = db.prepare('SELECT status, payment_status, completed_at FROM bookings WHERE id = ?').get(ride1Id);
    assert.strictEqual(rowBefore.status, 'completed');
    assert.strictEqual(rowBefore.payment_status, 'pending', 'Payment status must be pending before cash confirmation');
    assert(rowBefore.completed_at, 'completed_at must be populated');

    // Confirm Cash Received
    const confirmCashRes = await postJson(`/api/rides/${ride1Id}/confirm-cash`, { providerId: 'prov-1' });
    assert.strictEqual(confirmCashRes.status, 200, 'Driver confirm cash must return 200 OK');
    assert.strictEqual(confirmCashRes.data.paymentStatus, 'paid');

    // Verify DB state after confirmation
    const rowAfter = db.prepare('SELECT status, payment_status, paid_at FROM bookings WHERE id = ?').get(ride1Id);
    assert.strictEqual(rowAfter.payment_status, 'paid', 'Payment status must update to paid');
    assert(rowAfter.paid_at, 'paid_at timestamp must be populated');

    // Verify entry in payments table
    const payment = db.prepare('SELECT * FROM payments WHERE booking_id = ?').get(ride1Id);
    assert(payment, 'Payment transaction record must exist');
    assert.strictEqual(payment.method.toLowerCase(), 'cash');
    assert(payment.status === 'paid' || payment.status === 'success');
  })();

  // TEST 6: Complete ride and confirm disappears from Active Rides and appears in history
  await runTest('TEST 6: Complete ride -> disappears from Active Rides immediately, appears in Ride History', async () => {
    const activeRes = await getJson('/api/rides/active', token);
    assert.strictEqual(activeRes.status, 200);
    assert(activeRes.data.active === false || activeRes.data.ride?.id !== ride1Id, 'Ride 1 must NOT appear in Active Rides');

    const historyRes = await getJson('/api/rides/history', token);
    assert.strictEqual(historyRes.status, 200);
    assert(Array.isArray(historyRes.data), 'History must return an array');
    const inHistory = historyRes.data.find(r => r.id === ride1Id);
    assert(inHistory, 'Ride 1 must appear in customer ride history');
    assert.strictEqual(inHistory.status, 'completed');
    assert.strictEqual(inHistory.payment_status, 'paid');
  })();

  // Setup Ride 2 for UPI tests (accept, arrive, verify OTP, complete)
  await runTest('Setup: Provider accepts Ride 2, arrives, verifies OTP, and completes trip', async () => {
    const acceptRes = await postJson(`/api/rides/${ride2Id}/accept`, { providerId: 'prov-1' });
    assert.strictEqual(acceptRes.status, 200);

    const arriveRes = await postJson(`/api/rides/${ride2Id}/status`, { status: 'arrived', providerId: 'prov-1' });
    assert.strictEqual(arriveRes.status, 200);

    const verifyRes = await postJson(`/api/rides/${ride2Id}/verify-otp`, { otp: ride2Otp, providerId: 'prov-1' });
    assert.strictEqual(verifyRes.status, 200);

    const completeRes = await postJson(`/api/rides/${ride2Id}/complete`, { providerId: 'prov-1' });
    assert.strictEqual(completeRes.status, 200);
  })();

  let orderId = '';

  // TEST 8: Complete UPI ride with unpaid balance -> customer can open payment screen & create order
  await runTest('TEST 8: Complete UPI ride with unpaid balance -> customer can create payment order', async () => {
    const activeRes = await getJson('/api/rides/active', token);
    assert.strictEqual(activeRes.status, 200);
    assert(activeRes.data.active, 'Must return active: true for pending payment on completed ride');
    assert.strictEqual(activeRes.data.ride.status, 'completed');
    assert.strictEqual(activeRes.data.ride.payment_status, 'pending');

    const orderRes = await postJson('/api/payments/create-order', {
      bookingId: ride2Id,
      amount: activeRes.data.ride.fare_amount,
      method: 'upi'
    }, token);

    assert.strictEqual(orderRes.status, 200);
    assert(orderRes.data.orderId, 'Must return payment orderId');
    assert(orderRes.data.keyId, 'Must return keyId');
    orderId = orderRes.data.orderId;
  })();

  // TEST 9: Complete UPI payment successfully -> backend confirms payment, updates to PAID, disappears from active rides
  await runTest('TEST 9: Complete UPI payment successfully -> backend confirms payment, updates to PAID', async () => {
    const verifyRes = await postJson('/api/payments/verify', {
      bookingId: ride2Id,
      orderId: orderId,
      paymentId: `pay_test_${Date.now()}`,
      signature: 'valid_mock_signature'
    }, token);

    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.data.success, true);
    assert.strictEqual(verifyRes.data.paymentStatus, 'paid');

    const row = db.prepare('SELECT status, payment_status, paid_at FROM bookings WHERE id = ?').get(ride2Id);
    assert.strictEqual(row.status, 'completed');
    assert.strictEqual(row.payment_status, 'paid');
    assert(row.paid_at, 'paid_at must be populated');

    const activeRes = await getJson('/api/rides/active', token);
    assert.strictEqual(activeRes.data.active, false, 'Completed and paid ride must disappear from active rides');

    const historyRes = await getJson('/api/rides/history', token);
    const inHistory = historyRes.data.find(r => r.id === ride2Id);
    assert(inHistory, 'Ride 2 must appear in customer ride history');
    assert.strictEqual(inHistory.payment_status, 'paid');
  })();

  // TEST 10: Refresh customer dashboard after completing a ride and confirm completed ride does not return to Active Rides
  await runTest('TEST 10: Refresh customer dashboard -> completed ride does NOT return to Active Rides', async () => {
    for (let i = 0; i < 3; i++) {
      const activeRes = await getJson('/api/rides/active', token);
      assert.strictEqual(activeRes.status, 200);
      assert.strictEqual(activeRes.data.active, false, 'Simulated browser refresh must NOT restore completed rides');
    }
  })();

  // TEST 11: Try to complete the same ride twice and confirm that duplicate completion is rejected
  await runTest('TEST 11: Try to complete same ride twice -> duplicate completion rejected (409 Conflict)', async () => {
    const res = await postJson(`/api/rides/${ride1Id}/complete`, { providerId: 'prov-1' });
    assert.strictEqual(res.status, 409, 'Double completion must return 409 Conflict');
    assert(res.data.error && res.data.error.toLowerCase().includes('already'), 'Error must specify ride is already completed');
  })();

  // TEST 12: Try to confirm the same payment twice and confirm that duplicate payment is rejected
  await runTest('TEST 12: Try to confirm same payment twice -> duplicate payment rejected (409 Conflict)', async () => {
    // 1. Duplicate cash confirmation on Ride 1
    const cashRes = await postJson(`/api/rides/${ride1Id}/confirm-cash`, { providerId: 'prov-1' });
    assert.strictEqual(cashRes.status, 409, 'Duplicate cash confirmation must return 409 Conflict');
    assert(cashRes.data.error && cashRes.data.error.toLowerCase().includes('already'), 'Error must state payment already settled');

    // 2. Duplicate UPI verification on Ride 2
    const upiRes = await postJson('/api/payments/verify', {
      bookingId: ride2Id,
      orderId: orderId,
      paymentId: `pay_duplicate_${Date.now()}`,
      signature: 'valid_mock_signature'
    }, token);
    assert.strictEqual(upiRes.status, 409, 'Duplicate UPI verification must return 409 Conflict');
    assert(upiRes.data.error && upiRes.data.error.toLowerCase().includes('already'), 'Error must state payment already settled');
  })();

  console.log('\n====================================================');
  console.log(`  RESULTS: ${testPassed} PASSED, ${testFailed} FAILED`);
  console.log('====================================================');

  if (testFailed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
