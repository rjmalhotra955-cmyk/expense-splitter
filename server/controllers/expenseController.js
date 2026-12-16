const Expense = require('../models/Expense');
const Group = require('../models/Group');
const { calculateGroupBalances } = require('../utils/simplifyDebts');
const mongoose = require('mongoose');
// @desc    Add a new expense (EQUAL, EXACT, or PERCENTAGE)
// @route   POST /api/expenses
const addExpense = async (req, res, next) => {
  try {
    const { groupId, description, amount, splitType = 'EQUAL', splits } = req.body;

    if (!groupId || !description || !amount || !Number.isInteger(amount) || amount <= 0) {
      return res.status(400).json({
        message: 'groupId, description, and a positive integer amount (in paise) are required',
      });
    }
    if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return res.status(400).json({
            message: 'Invalid group ID'
    });
}

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    // Check requester is a member of the group
    const isMember = group.members.some((id) => id.toString() === req.user._id.toString());
    if (!isMember) {
      return res.status(403).json({ message: 'Not authorized to add expenses to this group' });
    }

    const payerId = req.user._id;
    let calculatedSplits = [];

    if (splits !== undefined) {
        if (!Array.isArray(splits)) {
            return res.status(400).json({
                message: 'Splits must be an array'
            });
        }

        for (const split of splits) {
            if (
                !split ||
                typeof split.userId !== 'string' ||
                !/^[0-9a-fA-F]{24}$/.test(split.userId)
            ) {
                return res.status(400).json({
                    message: 'Every split must contain a valid userId'
                });
            }
        }
    }

    if (splitType === 'EQUAL') {
      // Split among provided userIds, or all group members if none specified
      const participants =
        splits && splits.length > 0
          ? splits.map((s) => s.userId.toString())
          : group.members.map((m) => m.toString());
       
       //Ensure no duplicates in participants
       const uniqueParticipants = new Set(participants);

        if (uniqueParticipants.size !== participants.length) {
            return res.status(400).json({
                message: 'Duplicate participants are not allowed'
            });
        }
      
       // Ensure whether partcipants are members of the group
       const allMembersValid = participants.every(participantId =>
            group.members.some(member =>
                member.toString() === participantId
            )
        );

      if (!allMembersValid) {
        return res.status(400).json({ message: 'One or more participants are not members of the group' });
      }

      const count = participants.length;
      const baseShare = Math.floor(amount / count);
      let remainder = amount % count;

      calculatedSplits = participants.map((userId) => {
        const extra = remainder > 0 ? 1 : 0;
        if (remainder > 0) remainder--;
        return { userId, amountOwed: baseShare + extra };
      });
    } else if (splitType === 'EXACT') {
      if (!splits || splits.length === 0) {
        return res.status(400).json({ message: 'Splits array is required for EXACT split' });
      }
      const sum = splits.reduce((acc, s) => acc + s.amountOwed, 0);
      if (sum !== amount) {
        return res.status(400).json({
          message: `Split amounts (${sum}) must equal total expense amount (${amount})`,
        });
      }
      calculatedSplits = splits.map((s) => ({
        userId: s.userId,
        amountOwed: s.amountOwed,
      }));
    } else if (splitType === 'PERCENTAGE') {
      if (!splits || splits.length === 0) {
        return res.status(400).json({ message: 'Splits array is required for PERCENTAGE split' });
      }
      const totalPercent = splits.reduce((acc, s) => acc + s.percentage, 0);
      if (Math.abs(totalPercent - 100) > 0.01) {
        return res.status(400).json({ message: 'Percentages must add up to 100%' });
      }

      let allocated = 0;
      calculatedSplits = splits.map((s, index) => {
        if (index === splits.length - 1) {
          // Give last person remaining paise to prevent rounding drift
          return { userId: s.userId, amountOwed: amount - allocated };
        }
        const share = Math.round((amount * s.percentage) / 100);
        allocated += share;
        return { userId: s.userId, amountOwed: share };
      });
    } else {
      return res.status(400).json({ message: 'Invalid splitType' });
    }

    const expense = await Expense.create({
      groupId,
      description,
      amount,
      paidBy: payerId,
      splitType,
      splits: calculatedSplits,
      isSettlement: false,
    });

    const populatedExpense = await Expense.findById(expense._id)
      .populate('paidBy', 'name email')
      .populate('splits.userId', 'name email');

    res.status(201).json(populatedExpense);
  } catch (error) {
    next(error);
  }
};

// @desc    Get all expenses and simplified balances for a group
// @route   GET /api/expenses/group/:groupId
const getGroupExpensesAndBalances = async (req, res, next) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findById(groupId).populate('members', 'name email');
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const isMember = group.members.some((m) => m._id.toString() === req.user._id.toString());
    if (!isMember) {
      return res.status(403).json({ message: 'Access denied: Not a group member' });
    }

    const expenses = await Expense.find({ groupId })
      .populate('paidBy', 'name email')
      .populate('splits.userId', 'name email')
      .sort({ createdAt: -1 });

    const { memberBalances, simplifiedTransactions } = calculateGroupBalances(
      group.members,
      expenses
    );

    res.json({
      expenses,
      memberBalances,
      simplifiedTransactions,
    });
  } catch (error) {
    next(error);
  }
};


// @desc    Record a validated, atomic settlement payment between two group members
// @route   POST /api/expenses/settle

const settleDebt = async (req, res, next) => {
  let session;

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const { groupId, paidTo, amount } = req.body;

    // 1. Enforce paidBy as the authenticated user
    const paidBy = req.user._id.toString();

    if (!groupId || !paidTo || !Number.isInteger(amount) || amount <= 0) {
      return res.status(400).json({
        message: 'groupId, paidTo, and a positive integer amount (in paise) are required',
      });
    }

    // 2. Prevent paying yourself
    if (paidBy === paidTo.toString()) {
      return res.status(400).json({
        message: 'You cannot record a settlement to yourself',
      });
    }

    const group = await Group.findById(groupId)
      .populate('members', 'name email')
      .session(session);

    if (!group) {
      return res.status(404).json({
        message: 'Group not found',
      });
    }

    // 3. Verify both users are group members
    const memberIds = group.members.map((m) => m._id.toString());

    if (
      !memberIds.includes(paidBy) ||
      !memberIds.includes(paidTo.toString())
    ) {
      return res.status(403).json({
        message: 'Both payer and recipient must be active members of the group',
      });
    }

    // 4. Recalculate current balances inside the transaction
    const expenses = await Expense.find({ groupId }).session(session);

    const { memberBalances } = calculateGroupBalances(
      group.members,
      expenses
    );

    const payerBalanceObj = memberBalances.find(
      (b) => b.user._id === paidBy
    );

    const recipientBalanceObj = memberBalances.find(
      (b) => b.user._id === paidTo.toString()
    );

    // Negative netBalance means debt; positive means credit
    const payerTotalDebt = payerBalanceObj
      ? Math.abs(Math.min(0, payerBalanceObj.netBalance))
      : 0;

    const recipientTotalCredit = recipientBalanceObj
      ? Math.max(0, recipientBalanceObj.netBalance)
      : 0;

    if (payerTotalDebt === 0) {
      return res.status(400).json({
        message: 'You do not have any outstanding debt in this group',
      });
    }

    if (recipientTotalCredit === 0) {
      return res.status(400).json({
        message: 'Recipient is not owed any money in this group',
      });
    }

    // 5. Prevent over-settlement
    const maxSettleable = Math.min(
      payerTotalDebt,
      recipientTotalCredit
    );

    if (amount > maxSettleable) {
      return res.status(400).json({
        message: `Settlement amount (${amount}) exceeds allowable balance (${maxSettleable} paise)`,
      });
    }

    // 6. Create settlement atomically
    const [settlement] = await Expense.create(
      [
        {
          groupId,
          description: 'Settlement Payment',
          amount,
          paidBy,
          splitType: 'EXACT',
          splits: [{ userId: paidTo, amountOwed: amount }],
          isSettlement: true,
        },
      ],
      { session }
    );

    await session.commitTransaction();

    const populatedSettlement = await Expense.findById(settlement._id)
      .populate('paidBy', 'name email')
      .populate('splits.userId', 'name email');

    return res.status(201).json(populatedSettlement);

  } catch (error) {
    next(error);
  } finally {
    if (session) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      await session.endSession();
    }
  }
};



module.exports = { addExpense, getGroupExpensesAndBalances, settleDebt };
