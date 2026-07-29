import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { KNOWN_BANKS } from '../constants/bankData';

/* ── Helpers ────────────────────────────────────────────────────── */
const fmtINR = n => '₹' + parseFloat(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function parseLocal(str) {
  if (!str) return new Date(NaN);
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s + 'T00:00:00');
  return new Date(s.replace(' ', 'T'));
}
function fmtDate(str) {
  if (!str) return '—';
  return parseLocal(str).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function autoGuess(headers) {
  const find = (...terms) =>
    headers.find(h => terms.some(t => h.toLowerCase().includes(t.toLowerCase()))) || '';
  const dateCol          = find('date', 'value date', 'transaction date', 'txn date');
  const descCol          = find('narration', 'description', 'remarks', 'merchant', 'particulars', 'detail');
  const debitCol         = find('withdrawal', 'debit', 'dr');
  const creditCol        = find('deposit', 'credit', 'cr');
  const amountCol        = find('amount');
  const closingBalanceCol = find('closing balance', 'closing', 'balance');
  const chequeNumberCol  = find('chq', 'cheque', 'check no', 'ref.no', 'reference no');
  const mode             = (debitCol && creditCol) ? 'split' : 'single';
  return { dateCol, descCol, debitCol, creditCol, amountCol, closingBalanceCol, chequeNumberCol, mode };
}

/* ── Shared modal wrapper ──────────────────────────────────────── */
function Modal({ children }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      backdropFilter: 'blur(2px)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', zIndex: 2000, padding: 20,
    }}>
      <div style={{
        background: 'var(--card)', borderRadius: 16, padding: 32,
        maxWidth: 780, width: '100%', maxHeight: '88vh', overflowY: 'auto',
        boxShadow: '0 30px 80px rgba(0,0,0,0.35)', border: '1px solid var(--border)',
      }}>
        {children}
      </div>
    </div>
  );
}

function StatBox({ num, lbl, color }) {
  return (
    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 10px', textAlign: 'center' }}>
      <div style={{ fontSize: 26, fontWeight: 700, color, lineHeight: 1 }}>{num}</div>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{lbl}</div>
    </div>
  );
}

/* ── All-duplicate modal ────────────────────────────────────────── */
function AllDuplicateModal({ analysis, onClose }) {
  const { duplicates, sourceFile, totalInFile } = analysis;
  const sources = [...new Set(duplicates.map(d => d.original.source_file).filter(Boolean))];
  return (
    <Modal>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{ fontSize: 52, marginBottom: 8 }}>📁</div>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>File Already Imported</h2>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8, maxWidth: 480, margin: '8px auto 0' }}>
          All <strong>{totalInFile}</strong> records in <strong>{sourceFile}</strong> already exist. Nothing was added.
        </p>
      </div>
      {sources.length > 0 && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '12px 16px', marginBottom: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Originally uploaded from</div>
          {sources.map(s => <div key={s} style={{ fontSize: 13, color: '#78350f', fontWeight: 500 }}>📄 {s}</div>)}
        </div>
      )}
      <div className="table-wrapper" style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 24 }}>
        <table className="table">
          <thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Category (DB)</th><th>Source</th></tr></thead>
          <tbody>
            {duplicates.map((d, i) => (
              <tr key={i}>
                <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{d.original.date}</td>
                <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.original.description}>{d.original.description}</td>
                <td style={{ fontWeight: 600 }}>{fmtINR(d.original.amount)}</td>
                <td><span className="badge badge-success" style={{ fontSize: 10 }}>{d.original.category}</span></td>
                <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.original.source_file}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ textAlign: 'center' }}>
        <button className="btn btn-primary" onClick={onClose}>Got It</button>
      </div>
    </Modal>
  );
}

/* ── Partial-overlap modal ──────────────────────────────────────── */
function PartialOverlapModal({ analysis, onInsertNewOnly, onInsertWithSelected, onCancel, confirming }) {
  const { duplicates, newRecords, sourceFile, totalInFile } = analysis;
  const [selected, setSelected] = useState(new Set());
  const allChecked = selected.size === duplicates.length && duplicates.length > 0;
  const toggleAll  = c => setSelected(c ? new Set(duplicates.map((_, i) => i)) : new Set());
  const toggleOne  = (i, c) => { const s = new Set(selected); c ? s.add(i) : s.delete(i); setSelected(s); };
  const total = newRecords.length + selected.size;

  return (
    <Modal>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 20 }}>
        <div style={{ fontSize: 36, flexShrink: 0 }}>⚠️</div>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px' }}>Duplicate Records Found</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
            <strong>{duplicates.length}</strong> record{duplicates.length !== 1 ? 's' : ''} in <strong>{sourceFile}</strong> already exist. Review and decide what to include.
          </p>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 22 }}>
        <StatBox num={totalInFile}       lbl="In File"       color="var(--primary)" />
        <StatBox num={newRecords.length} lbl="New Records"   color="var(--success)" />
        <StatBox num={duplicates.length} lbl="Already in DB" color="var(--warning)" />
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: 8 }}>
        Duplicates — tick any you still want to insert
      </div>
      <div className="table-wrapper" style={{ maxHeight: 300, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 18 }}>
        <table className="table">
          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th style={{ width: 36 }}><input type="checkbox" checked={allChecked} onChange={e => toggleAll(e.target.checked)} /></th>
              <th>Date</th><th>Description</th><th>Amount</th>
              <th style={{ background: '#fef3c7', color: '#92400e' }}>Category (DB)</th>
              <th style={{ background: '#fef3c7', color: '#92400e' }}>Source</th>
              <th style={{ background: '#fef3c7', color: '#92400e' }}>Uploaded</th>
            </tr>
          </thead>
          <tbody>
            {duplicates.map((d, i) => {
              const checked = selected.has(i);
              return (
                <tr key={i} onClick={() => toggleOne(i, !checked)} style={{ cursor: 'pointer', background: checked ? 'var(--primary-light)' : 'transparent' }}>
                  <td onClick={e => e.stopPropagation()}><input type="checkbox" checked={checked} onChange={e => toggleOne(i, e.target.checked)} /></td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{d.incoming.date}</td>
                  <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.incoming.description}>{d.incoming.description}</td>
                  <td style={{ fontWeight: 600, color: d.incoming.transaction_type === 'credit' ? 'var(--success)' : 'var(--danger)', whiteSpace: 'nowrap' }}>
                    {d.incoming.transaction_type === 'credit' ? '+' : '-'}{fmtINR(d.incoming.amount)}
                  </td>
                  <td style={{ background: checked ? 'transparent' : '#fffbeb' }}>
                    <span className="badge badge-warning" style={{ fontSize: 10 }}>{d.original.category}</span>
                  </td>
                  <td style={{ fontSize: 11, color: 'var(--text-muted)', background: checked ? 'transparent' : '#fffbeb' }}>{d.original.source_file}</td>
                  <td style={{ fontSize: 11, color: 'var(--text-muted)', background: checked ? 'transparent' : '#fffbeb' }}>{fmtDate(d.original.created_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 18px' }}>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
          {selected.size === 0
            ? `Only the ${newRecords.length} new records will be inserted.`
            : `${newRecords.length} new + ${selected.size} selected = ${total} total records to insert.`}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost" onClick={onCancel} disabled={confirming}>Cancel</button>
          <button className="btn btn-primary" onClick={onInsertNewOnly} disabled={confirming}>
            {confirming ? 'Inserting…' : `Insert New Only (${newRecords.length})`}
          </button>
          {selected.size > 0 && (
            <button className="btn" style={{ background: 'var(--success)', color: '#fff', border: 'none' }}
              onClick={() => onInsertWithSelected(Array.from(selected).map(i => duplicates[i].incoming))}
              disabled={confirming}>
              {confirming ? 'Inserting…' : `Insert New + Selected (${total})`}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

/* ── Column Mapper ──────────────────────────────────────────────── */
const DB_FIELDS = [
  { key: 'dateCol',          label: 'Date',            dot: '#6366f1', required: true  },
  { key: 'descCol',          label: 'Description',     dot: '#64748b', required: true  },
  { key: 'withdrawCol',      label: 'Withdraw',        dot: '#ef4444', required: false },
  { key: 'depositCol',       label: 'Deposit',         dot: '#22c55e', required: false },
  { key: 'chequeNumberCol',  label: 'Cheque No.',      dot: '#8b5cf6', required: false },
  { key: 'closingBalanceCol',label: 'Closing Balance', dot: '#0ea5e9', required: false },
];

function ColumnMapper({ bank, headers, previewRows, savedMapping, onConfirm, onBack, loading }) {
  const g = autoGuess(headers);
  const [dateCol,          setDateCol]          = useState(g.dateCol);
  const [descCol,          setDescCol]          = useState(g.descCol);
  const [withdrawCol,      setWithdrawCol]      = useState(g.debitCol);
  const [depositCol,       setDepositCol]       = useState(g.creditCol);
  const [chequeNumberCol,  setChequeNumberCol]  = useState(g.chequeNumberCol);
  const [closingBalanceCol,setClosingBalanceCol]= useState(g.closingBalanceCol);
  const [doSave,           setDoSave]           = useState(true);
  const [status,           setStatus]           = useState('new');

  const vals = { dateCol, descCol, withdrawCol, depositCol, chequeNumberCol, closingBalanceCol };
  const sets  = {
    dateCol: setDateCol, descCol: setDescCol,
    withdrawCol: setWithdrawCol, depositCol: setDepositCol,
    chequeNumberCol: setChequeNumberCol, closingBalanceCol: setClosingBalanceCol,
  };

  useEffect(() => {
    if (!savedMapping) { setStatus('new'); return; }
    const colSet = new Set(headers);
    const dc = savedMapping.date_col             || '';
    const nc = savedMapping.description_col      || '';
    const wc = savedMapping.debit_col            || '';
    const pc = savedMapping.credit_col           || '';
    const cc = savedMapping.cheque_number_col    || '';
    const bc = savedMapping.closing_balance_col  || '';
    setDateCol(dc); setDescCol(nc); setWithdrawCol(wc); setDepositCol(pc);
    setChequeNumberCol(cc); setClosingBalanceCol(bc);
    const allMatch = [dc, nc, wc, pc, cc, bc].filter(Boolean).every(c => colSet.has(c));
    setStatus(allMatch ? 'saved' : 'changed');
    setDoSave(false);
  }, [savedMapping]);

  const used    = new Set(Object.values(vals).filter(Boolean));
  const isValid = dateCol && descCol && (withdrawCol || depositCol);

  const preview = previewRows.map(row => ({
    date:     dateCol     ? (row[dateCol]     || '') : '',
    desc:     descCol     ? (row[descCol]     || '') : '',
    withdraw: withdrawCol ? (row[withdrawCol] || '') : '',
    deposit:  depositCol  ? (row[depositCol]  || '') : '',
  }));

  const banner = {
    saved:   { bg: '#f0fdf4', border: '#86efac', text: '#15803d', msg: `Saved mapping loaded for ${bank} — confirm or adjust` },
    changed: { bg: '#fffbeb', border: '#fde68a', text: '#92400e', msg: `Column names changed since last import — please re-map` },
    new:     { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', msg: `New bank — map the columns once, we save it for next time` },
  }[status];

  return (
    <div className="card">
      <div style={{ background: banner.bg, border: `1px solid ${banner.border}`, borderRadius: 8, padding: '10px 14px', marginBottom: 22, fontSize: 13, fontWeight: 600, color: banner.text }}>
        {banner.msg}
      </div>

      <div className="card-title" style={{ marginBottom: 4 }}>{bank}</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 20 }}>
        Match each database field to the column in your file.
      </div>

      {/* Mapping rows */}
      <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', marginBottom: 20 }}>
        {/* Header */}
        <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 0, background: 'var(--bg)', padding: '8px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)' }}>Database field</div>
          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)' }}>Column in file</div>
        </div>

        {DB_FIELDS.map((f, i) => (
          <div key={f.key} style={{
            display: 'grid', gridTemplateColumns: '160px 1fr', gap: 0,
            alignItems: 'center', padding: '12px 16px',
            borderBottom: i < DB_FIELDS.length - 1 ? '1px solid var(--border)' : 'none',
            background: vals[f.key] ? 'transparent' : (f.required ? '#fff8f8' : 'transparent'),
          }}>
            {/* DB field label */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: f.dot, flexShrink: 0 }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{f.label}</span>
              {f.required && <span style={{ fontSize: 10, color: 'var(--danger)' }}>*</span>}
            </div>

            {/* File column dropdown */}
            <select
              value={vals[f.key]}
              onChange={e => sets[f.key](e.target.value)}
              style={{
                border: `1px solid ${f.required && !vals[f.key] ? 'var(--danger)' : 'var(--border)'}`,
                borderRadius: 6, padding: '6px 10px', fontSize: 13,
                background: 'var(--card)', color: 'var(--text)', width: '100%',
              }}
            >
              <option value="">— not mapped —</option>
              {headers.map(h => (
                <option key={h} value={h}>
                  {h}{used.has(h) && vals[f.key] !== h ? ' ✓' : ''}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {/* Live preview */}
      {preview.some(r => r.date || r.desc) && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 8 }}>
            Preview — {preview.length} sample rows
          </div>
          <div className="table-wrapper" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th style={{ color: '#ef4444' }}>Withdraw</th>
                  <th style={{ color: '#22c55e' }}>Deposit</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, whiteSpace: 'nowrap' }}>{row.date || '—'}</td>
                    <td style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.desc || '—'}</td>
                    <td style={{ color: row.withdraw ? '#ef4444' : 'var(--text-muted)', fontWeight: row.withdraw ? 600 : 400 }}>{row.withdraw || ''}</td>
                    <td style={{ color: row.deposit  ? '#22c55e' : 'var(--text-muted)', fontWeight: row.deposit  ? 600 : 400 }}>{row.deposit  || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Save + actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--text-muted)' }}>
          <input type="checkbox" checked={doSave} onChange={e => setDoSave(e.target.checked)} />
          Save mapping for <strong style={{ color: 'var(--text)' }}>{bank}</strong>
        </label>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={onBack} disabled={loading}>← Back</button>
          <button className="btn btn-primary" disabled={!isValid || loading}
            onClick={() => onConfirm({
              mapping: {
                dateCol,
                descCol,
                debitCol:          withdrawCol       || null,
                creditCol:         depositCol        || null,
                amountCol:         null,
                chequeNumberCol:   chequeNumberCol   || null,
                closingBalanceCol: closingBalanceCol || null,
              },
              doSave,
            })}>
            {loading ? 'Uploading…' : 'Upload File →'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Upload page ───────────────────────────────────────────── */
export default function Upload({ api }) {
  // Steps: 'select' → 'map' → (modals) → 'result'
  const [step,        setStep]        = useState('select');
  const [bankChoice,  setBankChoice]  = useState('');   // dropdown value
  const [customBank,  setCustomBank]  = useState('');   // when "Other" chosen
  const [file,        setFile]        = useState(null);
  const [dragOver,    setDragOver]    = useState(false);
  const [headers,     setHeaders]     = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [savedMapping,setSavedMapping]= useState(null);
  const [previewing,  setPreviewing]  = useState(false);
  const [analyzing,   setAnalyzing]   = useState(false);
  const [confirming,  setConfirming]  = useState(false);
  const [analysis,    setAnalysis]    = useState(null);
  const [modal,       setModal]       = useState(null);
  const [result,      setResult]      = useState(null);
  const [error,       setError]       = useState('');

  const bankName = bankChoice === 'Other' ? customBank.trim() : bankChoice;

  /* Load saved mapping whenever bank changes */
  useEffect(() => {
    setSavedMapping(null);
    if (!bankName) return;
    api.get(`/bank-mappings/${encodeURIComponent(bankName)}`)
      .then(r => setSavedMapping(r.data))
      .catch(() => setSavedMapping(null));
  }, [bankName]);

  /* When file is dropped/selected: fetch headers then go to map step */
  const handleFilePick = async (picked) => {
    if (!picked) return;
    const ext = picked.name.split('.').pop().toLowerCase();
    if (!['csv', 'xlsx', 'xls'].includes(ext)) {
      setError('Unsupported file type. Please upload .csv, .xlsx, or .xls'); return;
    }
    if (!bankName) {
      setError('Please select a bank first.'); return;
    }
    setError(''); setFile(picked); setPreviewing(true);
    try {
      const fd = new FormData();
      fd.append('file', picked);
      const { data } = await api.post('/upload/preview', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setHeaders(data.headers);
      setPreviewRows(data.previewRows);
      setStep('map');
    } catch (e) {
      setError(e.response?.data?.error || 'Failed to read file headers');
    } finally {
      setPreviewing(false);
    }
  };

  /* Phase 2 confirm: insert approved transactions */
  const handleConfirm = async (transactions) => {
    setConfirming(true);
    try {
      const { data } = await api.post('/upload/confirm', {
        transactions,
        accountName: bankName || null,
        sourceFile:  analysis.sourceFile,
        fileType:    analysis.fileType,
      });
      setResult({ ...data, totalInFile: analysis.totalInFile });
      setModal(null); setStep('result');
    } catch (e) {
      setError(e.response?.data?.error || 'Insert failed');
      setModal(null);
    } finally {
      setConfirming(false);
    }
  };

  /* Phase 1: analyze file using the confirmed mapping */
  const handleMappingConfirm = async ({ mapping, doSave }) => {
    setError('');

    // Save mapping if requested
    if (doSave && bankName) {
      api.post('/bank-mappings', {
        bankName,
        dateCol:           mapping.dateCol,
        descriptionCol:    mapping.descCol,
        debitCol:          mapping.debitCol          || null,
        creditCol:         mapping.creditCol         || null,
        amountCol:         mapping.amountCol         || null,
        closingBalanceCol: mapping.closingBalanceCol || null,
        chequeNumberCol:   mapping.chequeNumberCol   || null,
      }).catch(() => {});
    }

    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (bankName) fd.append('accountName', bankName);
      fd.append('mapping', JSON.stringify(mapping));

      const { data } = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setAnalysis(data);

      if (data.situation === 'clean') {
        // All new — confirm immediately
        const res = await api.post('/upload/confirm', {
          transactions: data.newRecords,
          accountName:  bankName || null,
          sourceFile:   data.sourceFile,
          fileType:     data.fileType,
        });
        setResult({ ...res.data, totalInFile: data.totalInFile });
        setStep('result');
      } else if (data.situation === 'all_duplicate') {
        setModal('all_duplicate');
      } else {
        setModal('partial_overlap');
      }
    } catch (e) {
      const msg = e.response?.data?.error || e.message || 'Upload failed';
      setError(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    setStep('select'); setFile(null); setHeaders([]); setPreviewRows([]);
    setAnalysis(null); setModal(null); setResult(null); setError('');
    setBankChoice(''); setCustomBank('');
  };

  const isLoading = previewing || analyzing || confirming;

  return (
    <div>
      {/* ── Modals ── */}
      {modal === 'all_duplicate' && analysis && (
        <AllDuplicateModal analysis={analysis} onClose={() => { setModal(null); setStep('select'); }} />
      )}
      {modal === 'partial_overlap' && analysis && (
        <PartialOverlapModal
          analysis={analysis} confirming={confirming}
          onCancel={() => setModal(null)}
          onInsertNewOnly={() => handleConfirm(analysis.newRecords)}
          onInsertWithSelected={dupes => handleConfirm([...analysis.newRecords, ...dupes])}
        />
      )}

      {error && <div className="error-message">{error}</div>}

      {/* ── Step 1: Bank + File ── */}
      {step === 'select' && (
        <div className="card">
          {/* Bank selector */}
          <div className="form-group" style={{ marginBottom: 20 }}>
            <label style={{ fontWeight: 600 }}>Select Bank *</label>
            <select
              value={bankChoice}
              onChange={e => { setBankChoice(e.target.value); setError(''); }}
              style={{ maxWidth: 380 }}
            >
              <option value="">-- Choose your bank --</option>
              {KNOWN_BANKS.map(b => <option key={b} value={b}>{b}</option>)}
              <option value="Other">Other (enter manually)</option>
            </select>
          </div>

          {bankChoice === 'Other' && (
            <div className="form-group" style={{ marginBottom: 20, maxWidth: 380 }}>
              <label>Bank / Account name</label>
              <input
                value={customBank}
                onChange={e => setCustomBank(e.target.value)}
                placeholder="e.g. Paytm Payments Bank"
                autoFocus
              />
            </div>
          )}

          {/* File drop zone */}
          <div
            className={`upload-area ${dragOver ? 'dragover' : ''}`}
            style={{ opacity: (!bankName || isLoading) ? 0.55 : 1, cursor: (!bankName || isLoading) ? 'not-allowed' : 'pointer' }}
            onDragOver={e => { e.preventDefault(); if (bankName) setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => {
              e.preventDefault(); setDragOver(false);
              if (bankName) handleFilePick(e.dataTransfer.files[0]);
              else setError('Please select a bank first.');
            }}
            onClick={() => bankName && !isLoading && document.getElementById('file-input').click()}
          >
            <div style={{ fontSize: 36, marginBottom: 12 }}>📂</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
              {previewing ? 'Reading file…' : 'Drop your bank statement here'}
            </div>
            <div className="upload-area-text">
              {bankName ? 'or click to browse — supports .csv, .xlsx, .xls' : 'Select a bank above first'}
            </div>
            <input id="file-input" type="file" accept=".csv,.xlsx,.xls"
              onChange={e => handleFilePick(e.target.files[0])} disabled={!bankName || isLoading} />
          </div>

          {previewing && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
              <div className="spinner" />
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Detecting columns…</span>
            </div>
          )}
        </div>
      )}

      {/* ── Step 2: Column mapper ── */}
      {step === 'map' && file && (
        <ColumnMapper
          bank={bankName}
          headers={headers}
          previewRows={previewRows}
          savedMapping={savedMapping}
          onBack={() => { setStep('select'); setFile(null); setError(''); }}
          onConfirm={handleMappingConfirm}
          loading={analyzing}
        />
      )}

      {/* ── Result card ── */}
      {step === 'result' && result && (
        <div className="card">
          <div className="card-title" style={{ color: result.inserted === 0 ? 'var(--warning)' : 'var(--success)', marginBottom: 18 }}>
            {result.inserted === 0 ? '⚠️ No new transactions added' : `✅ ${result.inserted} transaction${result.inserted !== 1 ? 's' : ''} added`}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
            {[
              { num: result.totalInFile,   lbl: 'In File',          color: 'var(--primary)' },
              { num: result.inserted,      lbl: 'Inserted',         color: 'var(--success)' },
              { num: result.categorized,   lbl: 'Auto-Categorized', color: 'var(--success)' },
              { num: result.uncategorized, lbl: 'Needs Review',     color: result.uncategorized > 0 ? 'var(--warning)' : 'var(--text-muted)' },
            ].map(s => <StatBox key={s.lbl} {...s} />)}
          </div>

          {result.transactions?.length > 0 && (
            <>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 10 }}>
                Preview — first {result.transactions.length} inserted
              </div>
              <div className="table-wrapper">
                <table className="table">
                  <thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Category</th></tr></thead>
                  <tbody>
                    {result.transactions.map((t, i) => (
                      <tr key={i}>
                        <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{t.date}</td>
                        <td style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.description}</td>
                        <td style={{ fontWeight: 600 }}>{fmtINR(t.amount)}</td>
                        <td>
                          {t.suggestedCategory
                            ? <span className="badge badge-success">{t.suggestedCategory}</span>
                            : <span className="badge badge-gray">Uncategorized</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-ghost" onClick={reset}>Upload Another File</button>
            <Link to="/transactions" className="btn btn-primary">View All Transactions →</Link>
            {result.uncategorized > 0 && (
              <Link to="/categories" className="btn btn-outline">Manage Categories</Link>
            )}
          </div>
        </div>
      )}

      {/* ── Format guide (only on select step) ── */}
      {step === 'select' && (
        <div className="card">
          <div className="card-title">How it works</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>1. Select your bank</p>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Choose from the dropdown. If your bank isn't listed, pick "Other" and type the name.
              </p>
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>2. Drop your statement</p>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Supports .csv, .xlsx, .xls — any format your bank exports.
              </p>
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>3. Map columns (once)</p>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Tell us which column is Date, Description, and Amount. We save this — next upload is one click.
              </p>
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>4. Review &amp; confirm</p>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                We detect duplicates and let you decide what to import.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
