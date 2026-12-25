const { verifyToken } = require('../utils/crypto');
const { readDb } = require('../db/store');

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication token required.' });
  }

  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload || !payload.userId) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === payload.userId);
  if (!user) {
    return res.status(401).json({ error: 'Account no longer exists.' });
  }

  req.user = user;
  next();
}

module.exports = { requireAuth };
