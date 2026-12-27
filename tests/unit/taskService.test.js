const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { TaskStore } = require('../../src/store/taskStore');
const { TaskService, isValidDateString } = require('../../src/services/taskService');
const { AppError } = require('../../src/errors');
const { parsePort } = require('../../src/config');

function makeService() {
  return new TaskService(new TaskStore(':memory:'));
}

describe('TaskService unit tests', () => {
  it('validates YYYY-MM-DD calendar dates strictly', () => {
    assert.equal(isValidDateString('2026-12-31'), true);
    assert.equal(isValidDateString('2026-02-31'), false);
    assert.equal(isValidDateString('2024-02-29'), true);
    assert.equal(isValidDateString('2025-02-29'), false);
    assert.equal(isValidDateString('12-31-2026'), false);
    assert.equal(isValidDateString(null), false);
  });

  it('creates a task with defaults and trimmed fields', () => {
    const service = makeService();
    const task = service.createTask({ title: '  Write tests  ', description: '  Cover edge cases  ' });

    assert.ok(task.id);
    assert.equal(task.title, 'Write tests');
    assert.equal(task.description, 'Cover edge cases');
    assert.equal(task.status, 'todo');
    assert.equal(task.priority, 'medium');
    assert.equal(task.due_date, null);
    assert.ok(task.created_at);
    assert.equal(task.created_at, task.updated_at);
  });

  it('rejects invalid task creation payloads with 400 AppError', () => {
    const service = makeService();

    assert.throws(
      () => service.createTask(null),
      (err) => err instanceof AppError && err.statusCode === 400
    );

    assert.throws(
      () => service.createTask({ title: '   ', status: 'blocked', priority: 'urgent', due_date: '2026-02-30' }),
      (err) => err instanceof AppError && err.statusCode === 400 && err.details.length === 4
    );

    assert.throws(
      () => service.createTask({ title: 'x'.repeat(121) }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });

  it('lists and filters tasks by status and priority', () => {
    const service = makeService();
    service.createTask({ title: 'A', status: 'todo', priority: 'high' });
    service.createTask({ title: 'B', status: 'done', priority: 'high' });
    service.createTask({ title: 'C', status: 'todo', priority: 'low' });

    assert.equal(service.listTasks().length, 3);
    assert.deepEqual(
      service.listTasks({ status: 'todo' }).map((t) => t.title),
      ['A', 'C']
    );
    assert.deepEqual(
      service.listTasks({ status: 'todo', priority: 'high' }).map((t) => t.title),
      ['A']
    );
    assert.throws(
      () => service.listTasks({ status: 'unknown' }),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  });

  it('updates allowed fields without allowing id or created_at overrides', () => {
    const service = makeService();
    const created = service.createTask({ title: 'Draft README', priority: 'low' });
    const updated = service.updateTask(created.id, {
      id: 'tampered-id',
      created_at: '1999-01-01T00:00:00.000Z',
      status: 'in_progress',
      priority: 'high',
      due_date: '2026-12-30',
    });

    assert.equal(updated.id, created.id);
    assert.equal(updated.created_at, created.created_at);
    assert.equal(updated.title, 'Draft README');
    assert.equal(updated.status, 'in_progress');
    assert.equal(updated.priority, 'high');
    assert.equal(updated.due_date, '2026-12-30');
  });

  it('rejects empty updates and missing task IDs', () => {
    const service = makeService();
    const created = service.createTask({ title: 'Demo' });

    assert.throws(
      () => service.updateTask(created.id, {}),
      (err) => err instanceof AppError && err.statusCode === 400
    );
    assert.throws(
      () => service.getTaskById('does-not-exist'),
      (err) => err instanceof AppError && err.statusCode === 404
    );
    assert.throws(
      () => service.updateTask('does-not-exist', { status: 'done' }),
      (err) => err instanceof AppError && err.statusCode === 404
    );
    assert.throws(
      () => service.deleteTask('does-not-exist'),
      (err) => err instanceof AppError && err.statusCode === 404
    );
  });

  it('deletes an existing task', () => {
    const service = makeService();
    const created = service.createTask({ title: 'Cleanup' });
    const removed = service.deleteTask(created.id);

    assert.equal(removed.id, created.id);
    assert.equal(service.listTasks().length, 0);
  });

  it('persists tasks across TaskStore instances on disk', (t) => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'task-api-test-'));
    t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

    const filePath = path.join(tempDir, 'nested', 'tasks.json');
    const firstService = new TaskService(new TaskStore(filePath));
    const created = firstService.createTask({ title: 'Persisted task' });

    const reloadedService = new TaskService(new TaskStore(filePath));
    assert.equal(reloadedService.getTaskById(created.id).title, 'Persisted task');
  });

  it('falls back safely when PORT is invalid', () => {
    assert.equal(parsePort('8080', 3000), 8080);
    assert.equal(parsePort('invalid', 3000), 3000);
    assert.equal(parsePort('99999', 3000), 3000);
  });
});
