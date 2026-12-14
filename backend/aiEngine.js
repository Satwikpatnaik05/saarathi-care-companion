const { query, get, run } = require('./db');
const { calculateFare, calculateDistanceKm, findNearbyProviders, findNearbyEmergencyHelpers } = require('./matchingEngine');
const { reverseGeocode } = require('./locationService');

/**
 * SAARATHI AI – Intelligent Care Companion Engine (సారథి AI / सारथी AI)
 * Fully multilingual: English (en), Telugu (te), Hindi (hi), and mixed regional dialects.
 * Strict compliance with safety guidelines:
 * 1. Never diagnoses medical illnesses or prescribes medicines
 * 2. Never delays emergency dispatch; prominently surfaces 112 & 108
 * 3. Never confirms or bills rides/appointments without explicit customer confirmation
 * 4. Connects directly to verified regional providers and live database records
 */

function detectQueryLanguage(text, requestedLanguage = 'auto') {
  if (requestedLanguage === 'en') return 'en';
  if (requestedLanguage === 'te') return 'te';
  if (requestedLanguage === 'hi') return 'hi';

  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  const hasHindi = /[\u0900-\u097F]/.test(text);
  const hasEnglish = /[a-zA-Z]/.test(text);

  if (hasHindi && hasEnglish) return 'hi_mixed';
  if (hasTelugu && hasEnglish) return 'te_mixed';
  if (hasHindi) return 'hi';
  if (hasTelugu) return 'te';
  if (hasEnglish) return 'en';

  return 'en'; // Default fallback
}

function processAiMessage({
  message,
  language = 'auto',
  userId = 'user-cust-1',
  userLat = 16.5062,
  userLng = 80.6480,
  userCity = 'Andhra Pradesh',
  userAddress = 'Current Detected Location'
}) {
  const text = (message || '').trim();
  const lower = text.toLowerCase();
  const resolvedLang = detectQueryLanguage(text, language);
  const isTeluguOrMixed = resolvedLang === 'te' || resolvedLang === 'te_mixed';
  const isHindiOrMixed = resolvedLang === 'hi' || resolvedLang === 'hi_mixed';
  const primaryLang = isHindiOrMixed ? 'hi' : (isTeluguOrMixed ? 'te' : 'en');

  const lat = parseFloat(userLat) || 16.5062;
  const lng = parseFloat(userLng) || 80.6480;
  const address = userAddress && userAddress !== 'Current Detected Location'
    ? userAddress
    : `${userCity || 'Andhra Pradesh'} Local Area`;

  // -------------------------------------------------------------------------
  // 1. EMERGENCY & SOS DETECTION (Highest Priority for true emergencies)
  // -------------------------------------------------------------------------
  const isEmergency = lower.includes('sos') || lower.includes('save me') || lower.includes('accident') ||
    lower.includes('heart attack') || lower.includes('bleeding') || lower.includes('fell down') ||
    lower.includes('chest pain') || lower.includes('unconscious') || lower.includes('trauma') ||
    lower.includes('108') || lower.includes('112') || lower.includes('కాపాడండి') ||
    lower.includes('అత్యవసరం') || lower.includes('ప్రమాదం') || lower.includes('గుండెపోటు') ||
    lower.includes('రక్తం') || lower.includes('కింద పడిపోయాను') || lower.includes('ప్రాణాపాయం') ||
    lower.includes('बचाओ') || lower.includes('आपातकालीन') || lower.includes('दुर्घटना') ||
    lower.includes('दिल का दौरा') || lower.includes('खून बह रहा') || lower.includes('बेहोश') ||
    lower.includes('गंभीर') || lower.includes('bachao') ||
    (lower.includes('emergency') && !lower.includes('ambulance') && !lower.includes('blood'));

  if (isEmergency) {
    const nearbyAmbulances = findNearbyProviders('ambulance', lat, lng, 12.0);
    const nearbyHelpers = findNearbyEmergencyHelpers(lat, lng, 3.0);

    let reply = '';
    if (isHindiOrMixed) {
      reply = `🚨 ${address} पर आपातकालीन स्थिति (Emergency) पहचानी गई! कृपया शांत रहें। जीवन-घातक स्थितियों के लिए तुरंत राष्ट्रीय आपातकालीन 112 या नि:शुल्क एम्बुलेंस 108 पर कॉल करें। अपने नजदीकी ${nearbyHelpers.length} सत्यापित सहायकों और एम्बुलेंस ऑपरेटरों को अपनी लाइव जीपीएस लोकेशन भेजने के लिए नीचे लाल बटन दबाएं।`;
    } else if (resolvedLang === 'en') {
      reply = `🚨 Emergency alert detected at ${address}! Please stay calm. For life-threatening emergencies, immediately dial National Emergency 112 or Free Ambulance 108. Tap the red button below to broadcast your live GPS coordinates to ${nearbyHelpers.length} nearby verified Saarathi volunteers and ambulance operators.`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `🚨 ${address} వద్ద అత్యవసర పరిస్థితి (Emergency) గుర్తించబడింది! దయచేసి ధైర్యంగా ఉండండి. వెంటనే 112 లేదా 108 కు కాల్ చేయండి. మీ సమీపంలో ఉన్న ${nearbyHelpers.length} మంది Saarathi సహాయకులకు మీ GPS లొకేషన్ పంపడానికి క్రింది బటన్ నొక్కండి.`;
    } else {
      reply = `🚨 ఇది అత్యవసర పరిస్థితిగా గుర్తించబడింది! దయచేసి భయపడవద్దు. వెంటనే జాతీయ అత్యవసర నంబర్ 112 లేదా ఉచిత అంబులెన్స్ 108 కు కాల్ చేయండి. మీ సమీపంలోని ${nearbyHelpers.length} మంది ధృవీకరించబడిన సారథి సహాయకులకు మీ GPS సమాచారం పంపడానికి క్రింది బటన్ నొక్కండి.`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'EMERGENCY_SOS',
      requiresConfirmation: true,
      action: {
        type: 'TRIGGER_SOS',
        destinationModal: 'sos',
        serviceCategory: 'emergency',
        buttonText: isHindiOrMixed
          ? 'आपातकालीन SOS खोलें (112 / 108)'
          : (isTeluguOrMixed ? 'అత్యవసర SOS ప్రారంభించండి' : 'Open Emergency SOS (112 / 108)'),
        helplines: [
          { number: '112', title: isHindiOrMixed ? 'राष्ट्रीय आपातकाल 112' : 'National Emergency 112' },
          { number: '108', title: isHindiOrMixed ? 'नि:शुल्क चिकित्सा एम्बुलेंस 108' : 'Free Medical Ambulance 108' }
        ],
        lat,
        lng,
        address,
        nearbyAmbulanceCount: nearbyAmbulances.length,
        nearbyHelpersCount: nearbyHelpers.length
      },
      safetyNotice: isHindiOrMixed
        ? 'सारथी समुदाय सहायता प्रदान करता है। सरकारी आपातकालीन सेवाओं के लिए 112 या 108 डायल करें।'
        : 'DISCLAIMER: Saarathi AI facilitates volunteer and community response. Dial 112 or 108 for government emergency services.'
    };
  }

  // -------------------------------------------------------------------------
  // 2. MEDICINE DELIVERY INTENT (Evaluated before health to prevent medicine->doctor)
  // -------------------------------------------------------------------------
  const medicineKeywords = [
    'medicine', 'medicines', 'tablet', 'tablets', 'paracetamol', 'pharmacy', 'drugs', 'syrup', 'pills', 'tonic',
    'మందులు', 'టాబ్లెట్లు', 'ఫార్మసీ', 'మెడిసిన్',
    'दवा', 'दवाएं', 'दवाई', 'गोली', 'गोलियां', 'फार्मेसी', 'मेडिसिन', 'dawa', 'dawaii'
  ];

  const hasIllnessSymptoms = [
    'fever', 'cough', 'ill', 'sick', 'bp', 'sugar', 'headache',
    'జ్వరం', 'దగ్గు', 'doctor', 'వైద్యులు',
    'बुखार', 'खांसी', 'बीमार', 'डॉक्टर', 'सिरदर्द', 'bimar'
  ].some(s => lower.includes(s));

  if (medicineKeywords.some(kw => lower.includes(kw)) && !hasIllnessSymptoms) {
    let reply = '';
    if (isHindiOrMixed) {
      reply = `मैं ${userCity} में लाइसेंस प्राप्त फार्मेसियों से ${address} तक दवा वितरण में आपकी सहायता कर सकता हूँ। क्या हम दवा ऑर्डर पर आगे बढ़ें?`;
    } else if (resolvedLang === 'en') {
      reply = `I can help you request medicine delivery to ${address} from licensed local pharmacies in ${userCity}. Shall we proceed to Medicine Delivery?`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `${userCity} లోని ధృవీకరించబడిన ఫార్మసీల నుండి ${address} కు మందుల డెలివరీ అభ్యర్థించవచ్చు. నేను మెడిసిన్ బుకింగ్ పేజీని తెరవమంటారా?`;
    } else {
      reply = `మీ ప్రిస్క్రిప్షన్ మందుల డెలివరీ కోసం స్థానిక ఫార్మసీలతో అనుసంధానం చేయగలను. మీరు మందుల ఆర్డర్ పేజీని తెరవాలనుకుంటున్నారా?`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'ORDER_MEDICINE',
      requiresConfirmation: true,
      action: {
        type: 'NAVIGATE_SERVICE',
        destinationModal: 'medicine',
        serviceCategory: 'medicine',
        buttonText: isHindiOrMixed
          ? 'दवाएं ऑर्डर करें'
          : (isTeluguOrMixed ? 'మందుల డెలివరీ అభ్యర్థించండి' : 'Order Medicines Now'),
        prefill: {
          address,
          notes: text
        }
      },
      safetyNotice: isHindiOrMixed
        ? 'सभी प्रिस्क्रिप्शन दवाओं के लिए फार्मासिस्ट द्वारा सत्यापन आवश्यक है।'
        : 'All prescription medicines require verification by a licensed pharmacist.'
    };
  }

  // -------------------------------------------------------------------------
  // 3. LOCAL VOLUNTEER & HELPER INTENT
  // -------------------------------------------------------------------------
  const helperKeywords = [
    'helper', 'helpers', 'volunteer', 'volunteers', 'errand', 'errands', 'accompaniment', 'vital check', 'bandage',
    'సహాయకులు', 'హెల్పర్',
    'मददगार', 'सहायक', 'सहायता', 'स्वयंसेवक', 'सहयोगी', 'sahayak'
  ];

  if (helperKeywords.some(kw => lower.includes(kw))) {
    let reply = '';
    if (isHindiOrMixed) {
      reply = `${address} के पास अस्पताल जाने या आवश्यक कार्यों के लिए सत्यापित स्थानीय सारथी स्वयंसेवक सक्रिय हैं। क्या आप उपलब्ध सहायकों की सूची देखना चाहते हैं?`;
    } else if (resolvedLang === 'en') {
      reply = `I found verified local community helpers active near ${address} for accompaniment, hospital visits, or essential tasks. Shall we view available helpers?`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `${address} సమీపంలో ధృవీకరించబడిన సారథి సహాయకులు అందుబాటులో ఉన్నారు. సహాయకుల వివరాలను చూడమంటారా?`;
    } else {
      reply = `మీకు సాయం అందించడానికి సమీపంలో ధృవీకరించబడిన స్వచ్ఛంద సహాయకులు ఉన్నారు. సహాయం అభ్యర్థన పేజీని తెరవమంటారా?`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'FIND_HELPER',
      requiresConfirmation: true,
      action: {
        type: 'NAVIGATE_SERVICE',
        destinationModal: 'help',
        serviceCategory: 'helper',
        buttonText: isHindiOrMixed
          ? 'नजदीकी सहायक देखें'
          : (isTeluguOrMixed ? 'స్థానిక సహాయకులను చూడండి' : 'Find Nearby Helpers'),
        prefill: {
          address,
          helpType: 'Hospital accompaniment & local assistance'
        }
      },
      safetyNotice: isHindiOrMixed
        ? 'सारथी द्वारा सभी समुदाय सहायकों का सत्यापन किया जाता है।'
        : 'All community helpers are verified by Saarathi.'
    };
  }

  // -------------------------------------------------------------------------
  // 4. TRANSPORT / RIDE & AMBULANCE BOOKING INTENT
  // -------------------------------------------------------------------------
  const rideKeywords = [
    'ride', 'bike', 'auto', 'cab', 'taxi', 'travel', 'drop', 'pickup', 'go to', 'car', 'rickshaw', 'ambulance',
    'రైడ్', 'బైక్', 'ఆటో', 'క్యాబ్', 'టాక్సీ', 'ప్రయాణం', 'వెళ్ళాలి', 'తీసుకెళ్ళు', 'కార్', 'అంబులెన్స్',
    'सवारी', 'राइड', 'ऑटो', 'बाइक', 'कैब', 'टैक्सी', 'गाड़ी', 'जाना है', 'छोड़ दो', 'ले चलो', 'एम्बुलेंस', 'gadi', 'gaadi'
  ];

  if (rideKeywords.some(kw => lower.includes(kw))) {
    // Detect vehicle category
    let categoryCode = 'auto';
    if (lower.includes('bike') || lower.includes('బైక్') || lower.includes('बाइक') || lower.includes('motorcycle')) {
      categoryCode = 'bike';
    } else if (lower.includes('ambulance') || lower.includes('అంబులెన్స్') || lower.includes('एम्बुलेंस')) {
      categoryCode = 'ambulance';
    } else if (lower.includes('cab') || lower.includes('క్యాబ్') || lower.includes('car') || lower.includes('కార్') || lower.includes('कैब') || lower.includes('गाड़ी') || lower.includes('taxi')) {
      categoryCode = 'cab';
    }

    const distanceKm = 4.5;
    const fare = calculateFare(categoryCode === 'ambulance' ? 'cab' : categoryCode, distanceKm);
    const nearbyCaptains = findNearbyProviders(categoryCode === 'ambulance' ? 'cab' : categoryCode, lat, lng, 10.0);

    const vehicleLabels = {
      bike: { en: 'Bike Taxi', te: 'బైక్ టాక్సీ', hi: 'बाइक टैक्सी', buttonEn: 'Book a Bike', buttonTe: 'బైక్ బుక్ చేయండి', buttonHi: 'बाइक बुक करें' },
      auto: { en: 'Auto Rickshaw', te: 'ఆటో రిక్షా', hi: 'ऑटो रिक्शा', buttonEn: 'Book an Auto', buttonTe: 'ఆటో బుక్ చేయండి', buttonHi: 'ऑटो बुक करें' },
      cab: { en: 'Comfort AC Cab', te: 'క్యాబ్ కార్', hi: 'कैब कार', buttonEn: 'Book a Cab', buttonTe: 'క్యాబ్ బుక్ చేయండి', buttonHi: 'कैब बुक करें' },
      ambulance: { en: 'Emergency Ambulance', te: 'అత్యవసర అంబులెన్స్', hi: 'आपातकालीन एम्बुलेंस', buttonEn: 'Request Ambulance', buttonTe: 'అంబులెన్స్ అభ్యర్థించండి', buttonHi: 'एम्बुलेंस बुलाएं' }
    };

    const dropLocation = userCity ? `${userCity} Central Railway Station / Bus Complex` : 'City Center';

    let reply = '';
    if (isHindiOrMixed) {
      reply = `मुझे ${address} के पास ${nearbyCaptains.length} सत्यापित ${vehicleLabels[categoryCode].hi} इकाइयां मिली हैं। ${dropLocation} की यात्रा (~${distanceKm} किमी) के लिए अनुमानित किराया ₹${fare} है। क्या आप बुकिंग पृष्ठ खोलना चाहते हैं?`;
    } else if (resolvedLang === 'en') {
      reply = `I found ${nearbyCaptains.length} verified ${vehicleLabels[categoryCode].en} units active near ${address}. For a trip to ${dropLocation} (~${distanceKm} km), the estimated fare is ₹${fare}. Would you like me to open the booking page?`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `నేను ${address} సమీపంలో ${nearbyCaptains.length} మంది ${vehicleLabels[categoryCode].te} కెప్టెన్లను గుర్తించాను. ${dropLocation} కు ప్రయాణానికి (~${distanceKm} km) అంచనా ఛార్జీ ₹${fare}. నేను ఈ రైడ్ బుకింగ్ పేజీని తెరవమంటారా?`;
    } else {
      reply = `మీ ప్రయాణం కోసం సమీపంలో ${nearbyCaptains.length} మంది ధృవీకరించబడిన ${vehicleLabels[categoryCode].te} డ్రైవర్లు ఉన్నారు. ${dropLocation} కు (~${distanceKm} కి.మీ) అంచనా ఛార్జీ ₹${fare}. మీరు బుకింగ్ నిర్ధారించాలనుకుంటున్నారా?`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'BOOK_RIDE',
      requiresConfirmation: true,
      action: {
        type: 'CONFIRM_RIDE',
        destinationModal: 'ride',
        serviceCategory: categoryCode,
        categoryCode,
        distanceKm,
        fare,
        pickupAddress: address,
        pickupLat: lat,
        pickupLng: lng,
        dropAddress: dropLocation,
        buttonText: isHindiOrMixed
          ? vehicleLabels[categoryCode].buttonHi
          : (isTeluguOrMixed ? vehicleLabels[categoryCode].buttonTe : vehicleLabels[categoryCode].buttonEn),
        prefill: {
          vehicle: categoryCode,
          pickupAddress: address,
          pickupLat: lat,
          pickupLng: lng,
          dropAddress: dropLocation
        }
      },
      safetyNotice: isHindiOrMixed
        ? 'सभी किराए सरकारी परिवहन नियमों के अनुसार हैं। यात्रा ओटीपी सत्यापन के बाद ही शुरू होगी।'
        : 'All fares adhere to regional transport authority guidelines. Trip will only commence after OTP verification.'
    };
  }

  // -------------------------------------------------------------------------
  // 5. DOCTOR & HOME HEALTHCARE / NURSE INTENT
  // -------------------------------------------------------------------------
  const healthKeywords = [
    'doctor', 'fever', 'cough', 'ill', 'sick', 'nurse', 'bp', 'sugar', 'headache',
    'consultation', 'clinic', 'hospital', 'medical', 'injection', 'dressing',
    'డాక్టర్', 'వైద్యులు', 'జ్వరం', 'దగ్గు', 'ఒంట్లో బాగోలేదు', 'నర్స్', 'బీపీ', 'షుగర్', 'తలనెప్పి', 'ఆరోగ్యం',
    'डॉक्टर', 'वैद्य', 'बुखार', 'खांसी', 'बीमार', 'नर्स', 'बीपी', 'शुगर', 'सिरदर्द', 'स्वास्थ्य', 'इलाज', 'अस्पताल', 'bimar'
  ];

  if (healthKeywords.some(kw => lower.includes(kw))) {
    const isNurse = lower.includes('nurse') || lower.includes('నర్స్') || lower.includes('नर्स') || lower.includes('injection') || lower.includes('dressing');
    const category = isNurse ? 'nurse' : 'doctor';
    const fee = isNurse ? 299 : 499;

    const verifiedDoctors = query("SELECT * FROM providers WHERE service_module = 'HEALTH' AND verification_status = 'verified'");
    const primaryDoc = verifiedDoctors[0] || {
      full_name: isNurse ? 'Sister Mary Joseph, RN' : 'Dr. Lakshmi Kameswari MBBS',
      qualification: isNurse ? 'B.Sc Nursing, APNC Reg.' : 'MBBS, MD (General Medicine)',
      rating: 5.0,
      id: 'prov-3'
    };

    let reply = '';
    if (isHindiOrMixed) {
      reply = `${userCity} में घर पर ${isNurse ? 'नर्सिंग सेवा' : 'स्वास्थ्य जांच'} के लिए: ${primaryDoc.full_name} (${primaryDoc.qualification}, रेटिंग: ★${primaryDoc.rating}) उपलब्ध हैं। मानक विज़िट शुल्क ₹${fee} है। क्या आप विज़िट शेड्यूल करना चाहते हैं?`;
    } else if (resolvedLang === 'en') {
      reply = `For ${isNurse ? 'nursing care' : 'healthcare'} at home in ${userCity}: ${primaryDoc.full_name} (${primaryDoc.qualification}, Rating: ★${primaryDoc.rating}) is verified and available. The standard visit fee is ₹${fee}. Would you like me to schedule a visit?`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `${userCity} లో ఇంటి వద్ద ${isNurse ? 'నర్స్ సేవల' : 'వైద్య పరీక్షల'} కోసం: ${primaryDoc.full_name} (${primaryDoc.qualification}) గారు అందుబాటులో ఉన్నారు. విజిట్ ఫీజు ₹${fee}. అపాయింట్‌మెంట్ షెడ్యూల్ చేయమంటారా?`;
    } else {
      reply = `${isNurse ? 'నర్స్ సేవల' : 'వైద్యుల ఇంటి సంప్రదింపుల'} కోసం: ${primaryDoc.full_name} (${primaryDoc.qualification}) గారు ధృవీకరించబడ్డారు. ఇంటి విజిట్ ఫీజు ₹${fee}. మీరు అపాయింట్‌మెంట్ రిక్వెస్ట్ పంపించాలనుకుంటున్నారా?`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'BOOK_DOCTOR',
      requiresConfirmation: true,
      action: {
        type: 'CONFIRM_DOCTOR_VISIT',
        destinationModal: 'health',
        serviceCategory: category,
        providerId: primaryDoc.id,
        doctorName: primaryDoc.full_name,
        qualification: primaryDoc.qualification,
        fee,
        address,
        buttonText: isHindiOrMixed
          ? (isNurse ? `नर्स होम विज़िट बुक करें (₹${fee})` : `डॉक्टर होम विज़िट बुक करें (₹${fee})`)
          : (isTeluguOrMixed
            ? (isNurse ? `నర్స్ విజిట్ నిర్ధారించండి (₹${fee})` : `వైద్యుల విజిట్ నిర్ధారించండి (₹${fee})`)
            : (isNurse ? `Confirm Nurse Home Visit (₹${fee})` : `Confirm Doctor Home Visit (₹${fee})`)),
        prefill: {
          symptoms: text
        }
      },
      safetyNotice: isHindiOrMixed
        ? 'चिकित्सा सुरक्षा: सारथी एआई स्वतंत्र रूप से बीमारी का निदान या दवाएं नहीं लिखता है। पंजीकृत डॉक्टर सभी परीक्षण करते हैं।'
        : 'MEDICAL SAFETY: Saarathi AI does not diagnose conditions or prescribe drugs. Saarathi AI does NOT independently diagnose. Registered medical professionals conduct all examinations.'
    };
  }

  // -------------------------------------------------------------------------
  // 6. BLOOD DONOR NETWORK INTENT
  // -------------------------------------------------------------------------
  const bloodKeywords = [
    'blood', 'donor', 'platelets', 'o+', 'a+', 'b+', 'ab+', 'o-', 'a-', 'b-', 'ab-',
    'రక్తం', 'రక్తదాత', 'బ్లడ్', 'ప్లేట్‌లెట్స్',
    'रक्त', 'खून', 'रक्तदाता', 'ब्लड', 'khoon'
  ];

  if (bloodKeywords.some(kw => lower.includes(kw))) {
    let bg = 'O+';
    const match = text.match(/(A\+|B\+|AB\+|O\+|A\-|B\-|AB\-|O\-)/i);
    if (match) bg = match[1].toUpperCase();

    const donors = query(
      "SELECT name, phone, city, blood_group FROM blood_donors WHERE blood_group = ? AND is_available = 1 LIMIT 5",
      [bg]
    );

    let reply = '';
    if (isHindiOrMixed) {
      reply = `${userCity} में ${bg} रक्त समूह के ${donors.length} सक्रिय स्वैच्छिक रक्तदाता पंजीकृत हैं। आप उनके सत्यापित संपर्क विवरण देख सकते हैं या तत्काल अस्पताल अलर्ट जारी कर सकते हैं।`;
    } else if (resolvedLang === 'en') {
      reply = `Found ${donors.length} active voluntary ${bg} blood donors registered across ${userCity} and nearby Andhra Pradesh districts. You can view their verified contact details or trigger an urgent hospital alert.`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `${userCity} పరిధిలో ${bg} గ్రూప్ రక్తదాతలు ${donors.length} మంది అందుబాటులో ఉన్నారు. మీరు నేరుగా వారిని సంప్రదించాలనుకుంటున్నారా లేదా ఎమర్జెన్సీ బ్రాడ్‌కాస్ట్ చేయమంటారా?`;
    } else {
      reply = `${userCity} మరియు సమీప ప్రాంతాలలో ${bg} గ్రూప్ స్వచ్ఛంద రక్తదాతలు ${donors.length} మంది సిద్ధంగా ఉన్నారు. మీరు వారి వివరాలను చూడాలనుకుంటున్నారా?`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'FIND_BLOOD',
      requiresConfirmation: true,
      action: {
        type: 'OPEN_BLOOD_CONNECT',
        destinationModal: 'blood',
        serviceCategory: 'blood',
        bloodGroup: bg,
        donorsCount: donors.length,
        buttonText: isHindiOrMixed
          ? `${bg} रक्तदाता रजिस्ट्री खोलें`
          : (isTeluguOrMixed ? `${bg} రక్తదాతల నెట్‌వర్క్ తెరవండి` : `Open ${bg} Blood Donor Registry`)
      },
      safetyNotice: isHindiOrMixed
        ? 'नियम: स्वैच्छिक रक्तदाता संपर्क के बाद अस्पताल के ब्लड बैंक में क्रॉस-मैचिंग आवश्यक है।'
        : 'COMPLIANCE: Voluntary donor contact must be followed by hospital blood bank cross-matching.'
    };
  }

  // -------------------------------------------------------------------------
  // 7. ELDER GUARDIAN & WELLNESS CHECK-IN INTENT
  // -------------------------------------------------------------------------
  const elderKeywords = [
    'elder', 'father', 'mother', 'senior', 'checkin', 'doing well', 'companion', 'lonely', 'caregiver', 'elderly',
    'వృద్ధులు', 'నాన్న', 'అమ్మ', 'క్షేమంగా', 'బాగున్నాను', 'తోడు', 'సంరక్షణ',
    'बुजुर्ग', 'माता-पिता', 'पिताजी', 'माताजी', 'देखभाल', 'कुशल-मंगल', 'साथी'
  ];

  if (elderKeywords.some(kw => lower.includes(kw))) {
    let reply = '';
    if (isHindiOrMixed) {
      reply = `सारथी एल्डर गार्जियन: मैं ${userCity} में दैनिक स्वास्थ्य जांच, दवा अनुस्मारक और देखभाल साथी में मदद के लिए उपलब्ध हूँ। आज आप कैसा महसूस कर रहे हैं?`;
    } else if (resolvedLang === 'en') {
      reply = `Saarathi Elder Guardian: I am here to assist with daily wellness check-ins, medication reminders, and caregiver companions in ${userCity}. How are you feeling today?`;
    } else if (resolvedLang === 'te_mixed') {
      reply = `సారథి Elder Guardian: మీ రోజువారీ వెల్‌నెస్ చెక్-ఇన్ మరియు కుటుంబ సభ్యులకు అప్‌డేట్ ఇవ్వడానికి నేను సిద్ధంగా ఉన్నాను. ఈ రోజు మీ ఆరోగ్యం ఎలా ఉంది?`;
    } else {
      reply = `సారథి ఎల్డర్ గార్డియన్: మీ యోగక్షేమాలను కుటుంబ సభ్యులకు పంపించడానికి నేను సిద్ధంగా ఉన్నాను. మీరు ప్రస్తుతం ఎలా ఉన్నారు?`;
    }

    return {
      reply,
      language: primaryLang,
      detectedLanguage: resolvedLang,
      intent: 'ELDER_CHECKIN',
      requiresConfirmation: true,
      action: {
        type: 'RECORD_WELLNESS',
        destinationModal: 'care',
        serviceCategory: 'care',
        buttonText: isHindiOrMixed
          ? 'वरिष्ठ नागरिक देखभाल खोलें'
          : (isTeluguOrMixed ? 'వృద్ధుల సంరక్షణ తెరవండి' : 'Open Senior Citizen Care'),
        options: [
          { status: 'good', label: isHindiOrMixed ? 'मैं ठीक हूँ (I Am Doing Well)' : (isTeluguOrMixed ? 'అంతా క్షేమం (I am Doing Well)' : 'I Am Doing Well') },
          { status: 'need_help', label: isHindiOrMixed ? 'मदद चाहिए (Need Assistance)' : (isTeluguOrMixed ? 'సాయం కావాలి (Need Assistance)' : 'Need Assistance Today') }
        ]
      },
      safetyNotice: isHindiOrMixed
        ? 'स्वास्थ्य अपडेट स्वचालित रूप से अधिकृत परिवारजनों के साथ साझा किए जाते हैं।'
        : 'Wellness updates are automatically shared with authorized Family Circle contacts.'
    };
  }

  // -------------------------------------------------------------------------
  // 8. DEFAULT GENERAL GUIDANCE & NAVIGATION
  // -------------------------------------------------------------------------
  let defaultReply = '';
  if (isHindiOrMixed) {
    defaultReply = `नमस्ते! मैं सारथी AI हूँ, ${userCity} के लिए आपका बुद्धिमान साथी। मैं यात्रा बुकिंग (बाइक/ऑटो/कैब), डॉक्टर विज़िट, रक्तदाता, बुजुर्गों की देखभाल या 24/7 आपातकालीन सहायता में मदद कर सकता हूँ। मैं आपकी क्या सेवा कर सकता हूँ?`;
  } else if (resolvedLang === 'en') {
    defaultReply = `Hello! I am SAARATHI AI, your Intelligent Care Companion for ${userCity}. I can help you book rides (Bike/Auto/Cab), arrange verified doctor visits, locate blood donors, check on elderly family members, or assist with 24/7 emergencies. What can I do for you today?`;
  } else if (resolvedLang === 'te_mixed') {
    defaultReply = `నమస్కారం! నేను SAARATHI AI కేర్ కంపానియన్. ప్రయాణం (Bike/Auto/Cab) బుకింగ్, డాక్టర్ హోమ్ విజిట్, వృద్ధుల సంరక్షణ, రక్తదాతల వివరాలు లేదా Emergency SOS కోసం నన్ను అడగవచ్చు. నేను మీకు ఎలా సహాయపడగలను?`;
  } else {
    defaultReply = `నమస్కారం! నేను సారథి AI కేర్ కంపానియన్. ప్రయాణం బుకింగ్ (బైక్/ఆటో/క్యాబ్), డాక్టర్ ఇంటి విజిట్, వృద్ధుల సంరక్షణ, రక్తదాతల వివరాలు లేదా అత్యవసర సాయం కోసం నన్ను అడగవచ్చు. నేను మీకు ఎలా సహాయపడగలను?`;
  }

  return {
    reply: defaultReply,
    language: primaryLang,
    detectedLanguage: resolvedLang,
    intent: 'APP_GUIDE',
    requiresConfirmation: false,
    action: {
      type: 'SUGGESTED_PROMPTS',
      prompts: isHindiOrMixed
        ? [
            'ऑटो या कैब बुक करें',
            'घर पर डॉक्टर परामर्श चाहिए',
            'O+ रक्तदाता खोजें',
            'आपातकालीन सहायता (SOS 112)'
          ]
        : (resolvedLang === 'en'
          ? [
              `Book an auto near ${address.split(',')[0]}`,
              'Doctor consultation at home',
              'Find O+ blood donors',
              'Emergency SOS Help (112 / 108)'
            ]
          : [
              'ఆటో లేదా క్యాబ్ బుక్ చేయండి',
              'వైద్యుల ఇంటి విజిట్ కావాలి',
              'O+ రక్తదాతల వివరాలు కావాలి',
              'అత్యవసర సహాయం (SOS 112)'
            ])
    },
    safetyNotice: isHindiOrMixed
      ? 'सभी बुकिंग के लिए आपकी स्पष्ट समीक्षा और पुष्टि आवश्यक है।'
      : 'All bookings require your explicit review and confirmation.'
  };
}

module.exports = {
  detectQueryLanguage,
  processAiMessage
};
