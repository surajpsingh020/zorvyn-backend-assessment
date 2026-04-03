import dotenv from 'dotenv';
dotenv.config();
import path from 'path';
import fs   from 'fs';
import express from 'express';
import { errorHandler } from './middleware/errorHandler';
import apiRoutes from './routes/api';

// Ensure data directory exists for SQLite file
const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const app  = express();
const PORT = parseInt(process.env['PORT'] ?? '3000', 10);

// ─── Core Middleware ──────────────────────────────────────────────────────────

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// ─── Routes ───────────────────────────────────────────────────────────────────

app.use('/api', apiRoutes);

// ─── 404 Handler ─────────────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 404, message: 'Route not found.' },
  });
});

// ─── Global Error Handler (must be last) ─────────────────────────────────────

app.use(errorHandler);

// ─── Listen ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[server] Listening on http://localhost:${PORT}`);
});

export default app;