import { useState, useEffect } from 'react';

const fmtINR = n => '₹' + parseFloat(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

function progClass(pct, threshold) {
  if (pct > 100)       return 'prog-over';
  if (pct >= threshold) return 'prog-warn';
  return 'prog-ok';
}

function progColor(pct, threshold) {
  if (pct > 100)       return 'var(--danger)';
  if (pct >= threshold) return 'var(--warning)';
  return 'var(--success)';
}

export default function Budgets({ api }) {
  const [budgets,    setBudgets]    = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [showForm,   setShowForm]   = useState(false);
  const [formData,   setFormData]   = useState({ categoryId: '', limitAmount: '', alertThreshold: 80 });
  const [error,      setError]      = useState('');

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [budgetRes, catRes] = await Promise.all([
        api.get('/budgets'),
        api.get('/categories'),
      ]);
      setBudgets(budgetRes.data);
      setCategories(catRes.data);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/budgets', {
        categoryId:     parseInt(formData.categoryId),
        limitAmount:    parseFloat(formData.limitAmount),
        alertThreshold: parseInt(formData.alertThreshold),
      });
      setFormData({ categoryId: '', limitAmount: '', alertThreshold: 80 });
      setShowForm(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create budget');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this budget?')) return;
    try {
      await api.delete(`/budgets/${id}`);
      fetchData();
    } catch {
      setError('Delete failed');
    }
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div>
      {/* ── Page header ── */}
      <div className="page-header">
        <div>
          <div className="page-title">Budgets</div>
          <div className="page-subtitle">Monthly spending limits per category</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(v => !v)}>
          {showForm ? '✕ Cancel' : '+ Add Budget'}
        </button>
      </div>

      {error && <div className="error-message" style={{ marginBottom: 16 }}>{error}</div>}

      {/* ── Add budget form ── */}
      {showForm && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-title">New Budget</div>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Category</label>
                <select value={formData.categoryId}
                  onChange={e => setFormData({ ...formData, categoryId: e.target.value })} required>
                  <option value="">Select category…</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Monthly Limit (₹)</label>
                <input type="number" step="1" min="1" placeholder="e.g. 15000"
                  value={formData.limitAmount}
                  onChange={e => setFormData({ ...formData, limitAmount: e.target.value })}
                  required />
              </div>
              <div className="form-group">
                <label>Warn at (%)</label>
                <input type="number" min="50" max="100" value={formData.alertThreshold}
                  onChange={e => setFormData({ ...formData, alertThreshold: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Create Budget</button>
          </form>
        </div>
      )}

      {/* ── Budget list ── */}
      {budgets.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">💰</div>
          <div className="empty-state-title">No budgets yet</div>
          <div className="empty-state-text">Click "Add Budget" to set a monthly spending limit for a category.</div>
        </div>
      ) : (
        <div className="grid-2">
          {budgets.map(b => {
            const pct  = parseFloat(b.percentage || 0);
            const cls  = progClass(pct, b.alert_threshold ?? 80);
            const col  = progColor(pct, b.alert_threshold ?? 80);
            const remaining = parseFloat(b.limit_amount || 0) - parseFloat(b.spent || 0);
            return (
              <div key={b.id} className="budget-card">
                <div className="budget-card-header">
                  <span className="budget-name">
                    <span style={{
                      width: 10, height: 10, borderRadius: '50%',
                      background: b.color || 'var(--primary)', flexShrink: 0,
                    }} />
                    {b.categoryName}
                  </span>
                  <button className="btn btn-ghost btn-small" onClick={() => handleDelete(b.id)}
                    style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    Delete
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span className="budget-amounts">
                    <strong>{fmtINR(b.spent)}</strong> / {fmtINR(b.limit_amount)}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: col, fontVariantNumeric: 'tabular-nums' }}>
                    {Math.round(pct)}%
                  </span>
                </div>

                <div className="progress-bar">
                  <div className={`progress-bar-fill ${cls}`}
                    style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>

                <div className="budget-pct" style={{ color: col }}>
                  {pct > 100
                    ? `⚠ Over by ${fmtINR(Math.abs(remaining))}`
                    : pct >= (b.alert_threshold ?? 80)
                      ? `${fmtINR(remaining)} remaining — watch this`
                      : `${fmtINR(remaining)} remaining`}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
