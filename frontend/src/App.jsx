import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import axios from 'axios';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import Transactions from './pages/Transactions';
import Budgets from './pages/Budgets';
import Categories from './pages/Categories';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchUser();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchUser = async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data);
    } catch {
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (loading) return <div className="loading"><div className="spinner"></div></div>;

  return (
    <Router>
      {user && (
        <nav className="navbar">
          <div className="container navbar-content">
            <Link to="/" className="navbar-brand">📊 Expense Tracker</Link>
            <ul className="navbar-nav">
              <li><Link to="/">Dashboard</Link></li>
              <li><Link to="/upload">Upload</Link></li>
              <li><Link to="/transactions">Transactions</Link></li>
              <li><Link to="/budgets">Budgets</Link></li>
              <li><Link to="/categories">Categories</Link></li>
            </ul>
            <div className="navbar-user">
              <span>{user.full_name}</span>
              <button onClick={handleLogout}>Logout</button>
            </div>
          </div>
        </nav>
      )}

      <div className="container page-container">
        <Routes>
          {!user ? (
            <>
              <Route path="/login" element={<Login onLoginSuccess={(data) => {
                localStorage.setItem('token', data.token);
                setUser(data);
              }} />} />
              <Route path="*" element={<Navigate to="/login" />} />
            </>
          ) : (
            <>
              <Route path="/" element={<Dashboard api={api} />} />
              <Route path="/upload" element={<Upload api={api} />} />
              <Route path="/transactions" element={<Transactions api={api} />} />
              <Route path="/budgets" element={<Budgets api={api} />} />
              <Route path="/categories" element={<Categories api={api} />} />
              <Route path="*" element={<Navigate to="/" />} />
            </>
          )}
        </Routes>
      </div>
    </Router>
  );
}

export default App;
