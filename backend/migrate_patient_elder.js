const { db } = require('./db');

console.log('--- Starting Safe SQLite Schema Migrations ---');

// 1. Add missing columns to user_profiles
const userProfileCols = db.prepare('PRAGMA table_info(user_profiles)').all().map(c => c.name);

const userProfileAdditions = [
  { name: 'dob', type: 'TEXT' },
  { name: 'gender', type: 'TEXT' },
  { name: 'allergies', type: 'TEXT' },
  { name: 'medical_conditions', type: 'TEXT' },
  { name: 'medical_documents', type: 'TEXT' }
];

for (const col of userProfileAdditions) {
  if (!userProfileCols.includes(col.name)) {
    try {
      db.prepare(`ALTER TABLE user_profiles ADD COLUMN ${col.name} ${col.type}`).run();
      console.log(`✓ Added column ${col.name} to user_profiles`);
    } catch (e) {
      console.log(`Column ${col.name} note:`, e.message);
    }
  }
}

// 2. Add missing columns to elderly_care_profiles
const elderCols = db.prepare('PRAGMA table_info(elderly_care_profiles)').all().map(c => c.name);

const elderAdditions = [
  { name: 'dob', type: 'TEXT' },
  { name: 'gender', type: 'TEXT' },
  { name: 'contact_phone', type: 'TEXT' },
  { name: 'address', type: 'TEXT' },
  { name: 'assigned_caregiver', type: 'TEXT' },
  { name: 'wellness_checkin_preferences', type: 'TEXT' }
];

for (const col of elderAdditions) {
  if (!elderCols.includes(col.name)) {
    try {
      db.prepare(`ALTER TABLE elderly_care_profiles ADD COLUMN ${col.name} ${col.type}`).run();
      console.log(`✓ Added column ${col.name} to elderly_care_profiles`);
    } catch (e) {
      console.log(`Column ${col.name} note:`, e.message);
    }
  }
}

console.log('--- Schema Migration Complete ---');

