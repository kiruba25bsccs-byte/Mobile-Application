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

/**
 * Normalize whitespace and remove stray OCR artifacts.
 * @param {string} text
 * @returns {string}
 */
function cleanText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Normalize a string for case-insensitive search matching.
 * @param {string} text
 * @returns {string}
 */
function normalizeSearch(text) {
  return cleanText(text).toLowerCase();
}

/**
 * Split text into meaningful sentences/lines.
 * @param {string} text
 * @returns {string[]}
 */
function splitSentences(text) {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Detect and remove duplicate sentences while preserving order.
 * @param {string[]} items
 * @returns {string[]}
 */
function deduplicateLines(items) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const key = normalizeSearch(item).replace(/[^\w\s]/g, '');
    if (!key) continue;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

/**
 * Extract definition pairs from text matching common classroom patterns
 * (e.g., "Term: explanation", "Term is defined as ...", "Term refers to ...").
 * @param {string} text
 * @returns {Array<{id: string, term: string, definition: string, source: string}>}
 */
function extractDefinitionsFromText(text, source = 'combined') {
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

/**
 * Extract top keywords from text by frequency excluding stop words.
 * @param {string} text
 * @param {number} [limit=10]
 * @returns {string[]}
 */
function extractKeywords(text, limit = 10) {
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

/**
 * Combine board OCR text and lecture audio transcription into structured unified notes.
 * Never discards important information; deduplicates repeated sentences and groups under headings.
 * @param {{ lectureTitle?: string, subject?: string, extractedText?: string, transcription?: string }} input
 * @returns {{ organisedNotes: string, keyTopics: string[], definitions: Array<object> }}
 */
function combineBoardAndTranscription({
  lectureTitle = 'Untitled Lecture',
  subject = '',
  extractedText = '',
  transcription = '',
}) {
  const boardSentences = deduplicateLines(splitSentences(extractedText));
  const speechSentences = deduplicateLines(splitSentences(transcription));

  const combinedUnique = deduplicateLines([...boardSentences, ...speechSentences]);
  const definitions = [
    ...extractDefinitionsFromText(extractedText, 'board'),
    ...extractDefinitionsFromText(transcription, 'audio'),
  ];
  const uniqueDefs = [];
  const defKeys = new Set();
  for (const d of definitions) {
    const k = d.term.toLowerCase();
    if (!defKeys.has(k)) {
      defKeys.add(k);
      uniqueDefs.push(d);
    }
  }

  const allText = combinedUnique.join(' ');
  const keyTopics = extractKeywords(allText, 6).map(
    (k) => k.charAt(0).toUpperCase() + k.slice(1)
  );

  const sections = [];
  sections.push(`# ${lectureTitle}${subject ? ` (${subject})` : ''}`);

  if (boardSentences.length > 0) {
    sections.push('## Board Highlights');
    sections.push(boardSentences.map((s) => `- ${s}`).join('\n'));
  }

  if (speechSentences.length > 0) {
    sections.push('## Spoken Explanations');
    sections.push(speechSentences.map((s) => `- ${s}`).join('\n'));
  }

  if (uniqueDefs.length > 0) {
    sections.push('## Highlighted Definitions');
    sections.push(uniqueDefs.map((d) => `- **${d.term}**: ${d.definition}`).join('\n'));
  }

  if (keyTopics.length > 0) {
    sections.push('## Key Topics');
    sections.push(keyTopics.map((t) => `- ${t}`).join('\n'));
  }

  if (boardSentences.length === 0 && speechSentences.length === 0) {
    sections.push(
      'No board text or audio transcription has been added yet. Capture a board photo or record the lecture to generate unified notes.'
    );
  }

  return {
    organisedNotes: sections.join('\n\n'),
    keyTopics,
    definitions: uniqueDefs,
  };
}

module.exports = {
  cleanText,
  normalizeSearch,
  splitSentences,
  deduplicateLines,
  extractDefinitionsFromText,
  extractKeywords,
  combineBoardAndTranscription,
};
