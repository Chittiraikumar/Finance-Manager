import { useState, useEffect } from 'react';

export default function Transactions({ api }) {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ categoryId: '', status: '' });
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkCategoryId, setBulkCategoryId] = useState('');

  useEffect(() => {
    fetchData();
  }, [filters]);

  const fetchData = async () => {
    try {
      const params = {};
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.status) params.status = filters.status;

      const [txnRes, catRes] = await Promise.all([
        api.get('/transactions', { params }),
        api.get('/categories')
      ]);

      setTransactions(txnRes.data);
      setCategories(catRes.data);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this transaction?')) return;
    try {
      await api.delete(`/transactions/${id}`);
      setTransactions(transactions.filter(t => t.id !== id));
    } catch (err) {
      alert('Delete failed');
    }
  };

  const handleCategorize = async (id, categoryId) => {
    try {
      await api.post(`/transactions/${id}/categorize`, { categoryId });
      fetchData();
    } catch (err) {
      alert('Categorize failed');
    }
  };

  const handleBulkCategorize = async () => {
    if (selectedIds.size === 0 || !bulkCategoryId) {
      alert('Select transactions and category');
      return;
    }

    try {
      await api.post('/transactions/bulk-categorize', {
        transactionIds: Array.from(selectedIds),
        categoryId: bulkCategoryId
      });
      setSelectedIds(new Set());
      setBulkCategoryId('');
      fetchData();
    } catch (err) {
      alert('Bulk categorize failed');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div></div>;

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Transactions</h1>

      <div className="filter-bar">
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All Transactions</option>
          <option value="uncategorized">Uncategorized Only</option>
        </select>

        <select value={filters.categoryId} onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}>
          <option value="">All Categories</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {selectedIds.size > 0 && (
        <div className="card" style={{ marginBottom: '1rem', background: '#e3f2fd' }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <span>{selectedIds.size} selected</span>
            <select value={bulkCategoryId} onChange={(e) => setBulkCategoryId(e.target.value)}>
              <option value="">Select category...</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button className="btn btn-primary" onClick={handleBulkCategorize}>Categorize</button>
            <button className="btn btn-secondary" onClick={() => setSelectedIds(new Set())}>Clear</button>
          </div>
        </div>
      )}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th><input type="checkbox" onChange={(e) => {
                if (e.target.checked) {
                  setSelectedIds(new Set(transactions.map(t => t.id)));
                } else {
                  setSelectedIds(new Set());
                }
              }} /></th>
              <th>Date</th>
              <th>Description</th>
              <th>Amount</th>
              <th>Category</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map(t => (
              <tr key={t.id}>
                <td><input type="checkbox" checked={selectedIds.has(t.id)} onChange={(e) => {
                  const newSet = new Set(selectedIds);
                  if (e.target.checked) {
                    newSet.add(t.id);
                  } else {
                    newSet.delete(t.id);
                  }
                  setSelectedIds(newSet);
                }} /></td>
                <td>{t.date}</td>
                <td>{t.description}</td>
                <td>${t.amount.toFixed(2)}</td>
                <td>
                  {t.category ? (
                    <span className="badge badge-primary">{t.category}</span>
                  ) : (
                    <select onChange={(e) => handleCategorize(t.id, e.target.value)} defaultValue="">
                      <option value="">Categorize...</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  )}
                </td>
                <td>
                  <button className="btn btn-small btn-secondary" onClick={() => handleDelete(t.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
