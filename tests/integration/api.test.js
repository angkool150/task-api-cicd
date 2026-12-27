const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../../src/app');
const { TaskStore } = require('../../src/store/taskStore');

describe('Task API integration tests', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    const app = createApp({ store: new TaskStore(':memory:') });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves metadata, health check, OpenAPI spec, and Swagger UI', async () => {
    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    const root = await rootRes.json();
    assert.equal(root.endpoints, '/api/v1/tasks');

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(typeof health.version, 'string');
    assert.equal(typeof health.uptime_seconds, 'number');

    const specRes = await fetch(`${baseUrl}/openapi.json`);
    assert.equal(specRes.status, 200);
    const spec = await specRes.json();
    assert.ok(spec.paths['/api/v1/tasks']);
    assert.ok(spec.paths['/api/v1/tasks/{id}']);

    const docsRes = await fetch(`${baseUrl}/docs/`);
    assert.equal(docsRes.status, 200);
    assert.match(docsRes.headers.get('content-type') || '', /text\/html/);
  });

  it('supports the full CRUD lifecycle and filtering on /api/v1/tasks', async () => {
    const createRes = await fetch(`${baseUrl}/api/v1/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Build CI/CD pipeline',
        priority: 'high',
        due_date: '2026-12-30',
      }),
    });
    assert.equal(createRes.status, 201);
    const { data: created } = await createRes.json();
    assert.equal(created.title, 'Build CI/CD pipeline');
    assert.equal(created.status, 'todo');

    const listRes = await fetch(`${baseUrl}/api/v1/tasks?priority=high`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.count, 1);
    assert.equal(list.data[0].id, created.id);

    const getRes = await fetch(`${baseUrl}/api/v1/tasks/${created.id}`);
    assert.equal(getRes.status, 200);
    assert.equal((await getRes.json()).data.id, created.id);

    const updateRes = await fetch(`${baseUrl}/api/v1/tasks/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal((await updateRes.json()).data.status, 'done');

    const deleteRes = await fetch(`${baseUrl}/api/v1/tasks/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    assert.equal((await deleteRes.json()).id, created.id);

    const missingRes = await fetch(`${baseUrl}/api/v1/tasks/${created.id}`);
    assert.equal(missingRes.status, 404);
  });

  it('returns 400 on validation errors or malformed JSON and 404 on unknown routes', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/v1/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priority: 'invalid' }),
    });
    assert.equal(invalidRes.status, 400);
    const invalidBody = await invalidRes.json();
    assert.equal(invalidBody.error, 'Validation failed.');
    assert.ok(Array.isArray(invalidBody.details));

    const badJsonRes = await fetch(`${baseUrl}/api/v1/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-valid-json',
    });
    assert.equal(badJsonRes.status, 400);
    assert.match((await badJsonRes.json()).error, /Malformed JSON/);

    const unknownRouteRes = await fetch(`${baseUrl}/api/v1/unknown`);
    assert.equal(unknownRouteRes.status, 404);
  });
});
