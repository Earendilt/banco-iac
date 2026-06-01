const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { db } = require('../database');

const router = express.Router();
const JWT_SECRET = 'bancoapp-secret-key-2024';
const TOKEN_EXPIRY = '1h';

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { username, password, initialBalance = 0 } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Check if user already exists
    const existingUser = await db.get('SELECT id FROM users WHERE username = ?', [username]);
    if (existingUser) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    // Hash password
    const passwordHash = bcrypt.hashSync(password, 10);

    // Create user
    await db.run('INSERT INTO users (username, password_hash) VALUES (?, ?)', 
      [username, passwordHash]);
    
    const userId = await db.getLastID();

    // Create account with initial balance
    await db.run('INSERT INTO accounts (user_id, balance) VALUES (?, ?)', 
      [userId, initialBalance]);
    const accountId = await db.getLastID();

    // Create initial deposit transaction if balance > 0
    if (initialBalance > 0) {
      await db.run(`
        INSERT INTO transactions (to_account_id, type, amount, description) 
        VALUES (?, 'deposit', ?, 'Initial deposit')
      `, [accountId, initialBalance]);
    }

    res.status(201).json({
      success: true,
      data: {
        userId: userId,
        accountId: accountId,
        username: username,
        balance: initialBalance
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user
    const user = await db.get('SELECT id, username, password_hash FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const validPassword = bcrypt.compareSync(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Get account
    const account = await db.get('SELECT id, balance FROM accounts WHERE user_id = ?', [user.id]);
    if (!account) {
      return res.status(500).json({ error: 'Account not found for user' });
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, accountId: account.id, username: user.username },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRY }
    );

    res.json({
      success: true,
      data: {
        token: token,
        accountId: account.id,
        username: user.username,
        balance: account.balance
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = { router, JWT_SECRET };
