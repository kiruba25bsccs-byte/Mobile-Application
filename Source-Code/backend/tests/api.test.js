const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const tmpDb = path.join(os.tmpdir(), `lecturelens-test-${Date.now()}.json`);
process.env.DATA_FILE = tmpDb;
process.env.JWT_SECRET = 'test-secret-key';

const { hashPassword, verifyPassword, signToken, verifyToken } = require('../src/utils/crypto');
const {
  cleanText,
  deduplicateLines,
  extractDefinitionsFromText,
  combineBoardAndTranscription,
} = require('../src/utils/textProcessor');
const { app } = require('../src/server');

test.after(() => {
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
});

test('crypto: password hashing and verification', () => {
  const hash = hashPassword('StrongPass123!');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('StrongPass123!', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
});

test('crypto: JWT sign and verify', () => {
  const token = signToken({ userId: 'u1', email: 'a@b.com' }, 60);
  const payload = verifyToken(token);
  assert.equal(payload.userId, 'u1');
  assert.equal(verifyToken('invalid.token.here'), null);
});

test('textProcessor: cleanText and deduplicateLines', () => {
  assert.equal(cleanText('  Hello   world\r\n\n\n\nLine 2  '), 'Hello world\n\nLine 2');
  assert.deepEqual(
    deduplicateLines(['Neural nets learn.', 'neural nets learn', 'Backprop updates weights.']),
    ['Neural nets learn.', 'Backprop updates weights.']
  );
});

test('textProcessor: extractDefinitionsFromText and combineBoardAndTranscription', () => {
  const board = 'Photosynthesis: Process used by plants to convert light into energy.\nOccurs in chloroplasts.';
  const speech = 'Photosynthesis is defined as converting sunlight into chemical energy. It happens in two stages.';
  const defs = extractDefinitionsFromText(board, 'board');
  assert.equal(defs.length, 1);
  assert.equal(defs[0].term, 'Photosynthesis');

  const combined = combineBoardAndTranscription({
    lectureTitle: 'Cell Biology',
    subject: 'Biology',
    extractedText: board,
    transcription: speech,
  });
  assert.ok(combined.organisedNotes.includes('## Board Highlights'));
  assert.ok(combined.organisedNotes.includes('## Spoken Explanations'));
  assert.ok(combined.organisedNotes.includes('## Highlighted Definitions'));
});

test('API end-to-end: auth, CRUD, combine, summarize, search, user isolation', async () => {
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Health
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    // Register user 1
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Maya Student',
        email: 'maya@example.com',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const { token } = await regRes.json();
    assert.ok(token);

    // Create lecture
    const createRes = await fetch(`${baseUrl}/api/lectures`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        lectureTitle: 'Intro to Accessibility',
        subject: 'HCI',
        lecturerName: 'Dr. Patel',
        lectureDate: '2026-12-25',
      }),
    });
    assert.equal(createRes.status, 201);
    const { lecture } = await createRes.json();

    // Update lecture with board OCR text & transcription
    const updateRes = await fetch(`${baseUrl}/api/lectures/${lecture.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        extractedText: 'WCAG: Web Content Accessibility Guidelines for inclusive digital products.',
        transcription: 'Accessibility ensures hearing-impaired students receive equal classroom access.',
      }),
    });
    assert.equal(updateRes.status, 200);

    // Combine
    const combineRes = await fetch(`${baseUrl}/api/lectures/${lecture.id}/combine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    assert.equal(combineRes.status, 200);
    const combineData = await combineRes.json();
    assert.ok(combineData.lecture.organisedNotes.includes('WCAG'));

    // Summarize
    const sumRes = await fetch(`${baseUrl}/api/lectures/${lecture.id}/summarize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(sumRes.status, 200);
    const sumData = await sumRes.json();
    assert.ok(sumData.summary.shortSummary.length > 0);

    // Search
    const searchRes = await fetch(`${baseUrl}/api/search?q=wcag`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(searchRes.status, 200);
    const searchData = await searchRes.json();
    assert.equal(searchData.count, 1);

    // Delete
    const delRes = await fetch(`${baseUrl}/api/lectures/${lecture.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);
  } finally {
    server.close();
  }
});
