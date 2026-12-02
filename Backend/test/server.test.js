import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import env from '../src/config/env.js';

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    // Listen on ephemeral port
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => {
    server.close(resolve);
  });
});

describe('CareerSync AI Backend Verification Tests', () => {
  test('1. Environment Configuration Loading', () => {
    assert.ok(env.PORT, 'PORT should be defined');
    assert.strictEqual(typeof env.PORT, 'number');
    assert.strictEqual(env.API_PREFIX, '/api/v1');
    assert.ok(env.CLIENT_URL, 'CLIENT_URL should be defined');
    assert.ok(env.NODE_ENV, 'NODE_ENV should be defined');
  });

  test('2. Health Check Endpoint (/health)', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.strictEqual(res.status, 200);

    const body = await res.json();
    assert.strictEqual(body.success, true);
    assert.strictEqual(body.message, 'CareerSync AI Backend is healthy');
    assert.strictEqual(body.data.status, 'UP');
    assert.strictEqual(body.data.service, 'CareerSync AI Backend');
    assert.ok(body.data.uptime);
    assert.ok(body.data.timestamp);
  });

  test('3. Versioned Health Check Endpoint (/api/v1/health)', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    assert.strictEqual(res.status, 200);

    const body = await res.json();
    assert.strictEqual(body.success, true);
    assert.strictEqual(body.data.status, 'UP');
  });

  test('4. Root API v1 Information (/api/v1)', async () => {
    const res = await fetch(`${baseUrl}/api/v1`);
    assert.strictEqual(res.status, 200);

    const body = await res.json();
    assert.strictEqual(body.success, true);
    assert.strictEqual(body.data.version, 'v1');
  });

  test('5. 404 Route Not Found Middleware', async () => {
    const res = await fetch(`${baseUrl}/api/v1/non-existent-endpoint`);
    assert.strictEqual(res.status, 404);

    const body = await res.json();
    assert.strictEqual(body.success, false);
    assert.strictEqual(body.error.code, 'ROUTE_NOT_FOUND');
    assert.ok(body.error.message.includes('/api/v1/non-existent-endpoint'));
  });

  test('6. CORS Headers for Allowed Frontend Origin (http://localhost:5173)', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: {
        Origin: 'http://localhost:5173',
      },
    });

    assert.strictEqual(res.status, 200);
    const allowOrigin = res.headers.get('access-control-allow-origin');
    assert.strictEqual(allowOrigin, 'http://localhost:5173');
    const allowCredentials = res.headers.get('access-control-allow-credentials');
    assert.strictEqual(allowCredentials, 'true');
  });

  test('7. CORS Preflight OPTIONS Request', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
      },
    });

    assert.strictEqual(res.status, 204);
    assert.strictEqual(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.ok(res.headers.get('access-control-allow-methods').includes('GET'));
  });

  test('8. CORS Blocking for Unauthorized Origin', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: {
        Origin: 'http://malicious-site.example.com',
      },
    });

    const allowOrigin = res.headers.get('access-control-allow-origin');
    assert.strictEqual(allowOrigin, null);
  });

  test('9. Invalid JSON Body Handling', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: '{"invalid": json...}',
    });

    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.strictEqual(body.success, false);
    assert.strictEqual(body.error.code, 'INVALID_JSON');
  });

  test('10. Challenge management routes require authentication', async () => {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/v1/challenges/manage`),
      fetch(`${baseUrl}/api/v1/challenges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Unauthorized challenge' }),
      }),
    ]);

    for (const response of responses) {
      assert.strictEqual(response.status, 401);
      const body = await response.json();
      assert.strictEqual(body.error.code, 'TOKEN_MISSING');
    }
  });

  test('11. Job and application routes require authentication', async () => {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/v1/jobs`),
      fetch(`${baseUrl}/api/v1/jobs/${'555555555555555555555555'}/applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeId: '666666666666666666666666' }),
      }),
      fetch(`${baseUrl}/api/v1/applications/me`),
    ]);

    for (const response of responses) {
      assert.strictEqual(response.status, 401);
      const body = await response.json();
      assert.strictEqual(body.error.code, 'TOKEN_MISSING');
    }
  });

  test('12. Notification routes require authentication', async () => {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/v1/notifications`),
      fetch(`${baseUrl}/api/v1/notifications/history`),
      fetch(`${baseUrl}/api/v1/notifications/unread-count`),
      fetch(`${baseUrl}/api/v1/notifications/read-all`, { method: 'PATCH' }),
    ]);

    for (const response of responses) {
      assert.strictEqual(response.status, 401);
      const body = await response.json();
      assert.strictEqual(body.error.code, 'TOKEN_MISSING');
    }
  });
});
