const mongoose = require('mongoose');

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ExpenseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  date: { type: String, required: true },
  description: { type: String, default: '' }
}, {
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }
});

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, index: true },
  password: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true },
  expenses: [ExpenseSchema]
}, {
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }
});

const transformOptions = {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret) {
    if (ret._id) {
      ret.id = ret._id.toString();
      delete ret._id;
    }
    return ret;
  }
};

ExpenseSchema.set('toJSON', transformOptions);
ExpenseSchema.set('toObject', transformOptions);
UserSchema.set('toJSON', transformOptions);
UserSchema.set('toObject', transformOptions);

const User = mongoose.model('User', UserSchema);

async function findUserByUsername(username) {
  if (!username) return null;
  try {
    return await User.findOne({ username: new RegExp('^' + escapeRegExp(username) + '$', 'i') });
  } catch (error) {
    console.error('Error finding user by username:', error);
    return null;
  }
}

async function findUserByEmail(email) {
  if (!email) return null;
  try {
    return await User.findOne({ email: new RegExp('^' + escapeRegExp(email) + '$', 'i') });
  } catch (error) {
    console.error('Error finding user by email:', error);
    return null;
  }
}

async function createUser(userData) {
  try {
    const newUser = new User({
      username: userData.username,
      password: userData.password,
      email: userData.email,
      fullName: userData.fullName,
      expenses: []
    });

    const savedUser = await newUser.save();
    const userObj = savedUser.toObject();
    delete userObj.password;
    return userObj;
  } catch (error) {
    console.error('Error creating user:', error);
    return null;
  }
}

async function getUserExpenses(userId) {
  try {
    const user = await User.findById(userId);
    return user ? (user.expenses || []) : [];
  } catch (error) {
    console.error('Error fetching expenses:', error);
    return [];
  }
}

async function addUserExpense(userId, expenseData) {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    const newExpense = {
      title: expenseData.title,
      amount: parseFloat(expenseData.amount),
      category: expenseData.category,
      date: expenseData.date,
      description: expenseData.description || ''
    };

    user.expenses.push(newExpense);
    const savedUser = await user.save();
    
    const addedExpense = savedUser.expenses[savedUser.expenses.length - 1];
    return addedExpense ? addedExpense.toObject() : null;
  } catch (error) {
    console.error('Error adding expense:', error);
    return null;
  }
}

async function deleteUserExpense(userId, expenseId) {
  try {
    const user = await User.findById(userId);
    if (!user) return false;

    const expense = user.expenses.id(expenseId);
    if (!expense) return false;

    user.expenses.pull(expenseId);
    await user.save();
    return true;
  } catch (error) {
    console.error('Error deleting expense:', error);
    return false;
  }
}

async function updateUserExpense(userId, expenseId, updatedData) {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    const expense = user.expenses.id(expenseId);
    if (!expense) return null;

    if (updatedData.title !== undefined) expense.title = updatedData.title;
    if (updatedData.amount !== undefined) expense.amount = parseFloat(updatedData.amount);
    if (updatedData.category !== undefined) expense.category = updatedData.category;
    if (updatedData.date !== undefined) expense.date = updatedData.date;
    if (updatedData.description !== undefined) expense.description = updatedData.description;

    const savedUser = await user.save();
    const updatedExpense = savedUser.expenses.id(expenseId);
    return updatedExpense ? updatedExpense.toObject() : null;
  } catch (error) {
    console.error('Error updating expense:', error);
    return null;
  }
}

module.exports = {
  User,
  findUserByUsername,
  findUserByEmail,
  createUser,
  getUserExpenses,
  addUserExpense,
  deleteUserExpense,
  updateUserExpense
};
