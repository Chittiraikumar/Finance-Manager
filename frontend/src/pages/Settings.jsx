import { useState, useEffect } from 'react';

const PATTERN_HELP = {
  keyword: 'Case-insensitive substring match — e.g. "swiggy" matches "UPI-SWIGGY-12345"',
  regex:   'JavaScript regular expression — e.g. "\\bkfc\\b|dominos" (tested with /pattern/i)',
};

export default function Settings({ api }) {
  // ── Auto-categorize state
  const [scope,        setScope]        = useState('uncategorized');
  const [categorizing, setCategorizing] = useState(false);

  // ── Init categories
  const [initing, setIniting] = useState(false);

  // ── Reset
  const [resetting,    setResetting]    = useState(false);
  const [resetScope,   setResetScope]   = useState({
    transactions: true, categories: false, rules: false, budgets: true, uploadHistory: true,
  });
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPw,   setShowResetPw]   = useState(false);
  const [resetError,    setResetError]    = useState('');

  // ── Rules
  const [rules,       setRules]      = useState([]);
  const [categories,  setCategories] = useState([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [newRule,     setNewRule]    = useState({ categoryId: '', patternText: '', patternType: 'keyword', description: '' });
  const [addingRule,  setAddingRule] = useState(false);
  const [testResult,  setTestResult] = useState('');

  const [msg,   setMsg]   = useState('');
  const [error, setError] = useState('');

  const ok  = m => { setMsg(m);   setError(''); };
  const err = e => { setError(e); setMsg('');   };

  useEffect(() => { loadRules(); }, []);

  const loadRules = async () => {
    setRulesLoading(true);
    try {
      const [rulesRes, catRes] = await Promise.all([
        api.get('/rules'),
        api.get('/categories'),
      ]);
      setRules(rulesRes.data);
      setCategories(catRes.data);
    } catch {
      setError('Failed to load rules — ensure backend is running');
    } finally {
      setRulesLoading(false);
    }
  };

  const handleInitCategories = async () => {
    setIniting(true);
    try {
      await api.post('/categories/init-predefined');
      ok('✅ 13 predefined categories added (including Fund Transfer for inter-bank transfers)');
      loadRules();
    } catch (e) {
      err(e.response?.data?.error || 'Failed to initialize categories');
    } finally { setIniting(false); }
  };

  const handleAutoCategorize = async () => {
    setCategorizing(true);
    try {
      const { data } = await api.post('/admin/auto-categorize', { scope });
      ok(`✅ Categorized ${data.categorized} of ${data.processed} transactions (scope: ${scope})`);
    } catch (e) {
      err(e.response?.data?.error || 'Auto-categorize failed');
    } finally { setCategorizing(false); }
  };

  // ── Rules CRUD
  const testPattern = () => {
    const { patternText, patternType } = newRule;
    if (!patternText) return;
    if (patternType === 'regex') {
      try { new RegExp(patternText, 'i'); setTestResult('✅ Valid regex'); }
      catch (e) { setTestResult(`❌ Invalid: ${e.message}`); }
    } else {
      setTestResult(`✅ Keyword: will match any description containing "${patternText}"`);
    }
  };

  const addRule = async () => {
    if (!newRule.categoryId || !newRule.patternText) {
      err('Select a category and enter a pattern'); return;
    }
    setAddingRule(true);
    try {
      const { data } = await api.post('/rules', {
        categoryId:  newRule.categoryId,
        patternText: newRule.patternText,
        patternType: newRule.patternType,
        description: newRule.description,
      });
      setRules(prev => [data, ...prev]);
      setNewRule({ categoryId: '', patternText: '', patternType: 'keyword', description: '' });
      setTestResult('');
      ok(`✅ Rule added — "${newRule.patternText}" → will categorize as ${data.category_name}`);
    } catch (e) {
      err(e.response?.data?.error || 'Failed to add rule');
    } finally { setAddingRule(false); }
  };

  const toggleRule = async (rule) => {
    try {
      await api.put(`/rules/${rule.id}`, { is_active: !rule.is_active });
      setRules(prev => prev.map(r => r.id === rule.id ? { ...r, is_active: !r.is_active } : r));
    } catch { err('Failed to toggle rule'); }
  };

  const deleteRule = async (id) => {
    if (!confirm('Delete this rule?')) return;
    try {
      await api.delete(`/rules/${id}`);
      setRules(prev => prev.filter(r => r.id !== id));
    } catch { err('Failed to delete rule'); }
  };

  const toggleScope = key =>
    setResetScope(s => ({ ...s, [key]: !s[key] }));

  const handleReset = async () => {
    setResetError('');
    const noneSelected = !Object.values(resetScope).some(Boolean);
    if (noneSelected) { setResetError('Select at least one data type to delete'); return; }
    if (!resetPassword.trim()) { setResetError('Enter your account password to confirm'); return; }
    setResetting(true);
    try {
      const { data } = await api.post('/admin/reset', {
        password: resetPassword,
        scope: resetScope,
      });
      ok(`✅ Deleted: ${data.deleted.join(', ')} — done`);
      setResetPassword('');
      setResetError('');
      if (resetScope.rules || resetScope.categories) setRules([]);
    } catch (e) {
      setResetError(e.response?.data?.error || 'Reset failed');
    } finally { setResetting(false); }
  };

  const SCOPE_OPTIONS = [
    { value: 'uncategorized', label: 'Uncategorized only',         desc: 'Only transactions with no category set (recommended)' },
    { value: 'all',           label: 'All transactions',           desc: 'Override all existing categories — use carefully' },
    { value: 'auto_only',     label: 'Re-run auto-categorized',    desc: 'Only transactions previously auto-categorized (re-evaluates with updated rules)' },
    { value: 'manual_only',   label: 'Re-run manually categorized',desc: 'Only transactions you manually categorized' },
  ];

  return (
    <div style={{ maxWidth: 720 }}>
      {msg   && <div className="success-message">{msg}</div>}
      {error && <div className="error-message">{error}</div>}

      {/* ── Step 1: Init categories */}
      <div className="card">
        <div className="card-title">🏷️ Step 1 — Initialize Categories</div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
          Run once after registration (or reset). Adds 13 predefined categories including
          <strong> Fund Transfer</strong> which auto-excludes inter-bank NEFT/RTGS/IMPS entries
          from your spending totals.
        </p>
        <button className="btn btn-primary" onClick={handleInitCategories} disabled={initing}>
          {initing ? 'Adding…' : '🏷️ Initialize Predefined Categories'}
        </button>
      </div>

      {/* ── Step 2: Auto-categorize */}
      <div className="card">
        <div className="card-title">⚡ Step 2 — Auto-Categorize Transactions</div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.6 }}>
          Runs the keyword + regex engine across your transactions.
          Your custom rules (below) take priority over built-in patterns.
          Choose what to categorize:
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
          {SCOPE_OPTIONS.map(opt => (
            <label key={opt.value} style={{
              display: 'flex', alignItems: 'flex-start', gap: 10,
              padding: '10px 14px', border: `1px solid ${scope === opt.value ? 'var(--primary)' : 'var(--border)'}`,
              borderRadius: 8, cursor: 'pointer',
              background: scope === opt.value ? 'var(--primary-light)' : 'var(--card-bg)',
              transition: 'all 0.15s'
            }}>
              <input type="radio" name="scope" value={opt.value}
                checked={scope === opt.value} onChange={() => setScope(opt.value)}
                style={{ marginTop: 2, width: 'auto' }}
              />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: scope === opt.value ? 'var(--primary)' : 'var(--text)' }}>
                  {opt.label}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{opt.desc}</div>
              </div>
            </label>
          ))}
        </div>

        <button className="btn btn-success" onClick={handleAutoCategorize} disabled={categorizing}>
          {categorizing ? 'Running…' : '⚡ Run Auto-Categorize'}
        </button>
      </div>

      {/* ── Custom Rules */}
      <div className="card">
        <div className="card-title">🔧 Custom Categorization Rules</div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
          Your rules run <strong>before</strong> built-in patterns — so they take priority.
          Add keywords or regex patterns to map specific merchants, UPI IDs, or descriptions
          to categories.
        </p>

        {/* Add rule form */}
        <div style={{
          background: '#f8fafc', border: '1px solid var(--border)',
          borderRadius: 10, padding: 16, marginBottom: 20
        }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Add New Rule
          </p>
          <div className="form-row" style={{ marginBottom: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Category</label>
              <select value={newRule.categoryId} onChange={e => setNewRule(r => ({ ...r, categoryId: e.target.value }))}>
                <option value="">Select category…</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Pattern Type</label>
              <select value={newRule.patternType} onChange={e => setNewRule(r => ({ ...r, patternType: e.target.value, }))}>
                <option value="keyword">Keyword (simple)</option>
                <option value="regex">Regex (advanced)</option>
              </select>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 10 }}>
            <label>Pattern — {PATTERN_HELP[newRule.patternType]}</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                value={newRule.patternText}
                onChange={e => { setNewRule(r => ({ ...r, patternText: e.target.value })); setTestResult(''); }}
                placeholder={newRule.patternType === 'regex' ? '\\bkfc\\b|dominos' : 'e.g. swiggy'}
              />
              <button className="btn btn-secondary btn-small" style={{ whiteSpace: 'nowrap' }} onClick={testPattern}>
                Test
              </button>
            </div>
            {testResult && (
              <p style={{ fontSize: 12, marginTop: 6, color: testResult.startsWith('✅') ? 'var(--success)' : 'var(--danger)' }}>
                {testResult}
              </p>
            )}
          </div>
          <div className="form-group" style={{ marginBottom: 12 }}>
            <label>Note (optional)</label>
            <input type="text" value={newRule.description}
              onChange={e => setNewRule(r => ({ ...r, description: e.target.value }))}
              placeholder="e.g. food delivery apps"
            />
          </div>
          <button className="btn btn-primary btn-small" onClick={addRule} disabled={addingRule}>
            {addingRule ? 'Adding…' : '+ Add Rule'}
          </button>
        </div>

        {/* Rules list */}
        {rulesLoading ? (
          <div className="loading" style={{ padding: '20px 0' }}><div className="spinner" /></div>
        ) : rules.length === 0 ? (
          <div className="empty-state" style={{ padding: '24px 0' }}>
            <div className="empty-state-icon" style={{ fontSize: 28 }}>🔧</div>
            <div className="empty-state-title">No custom rules yet</div>
            <div className="empty-state-text">Add rules above to improve auto-categorization accuracy</div>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Pattern</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Note</th>
                  <th style={{ width: 80 }}>Active</th>
                  <th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {rules.map(rule => (
                  <tr key={rule.id} style={{ opacity: rule.is_active ? 1 : 0.45 }}>
                    <td>
                      <code style={{ background: '#f1f5f9', padding: '2px 7px', borderRadius: 4, fontSize: 12 }}>
                        {rule.pattern_text}
                      </code>
                    </td>
                    <td>
                      <span className={`badge ${rule.pattern_type === 'regex' ? 'badge-purple' : 'badge-gray'}`}>
                        {rule.pattern_type}
                      </span>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: rule.category_color || '#94a3b8' }} />
                        {rule.category_name}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{rule.description || '—'}</td>
                    <td>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!rule.is_active} onChange={() => toggleRule(rule)}
                          style={{ width: 'auto' }} />
                        <span style={{ fontSize: 12 }}>{rule.is_active ? 'On' : 'Off'}</span>
                      </label>
                    </td>
                    <td>
                      <button className="btn btn-ghost btn-small" style={{ color: 'var(--danger)' }}
                        onClick={() => deleteRule(rule.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Danger zone */}
      <div className="danger-zone">
        <div className="danger-zone-title">⚠️ Danger Zone — Selective Reset</div>
        <div className="danger-zone-text" style={{ marginBottom: 18 }}>
          Choose what to permanently delete. Your account login is never touched.
          <strong> This cannot be undone.</strong>
        </div>

        {/* Checkboxes */}
        {[
          { key: 'transactions',  label: 'Transactions',    desc: 'All withdrawals and deposits from every upload' },
          { key: 'categories',    label: 'Categories',      desc: 'All category definitions (also removes all rules)' },
          { key: 'rules',         label: 'Custom rules',    desc: 'Keyword / regex categorization rules only' },
          { key: 'budgets',       label: 'Budgets',         desc: 'All monthly budget targets' },
          { key: 'uploadHistory', label: 'Upload history',  desc: 'Record of uploaded files (transactions are kept)' },
        ].map(({ key, label, desc }) => (
          <label key={key} style={{
            display: 'flex', alignItems: 'flex-start', gap: 10,
            padding: '10px 14px', marginBottom: 6,
            border: `1px solid ${resetScope[key] ? '#fca5a5' : 'var(--border)'}`,
            borderRadius: 8, cursor: 'pointer',
            background: resetScope[key] ? '#fff1f2' : 'var(--card-bg)',
            transition: 'all 0.15s',
            opacity: key === 'rules' && resetScope.categories ? 0.45 : 1,
          }}>
            <input
              type="checkbox"
              checked={key === 'rules' ? (resetScope.rules || resetScope.categories) : resetScope[key]}
              disabled={key === 'rules' && resetScope.categories}
              onChange={() => toggleScope(key)}
              style={{ marginTop: 2, width: 'auto', accentColor: 'var(--danger)' }}
            />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: resetScope[key] ? 'var(--danger)' : 'var(--text)' }}>
                {label}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>{desc}</div>
            </div>
          </label>
        ))}

        {/* Password confirmation */}
        <div style={{ marginTop: 18, marginBottom: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)',
            textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 8 }}>
            Enter your account password to confirm
          </label>
          <div style={{ display: 'flex', gap: 8, maxWidth: 360 }}>
            <input
              type={showResetPw ? 'text' : 'password'}
              value={resetPassword}
              onChange={e => { setResetPassword(e.target.value); setResetError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleReset()}
              placeholder="Your login password"
              style={{
                flex: 1,
                borderColor: resetError && resetError.toLowerCase().includes('password') ? 'var(--danger)' : 'var(--border)',
                outline: resetError && resetError.toLowerCase().includes('password') ? '1px solid var(--danger)' : 'none',
              }}
            />
            <button
              type="button"
              className="btn btn-ghost btn-small"
              style={{ flexShrink: 0 }}
              onClick={() => setShowResetPw(v => !v)}
            >
              {showResetPw ? 'Hide' : 'Show'}
            </button>
          </div>
          {resetError && (
            <div style={{
              marginTop: 8, padding: '8px 12px',
              background: '#fee2e2', border: '1px solid #fca5a5',
              borderRadius: 8, fontSize: 13, color: '#991b1b',
              display: 'flex', alignItems: 'center', gap: 6, maxWidth: 360,
            }}>
              <span style={{ fontSize: 15 }}>⚠️</span>
              {resetError}
            </div>
          )}
        </div>

        <button
          className="btn btn-danger"
          style={{ marginTop: 14 }}
          onClick={handleReset}
          disabled={resetting || !resetPassword.trim() || !Object.values(resetScope).some(Boolean)}
        >
          {resetting ? 'Deleting…' : '🗑️ Delete Selected Data'}
        </button>
      </div>
    </div>
  );
}
