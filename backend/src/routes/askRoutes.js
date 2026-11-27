const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const { aiLimiter } = require('../middleware/rateLimiters');
const { ask } = require('../controllers/askController');

const router = express.Router();

router.use(requireAuth);
router.post('/', aiLimiter, ask);

module.exports = router;
