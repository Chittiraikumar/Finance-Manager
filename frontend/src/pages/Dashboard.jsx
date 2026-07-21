import { useState, useEffect } from 'react';

export default function Dashboard({ api }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const params = {};
      if (dateRange.start) params.startDate = dateRange.start;
      if (dateRange.end) params.endDate = dateRange.end;

      const { data: response } = await api.get('/dashboard', { params });
      setData(response);
    } catch (err) {
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div></div>;
  if (!data) return <div className="error-message">Failed to load dashboard</div>;

  const { summary, spendingByCategory, dailyTrend } = data;

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Dashboard</h1>

      <div className="filter-bar">
        <input
          type="date"
          value={dateRange.start}
          onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
        />
        <input
          type="date"
          value={dateRange.end}
          onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
        />
        <button className="btn btn-primary" onClick={fetchDashboard}>Apply Filter</button>
        <button className="btn btn-secondary" onClick={() => {
          setDateRange({ start: '', end: '' });
        }}>Clear</button>
      </div>

      <div className="grid-3">
        <div className="stat-box">
          <div className="stat-label">Total Spending</div>
          <div className="stat-value">${summary.totalSpend}</div>
        </div>
        <div className="stat-box success">
          <div className="stat-label">Transactions</div>
          <div className="stat-value">{summary.transactionCount}</div>
        </div>
        <div className="stat-box warning">
          <div className="stat-label">Categorized</div>
          <div className="stat-value">{summary.categorizedPercentage}%</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Spending by Category</div>
          <table className="table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Amount</th>
                <th>% of Total</th>
              </tr>
            </thead>
            <tbody>
              {spendingByCategory.map((item, i) => (
                <tr key={i}>
                  <td>{item.category}</td>
                  <td>${item.amount}</td>
                  <td>{item.percentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-title">Daily Trend</div>
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {dailyTrend.slice(-10).map((item, i) => (
                <tr key={i}>
                  <td>{item.date}</td>
                  <td>${item.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {summary.uncategorizedCount > 0 && (
        <div className="card" style={{ marginTop: '1.5rem', background: '#fff3cd', borderLeft: '4px solid #ffc107' }}>
          <div className="card-title">⚠️ {summary.uncategorizedCount} Uncategorized Transactions</div>
          <p>Click on "Transactions" to categorize them and improve your spending insights.</p>
        </div>
      )}
    </div>
  );
}
