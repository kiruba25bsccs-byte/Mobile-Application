/**
 * Reusable pure lecture utility functions with JSDoc documentation (Prompt 19).
 */

/**
 * Format an ISO date string or YYYY-MM-DD string into a readable date.
 * @param {string} dateInput
 * @returns {string}
 */
export function formatDate(dateInput) {
  if (!dateInput) return 'Not set';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format an ISO timestamp into HH:MM AM/PM.
 * @param {string} timeInput
 * @returns {string}
 */
export function formatTime(timeInput) {
  if (!timeInput) return '';
  const date = new Date(timeInput);
  if (Number.isNaN(date.getTime())) return String(timeInput);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format a duration in seconds into MM:SS or HH:MM:SS.
 * @param {number} seconds
 * @returns {string}
 */
export function formatRecordingDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * Calculate duration in minutes between two HH:MM strings.
 * @param {string} startTime
 * @param {string} endTime
 * @returns {number}
 */
export function calculateLectureDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

/**
 * Clean whitespace and OCR line breaks.
 * @param {string} text
 * @returns {string}
 */
export function cleanText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Normalize text for case-insensitive search.
 * @param {string} text
 * @returns {string}
 */
export function normalizeSearch(text) {
  return cleanText(text).toLowerCase();
}

/**
 * Detect and remove duplicate lines while preserving original order.
 * @param {string[]} lines
 * @returns {string[]}
 */
export function removeDuplicateLines(lines) {
  const seen = new Set();
  const output = [];
  for (const line of lines || []) {
    const key = normalizeSearch(line).replace(/[^\w\s]/g, '');
    if (!key) continue;
    if (!seen.has(key)) {
      seen.add(key);
      output.push(line.trim());
    }
  }
  return output;
}

/**
 * Client-side helper to organize board text and transcription into readable Markdown notes.
 * @param {{ lectureTitle?: string, extractedText?: string, transcription?: string }} params
 * @returns {string}
 */
export function organizeNotes({ lectureTitle = 'Lecture', extractedText = '', transcription = '' }) {
  const board = removeDuplicateLines(cleanText(extractedText).split(/\n+/));
  const speech = removeDuplicateLines(cleanText(transcription).split(/(?<=[.!?])\s+|\n+/));
  const parts = [`# ${lectureTitle}`];
  if (board.length) {
    parts.push('## Board Content\n' + board.map((b) => `- ${b}`).join('\n'));
  }
  if (speech.length) {
    parts.push('## Spoken Lecture\n' + speech.map((s) => `- ${s}`).join('\n'));
  }
  return parts.join('\n\n');
}

/**
 * Format a lecture into shareable plain text for native Share sheet.
 * @param {object} lecture
 * @returns {string}
 */
export function buildShareableText(lecture) {
  if (!lecture) return '';
  const sections = [
    `LectureLens Notes: ${lecture.lectureTitle}`,
    `Subject: ${lecture.subject || 'N/A'}`,
    `Lecturer: ${lecture.lecturerName || 'N/A'}`,
    `Date: ${formatDate(lecture.lectureDate)}`,
  ];
  if (lecture.summary?.shortSummary) {
    sections.push(`\nSummary:\n${lecture.summary.shortSummary}`);
  }
  if (lecture.definitions?.length) {
    sections.push(
      `\nKey Definitions:\n${lecture.definitions
        .map((d) => `• ${d.term}: ${d.definition}`)
        .join('\n')}`
    );
  }
  if (lecture.organisedNotes) {
    sections.push(`\nOrganised Notes:\n${lecture.organisedNotes}`);
  }
  return sections.join('\n');
}
