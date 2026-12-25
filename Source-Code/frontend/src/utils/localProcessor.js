/**
 * Offline Lecture Note Processor (runs 100% locally on Android/iOS/Web).
 * Combines board OCR text & spoken transcription, extracts definitions/keywords,
 * generates transparent extractive summaries strictly from actual lecture content,
 * and filters lectures for offline global search.
 */

import { cleanText, normalizeSearch, removeDuplicateLines } from './lectureUtils.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'shall', 'can', 'this', 'that', 'these', 'those', 'it', 'its',
  'they', 'them', 'their', 'we', 'our', 'you', 'your', 'he', 'she', 'his', 'her',
  'not', 'no', 'so', 'if', 'then', 'than', 'when', 'where', 'why', 'how', 'which',
  'who', 'what', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other',
  'some', 'such', 'only', 'own', 'same', 'too', 'very', 'also', 'just', 'about',
  'into', 'over', 'after', 'before', 'between', 'under', 'again', 'further',
]);

export function splitSentences(text) {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function extractDefinitionsFromText(text, source = 'combined') {
  const sentences = splitSentences(text);
  const defs = [];
  const seenTerms = new Set();

  for (const sentence of sentences) {
    let term = '';
    let definition = '';

    const colonMatch = sentence.match(/^([A-Z][A-Za-z0-9\s\-/()]{1,48}):\s+(.{8,})$/);
    const definedMatch = sentence.match(
      /^([A-Z][A-Za-z0-9\s\-]{1,42})\s+(?:is defined as|refers to|means|is the process of|is a)\s+(.{8,})$/i
    );

    if (colonMatch) {
      term = colonMatch[1].trim();
      definition = colonMatch[2].trim();
    } else if (definedMatch) {
      term = definedMatch[1].trim();
      definition = sentence.trim();
    }

    if (term && definition) {
      const key = term.toLowerCase();
      if (!seenTerms.has(key)) {
        seenTerms.add(key);
        defs.push({
          id: `def_${defs.length + 1}_${key.replace(/[^a-z0-9]/g, '')}`,
          term,
          definition,
          source,
        });
      }
    }
  }

  return defs;
}

export function extractKeywords(text, limit = 10) {
  const words = normalizeSearch(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));

  const counts = new Map();
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

export function combineBoardAndTranscription({
  lectureTitle = 'Untitled Lecture',
  subject = '',
  extractedText = '',
  transcription = '',
}) {
  const boardSentences = removeDuplicateLines(splitSentences(extractedText));
  const speechSentences = removeDuplicateLines(splitSentences(transcription));
  const combinedUnique = removeDuplicateLines([...boardSentences, ...speechSentences]);

  const rawDefs = [
    ...extractDefinitionsFromText(extractedText, 'board'),
    ...extractDefinitionsFromText(transcription, 'audio'),
  ];
  const definitions = [];
  const defKeys = new Set();
  for (const d of rawDefs) {
    const k = d.term.toLowerCase();
    if (!defKeys.has(k)) {
      defKeys.add(k);
      definitions.push(d);
    }
  }

  const keyTopics = extractKeywords(combinedUnique.join(' '), 6).map(
    (k) => k.charAt(0).toUpperCase() + k.slice(1)
  );

  const sections = [`# ${lectureTitle}${subject ? ` (${subject})` : ''}`];
  if (boardSentences.length > 0) {
    sections.push('## Board Highlights');
    sections.push(boardSentences.map((s) => `- ${s}`).join('\n'));
  }
  if (speechSentences.length > 0) {
    sections.push('## Spoken Explanations');
    sections.push(speechSentences.map((s) => `- ${s}`).join('\n'));
  }
  if (definitions.length > 0) {
    sections.push('## Highlighted Definitions');
    sections.push(definitions.map((d) => `- **${d.term}**: ${d.definition}`).join('\n'));
  }
  if (keyTopics.length > 0) {
    sections.push('## Key Topics');
    sections.push(keyTopics.map((t) => `- ${t}`).join('\n'));
  }
  if (boardSentences.length === 0 && speechSentences.length === 0) {
    sections.push(
      'No board text or audio transcription has been added yet. Add board text or a lecture transcript to generate unified notes.'
    );
  }

  return {
    organisedNotes: sections.join('\n\n'),
    keyTopics,
    definitions,
  };
}

export function generateLocalSummary(lecture) {
  const combinedSource = cleanText(
    [lecture.organisedNotes, lecture.extractedText, lecture.transcription]
      .filter(Boolean)
      .join('\n\n')
  );

  if (!combinedSource) {
    throw new Error(
      'Cannot generate a summary yet because this lecture has no board text, transcription, or organised notes.'
    );
  }

  const sentences = removeDuplicateLines(
    splitSentences(
      [lecture.extractedText, lecture.transcription].filter(Boolean).join('\n') ||
        combinedSource
    )
  ).filter((s) => !s.startsWith('#'));

  const keywords = extractKeywords(sentences.join(' '), 10);
  const keyTopics = keywords.slice(0, 5).map((k) => k.charAt(0).toUpperCase() + k.slice(1));
  const definitions = extractDefinitionsFromText(sentences.join('\n'), 'extractive');

  return {
    shortSummary: sentences.slice(0, 2).join(' '),
    detailedSummary: sentences.slice(0, 6).join(' '),
    keyTopics,
    definitions,
    keywords,
    learningPoints: sentences.slice(0, 5),
    provider: 'local-offline-extractive',
    generatedAt: new Date().toISOString(),
    note: 'Generated 100% offline using local extractive analysis of your actual lecture text. No internet or cloud AI service is used.',
  };
}

export function searchLocalLectures(lectures, { q = '', subject = '', date = '', title = '' } = {}) {
  const query = normalizeSearch(q);
  const subjectFilter = normalizeSearch(subject);
  const dateFilter = String(date || '').trim();
  const titleFilter = normalizeSearch(title);

  return (lectures || []).filter((lecture) => {
    if (subjectFilter && !normalizeSearch(lecture.subject).includes(subjectFilter)) {
      return false;
    }
    if (dateFilter && lecture.lectureDate !== dateFilter) {
      return false;
    }
    if (titleFilter && !normalizeSearch(lecture.lectureTitle).includes(titleFilter)) {
      return false;
    }
    if (!query) return true;

    const searchable = [
      lecture.lectureTitle,
      lecture.subject,
      lecture.lecturerName,
      lecture.transcription,
      lecture.extractedText,
      lecture.organisedNotes,
      ...(lecture.keyTopics || []),
      ...(lecture.definitions || []).map((d) => `${d.term} ${d.definition}`),
      lecture.summary?.shortSummary || '',
      lecture.summary?.detailedSummary || '',
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(query);
  });
}
