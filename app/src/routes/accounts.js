const express = require('express');
const jwt = require('jsonwebtoken');
const { db } = require('../database');
const { JWT_SECRET } = require('./auth');

const router = express.Router();

// Authentication middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

// GET /api/accounts/balance
router.get('/balance', authenticateToken, async (req, res) => {
  try {
    const account = await db.get('SELECT id, balance FROM accounts WHERE id = ?', [req.user.accountId]);
    
    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }

    res.json({
      success: true,
      data: {
        accountId: account.id,
        balance: account.balance
      }
    });
  } catch (error) {
    console.error('Balance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = { router, authenticateToken };
