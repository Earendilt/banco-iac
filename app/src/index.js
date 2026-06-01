const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database');
const { router: authRouter } = require('./routes/auth');
const { router: accountsRouter } = require('./routes/accounts');
const transactionsRouter = require('./routes/transactions');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Initialize database
initDatabase();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/accounts', accountsRouter);
app.use('/api/transactions', transactionsRouter);

// Redirect root to login page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`BancoApp server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
