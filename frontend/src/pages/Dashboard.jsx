import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

const fmtINR  = n => '₹' + parseFloat(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const fmtFull = n => '₹' + parseFloat(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function parseLocal(str) {
  if (!str) return new Date(NaN);
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s + 'T00:00:00');
  return new Date(s.replace(' ', 'T'));
}
const fmtDateShort = str => parseLocal(str).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

const PALETTE = ['#6366f1','#10b981','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#f97316','#ec4899'];

// Use local date parts to avoid UTC offset shifting the date (e.g. IST = UTC+5:30)
function localDateStr(d) {
  const pad = v => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const QUICK = [
  { label: 'This Month', range: () => {
    const n = new Date();
    return { start: localDateStr(new Date(n.getFullYear(), n.getMonth(), 1)),
             end:   localDateStr(new Date(n.getFullYear(), n.getMonth() + 1, 0)) };
  }},
  { label: 'Last 3M', range: () => {
    const n = new Date();
    return { start: localDateStr(new Date(n.getFullYear(), n.getMonth() - 2, 1)),
             end:   localDateStr(n) };
  }},
  { label: 'Last 6M', range: () => {
    const n = new Date();
    return { start: localDateStr(new Date(n.getFullYear(), n.getMonth() - 5, 1)),
             end:   localDateStr(n) };
  }},
  { label: 'This Year', range: () => {
    const n = new Date();
    return { start: `${n.getFullYear()}-01-01`, end: localDateStr(n) };
  }},
];

function EmptyChart({ label = 'No data yet' }) {
  return (
    <div className="empty-state" style={{ padding: '28px 0' }}>
      <div className="empty-state-icon" style={{ fontSize: 32 }}>📊</div>
      <div className="empty-state-title">{label}</div>
      <Link to="/upload" style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>
        Upload a statement →
      </Link>
    </div>
  );
}

function thisMonthRange() {
  const n = new Date();
  return {
    start: localDateStr(new Date(n.getFullYear(), n.getMonth(), 1)),
    end:   localDateStr(new Date(n.getFullYear(), n.getMonth() + 1, 0)),
  };
}

export default function Dashboard({ api }) {
  const [data,         setData]         = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [dateRange,    setDateRange]    = useState(thisMonthRange);
  const [activeFilter, setActiveFilter] = useState('This Month');

  const fetchDashboard = useCallback(async (range) => {
    setLoading(true);
    try {
      const params = {};
      if (range.start) params.startDate = range.start;
      if (range.end)   params.endDate   = range.end;
      const { data: res } = await api.get('/dashboard', { params });
      setData(res);
    } catch (err) {
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { fetchDashboard(thisMonthRange()); }, []);

  const applyQuick = (q) => {
    const r = q.range();
    setDateRange(r);
    setActiveFilter(q.label);
    fetchDashboard(r);
  };

  const applyCustom = () => { setActiveFilter(''); fetchDashboard(dateRange); };

  const clearAll = () => {
    const r = { start: '', end: '' };
    setDateRange(r); setActiveFilter(''); fetchDashboard(r);
  };

  const downloadCSV = () => {
    if (!data?.recentTransactions?.length) return;
    const rows = [
      ['Date','Description','Amount','Type','Category'],
      ...data.recentTransactions.map(t => [t.date, `"${t.description}"`, t.amount, t.transaction_type, t.category]),
    ];
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'dashboard-export.csv'; a.click();
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!data)   return <div className="error-message">Failed to load dashboard data</div>;

  const { summary, spendingByCategory, dailyTrend, sixMonthTrend, recentTransactions, stats } = data;
  const net    = parseFloat(summary.netPosition || 0);
  const netPos = net >= 0;
  const savingsRate = parseFloat(summary.savingsRate || 0);

  const kpis = [
    { label: 'Total Spent',    value: fmtINR(summary.totalSpend),    color: 'var(--danger)',  sub: 'Debit transactions'  },
    { label: 'Total Received', value: fmtINR(summary.totalReceived), color: 'var(--success)', sub: 'Credit transactions' },
    { label: 'Profit / Loss',  value: `${netPos ? '+' : ''}${fmtINR(net)}`,
      color: netPos ? 'var(--success)' : 'var(--danger)',                                     sub: 'Received − Spent'    },
    { label: 'Transactions',   value: summary.transactionCount, color: 'var(--primary)',      sub: 'This period'         },
  ];

  return (
    <div>
      {/* ── Toolbar ── */}
      <div className="card" style={{ padding: '12px 16px', marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {QUICK.map(q => (
            <button key={q.label}
              className={`btn btn-small ${activeFilter === q.label ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => applyQuick(q)}>
              {q.label}
            </button>
          ))}
          <div style={{ width: 1, height: 22, background: 'var(--border)', margin: '0 2px', flexShrink: 0 }} />
          <input type="date" value={dateRange.start}
            style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
            onChange={e => setDateRange(p => ({ ...p, start: e.target.value }))} />
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>to</span>
          <input type="date" value={dateRange.end}
            style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
            onChange={e => setDateRange(p => ({ ...p, end: e.target.value }))} />
          <button className="btn btn-primary btn-small" onClick={applyCustom}>Apply</button>
          {(dateRange.start || dateRange.end || activeFilter) && (
            <button className="btn btn-ghost btn-small" onClick={clearAll}>✕ Clear</button>
          )}
          <button className="btn btn-secondary btn-small" style={{ marginLeft: 'auto' }} onClick={downloadCSV}>
            ⬇ CSV
          </button>
        </div>
      </div>

      {/* ── KPI Strip ── */}
      <div className="kpi-strip">
        {kpis.map((k, i) => (
          <div key={i} className="kpi-item">
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value" style={{ color: k.color }}>{k.value}</div>
            <div className="kpi-sub">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* ── Key Statistics (full width, below KPI strip) ── */}
      <div className="card" style={{ marginBottom: 18, padding: '12px 0' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          {[
            { icon: '⚡', label: 'Avg Daily Spend',  value: fmtFull(stats?.avgDailySpend),      color: 'var(--primary)' },
            { icon: '🔺', label: 'Max Transaction',  value: fmtFull(stats?.maxTransaction),      color: 'var(--danger)'  },
            { icon: '🧾', label: 'Spending Records', value: stats?.totalCount ?? 0,              color: 'var(--text)'    },
            { icon: '📊', label: 'Categorized',      value: `${summary.categorizedPercentage}%`, color: 'var(--success)' },
            { icon: '💱', label: 'Transfers',        value: fmtINR(summary.totalTransfers),      color: 'var(--warning)' },
          ].map((s, i, arr) => (
            <div key={i} style={{
              flex: '1 1 0', minWidth: 130,
              display: 'flex', alignItems: 'center', gap: 12, padding: '8px 20px',
              borderRight: i < arr.length - 1 ? '1px solid var(--border)' : 'none',
            }}>
              <span style={{
                width: 34, height: 34, borderRadius: 8, flexShrink: 0,
                background: 'var(--bg)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15,
              }}>{s.icon}</span>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {s.label}
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: s.color, marginTop: 1 }}>
                  {s.value}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Uncategorized alert ── */}
      {summary.uncategorizedCount > 0 && (
        <div className="warning-message" style={{ marginBottom: 18 }}>
          <span>⚠️</span>
          <span>
            {summary.uncategorizedCount} uncategorized transactions.{' '}
            <Link to="/settings" style={{ color: '#92400e', fontWeight: 600 }}>Run Auto-Categorize →</Link>
          </span>
        </div>
      )}

      {/* ── Analytics grid ── */}
      <div className="analytics-grid">

        {/* Card 1 — 6-Month Trends */}
        <div className="card analytics-card">
          <div className="card-title">📈 6-Month Trends</div>
          {sixMonthTrend?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={sixMonthTrend} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v, n) => [fmtFull(v), n === 'income' ? 'Income' : 'Expense']}
                  contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income"  fill="#10b981" radius={[3,3,0,0]} name="income" />
                <Bar dataKey="expense" fill="#ef4444" radius={[3,3,0,0]} name="expense" />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyChart />}
        </div>

        {/* Card 2 — Category Breakdown */}
        <div className="card analytics-card">
          <div className="card-title">🥧 Spending by Category</div>
          {spendingByCategory?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={spendingByCategory.slice(0, 7)} dataKey="amount" nameKey="category"
                  cx="50%" cy="50%" outerRadius={80} innerRadius={40} paddingAngle={2}>
                  {spendingByCategory.slice(0, 7).map((c, i) => (
                    <Cell key={i} fill={c.color || PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={v => fmtFull(v)} contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <EmptyChart />}
        </div>

        {/* Card 3 — Daily Spending */}
        <div className="card analytics-card">
          <div className="card-title">📅 Daily Spending</div>
          {dailyTrend?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={dailyTrend.slice(-30)} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={fmtDateShort} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip labelFormatter={fmtDateShort}
                  formatter={(v, n) => [fmtFull(v), n === 'spent' ? 'Spent' : 'Received']}
                  contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="spent"    stroke="#ef4444" dot={false} strokeWidth={2} name="spent" />
                <Line type="monotone" dataKey="received" stroke="#10b981" dot={false} strokeWidth={2} name="received" />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyChart />}
        </div>

        {/* Card 4 — Top Expenses */}
        <div className="card analytics-card">
          <div className="card-title">🏆 Top Expenses</div>
          {spendingByCategory?.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 4 }}>
              {spendingByCategory.slice(0, 5).map((cat, i) => (
                <div key={i}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        width: 9, height: 9, borderRadius: '50%', flexShrink: 0,
                        background: cat.color || PALETTE[i % PALETTE.length],
                      }} />
                      <span style={{ fontSize: 13, fontWeight: 500 }}>{cat.category}</span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{fmtINR(cat.amount)}</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-bar-fill"
                      style={{ width: `${cat.percentage}%`, background: cat.color || PALETTE[i % PALETTE.length] }} />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                    {cat.percentage}% of total spending
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label="No category data" />}
        </div>

      </div>
    </div>
  );
}
