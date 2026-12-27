const fs = require('node:fs');
const path = require('node:path');

// Minimal JSON-file store (or pure in-memory when filePath === ':memory:').
// shortcut: whole-file read/write is single-process only; swap for SQLite/Postgres if scaling beyond one instance.
class TaskStore {
  constructor(filePath = ':memory:') {
    this.filePath = filePath;
    this.isMemory = filePath === ':memory:';
    this.tasks = this.isMemory ? [] : this._readFromDisk();
  }

  _readFromDisk() {
    if (!fs.existsSync(this.filePath)) return [];
    const raw = fs.readFileSync(this.filePath, 'utf8').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Invalid task data format in ${this.filePath}: expected an array.`);
    }
    return parsed;
  }

  _persist() {
    if (this.isMemory) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    // Atomic replace so an interrupted write cannot leave a truncated JSON file.
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.tasks, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  findAll() {
    return this.tasks.map((task) => ({ ...task }));
  }

  findById(id) {
    const task = this.tasks.find((item) => item.id === id);
    return task ? { ...task } : null;
  }

  insert(task) {
    this.tasks.push({ ...task });
    this._persist();
    return { ...task };
  }

  replace(id, updatedTask) {
    const index = this.tasks.findIndex((item) => item.id === id);
    if (index === -1) return null;
    this.tasks[index] = { ...updatedTask };
    this._persist();
    return { ...updatedTask };
  }

  remove(id) {
    const index = this.tasks.findIndex((item) => item.id === id);
    if (index === -1) return null;
    const [removed] = this.tasks.splice(index, 1);
    this._persist();
    return { ...removed };
  }
}

module.exports = { TaskStore };
