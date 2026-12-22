const UdhaarCustomer = require('../models/UdhaarCustomer');
const UdhaarTransaction = require('../models/UdhaarTransaction');
const { scopeToTenant } = require('../middleware/tenantScope');
const { computeBalance } = require('./udhaarService');
const { escapeCsvField } = require('./reportService');

/**
 * Assigns an aging bucket based on days outstanding:
 * 0-30, 31-60, 61-90, 90+
 */
function getAgingBucket(days) {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '90+';
}

/**
 * Uses FIFO accounting to find the oldest credit transaction that has not been
 * fully satisfied by subsequent payments.
 */
function findOldestUnpaidCredit(transactions) {
  const credits = transactions
    .filter((t) => t.type === 'credit')
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const totalPaid = transactions
    .filter((t) => t.type === 'payment')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  let covered = totalPaid;
  for (const c of credits) {
    const amt = Number(c.amount) || 0;
    if (covered >= amt) {
      covered -= amt;
    } else {
      // This credit is partially or completely unpaid
      return c;
    }
  }

  return credits[0] || null;
}

/**
 * Computes aging details for a single customer and their transactions.
 * Returns null if current balance owed is <= 0.
 */
function computeCustomerAging(customer, transactions, asOfDate = new Date()) {
  const balanceOwed = computeBalance(transactions);
  if (balanceOwed <= 0) return null;

  const oldestCredit = findOldestUnpaidCredit(transactions);
  const oldestDate = oldestCredit
    ? new Date(oldestCredit.date)
    : new Date(customer.createdAt || asOfDate);
  const oldestUnpaidDate = oldestDate.toISOString().slice(0, 10);

  const asOfDateStr = (asOfDate instanceof Date ? asOfDate : new Date(asOfDate))
    .toISOString()
    .slice(0, 10);

  const asOfTime = new Date(`${asOfDateStr}T00:00:00Z`).getTime();
  const creditTime = new Date(`${oldestUnpaidDate}T00:00:00Z`).getTime();
  const daysOutstanding = Math.max(0, Math.round((asOfTime - creditTime) / (24 * 60 * 60 * 1000)));

  const agingBucket = getAgingBucket(daysOutstanding);

  return {
    customerId: String(customer._id || customer.id || ''),
    customerName: customer.name || '',
    phone: customer.phone || '',
    balanceOwed,
    oldestUnpaidDate,
    daysOutstanding,
    agingBucket,
  };
}

/**
 * Renders an array of customer aging records into a flat, Power-BI-ready CSV string.
 * Columns: customerId,customerName,phone,balanceOwed,oldestUnpaidDate,daysOutstanding,agingBucket
 */
function toUdhaarAgingCSV(records) {
  const lines = ['customerId,customerName,phone,balanceOwed,oldestUnpaidDate,daysOutstanding,agingBucket'];
  for (const r of records || []) {
    lines.push([
      escapeCsvField(r.customerId),
      escapeCsvField(r.customerName),
      escapeCsvField(r.phone),
      Number(r.balanceOwed || 0).toFixed(2),
      r.oldestUnpaidDate,
      r.daysOutstanding,
      r.agingBucket,
    ].join(','));
  }
  return lines.join('\n');
}

/**
 * Computes udhaar aging report for all customers belonging to a specific tenant.
 * Skips customers with balance <= 0.
 */
async function getUdhaarAgingReport(tenantId, asOfDate = new Date()) {
  const Customers = scopeToTenant(UdhaarCustomer, tenantId);
  const Transactions = scopeToTenant(UdhaarTransaction, tenantId);

  const customers = await Customers.find({}).lean();
  const transactions = await Transactions.find({}).lean();

  const byCustomer = new Map();
  for (const t of transactions) {
    const key = String(t.customerId);
    if (!byCustomer.has(key)) byCustomer.set(key, []);
    byCustomer.get(key).push(t);
  }

  const records = [];
  for (const c of customers) {
    const custTx = byCustomer.get(String(c._id)) || [];
    const aging = computeCustomerAging(c, custTx, asOfDate);
    if (aging) {
      records.push(aging);
    }
  }

  // Sort by highest days outstanding first, then highest balance
  records.sort((a, b) => b.daysOutstanding - a.daysOutstanding || b.balanceOwed - a.balanceOwed);

  return records;
}

module.exports = {
  getAgingBucket,
  findOldestUnpaidCredit,
  computeCustomerAging,
  toUdhaarAgingCSV,
  getUdhaarAgingReport,
};
