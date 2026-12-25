const fs = require('fs');
const {
  cleanText,
  splitSentences,
  deduplicateLines,
  extractDefinitionsFromText,
  extractKeywords,
} = require('../utils/textProcessor');

/**
 * Perform OCR on a saved image file using OCR.space if OCR_SPACE_API_KEY is set.
 * Never fabricates fake OCR text.
 * @param {string} filePath
 * @returns {Promise<{ text: string, provider: string, configured: boolean, warning?: string }>}
 */
async function extractTextFromImage(filePath) {
  const apiKey = process.env.OCR_SPACE_API_KEY;
  if (!apiKey) {
    return {
      text: '',
      provider: 'none',
      configured: false,
      warning:
        'OCR service is not configured. Set OCR_SPACE_API_KEY in backend .env to enable automatic board text extraction, or enter/edit the board text manually.',
    };
  }

  const fileBuffer = fs.readFileSync(filePath);
  const base64Image = `data:image/jpeg;base64,${fileBuffer.toString('base64')}`;
  const form = new FormData();
  form.append('base64Image', base64Image);
  form.append('language', 'eng');
  form.append('isOverlayRequired', 'false');

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: { apikey: apiKey },
    body: form,
  });

  if (!response.ok) {
    throw new Error(`OCR API returned HTTP ${response.status}`);
  }

  const data = await response.json();
  if (data.IsErroredOnProcessing) {
    throw new Error(data.ErrorMessage?.join(' ') || 'OCR processing failed');
  }

  const parsedText = (data.ParsedResults || [])
    .map((r) => r.ParsedText || '')
    .join('\n');

  return {
    text: cleanText(parsedText),
    provider: 'ocr.space',
    configured: true,
  };
}

/**
 * Transcribe an audio file using OpenAI Whisper if OPENAI_API_KEY is set.
 * Never fabricates fake transcription text.
 * @param {string} filePath
 * @param {string} [mimeType]
 * @returns {Promise<{ text: string, provider: string, configured: boolean, warning?: string }>}
 */
async function transcribeAudioFile(filePath, mimeType = 'audio/m4a') {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      text: '',
      provider: 'none',
      configured: false,
      warning:
        'Speech-to-text service is not configured. Set OPENAI_API_KEY in backend .env to enable automatic Whisper transcription, or type/edit the transcription manually.',
    };
  }

  const fileBuffer = fs.readFileSync(filePath);
  const ext = filePath.split('.').pop() || 'm4a';
  const blob = new Blob([fileBuffer], { type: mimeType });
  const form = new FormData();
  form.append('file', blob, `lecture.${ext}`);
  form.append('model', 'whisper-1');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Transcription API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return {
    text: cleanText(data.text || ''),
    provider: 'openai-whisper',
    configured: true,
  };
}

/**
 * Generate structured summary, topics, definitions, keywords, and learning points
 * from actual lecture text. Uses OpenAI when OPENAI_API_KEY is set; otherwise runs
 * transparent extractive analysis over the real lecture content (never hardcoded text).
 * @param {{ lectureTitle: string, subject?: string, extractedText?: string, transcription?: string, organisedNotes?: string }} lecture
 */
async function generateLectureSummary(lecture) {
  const combinedSource = cleanText(
    [lecture.organisedNotes, lecture.extractedText, lecture.transcription]
      .filter(Boolean)
      .join('\n\n')
  );

  if (!combinedSource) {
    const err = new Error(
      'Cannot generate a summary because this lecture has no board text, transcription, or organised notes yet.'
    );
    err.status = 400;
    throw err;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    const prompt = [
      'You are an accessibility assistant helping hearing-impaired students review classroom lectures.',
      'Given the lecture content below, return ONLY valid JSON with keys:',
      '- shortSummary (string, 2-3 sentences)',
      '- detailedSummary (string, thorough paragraph)',
      '- keyTopics (array of strings)',
      '- definitions (array of { term: string, definition: string, source: "ai" })',
      '- keywords (array of strings)',
      '- learningPoints (array of strings)',
      `Title: ${lecture.lectureTitle}`,
      `Subject: ${lecture.subject || 'General'}`,
      `Content:\n${combinedSource}`,
    ].join('\n\n');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`AI summarization error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    return {
      shortSummary: parsed.shortSummary || '',
      detailedSummary: parsed.detailedSummary || '',
      keyTopics: Array.isArray(parsed.keyTopics) ? parsed.keyTopics : [],
      definitions: Array.isArray(parsed.definitions)
        ? parsed.definitions.map((d, idx) => ({
            id: `def_ai_${idx + 1}`,
            term: d.term || '',
            definition: d.definition || '',
            source: 'ai',
          }))
        : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      learningPoints: Array.isArray(parsed.learningPoints) ? parsed.learningPoints : [],
      provider: 'openai',
      generatedAt: new Date().toISOString(),
    };
  }

  // Deterministic extractive analysis strictly from actual lecture content
  const sentences = deduplicateLines(
    splitSentences(
      [lecture.extractedText, lecture.transcription].filter(Boolean).join('\n') ||
        combinedSource
    )
  ).filter((s) => !s.startsWith('#'));

  const keywords = extractKeywords(sentences.join(' '), 10);
  const keyTopics = keywords.slice(0, 5).map((k) => k.charAt(0).toUpperCase() + k.slice(1));
  const definitions = extractDefinitionsFromText(sentences.join('\n'), 'extractive');

  const shortSummary = sentences.slice(0, 2).join(' ');
  const detailedSummary = sentences.slice(0, 6).join(' ');
  const learningPoints = sentences.slice(0, 5);

  return {
    shortSummary,
    detailedSummary,
    keyTopics,
    definitions,
    keywords,
    learningPoints,
    provider: 'local-extractive',
    generatedAt: new Date().toISOString(),
    note: 'Generated using local extractive analysis of your lecture text. Configure OPENAI_API_KEY in backend .env for LLM-powered summarization.',
  };
}

module.exports = {
  extractTextFromImage,
  transcribeAudioFile,
  generateLectureSummary,
};
