const { randomUUID } = require('node:crypto');
const { AppError } = require('../errors');

const VALID_STATUSES = ['todo', 'in_progress', 'done'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 1000;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validateTaskFields(payload, { isCreate }) {
  if (!isPlainObject(payload)) {
    throw new AppError(400, 'Request body must be a JSON object.');
  }

  const errors = [];
  const cleaned = {};

  if (isCreate || payload.title !== undefined) {
    if (typeof payload.title !== 'string' || payload.title.trim().length === 0) {
      errors.push('title is required and must be a non-empty string.');
    } else if (payload.title.trim().length > MAX_TITLE_LENGTH) {
      errors.push(`title must be at most ${MAX_TITLE_LENGTH} characters.`);
    } else {
      cleaned.title = payload.title.trim();
    }
  }

  if (payload.description !== undefined) {
    if (typeof payload.description !== 'string') {
      errors.push('description must be a string.');
    } else if (payload.description.trim().length > MAX_DESCRIPTION_LENGTH) {
      errors.push(`description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
    } else {
      cleaned.description = payload.description.trim();
    }
  } else if (isCreate) {
    cleaned.description = '';
  }

  if (payload.status !== undefined) {
    if (!VALID_STATUSES.includes(payload.status)) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}.`);
    } else {
      cleaned.status = payload.status;
    }
  } else if (isCreate) {
    cleaned.status = 'todo';
  }

  if (payload.priority !== undefined) {
    if (!VALID_PRIORITIES.includes(payload.priority)) {
      errors.push(`priority must be one of: ${VALID_PRIORITIES.join(', ')}.`);
    } else {
      cleaned.priority = payload.priority;
    }
  } else if (isCreate) {
    cleaned.priority = 'medium';
  }

  if (payload.due_date !== undefined) {
    if (payload.due_date === null || payload.due_date === '') {
      cleaned.due_date = null;
    } else if (!isValidDateString(payload.due_date)) {
      errors.push('due_date must be a valid calendar date in YYYY-MM-DD format (or null).');
    } else {
      cleaned.due_date = payload.due_date;
    }
  } else if (isCreate) {
    cleaned.due_date = null;
  }

  if (!isCreate && Object.keys(cleaned).length === 0 && errors.length === 0) {
    errors.push('Provide at least one updatable field: title, description, status, priority, or due_date.');
  }

  if (errors.length > 0) {
    throw new AppError(400, 'Validation failed.', errors);
  }

  return cleaned;
}

class TaskService {
  constructor(store) {
    this.store = store;
  }

  listTasks({ status, priority } = {}) {
    const errors = [];
    if (status !== undefined && !VALID_STATUSES.includes(status)) {
      errors.push(`status filter must be one of: ${VALID_STATUSES.join(', ')}.`);
    }
    if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
      errors.push(`priority filter must be one of: ${VALID_PRIORITIES.join(', ')}.`);
    }
    if (errors.length > 0) {
      throw new AppError(400, 'Invalid query parameter.', errors);
    }

    return this.store.findAll().filter((task) => {
      if (status !== undefined && task.status !== status) return false;
      if (priority !== undefined && task.priority !== priority) return false;
      return true;
    });
  }

  getTaskById(id) {
    const task = this.store.findById(id);
    if (!task) {
      throw new AppError(404, `Task '${id}' not found.`);
    }
    return task;
  }

  createTask(payload) {
    const fields = validateTaskFields(payload, { isCreate: true });
    const now = new Date().toISOString();
    const task = {
      id: randomUUID(),
      ...fields,
      created_at: now,
      updated_at: now,
    };
    return this.store.insert(task);
  }

  updateTask(id, payload) {
    const existing = this.getTaskById(id);
    const fields = validateTaskFields(payload, { isCreate: false });
    const updated = {
      ...existing,
      ...fields,
      id: existing.id,
      created_at: existing.created_at,
      updated_at: new Date().toISOString(),
    };
    return this.store.replace(id, updated);
  }

  deleteTask(id) {
    const removed = this.store.remove(id);
    if (!removed) {
      throw new AppError(404, `Task '${id}' not found.`);
    }
    return removed;
  }
}

module.exports = {
  TaskService,
  VALID_STATUSES,
  VALID_PRIORITIES,
  isValidDateString,
  validateTaskFields,
};
