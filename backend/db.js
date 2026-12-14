const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const dbPath = path.join(__dirname, 'saarathi.db');
const db = new DatabaseSync(dbPath);

// Enable WAL mode and foreign keys for high performance and integrity
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

console.log('✓ SQLite database connected at:', dbPath);

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      phone TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      password_hash TEXT,
      role TEXT DEFAULT 'customer',
      preferred_language TEXT DEFAULT 'te',
      avatar TEXT,
      is_blocked INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      address TEXT,
      city TEXT,
      district TEXT,
      blood_group TEXT,
      emergency_notes TEXT,
      is_senior_citizen INTEGER DEFAULT 0,
      dob TEXT,
      gender TEXT,
      allergies TEXT,
      medical_conditions TEXT,
      medical_documents TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      relationship TEXT NOT NULL,
      phone TEXT NOT NULL,
      is_primary INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS service_categories (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      module TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_te TEXT NOT NULL,
      icon TEXT NOT NULL,
      description_en TEXT,
      description_te TEXT,
      base_fare REAL DEFAULT 0,
      per_km_rate REAL DEFAULT 0,
      requires_verification INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS providers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      category_code TEXT NOT NULL,
      service_module TEXT NOT NULL,
      vehicle_type TEXT,
      vehicle_number TEXT,
      qualification TEXT,
      registration_number TEXT,
      service_area TEXT DEFAULT 'Andhra Pradesh',
      current_lat REAL DEFAULT 16.5062,
      current_lng REAL DEFAULT 80.6480,
      is_online INTEGER DEFAULT 0,
      verification_status TEXT DEFAULT 'pending',
      rating REAL DEFAULT 5.0,
      total_ratings INTEGER DEFAULT 0,
      total_trips INTEGER DEFAULT 0,
      total_earnings REAL DEFAULT 0,
      bank_account_info TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS provider_documents (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      doc_number TEXT,
      doc_url TEXT NOT NULL,
      file_name TEXT,
      file_size INTEGER,
      mime_type TEXT,
      status TEXT DEFAULT 'pending',
      rejection_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT,
      FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
    );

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
      FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      service_module TEXT NOT NULL,
      category_code TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      provider_id TEXT,
      status TEXT DEFAULT 'requested',
      pickup_address TEXT NOT NULL,
      pickup_lat REAL NOT NULL,
      pickup_lng REAL NOT NULL,
      drop_address TEXT,
      drop_lat REAL,
      drop_lng REAL,
      distance_km REAL DEFAULT 0,
      fare_amount REAL DEFAULT 0,
      otp TEXT NOT NULL,
      otp_hash TEXT,
      otp_expiry TEXT,
      otp_attempts INTEGER DEFAULT 0,
      payment_status TEXT DEFAULT 'pending',
      payment_method TEXT DEFAULT 'cash',
      payment_transaction_id TEXT,
      payment_order_id TEXT,
      started_at TEXT,
      completed_at TEXT,
      paid_at TEXT,
      cancellation_reason TEXT,
      special_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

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

    CREATE TABLE IF NOT EXISTS emergency_incidents (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      address TEXT NOT NULL,
      current_radius_km REAL DEFAULT 2.0,
      status TEXT DEFAULT 'active',
      accepted_helper_id TEXT,
      false_alarm_reason TEXT,
      escalation_level INTEGER DEFAULT 1,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS emergency_activity_logs (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES emergency_incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS elderly_care_profiles (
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

    CREATE TABLE IF NOT EXISTS medicine_requests (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      pharmacy_name TEXT,
      prescription_url TEXT,
      medicine_list TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_lat REAL,
      delivery_lng REAL,
      assigned_partner_id TEXT,
      status TEXT DEFAULT 'submitted',
      estimated_amount REAL DEFAULT 0,
      delivery_fee REAL DEFAULT 30,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blood_donors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      city TEXT NOT NULL,
      district TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      is_available INTEGER DEFAULT 1,
      last_donation_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blood_requests (
      id TEXT PRIMARY KEY,
      patient_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      units_needed INTEGER DEFAULT 1,
      hospital_name TEXT NOT NULL,
      city TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      urgency TEXT DEFAULT 'High',
      status TEXT DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      reference_id TEXT NOT NULL,
      reference_type TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      amount REAL NOT NULL,
      method TEXT NOT NULL,
      transaction_id TEXT NOT NULL,
      status TEXT DEFAULT 'success',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ratings (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT DEFAULT 'open',
      resolution TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    /* PART 4 MODULES */
    CREATE TABLE IF NOT EXISTS family_circle_members (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      member_name TEXT NOT NULL,
      member_phone TEXT NOT NULL,
      relationship TEXT NOT NULL,
      is_emergency_contact INTEGER DEFAULT 1,
      location_sharing_consent INTEGER DEFAULT 1,
      last_known_lat REAL,
      last_known_lng REAL,
      last_ping_time TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS safety_passports (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      blood_group TEXT NOT NULL,
      allergies TEXT,
      chronic_conditions TEXT,
      regular_medications TEXT,
      preferred_hospital TEXT DEFAULT 'Government General Hospital (GGH)',
      emergency_donor_pledge INTEGER DEFAULT 0,
      emergency_access_consent INTEGER DEFAULT 1,
      qr_emergency_token TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS elder_checkin_schedules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      elder_profile_id TEXT NOT NULL,
      morning_time TEXT DEFAULT '08:00',
      evening_time TEXT DEFAULT '18:00',
      last_checkin_type TEXT,
      status TEXT DEFAULT 'good',
      missed_checkin_alert_sent INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (elder_profile_id) REFERENCES elderly_care_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_heroes_points (
      id TEXT PRIMARY KEY,
      provider_id TEXT UNIQUE NOT NULL,
      karma_points INTEGER DEFAULT 100,
      badge_level TEXT DEFAULT 'Bronze Hero',
      emergency_responses_count INTEGER DEFAULT 0,
      blood_donations_count INTEGER DEFAULT 0,
      elder_care_hours REAL DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_heroes_ledger (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      points_awarded INTEGER NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_conversation_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      language TEXT DEFAULT 'te',
      intent_detected TEXT,
      action_payload TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Migrate columns for passenger and ambulance patient details
  const bookingMigrations = [
    "ALTER TABLE bookings ADD COLUMN booking_for TEXT DEFAULT 'myself'",
    "ALTER TABLE bookings ADD COLUMN passenger_name TEXT",
    "ALTER TABLE bookings ADD COLUMN passenger_phone TEXT",
    "ALTER TABLE bookings ADD COLUMN passenger_relationship TEXT",
    "ALTER TABLE bookings ADD COLUMN share_trip_updates INTEGER DEFAULT 1",
    "ALTER TABLE bookings ADD COLUMN patient_name TEXT",
    "ALTER TABLE bookings ADD COLUMN patient_age TEXT",
    "ALTER TABLE bookings ADD COLUMN contact_person_name TEXT",
    "ALTER TABLE bookings ADD COLUMN contact_person_phone TEXT",
    "ALTER TABLE bookings ADD COLUMN emergency_description TEXT",
    "ALTER TABLE bookings ADD COLUMN assistance_type TEXT",
    "ALTER TABLE bookings ADD COLUMN accessibility_notes TEXT"
  ];
  for (const sql of bookingMigrations) {
    try { db.exec(sql); } catch (e) {}
  }

  // Auto-expire abandoned requested rides older than 15 minutes
  try {
    db.exec(`
      UPDATE bookings 
      SET status = 'cancelled', cancellation_reason = 'Request expired (no provider accepted within time window)'
      WHERE status = 'requested' AND created_at < datetime('now', '-15 minutes')
    `);
  } catch (e) {}

  console.log('✓ Database tables verified.');
  seedInitialData();
}

function seedInitialData() {
  const catCount = db.prepare('SELECT count(*) as count FROM service_categories').get().count;
  if (catCount === 0) {
    console.log('→ Seeding categories, demo users, providers & Andhra Pradesh network...');
    
    // 1. Categories
    const categories = [
      { id: 'cat-bike', code: 'bike', module: 'MOVE', name_en: 'Bike Taxi', name_te: 'బైక్ టాక్సీ', icon: 'Bike', base_fare: 25, per_km_rate: 9, req_ver: 1 },
      { id: 'cat-auto', code: 'auto', module: 'MOVE', name_en: 'Auto Rickshaw', name_te: 'ఆటో రిక్షా', icon: 'CarFront', base_fare: 35, per_km_rate: 14, req_ver: 1 },
      { id: 'cat-cab', code: 'cab', module: 'MOVE', name_en: 'Comfort Cab', name_te: 'క్యాబ్ కార్', icon: 'Car', base_fare: 70, per_km_rate: 20, req_ver: 1 },
      { id: 'cat-amb', code: 'ambulance', module: 'MOVE', name_en: 'Ambulance Support', name_te: 'అంబులెన్స్ సేవ', icon: 'Siren', base_fare: 300, per_km_rate: 25, req_ver: 1 },
      { id: 'cat-doc', code: 'doctor_visit', module: 'HEALTH', name_en: 'Doctor Home Visit', name_te: 'వైద్యుల ఇంటి విజిట్', icon: 'Stethoscope', base_fare: 499, per_km_rate: 0, req_ver: 1 },
      { id: 'cat-nurse', code: 'nurse_visit', module: 'HEALTH', name_en: 'Registered Nurse', name_te: 'రిజిస్టర్డ్ నర్స్ సేవ', icon: 'HeartPulse', base_fare: 299, per_km_rate: 0, req_ver: 1 },
      { id: 'cat-care', code: 'elderly_care', module: 'CARE', name_en: 'Elderly Companion', name_te: 'వృద్ధుల సంరక్షణ', icon: 'Users', base_fare: 199, per_km_rate: 0, req_ver: 0 },
      { id: 'cat-help', code: 'volunteer_help', module: 'HELP', name_en: 'Community Helper', name_te: 'సహాయకులు (వాలంటీర్)', icon: 'HandHeart', base_fare: 50, per_km_rate: 0, req_ver: 0 },
      { id: 'cat-med', code: 'medicine_delivery', module: 'MED', name_en: 'Medicine Delivery', name_te: 'మందుల డెలివరీ', icon: 'Pill', base_fare: 40, per_km_rate: 5, req_ver: 0 },
      { id: 'cat-blood', code: 'blood_connect', module: 'BLOOD', name_en: 'Blood Connect', name_te: 'రక్తదాతల నెట్‌వర్క్', icon: 'Droplets', base_fare: 0, per_km_rate: 0, req_ver: 0 }
    ];

    const insertCat = db.prepare(`
      INSERT INTO service_categories (id, code, module, name_en, name_te, icon, base_fare, per_km_rate, requires_verification)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of categories) {
      insertCat.run(c.id, c.code, c.module, c.name_en, c.name_te, c.icon, c.base_fare, c.per_km_rate, c.req_ver);
    }

    // 2. Users (Admin, Demo Customer, Verified & Pending Providers)
    const now = new Date().toISOString();
    const insertUser = db.prepare(`
      INSERT INTO users (id, phone, name, email, role, preferred_language, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    // Admin
    insertUser.run('user-admin', '9848011223', 'Srinivas Rao (Admin/Coordinator)', 'admin@saarathi.ap.gov.in', 'admin', 'te', now);

    // Customer
    insertUser.run('user-cust-1', '9849012345', 'Anand Kumar', 'anand@example.com', 'customer', 'te', now);
    
    // Customer profile & emergency contacts
    db.prepare(`
      INSERT INTO user_profiles (user_id, address, city, district, blood_group, emergency_notes, is_senior_citizen)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('user-cust-1', 'D.No 4-22, MVP Colony Sector 3', 'Visakhapatnam', 'Visakhapatnam', 'O+', 'Diabetic, Mild Hypertension', 0);

    db.prepare(`
      INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, is_primary, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('ec-1', 'user-cust-1', 'Sunitha (Wife)', 'Spouse', '9849098765', 1, now);
    
    db.prepare(`
      INSERT INTO emergency_contacts (id, user_id, name, relationship, phone, is_primary, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('ec-2', 'user-cust-1', 'Ramesh (Brother)', 'Brother', '9876543210', 0, now);

    // Providers
    // Provider 1: Bike Captain (Verified & Online in Vizag)
    insertUser.run('user-prov-1', '9440112233', 'Ravi Varma', 'ravi.varma@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-1', 'user-prov-1', 'Ravi Varma', '9440112233', 'bike', 'MOVE', 'Hero Splendor Plus', 'AP 31 BJ 4421', 'Commercial DL', 'AP31 201900341', 'MVP Colony, Visakhapatnam', 17.7345, 83.3150, 1, 'verified', 4.9, 142, 380, 24600, now);

    // Provider 2: Auto Driver (Verified & Online)
    insertUser.run('user-prov-2', '9440223344', 'Appa Rao (Auto Captain)', 'apparao@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-2', 'user-prov-2', 'Appa Rao', '9440223344', 'auto', 'MOVE', 'Bajaj Compact Auto', 'AP 31 TE 8899', 'Passenger Transport Badge', 'AP31 201700982', 'Siripuram, Visakhapatnam', 17.7212, 83.3142, 1, 'verified', 4.8, 98, 240, 18200, now);

    // Provider 3: Doctor (Verified MBBS)
    insertUser.run('user-prov-3', '9440334455', 'Dr. Lakshmi Kameswari MBBS', 'dr.lakshmi@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-3', 'user-prov-3', 'Dr. Lakshmi Kameswari MBBS', '9440334455', 'doctor_visit', 'HEALTH', 'Car', 'AP 31 CQ 1008', 'MBBS, MD (General Medicine) - Andhra Medical College', 'APMC/Reg/2012/84920', 'Visakhapatnam Beach Road', 17.7290, 83.3300, 1, 'verified', 5.0, 48, 76, 37900, now);

    // Provider 4: Registered Nurse (Verified)
    insertUser.run('user-prov-4', '9440445566', 'Sister Mary Prabhavathi', 'sister.mary@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-4', 'user-prov-4', 'Sister Mary Prabhavathi', '9440445566', 'nurse_visit', 'HEALTH', 'Scooty', 'AP 31 DL 5543', 'B.Sc Nursing (Registered AP Nursing Council)', 'APNC/2016/55219', 'Gajuwaka, Visakhapatnam', 17.6980, 83.2050, 1, 'verified', 4.9, 65, 110, 32800, now);

    // Provider 5: Trained First Aid Volunteer & Helper (Verified & Nearby for SOS)
    insertUser.run('user-prov-5', '9440556677', 'Venkat Reddy (First Aid Volunteer)', 'venkat.reddy@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-5', 'user-prov-5', 'Venkat Reddy', '9440556677', 'volunteer_help', 'HELP', 'Bike', 'AP 31 AR 7788', 'Indian Red Cross First Aid Certified', 'IRC/AP/2023/1109', 'MVP Colony, Visakhapatnam', 17.7330, 83.3180, 1, 'verified', 4.9, 34, 52, 2600, now);

    // Provider 6: Ambulance Operator (Verified)
    insertUser.run('user-prov-6', '9440667788', 'Kalyan (Paramedic Ambulance)', 'kalyan.amb@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-6', 'user-prov-6', 'Kalyan (LifeCare Ambulance)', '9440667788', 'ambulance', 'MOVE', 'Force Traveller BLS Ambulance', 'AP 31 Y 9911', 'Emergency Medical Technician (EMT)', 'AP/EMT/2021/782', 'Visakhapatnam Central', 17.7150, 83.2980, 1, 'verified', 5.0, 88, 140, 42000, now);

    // Provider 7: Pending Verification Provider (Doctor awaiting credential check)
    insertUser.run('user-prov-7', '9440778899', 'Dr. Suresh Babu (Pending Verification)', 'suresh.doc@gmail.com', 'provider', 'te', now);
    db.prepare(`
      INSERT INTO providers (id, user_id, full_name, phone, category_code, service_module, vehicle_type, vehicle_number, qualification, registration_number, service_area, current_lat, current_lng, is_online, verification_status, rating, total_ratings, total_trips, total_earnings, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('prov-7', 'user-prov-7', 'Dr. Suresh Babu', '9440778899', 'doctor_visit', 'HEALTH', 'Car', 'AP 31 DE 3322', 'BAMS Ayurveda Medicine', 'APMC/AY/2024/9910', 'Maddilapalem, Visakhapatnam', 17.7300, 83.3200, 0, 'pending', 0, 0, 0, 0, now);

    // Documents for Dr. Suresh Babu
    db.prepare(`
      INSERT INTO provider_documents (id, provider_id, doc_type, doc_number, doc_url, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('doc-1', 'prov-7', 'medical_council_reg', 'APMC/AY/2024/9910', '/docs/bams_council_cert.pdf', 'pending', now);

    // Initial provider_availability records
    const insertAvail = db.prepare(`
      INSERT OR IGNORE INTO provider_availability (provider_id, user_id, availability_status, current_service_location, current_lat, current_lng, active_service_category, verification_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAvail.run('prov-1', 'user-prov-1', 'ONLINE', 'MVP Colony, Visakhapatnam', 17.7345, 83.3150, 'bike', 'verified');
    insertAvail.run('prov-2', 'user-prov-2', 'ONLINE', 'Siripuram, Visakhapatnam', 17.7212, 83.3142, 'auto', 'verified');
    insertAvail.run('prov-3', 'user-prov-3', 'ONLINE', 'Visakhapatnam Beach Road', 17.7290, 83.3300, 'doctor_visit', 'verified');
    insertAvail.run('prov-4', 'user-prov-4', 'ONLINE', 'Gajuwaka, Visakhapatnam', 17.6980, 83.2050, 'nurse_visit', 'verified');
    insertAvail.run('prov-5', 'user-prov-5', 'ONLINE', 'MVP Colony, Visakhapatnam', 17.7330, 83.3180, 'volunteer_help', 'verified');
    insertAvail.run('prov-6', 'user-prov-6', 'ONLINE', 'Visakhapatnam Central', 17.7150, 83.2980, 'ambulance', 'verified');
    insertAvail.run('prov-7', 'user-prov-7', 'OFFLINE', 'Maddilapalem, Visakhapatnam', 17.7300, 83.3200, 'doctor_visit', 'pending');

    // 3. Pre-seed Blood Donors in Andhra Pradesh (Visakhapatnam, Vijayawada, Guntur)
    const bloodDonors = [
      { id: 'bd-1', name: 'Chandra Sekhar', phone: '9848123456', bg: 'O+', city: 'Visakhapatnam', dist: 'Visakhapatnam', lat: 17.7280, lng: 83.3100, last: '2026-08-15' },
      { id: 'bd-2', name: 'Priya Dharshini', phone: '9848234567', bg: 'A+', city: 'Visakhapatnam', dist: 'Visakhapatnam', lat: 17.7320, lng: 83.3190, last: '2026-09-02' },
      { id: 'bd-3', name: 'Naveen Varma', phone: '9848345678', bg: 'B+', city: 'Visakhapatnam', dist: 'Visakhapatnam', lat: 17.7150, lng: 83.3050, last: '2026-07-20' },
      { id: 'bd-4', name: 'Gowtham Teja', phone: '9848456789', bg: 'AB+', city: 'Vijayawada', dist: 'NTR', lat: 16.5062, lng: 80.6480, last: '2026-08-10' },
      { id: 'bd-5', name: 'Sravani Devi', phone: '9848567890', bg: 'O-', city: 'Visakhapatnam', dist: 'Visakhapatnam', lat: 17.7400, lng: 83.3250, last: '2026-06-12' },
      { id: 'bd-6', name: 'Bhanu Prakash', phone: '9848678901', bg: 'B-', city: 'Guntur', dist: 'Guntur', lat: 16.3067, lng: 80.4365, last: '2026-09-18' }
    ];

    const insertDonor = db.prepare(`
      INSERT INTO blood_donors (id, name, phone, blood_group, city, district, lat, lng, is_available, last_donation_date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    for (const d of bloodDonors) {
      insertDonor.run(d.id, d.name, d.phone, d.bg, d.city, d.dist, d.lat, d.lng, d.last, now);
    }

    // 4. Pre-seed Elderly Care Profile
    db.prepare(`
      INSERT INTO elderly_care_profiles (id, user_id, senior_name, age, mobility_level, medical_conditions, emergency_alert_phone, last_wellness_checkin, wellness_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('care-1', 'user-cust-1', 'Subba Rao (Father, 76 yrs)', 76, 'Moderate assistance needed', 'Arthritis, BP medication morning and night', '9849098765', now, 'good', now);

    console.log('✓ Seeding complete.');
  }

  seedPart4Modules();
}

function seedPart4Modules() {
  const familyCount = db.prepare('SELECT count(*) as count FROM family_circle_members').get().count;
  const now = new Date().toISOString();

  if (familyCount === 0) {
    console.log('→ Seeding Part 4 Modules (Family Circle, Safety Passport, Elder Guardian, Community Heroes)...');
    
    // 1. Family Circle
    const insertFamily = db.prepare(`
      INSERT INTO family_circle_members (id, user_id, member_name, member_phone, relationship, is_emergency_contact, location_sharing_consent, last_known_lat, last_known_lng, last_ping_time, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertFamily.run('fc-1', 'user-cust-1', 'Sunitha Kumar (Wife)', '9849098765', 'Spouse', 1, 1, 17.7345, 83.3150, now, now);
    insertFamily.run('fc-2', 'user-cust-1', 'Sri Subba Rao (Father)', '9849011122', 'Father', 1, 1, 17.7350, 83.3160, now, now);
    insertFamily.run('fc-3', 'user-cust-1', 'Ramesh Kumar (Brother)', '9876543210', 'Brother', 1, 1, 17.7210, 83.3140, now, now);

    // 2. Safety Passport
    db.prepare(`
      INSERT INTO safety_passports (id, user_id, blood_group, allergies, chronic_conditions, regular_medications, preferred_hospital, emergency_donor_pledge, emergency_access_consent, qr_emergency_token, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'sp-1',
      'user-cust-1',
      'O+',
      'Penicillin & Sulfa antibiotics',
      'Type-2 Diabetes, Mild Hypertension',
      'Metformin 500mg (Morning), Telmisartan 40mg (Night)',
      'King George Hospital (KGH) / Care Hospital Vizag',
      1,
      1,
      'SAARATHI-PASSPORT-AP-9849012345',
      now
    );

    // 3. Elder Guardian Schedule
    db.prepare(`
      INSERT INTO elder_checkin_schedules (id, user_id, elder_profile_id, morning_time, evening_time, last_checkin_type, status, missed_checkin_alert_sent, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('es-1', 'user-cust-1', 'care-1', '08:00', '18:00', 'morning', 'good', 0, now);

    // 4. Community Heroes Points & Leaderboard
    const insertHero = db.prepare(`
      INSERT INTO community_heroes_points (id, provider_id, karma_points, badge_level, emergency_responses_count, blood_donations_count, elder_care_hours, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertHero.run('hero-1', 'prov-5', 950, 'Paramedic Star', 18, 6, 45.0, now); // Venkat Reddy (Volunteer)
    insertHero.run('hero-2', 'prov-4', 820, 'Gold Champion', 12, 3, 60.0, now); // Sister Mary (Nurse)
    insertHero.run('hero-3', 'prov-1', 680, 'Gold Champion', 8, 4, 32.5, now);  // Ravi Varma (Bike Captain)
    insertHero.run('hero-4', 'prov-2', 420, 'Silver Guardian', 5, 2, 15.0, now); // Appa Rao (Auto Captain)

    // Initial Ledger entries
    const insertLedger = db.prepare(`
      INSERT INTO community_heroes_ledger (id, provider_id, activity_type, points_awarded, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertLedger.run('led-1', 'prov-5', 'SOS_RESPONSE', 200, 'Assisted elderly citizen cardiac distress at MVP Colony', now);
    insertLedger.run('led-2', 'prov-5', 'BLOOD_DONATION', 150, 'Voluntary O+ platelet donation at AMC Blood Bank', now);
    insertLedger.run('led-3', 'prov-1', 'HOSPITAL_TRANSPORT', 100, 'Free emergency hospital transit during flash storm', now);

    console.log('✓ Part 4 Modules successfully seeded.');
  }
}

initSchema();

module.exports = {
  db,
  query: (sql, params = []) => {
    const stmt = db.prepare(sql);
    return stmt.all(...params);
  },
  get: (sql, params = []) => {
    const stmt = db.prepare(sql);
    return stmt.get(...params);
  },
  run: (sql, params = []) => {
    const stmt = db.prepare(sql);
    return stmt.run(...params);
  }
};
