require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const mongoose = require('mongoose');
const db = require('./database');
const migrateData = require('./migrate');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'jforce-super-secret-key-987654';

// Middlewares
app.use(express.json());
app.use(cookieParser());

// Serve static frontend assets
app.use(express.static(path.join(__dirname, 'public')));

// Email Validation Regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// API Endpoint: Register User
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, email, fullName } = req.body;

    // Server-side validations
    if (!username || !password || !email || !fullName) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters long' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Invalid email address format' });
    }

    if (fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters long' });
    }

    // Check if user already exists
    const existingUserByUsername = await db.findUserByUsername(username);
    if (existingUserByUsername) {
      return res.status(400).json({ error: 'Username is already taken' });
    }

    const existingUserByEmail = await db.findUserByEmail(email);
    if (existingUserByEmail) {
      return res.status(400).json({ error: 'Email is already registered' });
    }

    // Hash the password
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    // Save user to database
    const newUser = await db.createUser({
      username: username.trim(),
      password: hashedPassword,
      email: email.trim().toLowerCase(),
      fullName: fullName.trim()
    });

    if (!newUser) {
      return res.status(500).json({ error: 'Failed to create user. Please try again.' });
    }

    res.status(201).json({ message: 'Registration successful! You can now log in.', user: newUser });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error occurred.' });
  }
});

// API Endpoint: Login User
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate inputs
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user by username
    const user = await db.findUserByUsername(username);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Check password
    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Create session JWT
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, fullName: user.fullName },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: false, // Set to true if deploying over HTTPS
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });

    // Send success response
    res.json({
      message: 'Login successful!',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error occurred.' });
  }
});

// API Endpoint: Logout User
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully.' });
});

// Authentication Middleware
function requireAuth(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.clearCookie('token');
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

// API Endpoint: Get Current User Profile (Verify Session)
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      email: req.user.email,
      fullName: req.user.fullName
    }
  });
});

// API Endpoint: Get User Expenses
app.get('/api/expenses', requireAuth, async (req, res) => {
  try {
    const expenses = await db.getUserExpenses(req.user.id);
    res.json({ expenses });
  } catch (error) {
    console.error('Error fetching expenses:', error);
    res.status(500).json({ error: 'Failed to retrieve expenses' });
  }
});

// API Endpoint: Add User Expense
app.post('/api/expenses', requireAuth, async (req, res) => {
  try {
    const { title, amount, category, date, description } = req.body;

    if (!title || !amount || !category || !date) {
      return res.status(400).json({ error: 'All expense fields are required' });
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be a positive number' });
    }

    const newExpense = await db.addUserExpense(req.user.id, {
      title: title.trim(),
      amount: numAmount,
      category: category.trim(),
      date: date,
      description: description ? description.trim() : ''
    });

    if (!newExpense) {
      return res.status(500).json({ error: 'Failed to add expense record' });
    }

    res.status(201).json({ message: 'Expense added successfully', expense: newExpense });
  } catch (error) {
    console.error('Error adding expense:', error);
    res.status(500).json({ error: 'Failed to add expense record' });
  }
});

// API Endpoint: Update User Expense
app.put('/api/expenses/:id', requireAuth, async (req, res) => {
  try {
    const expenseId = req.params.id;
    const { title, amount, category, date, description } = req.body;

    // Validate if any fields are sent
    if (!title && !amount && !category && !date && description === undefined) {
      return res.status(400).json({ error: 'No fields provided for update' });
    }

    let numAmount;
    if (amount !== undefined) {
      numAmount = parseFloat(amount);
      if (isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }
    }

    const updatedExpense = await db.updateUserExpense(req.user.id, expenseId, {
      title: title ? title.trim() : undefined,
      amount: numAmount,
      category: category ? category.trim() : undefined,
      date: date || undefined,
      description: description !== undefined ? description.trim() : undefined
    });

    if (!updatedExpense) {
      return res.status(400).json({ error: 'Expense record not found or update failed' });
    }

    res.json({ message: 'Expense updated successfully', expense: updatedExpense });
  } catch (error) {
    console.error('Error updating expense:', error);
    res.status(500).json({ error: 'Failed to update expense record' });
  }
});

// API Endpoint: Delete User Expense
app.delete('/api/expenses/:id', requireAuth, async (req, res) => {
  try {
    const expenseId = req.params.id;
    const success = await db.deleteUserExpense(req.user.id, expenseId);

    if (!success) {
      return res.status(400).json({ error: 'Expense record not found or delete failed' });
    }

    res.json({ message: 'Expense record deleted successfully' });
  } catch (error) {
    console.error('Error deleting expense:', error);
    res.status(500).json({ error: 'Failed to delete expense record' });
  }
});

// Fallback to index.html for single-page routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Connect to MongoDB and Start Express Server
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/jforce';

console.log('Connecting to MongoDB...');
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('Successfully connected to MongoDB.');
    
    // Run data migration (if MongoDB is empty and users.json exists)
    await migrateData();
    
    app.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(`   Server is running on http://localhost:${PORT}`);
      console.log(`===================================================`);
    });
  })
  .catch((error) => {
    console.error('Database connection failed! Server shutting down.', error);
    process.exit(1);
  });
