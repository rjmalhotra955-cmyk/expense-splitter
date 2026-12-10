/**
 * Calculates net balances and simplified minimum transactions for a group.
 * All amounts are handled in integer paise.
 */
const calculateGroupBalances = (members, expenses) => {
  // 1. Initialize net balance map for every member (in paise)
  const netBalances = {};
  const memberMap = {};

  members.forEach((member) => {
    const id = member._id.toString();
    netBalances[id] = 0;
    memberMap[id] = { _id: id, name: member.name, email: member.email };
  });

  // 2. Process every expense and settlement
  expenses.forEach((expense) => {
    const payerId = expense.paidBy._id
      ? expense.paidBy._id.toString()
      : expense.paidBy.toString();

    // Payer gets credited the full amount they paid
    if (netBalances[payerId] !== undefined) {
      netBalances[payerId] += expense.amount;
    }

    // Each person in splits gets debited their owed share
    expense.splits.forEach((split) => {
      const debtorId = split.userId._id
        ? split.userId._id.toString()
        : split.userId.toString();

      if (netBalances[debtorId] !== undefined) {
        netBalances[debtorId] -= split.amountOwed;
      }
    });
  });

  // 3. Separate into Debtors (net < 0) and Creditors (net > 0)
  const debtors = [];
  const creditors = [];

  Object.keys(netBalances).forEach((userId) => {
    const balance = netBalances[userId];
    if (balance < 0) {
      debtors.push({ user: memberMap[userId], amount: Math.abs(balance) });
    } else if (balance > 0) {
      creditors.push({ user: memberMap[userId], amount: balance });
    }
  });

  // 4. Greedy matching: sort largest amounts first
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const simplifiedTransactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];

    const settleAmount = Math.min(debtor.amount, creditor.amount);

    if (settleAmount > 0) {
      simplifiedTransactions.push({
        from: debtor.user,
        to: creditor.user,
        amount: settleAmount, // in paise
      });
    }

    debtor.amount -= settleAmount;
    creditor.amount -= settleAmount;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  // Format individual net balances for UI summary
  const memberBalances = Object.keys(netBalances).map((userId) => ({
    user: memberMap[userId],
    netBalance: netBalances[userId], // positive = owed money, negative = owes money
  }));

  return { memberBalances, simplifiedTransactions };
};

module.exports = { calculateGroupBalances };
