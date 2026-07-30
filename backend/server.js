const express = require("express");
const cors = require("cors");
require("dotenv").config({ override: true });

const authRoutes = require("./routes/auth");
const uploadRoutes = require("./routes/upload");
const transactionRoutes = require("./routes/transactions");
const categoryRoutes = require("./routes/categories");
const dashboardRoutes = require("./routes/dashboard");
const budgetRoutes = require("./routes/budgets");
const adminRoutes = require("./routes/admin");
const rulesRoutes = require("./routes/rules");
const bankMappingsRoutes = require("./routes/bankMappings");

const app = express();

// Middleware
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173").split(",");
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/rules", rulesRoutes);
app.use("/api/bank-mappings", bankMappingsRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Temporary debug — remove after confirming env vars are correct
app.get("/api/debug-env", (req, res) => {
  const secret = process.env.ADMIN_REGISTER_SECRET || "";
  res.json({
    ADMIN_REGISTER_SECRET_set: !!process.env.ADMIN_REGISTER_SECRET,
    ADMIN_REGISTER_SECRET_length: secret.length,
    ADMIN_REGISTER_SECRET_preview: secret.substring(0, 5) + (secret.length > 5 ? "..." : ""),
    FRONTEND_URL: process.env.FRONTEND_URL || "(not set)",
    DB_HOST: process.env.DB_HOST || "(not set)",
    JWT_SECRET_set: !!process.env.JWT_SECRET,
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Error:", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Expense Tracker API`);
});
