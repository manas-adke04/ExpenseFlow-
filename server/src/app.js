const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const apiRoutes = require("./routes");
const AppError = require("./utils/AppError");
const errorHandler = require("./middleware/errorHandler");

const app = express();

// Middleware --------------------------------------------------------------
app.use(cors());
app.use(express.json({ limit: "10kb" }));

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Routes ------------------------------------------------------------------
app.use("/api", apiRoutes);

// 404 for unknown routes --------------------------------------------------
app.use((req, res, next) => {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404));
});

// Central error handler (must be last) ------------------------------------
app.use(errorHandler);

module.exports = app;
