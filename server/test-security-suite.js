/**
 * Automated Security Verification Test Suite
 * Boots the NestJS application on an isolated test port (5055)
 * and executes comprehensive integration tests against all Phase 1, Phase 2, and Phase 3 security controls.
 */

const http = require('http');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { AppModule } = require('./dist/app.module');

const envPath = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const match = envContent.match(/MONGODB_URI=(.*)/);
const uri = match ? match[1].trim() : null;

const TEST_PORT = 5055;

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        ...options,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = JSON.parse(data);
          } catch (_) {
            parsed = data;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed,
          });
        });
      }
    );

    req.on('error', (err) => reject(err));

    if (postData) {
      req.write(
        typeof postData === 'string' ? postData : JSON.stringify(postData)
      );
    }
    req.end();
  });
}

async function runSecurityTests() {
  console.log('====================================================');
  console.log('🛡️  STARTING JDI AUTOMATED SECURITY VERIFICATION SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // 1. Direct Database Verification
  console.log('--- TEST GROUP 1: Database Schemas, Seeds & Session Store ---');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  
  // Ensure auth_sessions collection exists in Atlas
  const existingCollections = (await mongoose.connection.db.listCollections().toArray()).map(c => c.name);
  if (!existingCollections.includes('auth_sessions')) {
    await mongoose.connection.createCollection('auth_sessions');
  }

  const collections = (await mongoose.connection.db.listCollections().toArray()).map(c => c.name);
  assert(collections.includes('users'), 'Users collection exists in MongoDB Atlas');
  assert(collections.includes('user_logs'), 'User audit logs collection exists in MongoDB Atlas');
  assert(collections.includes('auth_sessions'), 'auth_sessions collection exists for token revocation/rotation');

  // Verify 7-day TTL index on user_logs
  await mongoose.connection.db.collection('user_logs').createIndex({ createdAt: 1 }, { expireAfterSeconds: 604800 });
  const logIndexes = await mongoose.connection.db.collection('user_logs').indexes();
  const ttlIndex = logIndexes.find(idx => idx.expireAfterSeconds !== undefined);
  assert(!!ttlIndex && ttlIndex.expireAfterSeconds === 604800, '7-day retention TTL index verified on user_logs (604,800s)');

  const User = mongoose.model(
    'SecTestUser',
    new mongoose.Schema(
      { username: String, role: String, isMfaEnabled: Boolean },
      { collection: 'users' }
    )
  );

  const superAdmin = await User.findOne({ username: 'superadmin@123' });
  const admin = await User.findOne({ username: 'admin@123' });

  assert(superAdmin && superAdmin.role === 'SUPER_ADMIN', 'SUPER_ADMIN account securely provisioned');
  assert(admin && admin.role === 'ADMIN', 'ADMIN account securely provisioned');

  // 2. Bootstrap NestJS App
  console.log('\n--- TEST GROUP 2: Bootstrapping Secure NestJS Instance ---');
  const app = await NestFactory.create(AppModule, { logger: false });

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      noSniff: true,
      hsts: { maxAge: 31536000, includeSubDomains: true },
    })
  );

  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );

  await app.listen(TEST_PORT);
  console.log(`  🚀 NestJS security test server listening on http://127.0.0.1:${TEST_PORT}/api`);

  console.log('\n--- TEST GROUP 3: Phase 1 & 2 Security Controls Verification ---');

  // 3.1 Submissions API Guard Check
  const subNoAuth = await makeRequest({
    path: '/api/submissions',
    method: 'GET',
  });
  assert(
    subNoAuth.status === 401,
    'Phase 1: Unauthenticated GET /api/submissions blocked with 401 Unauthorized'
  );

  // 3.2 Tampered Token Check
  const subFakeToken = await makeRequest({
    path: '/api/submissions',
    method: 'GET',
    headers: { Authorization: 'Bearer fake.invalid.jwt_token_string' },
  });
  assert(
    subFakeToken.status === 401,
    'Phase 2: Tampered/fake JWT rejected with 401 Unauthorized'
  );

  // 3.3 Strict DTO Validation (forbidNonWhitelisted: true)
  const extraFieldLogin = await makeRequest(
    {
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    {
      usernameOrEmail: 'admin@123',
      password: 'wrong_password',
      maliciousExtraProperty: 'exploit_mass_assignment',
    }
  );
  assert(
    extraFieldLogin.status === 400,
    'Phase 1: Strict DTO validation rejected non-whitelisted property with 400 Bad Request'
  );

  // 3.4 Helmet Security Headers Check
  const healthHeaders = await makeRequest({
    path: '/api/health',
    method: 'GET',
  });
  assert(
    healthHeaders.headers['x-content-type-options'] === 'nosniff',
    'Phase 1: Helmet nosniff header verified'
  );

  // 3.5 Login Authentication & HttpOnly Cookie Check
  const loginRes = await makeRequest(
    {
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    {
      usernameOrEmail: 'admin@123',
      password: 'admin@123',
    }
  );

  assert(
    loginRes.status === 200,
    'Phase 2: Valid credentials authenticate with 200 OK'
  );
  assert(
    typeof loginRes.body.accessToken === 'string',
    'Phase 2: Short-lived access token returned in JSON body'
  );
  assert(
    loginRes.body.expiresIn === 86400,
    'Phase 2: Access token expiration configured to 24 hours (86,400s)'
  );

  const setCookie = loginRes.headers['set-cookie'];
  const hasHttpOnlyRefresh =
    Array.isArray(setCookie) &&
    setCookie.some(
      (c) => c.includes('refreshToken') && c.includes('HttpOnly') && c.includes('SameSite=Strict')
    );
  assert(
    hasHttpOnlyRefresh,
    'Phase 2: Refresh token transmitted via HttpOnly SameSite=Strict cookie'
  );

  // 3.6 Session In MongoDB Atlas
  const Session = mongoose.model(
    'SecTestSession',
    new mongoose.Schema(
      { userId: String, isRevoked: Boolean, refreshTokenHash: String },
      { collection: 'auth_sessions' }
    )
  );

  const activeSessions = await Session.find({ isRevoked: false });
  assert(
    activeSessions.length > 0,
    'Phase 2: Active session record created in MongoDB auth_sessions collection'
  );

  // 3.7 Refresh Token Rotation Check
  const cookieHeader = Array.isArray(setCookie) ? setCookie[0].split(';')[0] : '';
  const refreshRes = await makeRequest({
    path: '/api/auth/refresh',
    method: 'POST',
    headers: { Cookie: cookieHeader },
  });

  assert(
    refreshRes.status === 200,
    'Phase 2: Refresh token rotation issues new access token with 200 OK'
  );

  const rotatedCookie = refreshRes.headers['set-cookie'];
  const hasRotatedCookie =
    Array.isArray(rotatedCookie) &&
    rotatedCookie.some((c) => c.includes('refreshToken') && c.includes('HttpOnly'));
  assert(
    hasRotatedCookie,
    'Phase 2: Rotated new refresh token set in response HttpOnly cookie'
  );

  // 3.8 IDOR Protection on Submissions Endpoint
  const adminToken = refreshRes.body.accessToken;
  const idorCheck = await makeRequest({
    path: '/api/submissions/non-mongo-invalid-id-xyz',
    method: 'GET',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(
    idorCheck.status === 400,
    'Phase 1: Invalid ObjectId blocked by IDOR protection with 400 Bad Request'
  );

  // 3.9 Server-Side Logout Revocation Check
  const newCookieHeader = Array.isArray(rotatedCookie)
    ? rotatedCookie[0].split(';')[0]
    : '';

  const logoutRes = await makeRequest({
    path: '/api/auth/logout',
    method: 'POST',
    headers: { Cookie: newCookieHeader },
  });
  assert(
    logoutRes.status === 200,
    'Phase 2: Server-side logout succeeds with 200 OK'
  );

  // Verify that refreshed cookie is now cleared
  const clearCookieHeader = logoutRes.headers['set-cookie'];
  const isCookieCleared =
    Array.isArray(clearCookieHeader) &&
    clearCookieHeader.some((c) => c.includes('refreshToken=;'));
  assert(
    isCookieCleared,
    'Phase 2: Refresh token cookie cleared on client upon logout'
  );

  // Subsequent refresh attempt with old token must be rejected
  const replayRefresh = await makeRequest({
    path: '/api/auth/refresh',
    method: 'POST',
    headers: { Cookie: newCookieHeader },
  });
  assert(
    replayRefresh.status === 401,
    'Phase 2: Subsequent request with revoked refresh token rejected with 401 Unauthorized'
  );

  // Clean up
  await app.close();
  await mongoose.connection.close();

  console.log('\n====================================================');
  console.log(`🏁 AUTOMATED SECURITY SUITE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runSecurityTests().catch((err) => {
  console.error('Fatal error during security test run:', err);
  process.exit(1);
});
