import { useState, useEffect } from 'react';

export default function Categories({ api }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', label: '', color: '#4ECDC4' });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const { data } = await api.get('/categories');
      setCategories(data);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/categories', {
        name: formData.name,
        label: formData.label,
        color: formData.color
      });
      setFormData({ name: '', label: '', color: '#4ECDC4' });
      setShowForm(false);
      fetchCategories();
    } catch (err) {
      alert('Failed to create category');
    }
  };

  const initPredefined = async () => {
    if (!confirm('Initialize predefined categories?')) return;
    try {
      await api.post('/categories/init-predefined');
      fetchCategories();
    } catch (err) {
      alert('Failed to initialize');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div></div>;

  const predefined = categories.filter(c => c.is_predefined);
  const custom = categories.filter(c => !c.is_predefined);

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Categories</h1>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'Add Category'}
        </button>
        <button className="btn btn-secondary" onClick={initPredefined}>
          Setup Predefined
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Category Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Coffee Shops"
                  required
                />
              </div>
              <div className="form-group">
                <label>Label</label>
                <input
                  type="text"
                  value={formData.label}
                  onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                  placeholder="e.g., Meals"
                />
              </div>
              <div className="form-group">
                <label>Color</label>
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Create Category</button>
          </form>
        </div>
      )}

      {predefined.length > 0 && (
        <div>
          <h3 style={{ marginBottom: '1rem', marginTop: '2rem' }}>Predefined Categories</h3>
          <div className="grid-3">
            {predefined.map(c => (
              <div key={c.id} className="card" style={{ borderLeft: `4px solid ${c.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <h4>{c.name}</h4>
                    <small style={{ color: '#999' }}>{c.label}</small>
                  </div>
                  <div style={{
                    width: '30px',
                    height: '30px',
                    background: c.color,
                    borderRadius: '4px'
                  }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {custom.length > 0 && (
        <div>
          <h3 style={{ marginBottom: '1rem', marginTop: '2rem' }}>Custom Categories</h3>
          <div className="grid-3">
            {custom.map(c => (
              <div key={c.id} className="card" style={{ borderLeft: `4px solid ${c.color}` }}>
                <div>
                  <h4>{c.name}</h4>
                  <small style={{ color: '#999' }}>{c.label}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {categories.length === 0 && !showForm && (
        <div className="card" style={{ textAlign: 'center', color: '#999' }}>
          <p>No categories yet. Click "Add Category" or "Setup Predefined" to get started.</p>
        </div>
      )}
    </div>
  );
}
