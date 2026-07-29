import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const PAGE_LIMIT = 50;

const fmtINR = n => '₹' + parseFloat(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function parseLocal(str) {
  if (!str) return new Date(NaN);
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s + 'T00:00:00');
  return new Date(s.replace(' ', 'T'));
}

function fmtDate(dateStr, createdAt) {
  if (!dateStr) return '—';
  const d = parseLocal(dateStr);
  const date = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  if (createdAt) {
    const t = parseLocal(createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${date} · ${t}`;
  }
  return date;
}

const txnKey = t => `${t.entry_type || 'withdrawal'}-${t.id}`;

export default function Transactions({ api }) {
  const [transactions, setTransactions] = useState([]);
  const [categories,   setCategories]   = useState([]);
  const [banks,        setBanks]        = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [tab,          setTab]          = useState('all');
  const [filters,      setFilters]      = useState({ categoryId: '', status: '', accountName: '' });
  const [selectedIds,  setSelectedIds]  = useState(new Set());
  const [bulkCatId,    setBulkCatId]    = useState('');
  const [page,         setPage]         = useState(1);
  const [pagination,   setPagination]   = useState({ total: 0, pages: 1, limit: PAGE_LIMIT });
  const [tabCounts,    setTabCounts]    = useState({ all: null, debit: null, credit: null });
  const [error,        setError]        = useState('');
  const [msg,          setMsg]          = useState('');

  // Reset to page 1 when filters or tab change
  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, [filters, tab]);

  // Fetch whenever page, filters, or tab change
  useEffect(() => {
    fetchData();
  }, [page, filters, tab]);

  // Load bank list once on mount
  useEffect(() => {
    api.get('/transactions/banks').then(r => setBanks(r.data)).catch(() => {});
  }, []);

  const fetchData = async () => {
    setLoading(true); setError('');
    try {
      const params = { page, limit: PAGE_LIMIT };
      if (filters.categoryId)  params.categoryId  = filters.categoryId;
      if (filters.status)      params.status      = filters.status;
      if (filters.accountName) params.accountName = filters.accountName;
      if (tab !== 'all')       params.type        = tab;

      const [txnRes, catRes] = await Promise.all([
        api.get('/transactions', { params }),
        api.get('/categories'),
      ]);
      const { transactions: txns, pagination: pg } = txnRes.data;
      setTransactions(txns);
      setPagination(pg);
      setTabCounts(prev => ({ ...prev, [tab]: pg.total }));
      setCategories(catRes.data);
    } catch {
      setError('Failed to load transactions. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  const handleCategorize = async (id, categoryId, entryType) => {
    try {
      await api.post(`/transactions/${id}/categorize`, {
        categoryId: categoryId || null,
        entryType: entryType || 'withdrawal',
      });
      const cat = categories.find(c => String(c.id) === String(categoryId));
      setTransactions(prev =>
        prev.map(t =>
          t.id !== id || (t.entry_type || 'withdrawal') !== (entryType || 'withdrawal') ? t : {
            ...t,
            category_id: categoryId || null,
            category: cat?.name || null,
            category_color: cat?.color || null,
            categorized_source: categoryId ? 'manual' : null
          }
        )
      );
    } catch {
      setError('Failed to update category');
    }
  };

  const handleBulkCategorize = async () => {
    if (selectedIds.size === 0 || !bulkCatId) {
      setError('Select transactions and a category first'); return;
    }
    const items = Array.from(selectedIds).map(key => {
      const dash = key.indexOf('-');
      return { entryType: key.substring(0, dash), id: parseInt(key.substring(dash + 1)) };
    });
    try {
      await api.post('/transactions/bulk-categorize', { items, categoryId: bulkCatId });
      setMsg(`✅ ${selectedIds.size} transactions categorized`);
      setSelectedIds(new Set()); setBulkCatId('');
      fetchData();
    } catch {
      setError('Bulk categorize failed');
    }
  };

  const totalPages = pagination.pages;
  // transactions already contains only the current page from the server
  const pageSlice  = transactions;

  const toggleAll = e => {
    setSelectedIds(e.target.checked ? new Set(pageSlice.map(txnKey)) : new Set());
  };
  const toggleOne = (key, checked) => {
    const s = new Set(selectedIds);
    checked ? s.add(key) : s.delete(key);
    setSelectedIds(s);
  };

  return (
    <div>
      {error && <div className="error-message">{error}</div>}
      {msg   && <div className="success-message">{msg}</div>}

      {/* ── Tab card ── */}
      <div className="card" style={{ padding: '14px 18px', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { key: 'all',    label: `All${tabCounts.all    != null ? `  (${tabCounts.all})`    : ''}`,   icon: '💳' },
            { key: 'debit',  label: `Spending${tabCounts.debit  != null ? `  (${tabCounts.debit})`  : ''}`, icon: '💸' },
            { key: 'credit', label: `Received${tabCounts.credit != null ? `  (${tabCounts.credit})` : ''}`, icon: '💰' },
          ].map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                padding: '7px 16px',
                borderRadius: 20,
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
                border: 'none',
                background: tab === key ? 'var(--primary)' : 'var(--bg)',
                color:      tab === key ? '#fff' : 'var(--text-muted)',
                transition: 'all 0.15s',
                fontFamily: 'inherit',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              {icon} {label}
            </button>
          ))}
          {filters.status === '' && pagination.total > 0 && (
            <span style={{ alignSelf: 'center', marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
              {pagination.total} total
            </span>
          )}
        </div>
      </div>

      {/* ── Filter card ── */}
      <div className="card" style={{ padding: '14px 18px', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {banks.length > 0 && (
            <select style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }}
              value={filters.accountName}
              onChange={e => setFilters(f => ({ ...f, accountName: e.target.value }))}>
              <option value="">All Banks</option>
              {banks.map(b => <option key={b} value={b}>🏦 {b}</option>)}
            </select>
          )}
          <select style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }}
            value={filters.status}
            onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
            <option value="">All Statuses</option>
            <option value="uncategorized">Uncategorized Only</option>
          </select>
          <select style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }}
            value={filters.categoryId}
            onChange={e => setFilters(f => ({ ...f, categoryId: e.target.value }))}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {(filters.accountName || filters.status || filters.categoryId) && (
            <button className="btn btn-ghost btn-small"
              onClick={() => setFilters({ categoryId: '', status: '', accountName: '' })}>
              ✕ Clear
            </button>
          )}
          <button className="btn btn-secondary btn-small" onClick={fetchData}>↻ Refresh</button>
        </div>
      </div>

      {/* ── Bulk action bar ── */}
      {selectedIds.size > 0 && (
        <div className="card" style={{
          padding: '12px 18px',
          background: '#eef2ff',
          border: '1px solid #c7d2fe',
          marginBottom: 14
        }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>
              {selectedIds.size} selected
            </span>
            <select className="inline-select" value={bulkCatId}
              onChange={e => setBulkCatId(e.target.value)}>
              <option value="">Assign category…</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="btn btn-primary btn-small" onClick={handleBulkCategorize}>Apply</button>
            <button className="btn btn-ghost btn-small"
              onClick={() => setSelectedIds(new Set())}>Clear</button>
          </div>
        </div>
      )}

      {/* ── Main table card ── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="loading"><div className="spinner" /></div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">💳</div>
            <div className="empty-state-title">No transactions found</div>
            <div className="empty-state-text">
              {filters.status || filters.categoryId || tab !== 'all'
                ? 'Try clearing the filters above'
                : 'Upload a bank statement to get started'}
            </div>
            {!filters.status && !filters.categoryId && tab === 'all' && (
              <Link to="/upload" className="btn btn-primary" style={{ marginTop: 12 }}>
                ⬆️ Upload Statement
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input type="checkbox" onChange={toggleAll}
                        checked={selectedIds.size === pageSlice.length && pageSlice.length > 0} />
                    </th>
                    <th>Date & Time</th>
                    <th>Description</th>
                    <th>Bank</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Category</th>
                    <th style={{ fontSize: 10, color: 'var(--text-muted)', width: 62 }}>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {pageSlice.map(t => {
                    const key        = txnKey(t);
                    const isCredit   = t.transaction_type === 'credit';
                    const isTransfer = t.category === 'Fund Transfer';
                    return (
                      <tr key={key}>
                        <td>
                          <input type="checkbox"
                            checked={selectedIds.has(key)}
                            onChange={e => toggleOne(key, e.target.checked)} />
                        </td>
                        <td style={{ fontSize: 12, whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                          {fmtDate(t.date, t.created_at)}
                        </td>
                        <td style={{
                          maxWidth: 240, overflow: 'hidden',
                          textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                        }} title={t.description}>
                          {t.description}
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {t.account_name || '—'}
                        </td>
                        <td>
                          {isTransfer ? (
                            <span className="badge badge-gray">🔄 Transfer</span>
                          ) : isCredit ? (
                            <span className="badge badge-success">💰 Received</span>
                          ) : (
                            <span className="badge badge-danger">💸 Spent</span>
                          )}
                        </td>
                        <td style={{
                          fontWeight: 600,
                          color: isCredit ? 'var(--success)' : 'var(--danger)',
                          whiteSpace: 'nowrap'
                        }}>
                          {isCredit ? '+' : '-'}{fmtINR(t.amount)}
                        </td>
                        <td>
                          <select
                            className="inline-select"
                            value={t.category_id || ''}
                            onChange={e => handleCategorize(t.id, e.target.value, t.entry_type)}
                          >
                            <option value="">— Uncategorized —</option>
                            {categories.map(c =>
                              <option key={c.id} value={c.id}>{c.name}</option>
                            )}
                          </select>
                        </td>
                        <td>
                          {t.categorized_source === 'auto' && (
                            <span className="badge badge-purple" style={{ fontSize: 10 }}>auto</span>
                          )}
                          {t.categorized_source === 'manual' && (
                            <span className="badge badge-gray" style={{ fontSize: 10 }}>manual</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ── Pagination bar ── */}
            {totalPages > 1 && (
              <div className="pagination-bar">
                <span className="pagination-info">
                  {(page - 1) * pagination.limit + 1}–{(page - 1) * pagination.limit + transactions.length} of {pagination.total}
                </span>
                <div className="pagination-controls">
                  <button className="page-btn" onClick={() => setPage(1)}
                    disabled={page === 1}>«</button>
                  <button className="page-btn" onClick={() => setPage(p => p - 1)}
                    disabled={page === 1}>‹</button>

                  {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                    let p;
                    if (totalPages <= 7) {
                      p = i + 1;
                    } else if (page <= 4) {
                      p = i < 5 ? i + 1 : (i === 5 ? '…' : totalPages);
                    } else if (page >= totalPages - 3) {
                      p = i === 0 ? 1 : (i === 1 ? '…' : totalPages - 6 + i + 1);
                    } else {
                      p = i === 0 ? 1 : (i === 1 ? '…' : (i === 5 ? '…' : (i === 6 ? totalPages : page - 2 + i - 1)));
                    }
                    return typeof p === 'string' ? (
                      <span key={`e${i}`} className="page-ellipsis">…</span>
                    ) : (
                      <button key={p} className={`page-btn${page === p ? ' active' : ''}`}
                        onClick={() => setPage(p)}>{p}</button>
                    );
                  })}

                  <button className="page-btn" onClick={() => setPage(p => p + 1)}
                    disabled={page === totalPages}>›</button>
                  <button className="page-btn" onClick={() => setPage(totalPages)}
                    disabled={page === totalPages}>»</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {pagination.total > 0 && (
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
          {pagination.total} transactions · page {page} of {totalPages}
        </p>
      )}
    </div>
  );
}
