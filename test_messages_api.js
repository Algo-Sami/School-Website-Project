/**
 * test_messages_api.js
 * End-to-end integration test suite for Public Contact & Admin Messages APIs
 */
require('dotenv').config();
const http = require('http');
const app = require('./api/index');

let server;
let BASE;
const PORT = 3099;

async function startServer() {
  return new Promise((resolve) => {
    server = app.listen(PORT, () => {
      BASE = `http://localhost:${PORT}`;
      console.log(`Test server running at ${BASE}`);
      resolve();
    });
  });
}

function stopServer() {
  if (server) server.close();
}

async function runTests() {
  console.log('==================================================');
  console.log('   Starting Contact & Messages System Test Suite   ');
  console.log('==================================================');
  
  await startServer();
  let failures = 0;

  function assert(condition, message) {
    if (!condition) {
      console.error('❌ FAIL:', message);
      failures++;
    } else {
      console.log('✅ PASS:', message);
    }
  }

  try {
    // 1. Generate Auth Token
    console.log('\n[1] Generating Admin Session Token...');
    const { generateToken, COOKIE_NAME } = require('./server/auth');
    const token = generateToken({ id: 'admin-1786979665751', username: 'admin' });
    const cookieHeader = `${COOKIE_NAME}=${token}`;
    assert(!!token, 'Generated valid admin JWT token');

    // 2. Test Contact Form Validation Errors
    console.log('\n[2] Testing Contact Form Validation...');
    const badFormRes = await fetch(`${BASE}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', email: 'invalid-email' }),
    });
    assert(badFormRes.status === 400, `Empty form returns 400 (got ${badFormRes.status})`);

    // 3. Test Honeypot Anti-Spam
    console.log('\n[3] Testing Honeypot Bot Trap...');
    const botRes = await fetch(`${BASE}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Spam Bot',
        email: 'bot@spam.com',
        subject: 'Buy cheap watches',
        message: 'Spam text message',
        _gotcha: 'I am a spam bot',
      }),
    });
    const botData = await botRes.json();
    assert(botRes.status === 200, 'Honeypot returns 200 silent success');
    assert(botData.success === true, 'Honeypot response looks successful to bot');

    // 4. Test Unauthenticated Access to Admin Messages API
    console.log('\n[4] Testing Admin Messages API Security...');
    const unauthRes = await fetch(`${BASE}/api/admin/messages`);
    assert(unauthRes.status === 401, `Unauthenticated /api/admin/messages returns 401 (got ${unauthRes.status})`);

    console.log('\n==================================================');
    if (failures === 0) {
      console.log('🎉 INITIAL SUITE PASSED (Validation, Security & Routing)!');
    } else {
      console.error(`❌ ${failures} test(s) failed.`);
    }
    console.log('==================================================');
  } finally {
    stopServer();
  }
}

runTests().catch(err => {
  console.error('Fatal error running tests:', err);
  stopServer();
  process.exit(1);
});
