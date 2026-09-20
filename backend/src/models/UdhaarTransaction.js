const mongoose = require('mongoose');

/**
 * One ledger line for a udhaar customer.
 * type 'credit'  -> shop gave goods/money on credit, increases what they owe
 * type 'payment' -> customer paid some/all of it back, decreases what they owe
 *
 * Balance owed is always (sum of credit) - (sum of payment) for a
 * customer, computed in udhaarService.js - never stored redundantly.
 */
const udhaarTransactionSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UdhaarCustomer',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['credit', 'payment'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than 0'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true }
);

udhaarTransactionSchema.index({ tenantId: 1, customerId: 1, date: -1 });

/**
 * Append-only enforcement at the schema level.
 *
 * The API layer never exposes an update/delete route for a single
 * transaction (only creation), but that alone relies on nobody adding
 * one by mistake later. These hooks make it structurally impossible to
 * mutate or remove an existing ledger line no matter how the write is
 * attempted (direct model call, future route, script, etc.) - if a
 * correction is needed it must be a new offsetting UdhaarTransaction,
 * never an edit of history.
 */
const BLOCKED_MUTATION_MSG =
  'UdhaarTransaction records are append-only and cannot be updated or deleted. ' +
  'Add a new offsetting transaction instead of editing history.';

function blockMutation(next) {
  next(new Error(BLOCKED_MUTATION_MSG));
}

udhaarTransactionSchema.pre('updateOne', { document: false, query: true }, blockMutation);
udhaarTransactionSchema.pre('updateMany', { document: false, query: true }, blockMutation);
udhaarTransactionSchema.pre('findOneAndUpdate', blockMutation);
udhaarTransactionSchema.pre('deleteOne', { document: false, query: true }, blockMutation);
udhaarTransactionSchema.pre('deleteMany', { document: false, query: true }, blockMutation);
udhaarTransactionSchema.pre('findOneAndDelete', blockMutation);
udhaarTransactionSchema.pre('findOneAndRemove', blockMutation);
udhaarTransactionSchema.pre('remove', { document: true, query: false }, blockMutation);
udhaarTransactionSchema.pre('save', function (next) {
  // Allow the very first save (creation); block any attempt to re-save
  // (i.e. modify) a document that already exists in the database.
  if (!this.isNew) {
    return next(new Error(BLOCKED_MUTATION_MSG));
  }
  next();
});

module.exports = mongoose.model('UdhaarTransaction', udhaarTransactionSchema);
