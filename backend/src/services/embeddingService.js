/**
 * Thin wrapper around the Gemini embeddings REST endpoint, written in
 * the same style as geminiService.js (plain fetch, x-goog-api-key
 * header, no SDK). Uses the same GEMINI_API_KEY - no new secret.
 *
 * Optional env vars (both have safe defaults, so nothing needs to be
 * added on Render for this to work):
 *   EMBEDDING_MODEL (default gemini-embedding-001)
 *   EMBEDDING_DIM   (default 768)
 */

const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'gemini-embedding-001';
const EMBEDDING_DIM = parseInt(process.env.EMBEDDING_DIM || '768', 10);
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Scales a vector to unit length (needed when using reduced dimensions). */
function normalize(vec) {
  let sum = 0;
  for (const v of vec) sum += v * v;
  const norm = Math.sqrt(sum);
  if (!norm) return vec;
  return vec.map((v) => v / norm);
}

/** Cosine similarity of two equal-length vectors. */
function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom ? dot / denom : 0;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * @param {string} text
 * @param {'RETRIEVAL_DOCUMENT'|'RETRIEVAL_QUERY'} taskType
 * @returns {Promise<number[]>} unit-length vector of EMBEDDING_DIM numbers
 */
async function embedText(text, taskType = 'RETRIEVAL_DOCUMENT') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');

  const url = `${BASE_URL}/${EMBEDDING_MODEL}:embedContent`;
  const body = JSON.stringify({
    model: `models/${EMBEDDING_MODEL}`,
    content: { parts: [{ text: String(text).slice(0, 2000) }] },
    taskType,
    outputDimensionality: EMBEDDING_DIM,
  });

  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body,
    });

    if (res.ok) {
      const data = await res.json();
      const values = data?.embedding?.values;
      if (!Array.isArray(values) || values.length === 0) {
        throw new Error('Embedding API returned no vector');
      }
      if (values.length !== EMBEDDING_DIM) {
        throw new Error(
          `Embedding length ${values.length} does not match EMBEDDING_DIM ${EMBEDDING_DIM}`
        );
      }
      return normalize(values);
    }

    const detail = await res.text().catch(() => '');
    lastErr = new Error(`Embedding API error ${res.status}: ${detail.slice(0, 200)}`);
    // One short retry for rate limit / transient server errors only.
    if (res.status === 429 || res.status >= 500) {
      await sleep(1200);
      continue;
    }
    break;
  }
  throw lastErr;
}

module.exports = { embedText, normalize, cosine, EMBEDDING_MODEL, EMBEDDING_DIM };
