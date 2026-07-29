import { useState, useEffect, useRef } from 'react';
import { SUGGESTION_BANK } from '../constants/bankData';

function getSuggestions(categoryName, existingRules) {
  const name = categoryName.toLowerCase();
  const existing = new Set((existingRules || []).map(r => r.pattern_text.toLowerCase()));
  const seen = new Set();
  const result = [];
  for (const [key, keywords] of Object.entries(SUGGESTION_BANK)) {
    if (name.includes(key)) {
      for (const kw of keywords) {
        if (!seen.has(kw) && !existing.has(kw)) {
          seen.add(kw);
          result.push(kw);
        }
      }
    }
  }
  return result.slice(0, 12);
}

const COLOR_PRESETS = [
  '#6366f1','#8b5cf6','#ec4899','#ef4444','#f97316',
  '#f59e0b','#10b981','#06b6d4','#3b82f6','#84cc16','#94a3b8','#cbd5e1'
];

export default function Categories({ api }) {
  const [categories,   setCategories]   = useState([]);
  const [rulesBycat,   setRulesByCat]   = useState({});   // { catId: [rule, …] }
  const [loading,      setLoading]      = useState(true);
  const [showCreate,   setShowCreate]   = useState(false);
  const [form,         setForm]         = useState({ name: '', label: '', color: '#6366f1' });
  const [creating,     setCreating]     = useState(false);

  // Per-category keyword-add state: { [catId]: { text, type, open } }
  const [kwState,      setKwState]      = useState({});
  const [msg,          setMsg]          = useState('');
  const [error,        setError]        = useState('');

  const ok  = m => { setMsg(m);   setError(''); setTimeout(() => setMsg(''),  3000); };
  const err = e => { setError(e); setMsg('');   setTimeout(() => setError(''), 4000); };

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [catRes, rulesRes] = await Promise.all([
        api.get('/categories'),
        api.get('/rules'),
      ]);
      setCategories(catRes.data);
      // Group rules by category_id
      const grouped = {};
      for (const r of rulesRes.data) {
        if (!grouped[r.category_id]) grouped[r.category_id] = [];
        grouped[r.category_id].push(r);
      }
      setRulesByCat(grouped);
    } catch {
      err('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async e => {
    e.preventDefault();
    if (!form.name.trim()) { err('Category name required'); return; }
    setCreating(true);
    try {
      await api.post('/categories', { name: form.name, label: form.label, color: form.color });
      setForm({ name: '', label: '', color: '#6366f1' });
      setShowCreate(false);
      ok('✅ Category created');
      load();
    } catch { err('Failed to create category'); }
    finally { setCreating(false); }
  };

  const handleInitPredefined = async () => {
    if (!confirm('Add 13 predefined categories (existing ones are skipped)?')) return;
    try {
      await api.post('/categories/init-predefined');
      ok('✅ Predefined categories added');
      load();
    } catch { err('Failed to initialize'); }
  };

  // ── Keyword management ────────────────────────────────────────────
  const openKw = catId => {
    setKwState(p => ({
      ...p,
      [catId]: { text: '', type: 'keyword', open: true }
    }));
  };
  const closeKw = catId => {
    setKwState(p => ({ ...p, [catId]: { ...p[catId], open: false } }));
  };
  const setKwField = (catId, field, val) => {
    setKwState(p => ({ ...p, [catId]: { ...p[catId], [field]: val } }));
  };

  const addKeyword = async (catId) => {
    const s = kwState[catId] || {};
    if (!s.text?.trim()) { err('Enter a keyword or pattern'); return; }
    if (s.type === 'regex') {
      try { new RegExp(s.text, 'i'); }
      catch (e) { err(`Invalid regex: ${e.message}`); return; }
    }
    try {
      const { data } = await api.post('/rules', {
        categoryId:  catId,
        patternText: s.text.trim(),
        patternType: s.type,
        description: '',
      });
      setRulesByCat(p => ({ ...p, [catId]: [data, ...(p[catId] || [])] }));
      closeKw(catId);
      ok(`✅ Keyword "${s.text.trim()}" added`);
    } catch (e) { err(e.response?.data?.error || 'Failed to add keyword'); }
  };

  const removeKeyword = async (catId, ruleId) => {
    if (!confirm('Remove this keyword?')) return;
    try {
      await api.delete(`/rules/${ruleId}`);
      setRulesByCat(p => ({ ...p, [catId]: (p[catId] || []).filter(r => r.id !== ruleId) }));
    } catch { err('Failed to remove keyword'); }
  };

  const handleDelete = async (cat) => {
    const confirmed = confirm(
      `Delete "${cat.name}"?\n\nAll transactions categorized as "${cat.name}" will become Uncategorized. This cannot be undone.`
    );
    if (!confirmed) return;
    try {
      const { data } = await api.delete(`/categories/${cat.id}`);
      setCategories(prev => prev.filter(c => c.id !== cat.id));
      setRulesByCat(prev => { const n = { ...prev }; delete n[cat.id]; return n; });
      ok(`✅ "${cat.name}" deleted${data.uncategorized > 0 ? ` — ${data.uncategorized} transaction${data.uncategorized !== 1 ? 's' : ''} uncategorized` : ''}`);
    } catch (e) {
      err(e.response?.data?.error || 'Failed to delete category');
    }
  };

  const predefined = categories.filter(c => c.is_predefined);
  const custom     = categories.filter(c => !c.is_predefined);

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div>
      {msg   && <div className="success-message">{msg}</div>}
      {error && <div className="error-message">{error}</div>}

      {/* ── Toolbar ── */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 22, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={() => setShowCreate(v => !v)}>
          {showCreate ? '✕ Cancel' : '+ New Category'}
        </button>
        <button className="btn btn-secondary" onClick={handleInitPredefined}>
          🏷️ Init Predefined
        </button>
        <span style={{ fontSize: 13, color: 'var(--text-muted)', alignSelf: 'center' }}>
          {categories.length} categories total
        </span>
      </div>

      {/* ── Create form ── */}
      {showCreate && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="card-title">New Category</div>
          <form onSubmit={handleCreate}>
            <div className="form-row" style={{ marginBottom: 14 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Name *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Coffee Shops" autoFocus />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Label (short)</label>
                <input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                  placeholder="e.g. Food" />
              </div>
            </div>
            <div className="form-group">
              <label>Color</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {COLOR_PRESETS.map(c => (
                  <button type="button" key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                    style={{
                      width: 26, height: 26, borderRadius: '50%', background: c, border: 'none',
                      cursor: 'pointer', outline: form.color === c ? `3px solid ${c}` : 'none',
                      outlineOffset: 2, transition: 'transform 0.1s',
                      transform: form.color === c ? 'scale(1.25)' : 'scale(1)'
                    }} />
                ))}
                <input type="color" value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                  style={{ width: 32, height: 32, padding: 2, borderRadius: 6, cursor: 'pointer' }} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Creating…' : 'Create Category'}
            </button>
          </form>
        </div>
      )}

      {/* ── Categories grid ── */}
      {categories.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🏷️</div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>No categories yet</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 18 }}>
            Add custom categories or initialize the 13 predefined ones
          </div>
          <button className="btn btn-primary" onClick={handleInitPredefined}>Init Predefined Categories</button>
        </div>
      ) : (
        <>
          {predefined.length > 0 && (
            <CategorySection
              title="Predefined Categories"
              categories={predefined}
              rulesBycat={rulesBycat}
              kwState={kwState}
              onOpenKw={openKw}
              onCloseKw={closeKw}
              onSetKwField={setKwField}
              onAddKeyword={addKeyword}
              onRemoveKeyword={removeKeyword}
              onDelete={handleDelete}
            />
          )}
          {custom.length > 0 && (
            <CategorySection
              title="Custom Categories"
              categories={custom}
              rulesBycat={rulesBycat}
              kwState={kwState}
              onOpenKw={openKw}
              onCloseKw={closeKw}
              onSetKwField={setKwField}
              onAddKeyword={addKeyword}
              onRemoveKeyword={removeKeyword}
              onDelete={handleDelete}
            />
          )}
        </>
      )}
    </div>
  );
}

function CategorySection({ title, categories, rulesBycat, kwState, onOpenKw, onCloseKw, onSetKwField, onAddKeyword, onRemoveKeyword, onDelete }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em',
        color: 'var(--text-muted)', marginBottom: 14 }}>
        {title} ({categories.length})
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
        {categories.map(cat => (
          <CategoryCard
            key={cat.id}
            cat={cat}
            rules={rulesBycat[cat.id] || []}
            kw={kwState[cat.id] || { open: false, text: '', type: 'keyword' }}
            onOpenKw={() => onOpenKw(cat.id)}
            onCloseKw={() => onCloseKw(cat.id)}
            onSetField={(f, v) => onSetKwField(cat.id, f, v)}
            onAdd={() => onAddKeyword(cat.id)}
            onRemove={ruleId => onRemoveKeyword(cat.id, ruleId)}
            onDelete={() => onDelete(cat)}
          />
        ))}
      </div>
    </div>
  );
}

function CategoryCard({ cat, rules, kw, onOpenKw, onCloseKw, onSetField, onAdd, onRemove, onDelete }) {
  const inputRef = useRef(null);
  const suggestions = getSuggestions(cat.name, rules);

  const handleOpen = () => {
    onOpenKw();
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleKey = e => {
    if (e.key === 'Enter') { e.preventDefault(); onAdd(); }
    if (e.key === 'Escape') onCloseKw();
  };

  const pickSuggestion = (s) => {
    onSetField('text', s);
    onSetField('type', 'keyword');
    setTimeout(() => inputRef.current?.focus(), 30);
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 0 }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '14px 18px',
        borderLeft: `4px solid ${cat.color}`,
        background: 'var(--card-bg)'
      }}>
        <span style={{
          width: 36, height: 36, borderRadius: 10,
          background: cat.color + '22',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16, flexShrink: 0
        }}>
          <span style={{ width: 14, height: 14, borderRadius: '50%', background: cat.color, display: 'inline-block' }} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>{cat.name}</div>
          {cat.label && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{cat.label}</div>}
        </div>
        <span style={{
          fontSize: 11, background: 'var(--bg)', color: 'var(--text-muted)',
          padding: '2px 8px', borderRadius: 20, fontWeight: 600, flexShrink: 0
        }}>
          {rules.length} keyword{rules.length !== 1 ? 's' : ''}
        </span>
        <button
          onClick={onDelete}
          title="Delete category"
          style={{
            width: 26, height: 26, borderRadius: 6, border: '1px solid var(--border)',
            background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 13, color: 'var(--text-muted)',
            flexShrink: 0, transition: 'all 0.15s',
          }}
          onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--danger)'; e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = '#fee2e2'; }}
          onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'none'; }}
        >
          🗑
        </button>
      </div>

      {/* Keywords section */}
      <div style={{ padding: '12px 18px 14px', background: 'var(--bg)', borderTop: '1px solid var(--border)' }}>
        {/* Keyword chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minHeight: rules.length === 0 ? 0 : 8 }}>
          {rules.map(r => (
            <span key={r.id} className="kw-chip">
              <span className={`kw-chip-type ${r.pattern_type}`}>{r.pattern_type === 'regex' ? '.*' : '#'}</span>
              <span className="kw-chip-text">{r.pattern_text}</span>
              <button className="kw-chip-del" onClick={() => onRemove(r.id)} title="Remove keyword">×</button>
            </span>
          ))}
          {rules.length === 0 && !kw.open && (
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>
              No keywords — transactions won't auto-categorize here
            </span>
          )}
        </div>

        {/* Add keyword inline form */}
        {kw.open ? (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <select
                value={kw.type}
                onChange={e => onSetField('type', e.target.value)}
                style={{ width: 'auto', padding: '5px 8px', fontSize: 12, flexShrink: 0 }}
              >
                <option value="keyword">keyword</option>
                <option value="regex">regex</option>
              </select>
              <input
                ref={inputRef}
                value={kw.text}
                onChange={e => onSetField('text', e.target.value)}
                onKeyDown={handleKey}
                placeholder={kw.type === 'regex' ? '\\bkfc\\b|dominos' : 'e.g. javeed77@ybl'}
                style={{ fontSize: 12, padding: '5px 10px', flex: 1 }}
              />
              <button className="btn btn-primary btn-small" onClick={onAdd}>Add</button>
              <button className="btn btn-ghost btn-small" onClick={onCloseKw}>✕</button>
            </div>

            {/* Suggestions */}
            {suggestions.length > 0 && (
              <div style={{ marginTop: 9 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                  Suggestions
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {suggestions.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => pickSuggestion(s)}
                      style={{
                        fontSize: 11,
                        padding: '3px 9px',
                        borderRadius: 12,
                        border: `1px solid ${kw.text === s ? cat.color : 'var(--border)'}`,
                        background: kw.text === s ? cat.color + '22' : 'var(--card-bg)',
                        color: kw.text === s ? cat.color : 'var(--text-muted)',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontWeight: kw.text === s ? 600 : 400,
                        transition: 'all 0.12s',
                        lineHeight: '1.6',
                      }}
                      onMouseEnter={e => {
                        if (kw.text !== s) {
                          e.currentTarget.style.borderColor = cat.color;
                          e.currentTarget.style.color = cat.color;
                          e.currentTarget.style.background = cat.color + '11';
                        }
                      }}
                      onMouseLeave={e => {
                        if (kw.text !== s) {
                          e.currentTarget.style.borderColor = 'var(--border)';
                          e.currentTarget.style.color = 'var(--text-muted)';
                          e.currentTarget.style.background = 'var(--card-bg)';
                        }
                      }}
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={handleOpen}
            style={{
              marginTop: rules.length > 0 ? 10 : 6,
              fontSize: 12, color: 'var(--primary)', background: 'none', border: 'none',
              cursor: 'pointer', fontFamily: 'inherit', padding: '3px 0',
              display: 'flex', alignItems: 'center', gap: 4, fontWeight: 500
            }}
          >
            + Add keyword
          </button>
        )}
      </div>
    </div>
  );
}
