const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const match = envContent.match(/MONGODB_URI=(.*)/);
const uri = match ? match[1].trim() : null;

async function testAuthSeed() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log('Connected to DB:', mongoose.connection.name);

  const UserSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
    createdBy: { type: String, default: null },
  }, { timestamps: true });

  const User = mongoose.models.User || mongoose.model('User', UserSchema, 'users');

  // Check / seed superadmin
  let superadmin = await User.findOne({ username: 'superadmin@123' });
  if (!superadmin) {
    const hash = await bcrypt.hash('superadmin@123', 10);
    superadmin = await User.create({
      username: 'superadmin@123',
      email: 'superadmin@123@gmail.com',
      password: hash,
      role: 'SUPER_ADMIN',
      isActive: true,
      createdBy: 'SYSTEM_SEED',
    });
    console.log('Created SUPER_ADMIN:', superadmin.username);
  } else {
    console.log('SUPER_ADMIN already exists in DB:', superadmin.username);
  }

  // Check / seed admin
  let admin = await User.findOne({ username: 'admin@123' });
  if (!admin) {
    const hash = await bcrypt.hash('admin@123', 10);
    admin = await User.create({
      username: 'admin@123',
      email: 'admin@123@gmail.com',
      password: hash,
      role: 'ADMIN',
      isActive: true,
      createdBy: 'SYSTEM_SEED',
    });
    console.log('Created ADMIN:', admin.username);
  } else {
    console.log('ADMIN already exists in DB:', admin.username);
  }

  // Verify bcrypt verification
  const isSuperMatch = await bcrypt.compare('superadmin@123', superadmin.password);
  const isAdminMatch = await bcrypt.compare('admin@123', admin.password);
  console.log('Verify superadmin@123 password match:', isSuperMatch ? 'PASS ✅' : 'FAIL ❌');
  console.log('Verify admin@123 password match:', isAdminMatch ? 'PASS ✅' : 'FAIL ❌');

  await mongoose.connection.close();
  console.log('DB connection closed cleanly.');
}

testAuthSeed().catch(err => {
  console.error('Error during test:', err);
  process.exit(1);
});
