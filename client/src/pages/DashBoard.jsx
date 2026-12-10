import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import '../styles/Dashboard.css';

export default function Dashboard() {
  const [groups, setGroups] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const fetchGroups = async () => {
    try {
      const { data } = await API.get('/groups');
      setGroups(data);
    } catch (err) {
      console.error('Failed to load groups', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const { data } = await API.post('/groups', { name, description });
      setGroups([data, ...groups]);
      setName('');
      setDescription('');
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating group');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <nav className="navbar">
        <span className="navbar-brand">SplitSmart</span>
        <div className="navbar-user">
          <span>Hi, <strong>{user?.name}</strong></span>
          <button onClick={logout} className="btn btn-outline">Logout</button>
        </div>
      </nav>

      <main className="page-container">
        <div className="dashboard-header">
          <h2>Your Groups</h2>
        </div>

        <form onSubmit={handleCreateGroup} className="card create-group-form">
          <input
            type="text"
            placeholder="New group name (e.g., Goa Trip)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="input-field"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field"
          />
          <button type="submit" disabled={creating} className="btn btn-primary">
            {creating ? 'Creating...' : '+ Create Group'}
          </button>
        </form>

        {loading ? (
          <p>Loading groups...</p>
        ) : groups.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
            No groups yet. Create your first group above!
          </div>
        ) : (
          <div className="groups-grid">
            {groups.map((group) => (
              <div
                key={group._id}
                className="card group-card"
                onClick={() => navigate(`/groups/${group._id}`)}
              >
                <h3>{group.name}</h3>
                <p>{group.description || 'No description'}</p>
                <span className="member-pill">
                  👥 {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
                </span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
