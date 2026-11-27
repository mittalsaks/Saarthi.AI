const mongoose = require('mongoose');

/**
 * One searchable "memory" of a ledger record, used by the RAG
 * assistant (see services/ragService.js). Each chunk is a short text
 * rendering of a single Entry or UdhaarTransaction plus its embedding
 * vector.
 *
 * This collection is a DERIVED INDEX only. The source-of-truth records
 * (Entry, UdhaarTransaction, ...) are never modified by RAG, and any
 * number computed for an answer still comes from the existing
 * statsService / udhaarService / stockService functions - never from
 * these chunks or from the LLM.
 */
const ledgerChunkSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: ['entry', 'udhaar_txn'],
      required: true,
    },
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    // For udhaar_txn chunks, lets us delete every chunk of a customer
    // when that customer is removed.
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    text: { type: String, required: true, maxlength: 600 },
    embedding: { type: [Number], required: true },
    date: { type: Date, required: true },
  },
  { timestamps: true }
);

ledgerChunkSchema.index({ tenantId: 1, sourceType: 1, sourceId: 1 }, { unique: true });
ledgerChunkSchema.index({ tenantId: 1, date: -1 });

module.exports = mongoose.model('LedgerChunk', ledgerChunkSchema);
