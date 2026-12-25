/**
 * Pure-JavaScript SHA-256 and salted password hashing for offline React Native / Hermes / Web.
 * Ensures user passwords are NEVER stored in plain text locally.
 */

function rightRotate(value, amount) {
  return (value >>> amount) | (value << (32 - amount));
}

function toUtf8BinaryString(str) {
  return unescape(encodeURIComponent(String(str)));
}

/**
 * Constant-time string comparison to reduce timing side-channel risk.
 */
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Pure JS SHA-256 hash supporting full UTF-8 strings, returning lowercase hex.
 * @param {string} str
 * @returns {string}
 */
export function sha256(str) {
  const ascii = toUtf8BinaryString(str);
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;

  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let input = ascii + '\x80';
  while ((input.length % 64) - 56) input += '\x00';

  for (let i = 0; i < input.length; i++) {
    const j = input.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

/**
 * Generate a local unique ID with prefix.
 * @param {string} prefix
 * @returns {string}
 */
export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}${rand2}`;
}

/**
 * Generate a random hex salt.
 * @returns {string}
 */
export function generateSalt() {
  return sha256(`${Date.now()}_${Math.random()}_${Math.random()}`).slice(0, 32);
}

/**
 * Hash a password using per-user random salt + iterated SHA-256 stretching.
 * @param {string} password
 * @returns {string} format: "salt:iterations:hash"
 */
export function hashPassword(password) {
  const salt = generateSalt();
  const iterations = 2000;
  let derived = sha256(`${salt}:${password}:lecturelens-v2`);
  for (let i = 0; i < iterations; i++) {
    derived = sha256(`${derived}:${salt}:${i}`);
  }
  return `${salt}:${iterations}:${derived}`;
}

/**
 * Verify a plain-text password against a stored "salt:iterations:hash" string.
 * Supports both v2 (2000-round domain-separated) and legacy v1 hashes.
 * @param {string} password
 * @param {string} stored
 * @returns {boolean}
 */
export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [salt, iterStr, expectedHash] = parts;
  const iterations = Number(iterStr);
  if (!salt || !expectedHash || !Number.isFinite(iterations) || iterations < 1) {
    return false;
  }

  // Try current v2 scheme first
  let derivedV2 = sha256(`${salt}:${password}:lecturelens-v2`);
  for (let i = 0; i < iterations; i++) {
    derivedV2 = sha256(`${derivedV2}:${salt}:${i}`);
  }
  if (timingSafeEqual(derivedV2, expectedHash)) return true;

  // Backward compatibility for accounts created with v1 hash (1000 rounds)
  if (iterations === 1000) {
    let derivedV1 = `${salt}:${password}`;
    for (let i = 0; i < iterations; i++) {
      derivedV1 = sha256(`${derivedV1}:${salt}`);
    }
    return timingSafeEqual(derivedV1, expectedHash);
  }
  return false;
}
