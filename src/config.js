const path = require('node:path');
const fs = require('node:fs');
const dotenv = require('dotenv');
const pkg = require('../package.json');

dotenv.config();

function parsePort(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
    return parsed;
  }
  return fallback;
}

function readBuildCommit() {
  if (process.env.RENDER_GIT_COMMIT) return process.env.RENDER_GIT_COMMIT;
  if (process.env.COMMIT_SHA) return process.env.COMMIT_SHA;

  const buildInfoPath = path.join(__dirname, '..', 'build-info.json');
  if (fs.existsSync(buildInfoPath)) {
    try {
      const info = JSON.parse(fs.readFileSync(buildInfoPath, 'utf8'));
      return info.commit || null;
    } catch {
      return null;
    }
  }
  return null;
}

const config = {
  port: parsePort(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  dataFile: process.env.DATA_FILE || path.join(process.cwd(), 'data', 'tasks.json'),
  version: pkg.version,
  commit: readBuildCommit(),
};

module.exports = { config, parsePort };
