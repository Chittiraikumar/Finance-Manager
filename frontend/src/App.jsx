import { useState, useEffect, lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
} from "react-router-dom";
import axios from "axios";

const Login = lazy(() => import("./pages/Login"));
const CreateUser = lazy(() => import("./pages/CreateUser"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Upload = lazy(() => import("./pages/Upload"));
const Transactions = lazy(() => import("./pages/Transactions"));
const Budgets = lazy(() => import("./pages/Budgets"));
const Categories = lazy(() => import("./pages/Categories"));
const Settings = lazy(() => import("./pages/Settings"));

const PageLoader = () => (
  <div className="loading" style={{ minHeight: "60vh" }}>
    <div className="spinner" />
  </div>
);

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const NAV = [
  { to: "/", icon: "📊", label: "Dashboard" },
  { to: "/upload", icon: "⬆️", label: "Upload" },
  { to: "/transactions", icon: "💳", label: "Transactions" },
  { to: "/budgets", icon: "💰", label: "Budgets" },
  { to: "/categories", icon: "🏷️", label: "Categories" },
  { to: "/settings", icon: "⚙️", label: "Settings" },
];

const PAGE_TITLES = {
  "/": "Dashboard",
  "/upload": "Upload Expenses",
  "/transactions": "Transactions",
  "/budgets": "Budgets",
  "/categories": "Categories",
  "/settings": "Settings",
};

function Sidebar({ user, onLogout, isOpen }) {
  const location = useLocation();
  const initials = (user?.full_name || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <aside className={`sidebar${isOpen ? " sidebar-open" : ""}`}>
      <div className="sidebar-brand">
        <div className="sidebar-brand-name">
          <span>💰</span>
          <span>Finance Manager</span>
        </div>
        <div className="sidebar-brand-sub">Expense Tracker</div>
      </div>

      <nav className="sidebar-nav">
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={location.pathname === item.to ? "active" : ""}
          >
            <span className="sidebar-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initials}</div>
          <div style={{ minWidth: 0 }}>
            <div className="sidebar-user-name">{user?.full_name || "User"}</div>
            <div className="sidebar-user-email">{user?.email || ""}</div>
          </div>
        </div>
        <button className="sidebar-logout" onClick={onLogout}>
          🚪 Logout
        </button>
      </div>
    </aside>
  );
}

function AppLayout({ user, onLogout }) {
  const location = useLocation();
  const title = PAGE_TITLES[location.pathname] || "Finance Manager";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close sidebar whenever the route changes (user tapped a nav link on mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-layout">
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
      <Sidebar user={user} onLogout={onLogout} isOpen={sidebarOpen} />
      <div className="main-content">
        <header className="top-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              className="hamburger"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle navigation"
            >
              <span />
              <span />
              <span />
            </button>
            <div className="top-bar-title">{title}</div>
          </div>
          <div className="top-bar-date">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
        </header>
        <div className="page-wrapper">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Dashboard api={api} />} />
              <Route path="/upload" element={<Upload api={api} />} />
              <Route path="/transactions" element={<Transactions api={api} />} />
              <Route path="/budgets" element={<Budgets api={api} />} />
              <Route path="/categories" element={<Categories api={api} />} />
              <Route path="/settings" element={<Settings api={api} />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) fetchUser();
    else setLoading(false);
  }, []);

  const fetchUser = async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
    } catch {
      localStorage.removeItem("token");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  if (loading) {
    return (
      <div className="loading" style={{ minHeight: "100vh" }}>
        <div className="spinner" />
      </div>
    );
  }

  return (
    <Router>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Always accessible — no auth, no sidebar */}
          <Route path="/admin/create-user" element={<CreateUser />} />

          {/* Auth-gated routes */}
          <Route
            path="*"
            element={
              !user ? (
                <Login
                  onLoginSuccess={(data) => {
                    localStorage.setItem("token", data.token);
                    setUser(data);
                  }}
                />
              ) : (
                <AppLayout user={user} onLogout={handleLogout} />
              )
            }
          />
        </Routes>
      </Suspense>
    </Router>
  );
}
