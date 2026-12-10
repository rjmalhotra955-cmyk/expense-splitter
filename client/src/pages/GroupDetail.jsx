import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { formatRupees } from '../utils/formatCurrency';
import '../styles/GroupDetails.css';

export default function GroupDetail() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [simplifiedTransactions, setSimplifiedTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add Expense form state
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [description, setDescription] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [splitType, setSplitType] = useState('EQUAL');
  const [customSplits, setCustomSplits] = useState({});

  // Add Member state
  const [inviteEmail, setInviteEmail] = useState('');

  const fetchGroupData = async () => {
    try {
      const [groupRes, expRes] = await Promise.all([
        API.get(`/groups/${groupId}`),
        API.get(`/expenses/group/${groupId}`),
      ]);
      setGroup(groupRes.data);
      setExpenses(expRes.data.expenses);
      setSimplifiedTransactions(expRes.data.simplifiedTransactions);
    } catch (err) {
      alert(err.response?.data?.message || 'Error loading group');
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupData();
  }, [groupId]);

  const handleAddExpense = async (e) => {
    e.preventDefault();
    const amountPaise = Math.round(parseFloat(amountRupees) * 100);
    if (!amountPaise || amountPaise <= 0) return alert('Enter a valid amount');

    let splitsPayload = [];
    if (splitType === 'EXACT') {
      splitsPayload = group.members.map((m) => ({
        userId: m._id,
        amountOwed: Math.round((parseFloat(customSplits[m._id]) || 0) * 100),
      }));
    } else if (splitType === 'PERCENTAGE') {
      splitsPayload = group.members.map((m) => ({
        userId: m._id,
        percentage: parseFloat(customSplits[m._id]) || 0,
      }));
    }

    try {
      await API.post('/expenses', {
        groupId,
        description,
        amount: amountPaise,
        splitType,
        splits: splitsPayload,
      });
      setDescription('');
      setAmountRupees('');
      setCustomSplits({});
      setShowExpenseForm(false);
      fetchGroupData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add expense');
    }
  };

  const handleSettleUp = async (tx) => {
    if (!window.confirm(`Record payment of ${formatRupees(tx.amount)} to ${tx.to.name}?`)) return;
    try {
      await API.post('/expenses/settle', {
        groupId,
        paidTo: tx.to._id,
        amount: tx.amount,
      });
      fetchGroupData();
    } catch (err) {
      alert(err.response?.data?.message || 'Settlement failed');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    try {
      await API.post(`/groups/${groupId}/members`, { email: inviteEmail });
      setInviteEmail('');
      fetchGroupData();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not add member');
    }
  };

  if (loading) return <div className="page-container">Loading group...</div>;

  return (
    <div className="page-container">
      <div className="group-top-bar">
        <div>
          <button onClick={() => navigate('/dashboard')} className="btn btn-outline" style={{ marginBottom: '0.5rem' }}>
            ← Back to Dashboard
          </button>
          <h2>{group?.name}</h2>
          <p style={{ color: 'var(--text-muted)' }}>{group?.description}</p>
        </div>
        <button onClick={() => setShowExpenseForm(!showExpenseForm)} className="btn btn-primary">
          {showExpenseForm ? 'Cancel' : '+ Add Expense'}
        </button>
      </div>

      {showExpenseForm && (
        <form onSubmit={handleAddExpense} className="expense-form">
          <h4>New Expense</h4>
          <input
            type="text"
            placeholder="What was this for? (e.g., Dinner)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            className="input-field"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Amount in ₹ (e.g., 500)"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            required
            className="input-field"
          />
          <select
            value={splitType}
            onChange={(e) => setSplitType(e.target.value)}
            className="input-field"
          >
            <option value="EQUAL">Split Equally</option>
            <option value="EXACT">Split by Exact Amounts (₹)</option>
            <option value="PERCENTAGE">Split by Percentages (%)</option>
          </select>

          {splitType !== 'EQUAL' && (
            <div>
              {group.members.map((m) => (
                <div key={m._id} className="split-row" style={{ marginTop: '0.4rem' }}>
                  <span>{m.name}</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={splitType === 'EXACT' ? '₹ Amount' : '% Share'}
                    value={customSplits[m._id] || ''}
                    onChange={(e) =>
                      setCustomSplits({ ...customSplits, [m._id]: e.target.value })
                    }
                    className="input-field"
                    required
                  />
                </div>
              ))}
            </div>
          )}

          <button type="submit" className="btn btn-primary">Save Expense</button>
        </form>
      )}

      <div className="group-grid">
        {/* Left Column: Expenses & Settlements History */}
        <div className="card">
          <h3 className="section-title">Expenses & Settlements</h3>
          {expenses.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No expenses recorded yet.</p>
          ) : (
            expenses.map((exp) => (
              <div key={exp._id} className="expense-item">
                <div>
                  <strong>{exp.description}</strong>{' '}
                  {exp.isSettlement && <span className="settlement-badge">Settlement</span>}
                  <div className="expense-meta">
                    Paid by <strong>{exp.paidBy?.name}</strong> • {exp.splitType}
                  </div>
                </div>
                <strong>{formatRupees(exp.amount)}</strong>
              </div>
            ))
          )}
        </div>

        {/* Right Column: Simplified Balances & Members */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <h3 className="section-title">Simplified Balances</h3>
            {simplifiedTransactions.length === 0 ? (
              <p style={{ color: 'var(--success)', fontWeight: 600 }}>All settled up!</p>
            ) : (
              simplifiedTransactions.map((tx, idx) => (
                <div key={idx} className="settlement-item">
                  <div>
                    <strong>{tx.from.name}</strong> owes <strong>{tx.to.name}</strong>
                    <div style={{ color: 'var(--danger)', fontWeight: 700 }}>
                      {formatRupees(tx.amount)}
                    </div>
                  </div>
                  {tx.from._id === user?._id && (
                    <button onClick={() => handleSettleUp(tx)} className="btn btn-success">
                      Settle Up
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="card">
            <h3 className="section-title">Group Members ({group?.members.length})</h3>
            <ul className="member-list">
              {group?.members.map((m) => (
                <li key={m._id}>
                  {m.name} <span style={{ color: 'var(--text-muted)' }}>({m.email})</span>
                </li>
              ))}
            </ul>
            <form onSubmit={handleAddMember} className="invite-form">
              <input
                type="email"
                placeholder="Friend's registered email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="input-field"
              />
              <button type="submit" className="btn btn-primary">Add</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
