const reportService = require('../services/reportService');
const udhaarAgingService = require('../services/udhaarAgingService');
const flaggedEntriesService = require('../services/flaggedEntriesService');

/**
 * GET /api/reports/entries-flat?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&format=csv
 * Flat, single-header CSV export of all entries for Power BI / Excel.
 */
async function getEntriesFlatReport(req, res) {
  try {
    const { startDate, endDate, format } = req.query || {};

    let report;
    try {
      report = await reportService.getDateRangeReport(req.tenantId, startDate, endDate);
    } catch (err) {
      if (err instanceof RangeError) {
        return res.status(400).json({ error: err.message });
      }
      throw err;
    }

    if (format === 'json') {
      return res.status(200).json({ entries: report.entries });
    }

    // Default to CSV (including format === 'csv')
    const csv = `\uFEFF${reportService.toFlatEntriesCSV(report)}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="saarthi-entries-flat-${report.startDate}_to_${report.endDate}.csv"`
    );
    return res.status(200).send(csv);
  } catch (err) {
    console.error('get entries flat report error:', err);
    return res.status(500).json({ error: 'Something went wrong while building the entries export' });
  }
}

/**
 * GET /api/reports/udhaar-aging?format=csv
 * Flat CSV export of tenant udhaar customers with unpaid balances and aging buckets.
 */
async function getUdhaarAgingReport(req, res) {
  try {
    const { format } = req.query || {};

    const records = await udhaarAgingService.getUdhaarAgingReport(req.tenantId);

    if (format === 'json') {
      return res.status(200).json({ customers: records });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const csv = `\uFEFF${udhaarAgingService.toUdhaarAgingCSV(records)}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="saarthi-udhaar-aging-${todayStr}.csv"`
    );
    return res.status(200).send(csv);
  } catch (err) {
    console.error('get udhaar aging report error:', err);
    return res.status(500).json({ error: 'Something went wrong while building the udhaar aging report' });
  }
}

/**
 * GET /api/reports/flagged-entries?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&format=csv
 * Flat CSV export of flagged entries matching weekend, round-amount, or top 5% rules.
 */
async function getFlaggedEntriesReport(req, res) {
  try {
    const { startDate, endDate, format } = req.query || {};

    let flaggedEntries;
    try {
      flaggedEntries = await flaggedEntriesService.getFlaggedEntriesReport(
        req.tenantId,
        startDate,
        endDate
      );
    } catch (err) {
      if (err instanceof RangeError) {
        return res.status(400).json({ error: err.message });
      }
      throw err;
    }

    if (format === 'json') {
      return res.status(200).json({ flaggedEntries });
    }

    const csv = `\uFEFF${flaggedEntriesService.toFlaggedEntriesCSV(flaggedEntries)}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="saarthi-flagged-entries-${startDate}_to_${endDate}.csv"`
    );
    return res.status(200).send(csv);
  } catch (err) {
    console.error('get flagged entries report error:', err);
    return res.status(500).json({ error: 'Something went wrong while building the flagged entries report' });
  }
}

module.exports = {
  getEntriesFlatReport,
  getUdhaarAgingReport,
  getFlaggedEntriesReport,
};
