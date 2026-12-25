import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRecordingDuration,
  calculateLectureDurationMinutes,
  cleanText,
  normalizeSearch,
  removeDuplicateLines,
  organizeNotes,
  buildShareableText,
} from './lectureUtils.js';
import {
  validateLoginForm,
  validateRegisterForm,
  validateCreateLectureForm,
  hasErrors,
} from './validation.js';

test('formatRecordingDuration formats seconds properly', () => {
  assert.equal(formatRecordingDuration(0), '00:00');
  assert.equal(formatRecordingDuration(65), '01:05');
  assert.equal(formatRecordingDuration(3661), '01:01:01');
});

test('calculateLectureDurationMinutes handles valid and invalid times', () => {
  assert.equal(calculateLectureDurationMinutes('09:00', '10:30'), 90);
  assert.equal(calculateLectureDurationMinutes('', '10:30'), 0);
});

test('cleanText and normalizeSearch normalize text', () => {
  assert.equal(cleanText('  Hello   world  '), 'Hello world');
  assert.equal(normalizeSearch('  WCAG 2.1  '), 'wcag 2.1');
});

test('removeDuplicateLines removes case-insensitive duplicates', () => {
  assert.deepEqual(
    removeDuplicateLines(['Cell division', 'cell division!', 'Mitosis']),
    ['Cell division', 'Mitosis']
  );
});

test('organizeNotes combines board and speech content', () => {
  const result = organizeNotes({
    lectureTitle: 'Algorithms',
    extractedText: 'Big O notation',
    transcription: 'Big O measures worst-case complexity.',
  });
  assert.ok(result.includes('## Board Content'));
  assert.ok(result.includes('## Spoken Lecture'));
});

test('buildShareableText includes key lecture fields', () => {
  const txt = buildShareableText({
    lectureTitle: 'UI Accessibility',
    subject: 'HCI',
    lecturerName: 'Prof. Lee',
    lectureDate: '2026-12-25',
    summary: { shortSummary: 'Focus on contrast and captions.' },
  });
  assert.ok(txt.includes('UI Accessibility'));
  assert.ok(txt.includes('Focus on contrast and captions.'));
});

test('validation utilities catch invalid forms', () => {
  assert.equal(hasErrors(validateLoginForm({ email: 'bad', password: '123' })), true);
  assert.equal(hasErrors(validateLoginForm({ email: 'a@b.com', password: 'password' })), false);
  assert.equal(
    hasErrors(
      validateRegisterForm({
        name: 'Maya',
        email: 'maya@example.com',
        password: 'password',
        confirmPassword: 'other',
      })
    ),
    true
  );
  assert.equal(
    hasErrors(
      validateCreateLectureForm({
        lectureTitle: 'Databases',
        subject: 'CS',
        lectureDate: '2026-12-25',
      })
    ),
    false
  );
});
