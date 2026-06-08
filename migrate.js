const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const { User } = require('./database');
const USERS_FILE = path.join(__dirname, 'users.json');

async function migrateData() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/jforce';
  
  try {
    // Check if JSON file exists and contains users
    if (!fs.existsSync(USERS_FILE)) {
      console.log('[Migration] No users.json file found. Skipping migration.');
      return;
    }
    
    const rawData = fs.readFileSync(USERS_FILE, 'utf8');
    const localUsers = JSON.parse(rawData || '[]');
    
    if (localUsers.length === 0) {
      console.log('[Migration] users.json is empty. Skipping migration.');
      return;
    }
    
    console.log(`[Migration] Found ${localUsers.length} users in users.json. Connecting to MongoDB...`);
    
    // Connect to database if not already connected
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri);
    }
    
    // Check if MongoDB already has users
    const mongoUserCount = await User.countDocuments();
    if (mongoUserCount > 0) {
      console.log('[Migration] MongoDB already contains data. Skipping migration to prevent duplicate records.');
      return;
    }
    
    console.log('[Migration] MongoDB is empty. Starting migration...');
    
    for (const u of localUsers) {
      // Create user document mapping properties
      const newUser = new User({
        username: u.username,
        password: u.password,
        email: u.email,
        fullName: u.fullName,
        expenses: (u.expenses || []).map(e => ({
          title: e.title,
          amount: parseFloat(e.amount),
          category: e.category || 'Others',
          date: e.date,
          description: e.description || '',
          createdAt: e.createdAt ? new Date(e.createdAt) : new Date(),
          updatedAt: e.updatedAt ? new Date(e.updatedAt) : undefined
        })),
        createdAt: u.createdAt ? new Date(u.createdAt) : new Date()
      });
      
      await newUser.save();
      console.log(`[Migration] Migrated user: ${u.username}`);
    }
    
    console.log('[Migration] Data migration completed successfully!');
  } catch (error) {
    console.error('[Migration] Error during data migration:', error);
  }
}

module.exports = migrateData;

// Run directly if called from command line
if (require.main === module) {
  migrateData().then(() => {
    mongoose.connection.close();
    process.exit(0);
  });
}
