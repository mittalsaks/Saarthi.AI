const ragService = require('../services/ragService');

const MAX_QUESTION_LENGTH = 500;

/**
 * POST /api/ask   { question: string }
 * tenantId comes from the verified JWT (requireAuth), never the body.
 */
async function ask(req, res) {
  try {
    const { question } = req.body || {};
    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'question is required' });
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({ error: `question must be at most ${MAX_QUESTION_LENGTH} characters` });
    }

    const result = await ragService.ask(req.tenantId, question.trim());
    return res.status(200).json(result);
  } catch (err) {
    console.error('ask error:', err.message);
    return res.status(503).json({
      error: "Couldn't answer that right now - please try again in a moment",
    });
  }
}

module.exports = { ask };
