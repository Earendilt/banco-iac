const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const util = require('util');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'bancoapp.db');

// Create database connection
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Promisify database methods for async/await
const dbRun = util.promisify(db.run.bind(db));
const dbGet = util.promisify(db.get.bind(db));
const dbAll = util.promisify(db.all.bind(db));
const dbExec = util.promisify(db.exec.bind(db));

// Helper to get last inserted row ID
function getLastID() {
  return new Promise((resolve, reject) => {
    db.get('SELECT last_insert_rowid() as id', (err, row) => {
      if (err) reject(err);
      else resolve(row.id);
    });
  });
}

async function initDatabase() {
  try {
    // Create users table
    await dbExec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create accounts table
    await dbExec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        balance REAL NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Create transactions table
    await dbExec(`
      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        from_account_id INTEGER,
        to_account_id INTEGER,
        type TEXT NOT NULL CHECK(type IN ('transfer', 'payment', 'deposit')),
        amount REAL NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (from_account_id) REFERENCES accounts(id) ON DELETE SET NULL,
        FOREIGN KEY (to_account_id) REFERENCES accounts(id) ON DELETE SET NULL
      )
    `);

    // Create indexes for better performance
    await dbExec(`CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id)`);
    await dbExec(`CREATE INDEX IF NOT EXISTS idx_transactions_from_account ON transactions(from_account_id)`);
    await dbExec(`CREATE INDEX IF NOT EXISTS idx_transactions_to_account ON transactions(to_account_id)`);
    await dbExec(`CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at)`);

    await seedTestData();
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}

async function seedTestData() {
  try {
    const row = await dbGet('SELECT COUNT(*) as count FROM users');
    
    if (row.count === 0) {
      const testUsers = [
        { username: 'user1', password: 'pass123', balance: 5000 },
        { username: 'user2', password: 'pass123', balance: 3000 },
        { username: 'user3', password: 'pass123', balance: 7500 },
        { username: 'user4', password: 'pass123', balance: 1200 },
        { username: 'user5', password: 'pass123', balance: 9800 }
      ];

      for (const user of testUsers) {
        const hashedPassword = bcrypt.hashSync(user.password, 10);
        await dbRun('INSERT INTO users (username, password_hash) VALUES (?, ?)', 
          [user.username, hashedPassword]);
        const userId = await getLastID();
        await dbRun('INSERT INTO accounts (user_id, balance) VALUES (?, ?)', 
          [userId, user.balance]);
      }

      console.log('Test data seeded successfully');
    }
  } catch (error) {
    console.error('Seed data error:', error);
  }
}

// Database wrapper with promisified methods
const dbAsync = {
  run: dbRun,
  get: dbGet,
  all: dbAll,
  exec: dbExec,
  getLastID,
  close: util.promisify(db.close.bind(db))
};

module.exports = { db: dbAsync, initDatabase };
