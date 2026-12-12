const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const match = envContent.match(/MONGODB_URI=(.*)/);
const uri = match ? match[1].trim() : null;

if (!uri) {
  console.error('ERROR: MONGODB_URI not found in .env');
  process.exit(1);
}

console.log('Testing MongoDB connection...');
console.log('Target Cluster:', uri.replace(/:([^:@]+)@/, ':****@'));

mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
  .then(() => {
    console.log('====================================');
    console.log('🟢 CONNECTION STATUS: CONNECTED');
    console.log('Database Name:', mongoose.connection.name);
    console.log('Host:', mongoose.connection.host);
    console.log('ReadyState:', mongoose.connection.readyState, '(1 = connected)');
    console.log('====================================');
    return mongoose.connection.close();
  })
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.log('====================================');
    console.log('🔴 CONNECTION STATUS: FAILED');
    console.log('Error Message:', err.message);
    console.log('====================================');
    process.exit(1);
  });
