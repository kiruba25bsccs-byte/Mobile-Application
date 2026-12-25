import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256, hashPassword, verifyPassword, generateId } from './localCrypto.js';
import {
  combineBoardAndTranscription,
  generateLocalSummary,
  searchLocalLectures,
} from './localProcessor.js';

test('localCrypto: sha256 produces deterministic hex digest', () => {
  assert.equal(sha256('abc').length, 64);
  assert.equal(sha256('abc'), sha256('abc'));
  assert.notEqual(sha256('abc'), sha256('def'));
});

test('localCrypto: salted password hash & verify work offline', () => {
  const hash1 = hashPassword('MySecretPass123');
  const hash2 = hashPassword('MySecretPass123');
  assert.ok(hash1.includes(':'));
  assert.notEqual(hash1, hash2); // random salt each time
  assert.equal(verifyPassword('MySecretPass123', hash1), true);
  assert.equal(verifyPassword('WrongPass', hash1), false);

  // Verify UTF-8 / Unicode passwords hash properly
  const uniHash = hashPassword('Pässwörd🔒2026');
  assert.equal(verifyPassword('Pässwörd🔒2026', uniHash), true);
  assert.equal(verifyPassword('Password2026', uniHash), false);
});

test('localCrypto: generateId creates unique prefixed ids', () => {
  const a = generateId('lec');
  const b = generateId('lec');
  assert.ok(a.startsWith('lec_'));
  assert.notEqual(a, b);
});

test('localProcessor: combineBoardAndTranscription organizes real content', () => {
  const result = combineBoardAndTranscription({
    lectureTitle: 'Cell Biology',
    subject: 'Biology',
    extractedText: 'Mitochondria: Organelle responsible for cellular energy production.',
    transcription: 'Mitochondria generate ATP inside eukaryotic cells.',
  });
  assert.ok(result.organisedNotes.includes('## Board Highlights'));
  assert.ok(result.organisedNotes.includes('## Spoken Explanations'));
  assert.ok(result.definitions.some((d) => d.term === 'Mitochondria'));
});

test('localProcessor: generateLocalSummary works strictly from lecture content', () => {
  const summary = generateLocalSummary({
    lectureTitle: 'Algorithms',
    extractedText: 'Recursion: A function calling itself to solve smaller subproblems.',
    transcription: 'Every recursive function needs a base case to terminate.',
  });
  assert.equal(summary.provider, 'local-offline-extractive');
  assert.ok(summary.shortSummary.length > 0);
  assert.ok(summary.definitions.length >= 1);
  assert.throws(() =>
    generateLocalSummary({ lectureTitle: 'Empty', extractedText: '', transcription: '' })
  );
});

test('localProcessor: searchLocalLectures filters by query, subject, and date', () => {
  const lectures = [
    {
      id: '1',
      lectureTitle: 'Neural Networks',
      subject: 'AI',
      lectureDate: '2026-12-25',
      transcription: 'Backpropagation updates weights.',
    },
    {
      id: '2',
      lectureTitle: 'Thermodynamics',
      subject: 'Physics',
      lectureDate: '2026-12-24',
      transcription: 'Entropy measures disorder.',
    },
  ];
  assert.equal(searchLocalLectures(lectures, { q: 'entropy' }).length, 1);
  assert.equal(searchLocalLectures(lectures, { subject: 'AI' }).length, 1);
  assert.equal(searchLocalLectures(lectures, { date: '2026-12-24' })[0].id, '2');
});
