const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const { getReport } = require('../controllers/reportController');
const {
  getEntriesFlatReport,
  getUdhaarAgingReport,
  getFlaggedEntriesReport,
} = require('../controllers/reportExportController');

const router = express.Router();

router.use(requireAuth);

router.get('/', getReport);
router.get('/entries-flat', getEntriesFlatReport);
router.get('/udhaar-aging', getUdhaarAgingReport);
router.get('/flagged-entries', getFlaggedEntriesReport);

module.exports = router;
