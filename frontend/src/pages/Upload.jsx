import { useState } from 'react';

export default function Upload({ api }) {
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [accountName, setAccountName] = useState('');

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files[0]);
  };

  const handleFile = async (file) => {
    if (!file) return;

    const validTypes = ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (!validTypes.includes(file.type)) {
      setError('Please upload a CSV or Excel file');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      if (accountName) formData.append('accountName', accountName);

      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setResult(data);
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.message || 'Upload failed';
      // Provide helpful error messages
      if (errorMsg.includes('CSV columns not found')) {
        setError('❌ CSV format error: Columns not recognized. Required: Date, Description/Merchant, Amount. ' + errorMsg);
      } else if (errorMsg.includes('empty')) {
        setError('❌ File is empty: Please add transactions to your file');
      } else if (errorMsg.includes('No valid transactions')) {
        setError('❌ No transactions found: Check that Amount column has numeric values');
      } else if (errorMsg.includes('No transactions found')) {
        setError('❌ Could not parse file: This file format is not supported. Try CSV with Date, Description, Amount columns');
      } else {
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Upload Expenses</h1>

      {error && <div className="error-message">{error}</div>}
      {result && <div className="success-message">✓ Uploaded {result.transactionsParsed} transactions</div>}

      <div className="card">
        <div className="form-group">
          <label>Account Name (Optional)</label>
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="e.g., Chase Credit Card, Business Bank"
          />
        </div>

        <div
          className={`upload-area ${dragOver ? 'dragover' : ''}`}
          onDragOver={() => setDragOver(true)}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById('file-input').click()}
        >
          <div style={{ fontSize: '2rem' }}>📁</div>
          <div style={{ marginTop: '0.5rem' }}>Drag and drop CSV or Excel file</div>
          <div className="upload-area-text">or click to select</div>
          <input
            id="file-input"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => handleFile(e.target.files[0])}
          />
        </div>

        {loading && <div className="loading" style={{ marginTop: '1rem' }}><div className="spinner"></div></div>}

        {result && (
          <div style={{ marginTop: '2rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>Upload Results</h3>
            <div className="grid-3">
              <div className="stat-box success">
                <div className="stat-label">Transactions Parsed</div>
                <div className="stat-value">{result.transactionsParsed}</div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Auto-Categorized</div>
                <div className="stat-value">{result.categorized}</div>
              </div>
              <div className="stat-box warning">
                <div className="stat-label">Needs Review</div>
                <div className="stat-value">{result.uncategorized}</div>
              </div>
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <h4>Sample Transactions</h4>
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {result.transactions.map((t, i) => (
                    <tr key={i}>
                      <td>{t.date}</td>
                      <td>{t.description}</td>
                      <td>${t.amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>✅ Supported Formats</h3>

        <h4 style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>📄 CSV Format</h4>
        <p style={{ fontSize: '0.9rem', color: '#666', marginBottom: '0.5rem' }}>Column names can be:</p>
        <ul style={{ paddingLeft: '2rem', lineHeight: '1.6', marginBottom: '1rem' }}>
          <li><strong>Date:</strong> Date, Transaction Date, Value Date</li>
          <li><strong>Description:</strong> Description, Merchant, Narration, Remarks</li>
          <li><strong>Amount:</strong> Amount, Withdrawal, Debit, Credit</li>
        </ul>
        <p style={{ fontSize: '0.85rem', background: '#e8f5e9', padding: '0.5rem', borderRadius: '4px' }}>
          ✓ Column names are flexible and case-insensitive
        </p>

        <h4 style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>📊 Excel Format</h4>
        <ul style={{ paddingLeft: '2rem', lineHeight: '1.6', marginBottom: '1rem' }}>
          <li><strong>Standard Excel:</strong> Date in column 1, Description in column 2, Amount in column 3</li>
          <li><strong>Bank Statements:</strong> HDFC bank statement files (.xls or .xlsx)</li>
        </ul>

        <h4 style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>💡 Sample Format</h4>
        <div style={{ background: '#f5f5f5', padding: '0.75rem', borderRadius: '4px', fontFamily: 'monospace', fontSize: '0.85rem', marginBottom: '0.5rem' }}>
          Date,Description,Amount<br/>
          2026-07-01,Office Supplies,250.00<br/>
          2026-07-02,Client Lunch,85.50<br/>
          2026-07-03,Travel Expense,45.00
        </div>

        <p style={{ fontSize: '0.85rem', color: '#d32f2f', marginTop: '0.5rem' }}>
          ⚠️ If upload fails, check: (1) File has headers in first row, (2) Amount column has numbers, (3) Date format is recognized
        </p>
      </div>
    </div>
  );
}
