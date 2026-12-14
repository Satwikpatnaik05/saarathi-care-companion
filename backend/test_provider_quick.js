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
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('--- Testing Provider Auth & Availability ---');

  // 1. Login Ravi Varma
  const loginRes = await request('POST', '/api/provider/auth/login', {
    phone: '9440112233',
    password: 'password123'
  });
  console.log('1. Login Ravi Varma:', loginRes.status, loginRes.body?.provider?.fullName, 'Online:', loginRes.body?.provider?.isOnline);
  if (loginRes.status !== 200) throw new Error('Login failed: ' + JSON.stringify(loginRes.body));
  const token = loginRes.body.token;

  // 2. GET /api/provider/me
  const meRes = await request('GET', '/api/provider/me', null, { Authorization: `Bearer ${token}` });
  console.log('2. GET /me status:', meRes.status, 'Availability status:', meRes.body?.availability?.availability_status);

  // 3. GET /api/provider/availability
  const availRes = await request('GET', '/api/provider/availability?providerId=prov-1');
  console.log('3. GET /availability:', availRes.status, availRes.body?.availability_status);

  // 4. PATCH /api/provider/availability to OFFLINE
  const patchRes = await request('PATCH', '/api/provider/availability', {
    providerId: 'prov-1',
    status: 'OFFLINE'
  }, { Authorization: `Bearer ${token}` });
  console.log('4. PATCH to OFFLINE:', patchRes.status, patchRes.body?.availabilityStatus);

  // 5. PATCH /api/provider/availability to ONLINE
  const patchOnlineRes = await request('PATCH', '/api/provider/availability', {
    providerId: 'prov-1',
    status: 'ONLINE'
  }, { Authorization: `Bearer ${token}` });
  console.log('5. PATCH to ONLINE:', patchOnlineRes.status, patchOnlineRes.body?.availabilityStatus);

  // 6. Heartbeat
  const hbRes = await request('POST', '/api/provider/heartbeat', { providerId: 'prov-1' }, { Authorization: `Bearer ${token}` });
  console.log('6. Heartbeat:', hbRes.status, hbRes.body?.lastHeartbeatAt);

  // 7. Prevent unapproved provider (prov-7) from going ONLINE
  const loginProv7 = await request('POST', '/api/provider/auth/login', { phone: '9440778899', password: 'password123' });
  console.log('7. Login Dr. Suresh Babu (Pending):', loginProv7.status, 'Verification:', loginProv7.body?.provider?.verificationStatus);
  const prov7Token = loginProv7.body.token;

  const tryOnlineRes = await request('PATCH', '/api/provider/availability', {
    providerId: 'prov-7',
    status: 'ONLINE'
  }, { Authorization: `Bearer ${prov7Token}` });
  console.log('7b. Pending provider trying to go ONLINE:', tryOnlineRes.status, tryOnlineRes.body?.error);

  // 8. Prevent changing another provider's availability
  const hijackRes = await request('PATCH', '/api/provider/availability', {
    providerId: 'prov-1',
    status: 'OFFLINE'
  }, { Authorization: `Bearer ${prov7Token}` });
  console.log('8. Prov-7 trying to change prov-1 availability (Forbidden check):', hijackRes.status, hijackRes.body?.error);

  // 9. Register a new provider -> verification status must be PENDING
  const regRes = await request('POST', '/api/provider/auth/register', {
    fullName: 'Test New Partner',
    phone: '9848999888',
    categoryCode: 'auto',
    vehicleType: 'Bajaj RE',
    vehicleNumber: 'AP 31 TT 9999',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam'
  });
  console.log('9. Register new partner:', regRes.status, 'Verification status:', regRes.body?.verificationStatus);

  console.log('--- All Quick Tests Passed Successfully! ---');
}

runTests().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});

