
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/AuthPage.css';

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(name, email, password);
      }

      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Authentication failed'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);

    try {
      await login('aman@test.com', 'password123');
      navigate('/dashboard');
    } catch (err) {
      setError(
        'Demo login failed. Make sure aman@test.com exists in DB.'
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleAuthMode = () => {
    setIsLogin((prev) => !prev);
    setError('');
    setName('');
    setPassword('');
  };

  return (
    <main className="auth-container">
      <section className="auth-card">
        <h1 className="auth-title">SplitSmart</h1>

        <p className="auth-subtitle">
          {isLogin
            ? 'Sign in to manage group expenses'
            : 'Create your account'}
        </p>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          {!isLogin && (
            <input
              className="auth-input"
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          )}

          <input
            className="auth-input"
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <input
            className="auth-input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
          />

          <button
            className="auth-submit-btn"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : isLogin
                ? 'Login'
                : 'Register'}
          </button>
        </form>

        <button
          className="auth-demo-btn"
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
        >
          One-Click Demo Login
        </button>

        <p className="auth-toggle">
          {isLogin
            ? "Don't have an account? "
            : 'Already have an account? '}

          <button
            className="auth-toggle-btn"
            type="button"
            onClick={toggleAuthMode}
            disabled={loading}
          >
            {isLogin ? 'Register' : 'Login'}
          </button>
        </p>
      </section>
    </main>
  );
}
