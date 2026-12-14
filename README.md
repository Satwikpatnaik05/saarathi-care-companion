# SAARATHI (సారథి) – Multi-Service Mobility, Healthcare & Emergency Platform

> **Your Trusted Companion. (మీ నమ్మకమైన నేస్తం)**  
> **Brand Promise:** Every Need. One Platform. (ప్రతి అవసరానికి.. ఒకే వేదిక)

---

## 🌟 Executive Overview

**SAARATHI (సారథి)** is a multi-service platform for mobility, verified healthcare, senior citizen care, community volunteer help, and 24/7 rapid emergency assistance in **Andhra Pradesh, India**.

It integrates **Customer Application**, **Service Provider Portal**, and **Central Admin Dashboard** with real-time WebSockets, atomic concurrency matching, and **SAARATHI AI – Your Intelligent Care Companion**.

---

## 🚀 Key Modules & Capabilities

### 1. SAARATHI AI – Intelligent Care Companion (సారథి AI)
- **Bilingual Voice & Text:** Real-time speech recognition and text-to-speech in **Telugu (`te-IN`)** and **English (`en-IN`)** via the Web Speech API.
- **Natural Language Intent Parsing:**
  - *"సిరిపురం వెళ్ళడానికి ఆటో కావాలి"* → Automatically calculates distance (4.2 km), AP regional fare (₹54), and locates verified drivers.
  - *"మా నాన్నగారికి ఒంట్లో బాగోలేదు డాక్టర్ కావాలి"* → Recommends verified MBBS doctors with AP Medical Council registration.
  - *"Need O+ blood urgently at KGH"* → Finds available voluntary donors and creates hospital broadcasts.
- **Strict AI Safety:** Never claims to be a doctor, never prescribes medicines, never delays emergency calls (always displays 112 and 108 prominently), and requires explicit user confirmation before booking.

### 2. SAARATHI ELDER GUARDIAN (Part 4 Module A)
- Scheduled wellness check-ins (Morning 08:00 AM & Evening 06:00 PM).
- Missed check-in alert ping to designated family members.
- Direct caregiver/companion home assistance booking.

### 3. SAARATHI FAMILY CIRCLE (Part 4 Module B)
- Add family members (Spouse, Parents, Children, Siblings).
- Consent-based mutual location tracking.
- Instant 1-tap Family Emergency Alert Broadcast via SMS & App notifications.

### 4. SAARATHI SMART ASSIST (Part 4 Module C)
- Natural-language request parser that prepares full booking parameters and presents a confirmation card before placing.

### 5. SAARATHI COMMUNITY HEROES (Part 4 Module D)
- Karma points leaderboard for Andhra Pradesh volunteers:
  - Emergency SOS Response: `+200 pts`
  - Voluntary Blood Donation: `+150 pts`
  - Senior Citizen Assistance: `+100 pts`
- Verified badges: *Bronze Hero*, *Silver Guardian*, *Gold Champion*, *Paramedic Star*.
- Verified community contribution ledger.

### 6. SAARATHI SAFETY PASSPORT (Part 4 Module E)
- Digital Emergency Medical Profile: Blood group, allergies, chronic conditions, and regular medications.
- Preferred emergency hospital (e.g. King George Hospital Vizag).
- Unique Emergency QR Token for EMT / 108 paramedic access during accidents.

---

## 📁 Repository Structure

```text
saarathi/
├── backend/
│   ├── saarathi.db             # Relational SQLite database with AP network & Part 4 tables
│   ├── saarathi.db.bak         # Automated zero-loss database backup
│   ├── db.js                   # Schema, foreign keys, migrations & seed records
│   ├── server.js               # Express 5 REST API, WebSockets & static production host
│   ├── aiEngine.js             # Bilingual NLP intent parser & safety guardrails
│   ├── matchingEngine.js       # Haversine distance, expanding SOS radius & atomic locks
│   ├── otpService.js           # 6-digit OTP service with SMS gateway adapter
│   ├── paymentService.js       # Razorpay & UPI payment adapter
│   ├── test_workflows.js       # 14/14 Automated workflow integration test suite
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Header.tsx                    # Role switcher, language & viewport toggle
    │   │   ├── Logo.tsx                      # Shield + Pin + Guiding Wing emblem
    │   │   ├── MapViewer.tsx                 # Visakhapatnam GPS simulated vector radar
    │   │   ├── CustomerApp/
    │   │   │   ├── CustomerHome.tsx          # Home screen with Red SOS banner & service grid
    │   │   │   ├── SosModal.tsx              # SOS emergency workflow (2km -> 5km -> 10km)
    │   │   │   ├── RideBookingModal.tsx      # Saarathi Move (Bike Taxi, Auto, Cab, Ambulance)
    │   │   │   ├── HealthBookingModal.tsx    # Doctor & Nurse home visits with real DB
    │   │   │   ├── ElderCareModal.tsx        # Elder Guardian scheduled check-ins
    │   │   │   ├── HelpRequestModal.tsx      # Community volunteer assistance
    │   │   │   ├── MedicineModal.tsx         # Prescription medicine delivery
    │   │   │   ├── BloodConnectModal.tsx     # Blood donor network & emergency broadcast
    │   │   │   ├── FamilyCircleModal.tsx     # Family Circle location & mutual care
    │   │   │   ├── SafetyPassportModal.tsx   # Digital Medical Vault & QR token
    │   │   │   ├── CommunityHeroesModal.tsx  # Volunteer leaderboard & karma points
    │   │   │   ├── AuthModal.tsx             # OTP Login & Registration
    │   │   │   ├── ProfileModal.tsx          # Citizen profile & emergency contacts
    │   │   │   └── SaarathiAiDrawer.tsx      # Bilingual Voice & Smart Assist AI companion
    │   │   ├── ProviderApp/
    │   │   │   └── ProviderDashboard.tsx     # Captain/Doctor portal with KYC verification gate
    │   │   └── AdminApp/
    │   │       └── AdminDashboard.tsx        # Live Emergency Escalation & KYC queue
    │   ├── translations/index.ts             # Bilingual Telugu & English dictionary
    │   ├── types/index.ts                    # TypeScript models
    │   ├── App.tsx                           # Main state orchestrator
    │   └── index.css                         # Tailwind CSS styling with brand colors
    ├── index.html
    └── package.json
```

---

## 🧪 Automated QA Test Suite Results

Run the automated test suite anytime:

```bash
cd "C:\Users\SATWIK PATNAIK\.gemini\antigravity\scratch\saarathi\backend"
node test_workflows.js
```

### Result: 14/14 Tests Passed (100%)
- `✓` Haversine distance calculation between MVP Colony & Siripuram
- `✓` Ride fare calculation for Bike Taxi (base ₹25 + ₹9/km)
- `✓` OTP Generation and Verification with 5-minute expiry
- `✓` Emergency SOS Helper Discovery with 2km, 5km, 10km radiuses
- `✓` Atomic Emergency SOS acceptance and activity logging
- `✓` Atomic booking acceptance by verified provider
- `✓` Security Gate: Unverified / Pending Provider CANNOT accept bookings
- `✓` AI Safety: Emergency query triggers 112/108 and SOS confirmation
- `✓` AI Telugu Natural Language: Auto booking intent parsing
- `✓` AI Medical Safety: Doctor request never claims to diagnose or prescribe
- `✓` Family Circle location sharing & member retrieval
- `✓` Safety Passport retrieval & emergency hospital preference
- `✓` Elder Guardian schedule & wellness tracking
- `✓` Community Heroes points & leaderboard ranking
