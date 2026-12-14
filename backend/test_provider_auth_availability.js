const http = require('http');

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, raw: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    throw new Error(message);
  }
  console.log(`  ✓ ${message}`);
}

async function runTestSuite() {
  console.log('================================================================');
  console.log('SAARATHI – PROVIDER AUTH & AVAILABILITY AUTOMATED TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  async function testCase(name, fn) {
    console.log(`[TEST] ${name}`);
    try {
      await fn();
      passed++;
      console.log(`[PASS] ${name}\n`);
    } catch (err) {
      failed++;
      console.error(`[FAIL] ${name}: ${err.message}\n`);
    }
  }

  let raviToken = '';
  let raviProvider = null;
  let prov7Token = '';

  // TEST 1: Log in to Provider Portal -> existing provider profile loads
  await testCase('1. Log in to Provider Portal with Ravi Varma credentials', async () => {
    const res = await request('POST', '/api/provider/auth/login', {
      phone: '9440112233',
      password: 'password123'
    });
    assert(res.status === 200, `Status is 200 (got ${res.status})`);
    assert(res.body.success === true, 'Response success is true');
    assert(res.body.token && res.body.token.length > 20, 'Valid JWT token returned');
    assert(res.body.provider.id === 'prov-1', 'Provider ID is prov-1');
    assert(res.body.provider.fullName === 'Ravi Varma', 'Full name is Ravi Varma');
    assert(res.body.provider.categoryCode === 'bike', 'Category is bike');
    assert(res.body.provider.verificationStatus === 'verified', 'Verification status is verified');
    raviToken = res.body.token;
    raviProvider = res.body.provider;
  });

  // TEST 2: Set availability to ONLINE -> backend confirms ONLINE
  await testCase('2. Set availability to ONLINE via PATCH /api/provider/availability', async () => {
    const res = await request('PATCH', '/api/provider/availability', {
      providerId: 'prov-1',
      status: 'ONLINE',
      location: 'MVP Colony, Visakhapatnam',
      lat: 17.7345,
      lng: 83.3150
    }, { Authorization: `Bearer ${raviToken}` });

    assert(res.status === 200, `Status is 200 (got ${res.status})`);
    assert(res.body.availabilityStatus === 'ONLINE', 'Availability status updated to ONLINE');
    assert(res.body.isOnline === true, 'isOnline is true');

    // Confirm in DB via GET /api/provider/availability
    const getRes = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(getRes.status === 200, 'GET availability returns 200');
    assert(getRes.body.availability_status === 'ONLINE', 'Database confirms availability_status == ONLINE');
  });

  // TEST 3: Switch to Customer View -> provider remains ONLINE in DB
  await testCase('3. Customer View Navigation does not reset Provider availability in DB', async () => {
    // In UI, switching to customer view sends requests to customer endpoints (/api/auth/me, /api/rides/active)
    // Customer login / session query
    const custRes = await request('POST', '/api/auth/login', { phone: '9849012345', otp: '123456' });
    assert(custRes.status === 200, 'Customer logged in independently');

    // Check provider availability in backend while in customer view
    const provAvail = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(provAvail.body.availability_status === 'ONLINE', 'Provider status strictly persists as ONLINE in SQLite DB');
  });

  // TEST 4: Return to Provider View -> ONLINE is still displayed
  await testCase('4. Return to Provider View loads ONLINE from persistent backend state', async () => {
    const dashRes = await request('GET', '/api/provider/dashboard?providerId=prov-1', null, {
      Authorization: `Bearer ${raviToken}`
    });
    assert(dashRes.status === 200, 'Dashboard loaded successfully');
    assert(dashRes.body.isOnline === true, 'Dashboard confirms isOnline is true');
    assert(dashRes.body.availabilityStatus === 'ONLINE', 'Dashboard confirms availabilityStatus is ONLINE');
  });

  // TEST 5: Refresh browser -> ONLINE restored from backend
  await testCase('5. Refresh browser simulation (mount /api/provider/me) restores ONLINE', async () => {
    const meRes = await request('GET', '/api/provider/me', null, {
      Authorization: `Bearer ${raviToken}`
    });
    assert(meRes.status === 200, 'Provider /me status is 200');
    assert(meRes.body.provider.id === 'prov-1', 'Loaded authenticated provider prov-1');
    assert(meRes.body.isOnline === true, 'Provider isOnline restored as true');
    assert(meRes.body.availability.availability_status === 'ONLINE', 'Availability record restored as ONLINE');
  });

  // TEST 6: Log out and log in again -> existing provider profile and correct availability retrieved
  await testCase('6. Clock out and re-login correctly retrieves provider profile', async () => {
    // Explicit clock out / logout
    const logoutRes = await request('POST', '/api/provider/auth/logout', { providerId: 'prov-1' }, {
      Authorization: `Bearer ${raviToken}`
    });
    assert(logoutRes.status === 200, 'Logout succeeds and clocks OFFLINE');

    const checkOffline = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(checkOffline.body.availability_status === 'OFFLINE', 'DB confirms provider is OFFLINE after logout');

    // Log back in
    const reLogin = await request('POST', '/api/provider/auth/login', { phone: '9440112233', password: 'password123' });
    assert(reLogin.status === 200, 'Re-login successful');
    assert(reLogin.body.provider.fullName === 'Ravi Varma', 'Provider profile intact');
    assert(reLogin.body.availability.availability_status === 'OFFLINE', 'Availability retrieved correctly as OFFLINE');

    // Re-clock ONLINE for remaining tests
    raviToken = reLogin.body.token;
    await request('PATCH', '/api/provider/availability', { providerId: 'prov-1', status: 'ONLINE' }, {
      Authorization: `Bearer ${raviToken}`
    });
  });

  // TEST 7: Register new provider -> created with PENDING verification status
  await testCase('7. Register new partner defaults to PENDING verification status (never auto-approved)', async () => {
    const uniquePhone = '91100' + Math.floor(10000 + Math.random() * 90000);
    const regRes = await request('POST', '/api/provider/auth/register', {
      fullName: 'Suresh Kumar Naidu',
      phone: uniquePhone,
      categoryCode: 'auto',
      vehicleType: 'Bajaj Maxima Z',
      vehicleNumber: 'AP 31 TZ 7788',
      qualification: 'Passenger Transport Badge',
      registrationNumber: 'AP31 20269988',
      city: 'Visakhapatnam',
      district: 'Visakhapatnam',
      bankAccountInfo: 'suresh@upi'
    });

    assert(regRes.status === 201, `Status is 201 (got ${regRes.status})`);
    assert(regRes.body.verificationStatus === 'pending', 'Verification status is strictly pending');
    assert(regRes.body.provider.isOnline === false, 'isOnline is false');

    // Verify unapproved provider CANNOT go ONLINE
    const newProvToken = regRes.body.token;
    const tryOnline = await request('PATCH', '/api/provider/availability', {
      providerId: regRes.body.providerId,
      status: 'ONLINE'
    }, { Authorization: `Bearer ${newProvToken}` });

    assert(tryOnline.status === 403, `Blocked with 403 Forbidden (got ${tryOnline.status})`);
    assert(tryOnline.body.error.includes('pending') || tryOnline.body.error.includes('verification'), 'Informative error explains pending verification');
  });

  // TEST 8: Try to access provider dashboard without authentication -> redirect/deny
  await testCase('8. Accessing /api/provider/me without token returns 401 Unauthorized', async () => {
    const unauthRes = await request('GET', '/api/provider/me');
    assert(unauthRes.status === 401, `Unauthenticated request blocked with 401 (got ${unauthRes.status})`);
  });

  // TEST 9: Try to change another provider's availability -> backend rejects with HTTP 403
  await testCase('9. Provider cannot modify another provider availability (HTTP 403 Forbidden)', async () => {
    // Dr Suresh Babu prov-7 login
    const docRes = await request('POST', '/api/provider/auth/login', { phone: '9440778899', password: 'password123' });
    prov7Token = docRes.body.token;

    // Dr Suresh tries to change Ravi Varma's availability
    const hijackRes = await request('PATCH', '/api/provider/availability', {
      providerId: 'prov-1',
      status: 'OFFLINE'
    }, { Authorization: `Bearer ${prov7Token}` });

    assert(hijackRes.status === 403, `Hijack attempt blocked with 403 (got ${hijackRes.status})`);
    assert(hijackRes.body.error.includes('modify another provider') || hijackRes.body.error.includes('Forbidden'), 'Clear forbidden error message returned');
  });

  // TEST 10: Accept ride and switch to Customer View -> active ride remains assigned and provider status is not reset
  await testCase('10. Active trip assignment switches availability to BUSY and prevents going OFFLINE', async () => {
    // Create a new ride request
    const reqRes = await request('POST', '/api/rides/request', {
      customerId: 'user-cust-1',
      categoryCode: 'bike',
      pickupAddress: 'Beach Road, Vizag',
      pickupLat: 17.7290,
      pickupLng: 83.3300,
      dropAddress: 'Siripuram, Vizag',
      dropLat: 17.7212,
      dropLng: 83.3142
    });
    assert(reqRes.status === 200, 'Ride requested successfully');
    const bookingId = reqRes.body.bookingId;

    // Provider accepts ride
    const acceptRes = await request('POST', `/api/rides/${bookingId}/accept`, {
      providerId: 'prov-1'
    });
    assert(acceptRes.status === 200, 'Provider accepted ride');

    // Confirm availability status automatically switched to BUSY
    const busyCheck = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(busyCheck.body.availability_status === 'BUSY', 'Status automatically switched to BUSY');
    assert(busyCheck.body.current_active_booking_id === bookingId, 'Linked to active booking ID');

    // Attempt to clock OFFLINE while in active trip -> MUST BE REJECTED with 400
    const offlineTry = await request('PATCH', '/api/provider/availability', {
      providerId: 'prov-1',
      status: 'OFFLINE'
    }, { Authorization: `Bearer ${raviToken}` });

    assert(offlineTry.status === 400, `Clocking offline during active trip rejected with 400 (got ${offlineTry.status})`);
    assert(offlineTry.body.error.includes('active trip') || offlineTry.body.error.includes('booking'), 'Informative error explains active trip');

    // Complete ride
    const completeRes = await request('POST', `/api/rides/${bookingId}/complete`, {
      providerId: 'prov-1'
    });
    assert(completeRes.status === 200, 'Ride marked completed');

    // Confirm availability reverted back to ONLINE
    const revertedCheck = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(revertedCheck.body.availability_status === 'ONLINE', 'Availability automatically reverted to ONLINE after trip completion');
    assert(revertedCheck.body.current_active_booking_id === null, 'Active booking ID cleared to null');
  });

  // TEST 11: Heartbeat ping updates last_heartbeat_at in DB
  await testCase('11. Heartbeat updates last_heartbeat_at timestamp in database', async () => {
    const hbRes = await request('POST', '/api/provider/heartbeat', {
      providerId: 'prov-1',
      lat: 17.7348,
      lng: 83.3155
    }, { Authorization: `Bearer ${raviToken}` });

    assert(hbRes.status === 200, 'Heartbeat returned 200');
    assert(hbRes.body.lastHeartbeatAt !== undefined, 'lastHeartbeatAt returned');

    const checkHb = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(checkHb.body.last_heartbeat_at !== null, 'last_heartbeat_at verified in SQLite');
  });

  // TEST 12: Explicitly log out of provider account -> session ends and availability clocks OFFLINE
  await testCase('12. Explicit provider logout clocks OFFLINE and ends session', async () => {
    const logoutRes = await request('POST', '/api/provider/auth/logout', { providerId: 'prov-1' }, {
      Authorization: `Bearer ${raviToken}`
    });

    assert(logoutRes.status === 200, 'Logout completed with 200');

    const finalCheck = await request('GET', '/api/provider/availability?providerId=prov-1');
    assert(finalCheck.body.availability_status === 'OFFLINE', 'Provider availability is OFFLINE');
  });

  console.log('================================================================');
  console.log(`TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch(err => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
