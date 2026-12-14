/**
 * Migration: Create provider_availability table and add password_hash to users
 */

const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const path = require('path');

const dbPath = path.join(__dirname, 'saarathi.db');
const db = new DatabaseSync(dbPath);

console.log('--- Starting Provider Availability & Auth Migration ---');

// 1. Create provider_availability table
db.exec(`
  CREATE TABLE IF NOT EXISTS provider_availability (
    provider_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    availability_status TEXT DEFAULT 'OFFLINE',
    current_service_location TEXT,
    current_lat REAL,
    current_lng REAL,
    last_status_update TEXT DEFAULT (datetime('now')),
    active_service_category TEXT,
    current_active_booking_id TEXT,
    last_heartbeat_at TEXT DEFAULT (datetime('now')),
    verification_status TEXT DEFAULT 'pending',
    FOREIGN KEY (provider_id) REFERENCES providers(id)
  );
`);
console.log('✓ provider_availability table verified.');

// 2. Add password_hash column to users if not present
const userColumns = db.prepare('PRAGMA table_info(users)').all();
const hasPasswordHash = userColumns.some(c => c.name === 'password_hash');
if (!hasPasswordHash) {
  try {
    db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT;');
    console.log('✓ Added password_hash column to users table.');
  } catch (e) {
    console.log('Column password_hash already exists or error:', e.message);
  }
}

// 3. Set default password_hash for existing demo users ('password123')
function hashPassword(pwd) {
  return crypto.createHash('sha256').update(pwd + 'saarathi_salt_secure').digest('hex');
}
const defaultPwdHash = hashPassword('password123');

db.exec(`UPDATE users SET password_hash = '${defaultPwdHash}' WHERE password_hash IS NULL;`);
console.log('✓ Updated password_hash for users.');

// 4. Synchronize all providers into provider_availability
const providers = db.prepare('SELECT * FROM providers').all();
console.log(`Found ${providers.length} existing providers to synchronize.`);

const insertAvailability = db.prepare(`
  INSERT INTO provider_availability (
    provider_id, user_id, availability_status, current_service_location,
    current_lat, current_lng, last_status_update, active_service_category,
    current_active_booking_id, last_heartbeat_at, verification_status
  ) VALUES (?, ?, ?, ?, ?, ?, datetime('now'), ?, NULL, datetime('now'), ?)
  ON CONFLICT(provider_id) DO UPDATE SET
    user_id = excluded.user_id,
    current_service_location = excluded.current_service_location,
    active_service_category = excluded.active_service_category,
    verification_status = excluded.verification_status;
`);

for (const prov of providers) {
  const initialStatus = prov.is_online ? 'ONLINE' : 'OFFLINE';
  insertAvailability.run(
    prov.id,
    prov.user_id,
    initialStatus,
    prov.service_area || 'Andhra Pradesh Urban',
    prov.current_lat || 16.5062,
    prov.current_lng || 80.6480,
    prov.category_code || 'bike',
    prov.verification_status || 'pending'
  );
  console.log(`  Synchronized ${prov.id} (${prov.full_name}): Status = ${initialStatus}, Verification = ${prov.verification_status}`);
}

console.log('✓ Provider availability table successfully populated.');
console.log('--- Migration Completed Successfully ---');

