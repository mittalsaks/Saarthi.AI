const Entry = require('../models/Entry');
const { scopeToTenant } = require('../middleware/tenantScope');
const { parseDateRange, escapeCsvField } = require('./reportService');

/**
 * Evaluates a list of plain entry objects against the three flagging rules:
 * (a) weekend: date falls on Saturday or Sunday
 * (b) round-amount: amount % 100 === 0 and amount >= 500
 * (c) top-5-percent: amount is in the top 5% of the result set
 *
 * Returns only the flagged entries, sorted chronologically ascending by date.
 */
function flagEntries(entries) {
  if (!entries || entries.length === 0) {
    return [];
  }

  // Pre-calculate the 95th percentile threshold (top 5% by amount)
  const amountsDesc = entries
    .map((e) => Number(e.amount) || 0)
    .sort((a, b) => b - a);

  const topCount = Math.max(1, Math.ceil(entries.length * 0.05));
  const topCutoff = amountsDesc[topCount - 1];

  const flagged = [];

  for (const e of entries) {
    const dateStr = new Date(e.date).toISOString().slice(0, 10);
    const amt = Number(e.amount) || 0;

    // (a) Weekend check (UTC-aligned to dateStr)
    const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // (b) Round amount check
    const isRound = amt >= 500 && amt % 100 === 0;

    // (c) Top 5% check
    const isTop5 = amt >= topCutoff && topCutoff > 0;

    const reasons = [];
    if (isWeekend) reasons.push('weekend');
    if (isRound) reasons.push('round-amount');
    if (isTop5) reasons.push('top-5-percent');

    if (reasons.length > 0) {
      flagged.push({
        date: dateStr,
        type: e.type,
        category: e.category || 'general',
        amount: amt,
        description: e.description || '',
        flagReason: reasons.join('|'),
      });
    }
  }

  // Chronological ascending sort
  flagged.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return flagged;
}

/**
 * Renders an array of flagged entry objects into a flat, Power-BI-ready CSV string.
 * Columns: date,type,category,amount,description,flagReason
 */
function toFlaggedEntriesCSV(flaggedEntries) {
  const lines = ['date,type,category,amount,description,flagReason'];
  for (const e of flaggedEntries || []) {
    lines.push([
      e.date,
      e.type,
      escapeCsvField(e.category),
      Number(e.amount || 0).toFixed(2),
      escapeCsvField(e.description),
      e.flagReason,
    ].join(','));
  }
  return lines.join('\n');
}

/**
 * Fetches tenant entries within the given date range and returns flagged rows.
 */
async function getFlaggedEntriesReport(tenantId, startDateStr, endDateStr) {
  const { start, end } = parseDateRange(startDateStr, endDateStr);

  const Entries = scopeToTenant(Entry, tenantId);
  const entries = await Entries.find({ date: { $gte: start, $lt: end } })
    .select('type amount category description date')
    .lean();

  return flagEntries(entries);
}

module.exports = {
  flagEntries,
  toFlaggedEntriesCSV,
  getFlaggedEntriesReport,
};
