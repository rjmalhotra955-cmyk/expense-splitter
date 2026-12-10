const mongoose = require('mongoose');
const User = require('./User');

const expenseSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    description: {
      type: String,
      required: [true, 'Please add a description'],
      trim: true,
    },
    // Stored in smallest currency unit (paise) as an integer
    amount: {
      type: Number,
      required: [true, 'Please add an amount in paise'],
      min: [1, 'Amount must be at least 1 paisa'],
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    splitType: {
      type: String,
      enum: ['EQUAL', 'EXACT', 'PERCENTAGE'],
      default: 'EQUAL',
    },
    splits: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        amountOwed: {
          type: Number, // in paise
          required: true,
        },
      },
    ],
    isSettlement: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Expense', expenseSchema);
