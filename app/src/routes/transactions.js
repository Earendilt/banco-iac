const express = require('express');
const { db } = require('../database');
const { authenticateToken } = require('./accounts');

const router = express.Router();

// GET /api/transactions - Paginated transaction history
router.get('/', authenticateToken, async (req, res) => {
  try {
    const accountId = req.user.accountId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Get total count
    const countResult = await db.get(
      'SELECT COUNT(*) as total FROM transactions WHERE from_account_id = ? OR to_account_id = ?',
      [accountId, accountId]
    );

    // Get transactions with pagination
    const transactions = await db.all(`
      SELECT 
        t.id,
        t.from_account_id,
        t.to_account_id,
        t.type,
        t.amount,
        t.description,
        t.created_at,
        CASE 
          WHEN t.to_account_id = ? THEN 'income'
          ELSE 'expense'
        END as direction,
        from_acc.username as from_username,
        to_acc.username as to_username
      FROM transactions t
      LEFT JOIN accounts from_a ON t.from_account_id = from_a.id
      LEFT JOIN users from_acc ON from_a.user_id = from_acc.id
      LEFT JOIN accounts to_a ON t.to_account_id = to_a.id
      LEFT JOIN users to_acc ON to_a.user_id = to_acc.id
      WHERE t.from_account_id = ? OR t.to_account_id = ?
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `, [accountId, accountId, accountId, limit, offset]);

    const formattedTransactions = transactions.map(t => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      description: t.description,
      direction: t.direction,
      fromAccountId: t.from_account_id,
      toAccountId: t.to_account_id,
      fromUsername: t.from_username,
      toUsername: t.to_username,
      createdAt: t.created_at
    }));

    res.json({
      success: true,
      data: {
        transactions: formattedTransactions,
        pagination: {
          page: page,
          limit: limit,
          total: countResult.total,
          totalPages: Math.ceil(countResult.total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Transactions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/transactions/transfer
router.post('/transfer', authenticateToken, async (req, res) => {
  try {
    const { toAccountId, amount } = req.body;
    const fromAccountId = req.user.accountId;

    if (!toAccountId || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Target account ID and positive amount are required' });
    }

    if (parseInt(toAccountId) === fromAccountId) {
      return res.status(400).json({ error: 'Cannot transfer to the same account' });
    }

    const transferAmount = parseFloat(amount);

    // Begin transaction
    await db.run('BEGIN TRANSACTION');

    try {
      // Check sender balance
      const senderAccount = await db.get('SELECT balance FROM accounts WHERE id = ?', [fromAccountId]);
      if (!senderAccount) {
        await db.run('ROLLBACK');
        return res.status(404).json({ error: 'Source account not found' });
      }
      if (senderAccount.balance < transferAmount) {
        await db.run('ROLLBACK');
        return res.status(400).json({ error: 'Insufficient funds' });
      }

      // Check receiver exists
      const receiverAccount = await db.get('SELECT id FROM accounts WHERE id = ?', [toAccountId]);
      if (!receiverAccount) {
        await db.run('ROLLBACK');
        return res.status(404).json({ error: 'Target account not found' });
      }

      // Deduct from sender
      await db.run('UPDATE accounts SET balance = balance - ? WHERE id = ?', 
        [transferAmount, fromAccountId]);

      // Add to receiver
      await db.run('UPDATE accounts SET balance = balance + ? WHERE id = ?', 
        [transferAmount, toAccountId]);

      // Create transaction record
      await db.run(`
        INSERT INTO transactions (from_account_id, to_account_id, type, amount, description)
        VALUES (?, ?, 'transfer', ?, ?)
      `, [fromAccountId, toAccountId, transferAmount, `Transfer to account ${toAccountId}`]);

      const transactionId = await db.getLastID();

      // Commit transaction
      await db.run('COMMIT');

      // Get updated balance
      const updatedAccount = await db.get('SELECT balance FROM accounts WHERE id = ?', [fromAccountId]);

      res.json({
        success: true,
        data: {
          transactionId: transactionId,
          amount: transferAmount,
          fromAccountId: fromAccountId,
          toAccountId: parseInt(toAccountId),
          newBalance: updatedAccount.balance
        }
      });
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Transfer error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/transactions/pay
router.post('/pay', authenticateToken, async (req, res) => {
  try {
    const { serviceType, amount } = req.body;
    const accountId = req.user.accountId;

    if (!serviceType || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Service type and positive amount are required' });
    }

    const paymentAmount = parseFloat(amount);

    // Begin transaction
    await db.run('BEGIN TRANSACTION');

    try {
      // Check balance
      const account = await db.get('SELECT balance FROM accounts WHERE id = ?', [accountId]);
      if (!account) {
        await db.run('ROLLBACK');
        return res.status(404).json({ error: 'Account not found' });
      }
      if (account.balance < paymentAmount) {
        await db.run('ROLLBACK');
        return res.status(400).json({ error: 'Insufficient funds' });
      }

      // Deduct from account
      await db.run('UPDATE accounts SET balance = balance - ? WHERE id = ?', 
        [paymentAmount, accountId]);

      // Create payment transaction record
      await db.run(`
        INSERT INTO transactions (from_account_id, type, amount, description)
        VALUES (?, 'payment', ?, ?)
      `, [accountId, paymentAmount, `Payment for ${serviceType}`]);

      const transactionId = await db.getLastID();

      // Commit transaction
      await db.run('COMMIT');

      // Get updated balance
      const updatedAccount = await db.get('SELECT balance FROM accounts WHERE id = ?', [accountId]);

      res.json({
        success: true,
        data: {
          transactionId: transactionId,
          amount: paymentAmount,
          serviceType: serviceType,
          newBalance: updatedAccount.balance
        }
      });
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
