import { useState } from 'react';
import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || '/api';

export default function CreateUser() {
  const [form, setForm]       = useState({ fullName: '', email: '', password: '', adminSecret: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'success'|'error', text }

  const set = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      const { data } = await axios.post(`${BASE}/auth/admin/register`, {
        email:       form.email,
        password:    form.password,
        fullName:    form.fullName,
      }, {
        headers: { 'x-admin-secret': form.adminSecret },
      });
      setMessage({ type: 'success', text: `User created — ${data.email}` });
      setForm(f => ({ ...f, fullName: '', email: '', password: '' }));
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to create user' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo-icon">👤</span>
          <h1>Create User</h1>
          <p>Admin — Finance Manager</p>
        </div>

        {message && (
          <div className={message.type === 'success' ? 'success-message' : 'error-message'}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Admin Secret</label>
            <input type="password" name="adminSecret" value={form.adminSecret} onChange={set}
              placeholder="Enter admin secret" required />
          </div>

          <div className="form-group">
            <label>Full Name</label>
            <input type="text" name="fullName" value={form.fullName} onChange={set}
              placeholder="User's full name" required />
          </div>

          <div className="form-group">
            <label>Email</label>
            <input type="email" name="email" value={form.email} onChange={set}
              placeholder="user@example.com" required />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input type="password" name="password" value={form.password} onChange={set}
              placeholder="••••••••" required minLength={6} />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '12px', marginTop: '4px' }}
            disabled={loading}
          >
            {loading ? 'Creating…' : 'Create User'}
          </button>
        </form>
      </div>
    </div>
  );
}
