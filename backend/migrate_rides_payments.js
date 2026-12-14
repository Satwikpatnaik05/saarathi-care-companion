// Migration script: Add ride lifecycle, cryptographic OTP and payment fields to bookings table

const { run, query } = require('./db');

console.log('Running SAARATHI Ride & Payment System Database Migration...');

// 1. Check existing columns in bookings table
const tableInfo = query("PRAGMA table_info(bookings)");
const existingCols = tableInfo.map(col => col.name);

console.log('Existing columns in bookings:', existingCols.join(', '));

const columnsToAdd = [
  { name: 'otp_hash', type: 'TEXT' },
  { name: 'otp_expiry', type: 'TEXT' },
  { name: 'otp_attempts', type: 'INTEGER DEFAULT 0' },
  { name: 'payment_method', type: 'TEXT DEFAULT "cash"' },
  { name: 'payment_status', type: 'TEXT DEFAULT "pending"' },
  { name: 'payment_transaction_id', type: 'TEXT' },
  { name: 'payment_order_id', type: 'TEXT' },
  { name: 'started_at', type: 'TEXT' },
  { name: 'completed_at', type: 'TEXT' },
  { name: 'paid_at', type: 'TEXT' }
];

for (const col of columnsToAdd) {
  if (!existingCols.includes(col.name)) {
    try {
      console.log(`Adding column '${col.name}' to bookings...`);
      run(`ALTER TABLE bookings ADD COLUMN ${col.name} ${col.type}`);
    } catch (e) {
      console.error(`Error adding column ${col.name}:`, e.message);
    }
  } else {
    console.log(`Column '${col.name}' already exists.`);
  }
}

// 2. Create ride_activity_logs table for audit trail
run(`
  CREATE TABLE IF NOT EXISTS ride_activity_logs (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    actor_id TEXT,
    details TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
  );
`);
console.log('✓ Verified ride_activity_logs table');

// 3. Create/verify payments table
run(`
  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    reference_id TEXT NOT NULL,
    reference_type TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    amount REAL NOT NULL,
    method TEXT NOT NULL,
    transaction_id TEXT NOT NULL,
    order_id TEXT,
    signature TEXT,
    status TEXT DEFAULT 'success',
    created_at TEXT NOT NULL
  );
`);
console.log('✓ Verified payments table');

// Check payments columns for order_id and signature
const payInfo = query("PRAGMA table_info(payments)");
const payCols = payInfo.map(c => c.name);
if (!payCols.includes('order_id')) {
  try { run("ALTER TABLE payments ADD COLUMN order_id TEXT"); } catch (e) {}
}
if (!payCols.includes('signature')) {
  try { run("ALTER TABLE payments ADD COLUMN signature TEXT"); } catch (e) {}
}

console.log('✓ SAARATHI Ride & Payment System Database Migration Complete!');

