import { useState, useEffect } from 'react';

export default function Budgets({ api }) {
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    categoryId: '',
    limitAmount: '',
    alertThreshold: 80
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [budgetRes, catRes] = await Promise.all([
        api.get('/budgets'),
        api.get('/categories')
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
    try {
      await api.post('/budgets', {
        categoryId: parseInt(formData.categoryId),
        limitAmount: parseFloat(formData.limitAmount),
        alertThreshold: parseInt(formData.alertThreshold)
      });
      setFormData({ categoryId: '', limitAmount: '', alertThreshold: 80 });
      setShowForm(false);
      fetchData();
    } catch (err) {
      alert('Failed to create budget');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this budget?')) return;
    try {
      await api.delete(`/budgets/${id}`);
      fetchData();
    } catch (err) {
      alert('Delete failed');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div></div>;

  return (
    <div>
      <h1 style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        Budgets
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Add Budget'}
        </button>
      </h1>

      {showForm && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Category</label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  required
                >
                  <option value="">Select category...</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Monthly Limit</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.limitAmount}
                  onChange={(e) => setFormData({ ...formData, limitAmount: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Alert at (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.alertThreshold}
                  onChange={(e) => setFormData({ ...formData, alertThreshold: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Create Budget</button>
          </form>
        </div>
      )}

      <div className="grid-2">
        {budgets.map(b => (
          <div key={b.id} className="card" style={{
            borderLeft: `4px solid ${b.alert ? '#ff6b6b' : '#4ecdc4'}`
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div>
                <h3>{b.categoryName}</h3>
                <div style={{ marginTop: '1rem' }}>
                  <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.5rem' }}>
                    ${b.spent} / ${parseFloat(b.limit_amount).toFixed(2)}
                  </div>
                  <div style={{
                    background: '#e0e0e0',
                    borderRadius: '4px',
                    height: '8px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${Math.min(b.percentage, 100)}%`,
                      height: '100%',
                      background: b.alert ? '#ff6b6b' : '#4ecdc4',
                      transition: 'width 0.3s'
                    }}></div>
                  </div>
                  <div style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: b.alert ? '#ff6b6b' : '#666' }}>
                    {b.percentage}% used
                    {b.alert && ' ⚠️ Alert!'}
                  </div>
                </div>
              </div>
              <button className="btn btn-small btn-secondary" onClick={() => handleDelete(b.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {budgets.length === 0 && !showForm && (
        <div className="card" style={{ textAlign: 'center', color: '#999' }}>
          <p>No budgets yet. Click "Add Budget" to create one.</p>
        </div>
      )}
    </div>
  );
}
