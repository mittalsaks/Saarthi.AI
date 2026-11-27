/**
 * One-time (and safe to re-run) script: builds RAG embeddings for ledger
 * records that existed BEFORE the assistant was added. Skips records that
 * already have a chunk, so you can stop and resume it anytime.
 *
 * Usage (from the backend folder, with the same .env you already use):
 *   npm run backfill
 *
 * It only READS Entry / UdhaarTransaction and WRITES the new ledgerchunks
 * collection. Your real records are never modified.
 */
require('dotenv').config();

const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Entry = require('../src/models/Entry');
const UdhaarCustomer = require('../src/models/UdhaarCustomer');
const UdhaarTransaction = require('../src/models/UdhaarTransaction');
const LedgerChunk = require('../src/models/LedgerChunk');
const ragService = require('../src/services/ragService');

const DELAY_MS = 250; // stay well inside free-tier embedding rate limits
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function indexedIds(sourceType) {
  const rows = await LedgerChunk.find({ sourceType }).select('sourceId').lean();
  return new Set(rows.map((r) => String(r.sourceId)));
}

async function run() {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
  await connectDB();

  let done = 0;
  let failed = 0;

  const seenEntries = await indexedIds('entry');
  const entries = await Entry.find({}).sort({ date: -1 }).lean();
  const entryTodo = entries.filter((e) => !seenEntries.has(String(e._id)));
  console.log(`Entries: ${entryTodo.length} to index (${entries.length - entryTodo.length} already done)`);

  for (const e of entryTodo) {
    try {
      await ragService.upsertChunk({
        tenantId: e.tenantId,
        sourceType: 'entry',
        sourceId: e._id,
        text: ragService.entryToText(e),
        date: e.date,
      });
      done++;
    } catch (err) {
      failed++;
      console.error(`entry ${e._id} failed: ${err.message}`);
    }
    if ((done + failed) % 25 === 0) console.log(`  progress: ${done} ok, ${failed} failed`);
    await sleep(DELAY_MS);
  }

  const seenTxns = await indexedIds('udhaar_txn');
  const customers = await UdhaarCustomer.find({}).select('name').lean();
  const nameById = new Map(customers.map((c) => [String(c._id), c.name]));
  const txns = await UdhaarTransaction.find({}).sort({ date: -1 }).lean();
  const txnTodo = txns.filter((t) => !seenTxns.has(String(t._id)));
  console.log(`Udhaar transactions: ${txnTodo.length} to index (${txns.length - txnTodo.length} already done)`);

  for (const t of txnTodo) {
    try {
      await ragService.upsertChunk({
        tenantId: t.tenantId,
        sourceType: 'udhaar_txn',
        sourceId: t._id,
        customerId: t.customerId,
        text: ragService.udhaarTxnToText(t, nameById.get(String(t.customerId))),
        date: t.date,
      });
      done++;
    } catch (err) {
      failed++;
      console.error(`udhaar txn ${t._id} failed: ${err.message}`);
    }
    if ((done + failed) % 25 === 0) console.log(`  progress: ${done} ok, ${failed} failed`);
    await sleep(DELAY_MS);
  }

  console.log(`Finished. Indexed ${done}, failed ${failed}. Re-run to retry any failures.`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Backfill failed:', err.message);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
