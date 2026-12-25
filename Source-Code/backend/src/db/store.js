const fs = require('fs');
const path = require('path');

const DEFAULT_DATA_FILE = path.join(__dirname, '..', '..', 'data', 'lecturelens-db.json');

function getDataFilePath() {
  return process.env.DATA_FILE
    ? path.resolve(process.env.DATA_FILE)
    : DEFAULT_DATA_FILE;
}

function ensureStore() {
  const filePath = getDataFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    const initial = { users: [], lectures: [], resetRequests: [] };
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf8');
  }
  return filePath;
}

function readDb() {
  const filePath = ensureStore();
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      lectures: Array.isArray(parsed.lectures) ? parsed.lectures : [],
      resetRequests: Array.isArray(parsed.resetRequests) ? parsed.resetRequests : [],
    };
  } catch {
    return { users: [], lectures: [], resetRequests: [] };
  }
}

function writeDb(data) {
  const filePath = ensureStore();
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

module.exports = {
  readDb,
  writeDb,
  getDataFilePath,
};
