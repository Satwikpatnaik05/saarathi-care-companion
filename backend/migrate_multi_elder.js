const { db } = require('./db');

console.log('--- Migrating elderly_care_profiles to support multiple seniors per user ---');

db.exec(`
  BEGIN TRANSACTION;

  CREATE TABLE IF NOT EXISTS elderly_care_profiles_new (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    senior_name TEXT NOT NULL,
    age INTEGER,
    dob TEXT,
    gender TEXT,
    contact_phone TEXT,
    address TEXT,
    mobility_level TEXT,
    medical_conditions TEXT,
    emergency_alert_phone TEXT,
    assigned_caregiver TEXT,
    wellness_checkin_preferences TEXT,
    last_wellness_checkin TEXT,
    wellness_status TEXT DEFAULT 'good',
    created_at TEXT NOT NULL
  );

  INSERT INTO elderly_care_profiles_new (
    id, user_id, senior_name, age, dob, gender, contact_phone, address,
    mobility_level, medical_conditions, emergency_alert_phone, assigned_caregiver,
    wellness_checkin_preferences, last_wellness_checkin, wellness_status, created_at
  )
  SELECT 
    id, user_id, senior_name, age, dob, gender, contact_phone, address,
    mobility_level, medical_conditions, emergency_alert_phone, assigned_caregiver,
    wellness_checkin_preferences, last_wellness_checkin, wellness_status, created_at
  FROM elderly_care_profiles;

  DROP TABLE elderly_care_profiles;

  ALTER TABLE elderly_care_profiles_new RENAME TO elderly_care_profiles;

  CREATE INDEX IF NOT EXISTS idx_elder_user_id ON elderly_care_profiles(user_id);

  COMMIT;
`);

console.log('✓ Successfully migrated elderly_care_profiles without UNIQUE constraint on user_id');

