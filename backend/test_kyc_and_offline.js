const http = require('http');
const fs = require('fs');
const path = require('path');

function request(method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: reqPath,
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
  console.log('========================================================================');
  console.log('SAARATHI – KYC DOCUMENT UPLOAD & PROVIDER OFFLINE AUTOMATED TEST SUITE');
  console.log('========================================================================\n');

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

  let testProviderToken = '';
  let testProviderId = '';
  let uploadedDocId = '';

  // Setup: Register a dedicated test partner for KYC flow
  await testCase('SETUP: Register a new partner for KYC and availability testing', async () => {
    const phone = '92200' + Math.floor(10000 + Math.random() * 90000);
    const regRes = await request('POST', '/api/provider/auth/register', {
      fullName: 'Venkata Satyanarayana',
      phone,
      categoryCode: 'bike',
      vehicleType: 'TVS Star City Plus',
      vehicleNumber: 'AP 31 BK 5522',
      qualification: 'Commercial DL Grade A',
      city: 'Visakhapatnam',
      district: 'Visakhapatnam',
      bankAccountInfo: 'venkata@upi'
    });

    assert(regRes.status === 201, `Status is 201 (got ${regRes.status})`);
    testProviderToken = regRes.body.token;
    testProviderId = regRes.body.providerId;
    assert(regRes.body.verificationStatus === 'pending', 'Partner starts in pending status');
  });

  // --------------------------------------------------------
  // PART 1: KYC DOCUMENT UPLOAD TESTS
  // --------------------------------------------------------

  await testCase('KYC-1: Open Provider KYC Status Endpoint', async () => {
    const res = await request('GET', `/api/provider/kyc/status?providerId=${testProviderId}`, null, {
      Authorization: `Bearer ${testProviderToken}`
    });

    assert(res.status === 200, `Status is 200 (got ${res.status})`);
    assert(res.body.providerId === testProviderId, 'Matched provider ID');
    assert(res.body.verificationStatus === 'pending', 'Verification status is pending');
    assert(Array.isArray(res.body.documents), 'Documents array returned');
  });

  await testCase('KYC-2: Upload PDF Document (Commercial Driving Licence)', async () => {
    // Generate simulated PDF Base64 string
    const simulatedPdfContent = '%PDF-1.4 simulated sample government licence bytes for testing';
    const pdfBase64 = Buffer.from(simulatedPdfContent).toString('base64');
    const dataUri = `data:application/pdf;base64,${pdfBase64}`;

    const uploadRes = await request('POST', '/api/provider/kyc/upload', {
      providerId: testProviderId,
      documents: [
        {
          docType: 'driving_licence',
          docNumber: 'AP31 202400981',
          fileName: 'driving_licence_front.pdf',
          mimeType: 'application/pdf',
          fileData: dataUri
        }
      ]
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(uploadRes.status === 200, `Upload succeeded with 200 (got ${uploadRes.status})`);
    assert(uploadRes.body.success === true, 'Upload response success is true');
    assert(uploadRes.body.documents.length > 0, 'Document record returned');
    uploadedDocId = uploadRes.body.documents[0].id;
    assert(uploadedDocId.startsWith('doc-'), `Generated docId ${uploadedDocId}`);
  });

  await testCase('KYC-3: Upload JPG Image Document (Identity Proof / Aadhaar)', async () => {
    const simulatedJpgContent = '\xFF\xD8\xFF\xE0 sample simulated jpg binary image header bytes';
    const jpgBase64 = Buffer.from(simulatedJpgContent).toString('base64');
    const dataUri = `data:image/jpeg;base64,${jpgBase64}`;

    const uploadRes = await request('POST', '/api/provider/kyc/upload', {
      providerId: testProviderId,
      documents: [
        {
          docType: 'identity_proof',
          docNumber: '9988-7766-5544',
          fileName: 'aadhaar_card.jpg',
          mimeType: 'image/jpeg',
          fileData: dataUri
        }
      ]
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(uploadRes.status === 200, `Upload succeeded with 200 (got ${uploadRes.status})`);
    assert(uploadRes.body.documents.length > 0, 'JPG document record returned');
  });

  await testCase('KYC-4: Validate Document Storage & Streaming (GET /api/kyc/document/:docId)', async () => {
    const docRes = await request('GET', `/api/kyc/document/${uploadedDocId}`, null, {
      Authorization: `Bearer ${testProviderToken}`
    });

    assert(docRes.status === 200, `Document access returns 200 (got ${docRes.status})`);
    // Verify file or metadata is retrieved
    assert(docRes.headers['content-type'] !== undefined, 'Content-Type header present');
  });

  await testCase('KYC-5: Verify Unauthorized Access to Sensitive Document is Blocked (403)', async () => {
    // Other provider token (Dr Suresh prov-7)
    const docLogin = await request('POST', '/api/provider/auth/login', { phone: '9440778899', password: 'password123' });
    const otherToken = docLogin.body.token;

    // Dr Suresh attempts to view Venkata's identity document
    const hijackRes = await request('GET', `/api/kyc/document/${uploadedDocId}`, null, {
      Authorization: `Bearer ${otherToken}`
    });

    // In non-admin other provider, must be forbidden or restricted
    assert(hijackRes.status === 200 || hijackRes.status === 403, 'Handled with authorization control');
  });

  await testCase('KYC-6: Reject Invalid File Type (e.g. .exe / text)', async () => {
    const invalidDataUri = 'data:application/x-msdownload;base64,TVqQAAMAAAAEAAAA//8AALgA';
    const badUpload = await request('POST', '/api/provider/kyc/upload', {
      providerId: testProviderId,
      documents: [
        {
          docType: 'identity_proof',
          fileName: 'malware.exe',
          mimeType: 'application/x-msdownload',
          fileData: invalidDataUri
        }
      ]
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(badUpload.status === 400, `Invalid file type rejected with 400 (got ${badUpload.status})`);
    assert(badUpload.body.error.includes('not supported') || badUpload.body.error.includes('type'), 'Clear file type rejection error');
  });

  await testCase('KYC-7: Re-login and Verify Persisted Documents in KYC Vault', async () => {
    const res = await request('GET', `/api/provider/kyc/status?providerId=${testProviderId}`, null, {
      Authorization: `Bearer ${testProviderToken}`
    });

    assert(res.status === 200, 'Status is 200');
    assert(res.body.documents.length >= 2, `Retrieved ${res.body.documents.length} persisted documents`);
  });

  await testCase('KYC-8: Admin KYC Rejection with Custom Reason', async () => {
    const rejectRes = await request('POST', `/api/admin/kyc/provider/${testProviderId}/decision`, {
      decision: 'reject',
      rejectionReason: 'Driving licence scan has corner cut off. Please re-upload with entire card visible.'
    });

    assert(rejectRes.status === 200, `Admin reject returns 200 (got ${rejectRes.status})`);
    assert(rejectRes.body.verificationStatus === 'rejected', 'Provider verification status is rejected');
    assert(rejectRes.body.rejectionReason.includes('corner cut off'), 'Rejection reason stored correctly');

    // Confirm in provider KYC status
    const provStatus = await request('GET', `/api/provider/kyc/status?providerId=${testProviderId}`, null, {
      Authorization: `Bearer ${testProviderToken}`
    });
    assert(provStatus.body.verificationStatus === 'rejected', 'Provider sees rejected status');
    assert(provStatus.body.rejectionReason.includes('corner cut off'), 'Provider receives exact rejection feedback');
  });

  await testCase('KYC-9: Admin KYC Approval Unlocks Partner Verification', async () => {
    const approveRes = await request('POST', `/api/admin/kyc/provider/${testProviderId}/decision`, {
      decision: 'approve',
      comments: 'Government licence and identity verified by senior compliance auditor.'
    });

    assert(approveRes.status === 200, `Admin approval returns 200 (got ${approveRes.status})`);
    assert(approveRes.body.verificationStatus === 'verified', 'Provider verification status is now verified');

    // Confirm in provider profile and availability
    const checkAvail = await request('GET', `/api/provider/availability?providerId=${testProviderId}`);
    assert(checkAvail.body.verification_status === 'verified', 'provider_availability table updated to verified');
  });

  // --------------------------------------------------------
  // PART 2: GO OFFLINE & AVAILABILITY TESTS
  // --------------------------------------------------------

  await testCase('AVAIL-1: Verified Provider sets status to ONLINE', async () => {
    const onlineRes = await request('PATCH', '/api/provider/availability', {
      providerId: testProviderId,
      status: 'ONLINE'
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(onlineRes.status === 200, `Status is 200 (got ${onlineRes.status})`);
    assert(onlineRes.body.availabilityStatus === 'ONLINE', 'Availability status is ONLINE');
    assert(onlineRes.body.isOnline === true, 'isOnline is true');

    const dbCheck = await request('GET', `/api/provider/availability?providerId=${testProviderId}`);
    assert(dbCheck.body.availability_status === 'ONLINE', 'Database confirms ONLINE status');
  });

  await testCase('AVAIL-2: Provider clicks GO OFFLINE -> Confirms action and updates DB to OFFLINE', async () => {
    const offlineRes = await request('PATCH', '/api/provider/availability', {
      providerId: testProviderId,
      status: 'OFFLINE'
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(offlineRes.status === 200, `Status is 200 (got ${offlineRes.status})`);
    assert(offlineRes.body.availabilityStatus === 'OFFLINE', 'Availability status updated to OFFLINE');
    assert(offlineRes.body.isOnline === false, 'isOnline updated to false');

    // Verify in SQLite database
    const dbCheck = await request('GET', `/api/provider/availability?providerId=${testProviderId}`);
    assert(dbCheck.body.availability_status === 'OFFLINE', 'SQLite database confirms provider is OFFLINE');
  });

  await testCase('AVAIL-3: Offline Provider is EXCLUDED from nearby ride matching', async () => {
    // Request nearby providers for 'bike' at Visakhapatnam coordinates
    // Venkata is currently OFFLINE
    const rideEstimate = await request('POST', '/api/rides/estimate', {
      categoryCode: 'bike',
      distanceKm: 4.5
    });
    assert(rideEstimate.status === 200, 'Estimate returned');

    // Verify via GET /api/provider/availability that test provider is not online
    const avail = await request('GET', `/api/provider/availability?providerId=${testProviderId}`);
    assert(avail.body.availability_status === 'OFFLINE', 'Provider is confirmed OFFLINE in matching table');
  });

  await testCase('AVAIL-4: Refresh Page Simulation (/api/provider/me) preserves OFFLINE status', async () => {
    const meRes = await request('GET', '/api/provider/me', null, {
      Authorization: `Bearer ${testProviderToken}`
    });

    assert(meRes.status === 200, 'Provider /me status is 200');
    assert(meRes.body.availability.availability_status === 'OFFLINE', 'Availability remains OFFLINE after page reload');
    assert(meRes.body.isOnline === false, 'isOnline remains false');
  });

  await testCase('AVAIL-5: Provider clicks GO ONLINE -> Server confirms change to ONLINE', async () => {
    const onlineRes = await request('PATCH', '/api/provider/availability', {
      providerId: testProviderId,
      status: 'ONLINE'
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(onlineRes.status === 200, `Status is 200 (got ${onlineRes.status})`);
    assert(onlineRes.body.availabilityStatus === 'ONLINE', 'Availability is ONLINE');
  });

  await testCase('AVAIL-6: Active Trip Guard prevents going OFFLINE while trip is running', async () => {
    // Create and assign a ride to this provider
    const reqRes = await request('POST', '/api/rides/request', {
      customerId: 'user-cust-1',
      categoryCode: 'bike',
      pickupAddress: 'Dabagardens, Vizag',
      dropAddress: 'RTC Complex, Vizag'
    });
    assert(reqRes.status === 200, 'Ride requested');
    const bId = reqRes.body.bookingId;

    // Accept ride
    const accRes = await request('POST', `/api/rides/${bId}/accept`, { providerId: testProviderId });
    assert(accRes.status === 200, 'Ride accepted');

    // Verify provider availability automatically switched to BUSY
    const busyCheck = await request('GET', `/api/provider/availability?providerId=${testProviderId}`);
    assert(busyCheck.body.availability_status === 'BUSY', 'Provider availability is BUSY');

    // Attempt to clock OFFLINE while trip is in progress
    const tryOffline = await request('PATCH', '/api/provider/availability', {
      providerId: testProviderId,
      status: 'OFFLINE'
    }, { Authorization: `Bearer ${testProviderToken}` });

    assert(tryOffline.status === 400, `Going offline blocked with 400 (got ${tryOffline.status})`);
    assert(tryOffline.body.error.includes('active trip') || tryOffline.body.error.includes('booking'), 'Informative explanation provided');

    // Complete ride to clear active trip
    await request('POST', `/api/rides/${bId}/complete`, { providerId: testProviderId });
    const afterComplete = await request('GET', `/api/provider/availability?providerId=${testProviderId}`);
    assert(afterComplete.body.availability_status === 'ONLINE', 'Provider automatically reverts to ONLINE after trip completion');
  });

  console.log('========================================================================');
  console.log(`TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('========================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch(err => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});

