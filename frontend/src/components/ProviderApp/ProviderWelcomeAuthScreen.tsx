import React, { useState } from 'react';
import {
  Bike,
  Car,
  Stethoscope,
  HeartPulse,
  HandHeart,
  Siren,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  Phone,
  Lock,
  User,
  MapPin,
  CreditCard,
  FileText,
  Loader2,
  RefreshCw,
  Clock,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  Building2,
  Truck,
  Activity
} from 'lucide-react';
import { Language } from '../../types';

interface ProviderWelcomeAuthScreenProps {
  language: Language;
  onToggleLanguage: () => void;
  onLoginSuccess: (providerData: any, token: string) => void;
  onSwitchRole: (role: 'customer' | 'provider' | 'admin') => void;
}

export const ProviderWelcomeAuthScreen: React.FC<ProviderWelcomeAuthScreenProps> = ({
  language,
  onToggleLanguage,
  onLoginSuccess,
  onSwitchRole
}) => {
  const isTe = language === 'te';

  // Mode: 'login' | 'register'
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginMethod, setLoginMethod] = useState<'otp' | 'password'>('password');

  // Login form state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Registration form state
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCategory, setRegCategory] = useState('bike');
  const [regVehicleType, setRegVehicleType] = useState('Hero Splendor Plus');
  const [regVehicleNumber, setRegVehicleNumber] = useState('');
  const [regQualification, setRegQualification] = useState('');
  const [regRegNumber, setRegRegNumber] = useState('');
  const [regCity, setRegCity] = useState('Visakhapatnam');
  const [regDistrict, setRegDistrict] = useState('Visakhapatnam');
  const [regBankInfo, setRegBankInfo] = useState('');
  const [regDocType, setRegDocType] = useState('driving_licence');
  const [regDocNumber, setRegDocNumber] = useState('');

  // Status & feedback
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingApprovalScreen, setPendingApprovalScreen] = useState<any | null>(null);

  // 11 Provider Categories with Icons & Descriptions
  const providerCategories = [
    { code: 'bike', icon: Bike, nameEn: 'Bike Taxi Captain', nameTe: 'బైక్ టాక్సీ కెప్టెన్', module: 'MOVE', reqVehicle: true },
    { code: 'auto', icon: Car, nameEn: 'Auto Rickshaw Captain', nameTe: 'ఆటో రిక్షా డ్రైవర్', module: 'MOVE', reqVehicle: true },
    { code: 'cab', icon: Car, nameEn: 'Comfort Cab Driver', nameTe: 'క్యాబ్ డ్రైవర్', module: 'MOVE', reqVehicle: true },
    { code: 'ambulance', icon: Siren, nameEn: 'Ambulance Operator', nameTe: 'అంబులెన్స్ ఆపరేటర్', module: 'MOVE', reqVehicle: true },
    { code: 'doctor_visit', icon: Stethoscope, nameEn: 'Doctor (Home Visits)', nameTe: 'డాక్టర్ హోమ్ విజిట్', module: 'HEALTH', reqVehicle: false },
    { code: 'nurse_visit', icon: HeartPulse, nameEn: 'Registered Nurse', nameTe: 'రిజిస్టర్డ్ నర్స్', module: 'HEALTH', reqVehicle: false },
    { code: 'physio', icon: Activity, nameEn: 'Physiotherapist', nameTe: 'ఫిజియోథెరపిస్ట్', module: 'HEALTH', reqVehicle: false },
    { code: 'elderly_care', icon: HandHeart, nameEn: 'Elderly Care Companion', nameTe: 'వృద్ధుల సంరక్షకులు', module: 'CARE', reqVehicle: false },
    { code: 'volunteer_help', icon: HandHeart, nameEn: 'First Aid Volunteer / Helper', nameTe: 'ఫస్ట్ ఎయిడ్ వాలంటీర్', module: 'HELP', reqVehicle: false },
    { code: 'medicine_delivery', icon: Truck, nameEn: 'Medicine Delivery Partner', nameTe: 'మందుల డెలివరీ పార్టనర్', module: 'MED', reqVehicle: true },
    { code: 'blood_connect', icon: HeartPulse, nameEn: 'Blood Connect Volunteer', nameTe: 'రక్తదాతల సమన్వయకర్త', module: 'BLOOD', reqVehicle: false }
  ];

  const handleSendOtp = async () => {
    if (!loginPhone || loginPhone.length < 10) {
      setErrorMessage(isTe ? 'దయచేసి సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి' : 'Please enter a valid 10-digit mobile number');
      return;
    }

    try {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: loginPhone })
      });
      const data = await res.json();
      if (res.ok) {
        setOtpSent(true);
        setLoginOtp('');
        setSuccessMessage(isTe ? 'OTP మీ మొబైల్ నంబర్‌కు పంపబడింది' : 'OTP sent to your registered mobile number');
        setOtpCountdown(30);
        const timer = setInterval(() => {
          setOtpCountdown(c => {
            if (c <= 1) {
              clearInterval(timer);
              return 0;
            }
            return c - 1;
          });
        }, 1000);
      } else {
        setErrorMessage(data.error || 'Failed to send OTP');
      }
    } catch (e: any) {
      setErrorMessage('Network error while requesting OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginPhone || loginPhone.length < 10) {
      setErrorMessage(isTe ? 'దయచేసి 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి' : 'Please provide a valid 10-digit mobile number');
      return;
    }

    try {
      setIsLoading(true);
      const payload: any = { phone: loginPhone };
      if (loginMethod === 'otp') {
        if (!loginOtp) {
          setErrorMessage(isTe ? 'దయచేసి OTP నమోదు చేయండి' : 'Please enter the OTP');
          setIsLoading(false);
          return;
        }
        payload.otp = loginOtp;
      } else {
        payload.password = loginPassword || 'password123';
      }

      const res = await fetch('/api/provider/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.token) {
        localStorage.setItem('saarathi_provider_token', data.token);
        onLoginSuccess(data.provider, data.token);
      } else {
        setErrorMessage(data.error || 'Login failed. Please check your credentials.');
      }
    } catch (e: any) {
      setErrorMessage('Network error during provider login.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!regFullName.trim()) {
      setErrorMessage(isTe ? 'దయచేసి మీ పూర్తి పేరు నమోదు చేయండి' : 'Please enter your full name');
      return;
    }
    if (!regPhone || regPhone.length < 10) {
      setErrorMessage(isTe ? 'దయచేసి 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి' : 'Please provide a valid 10-digit phone number');
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch('/api/provider/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: regFullName,
          phone: regPhone,
          email: regEmail,
          categoryCode: regCategory,
          vehicleType: regVehicleType,
          vehicleNumber: regVehicleNumber,
          qualification: regQualification,
          registrationNumber: regRegNumber,
          city: regCity,
          district: regDistrict,
          bankAccountInfo: regBankInfo,
          docType: regDocType,
          docNumber: regDocNumber
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.token) {
          localStorage.setItem('saarathi_provider_token', data.token);
        }
        setPendingApprovalScreen({
          providerId: data.providerId,
          name: regFullName,
          category: regCategory,
          city: regCity,
          verificationStatus: 'pending'
        });
      } else {
        setErrorMessage(data.error || 'Registration failed');
      }
    } catch (e: any) {
      setErrorMessage('Network error during provider registration.');
    } finally {
      setIsLoading(false);
    }
  };

  // Pending Approval Screen
  if (pendingApprovalScreen) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col justify-center items-center p-6">
        <div className="max-w-md w-full bg-slate-800 rounded-3xl p-8 border border-amber-500/30 shadow-2xl text-center space-y-6">
          <div className="w-20 h-20 bg-amber-500/10 border-2 border-amber-500 rounded-3xl mx-auto flex items-center justify-center text-amber-400">
            <Clock className="w-10 h-10 animate-pulse" />
          </div>

          <div className="space-y-2">
            <span className="px-3 py-1 bg-amber-500/20 text-amber-300 rounded-full text-xs font-bold uppercase tracking-wider">
              {isTe ? 'ధృవీకరణ పెండింగ్‌లో ఉంది' : 'Verification In Progress'}
            </span>
            <h2 className="text-2xl font-black">
              {isTe ? 'రిజిస్ట్రేషన్ విజయవంతంగా సమర్పించబడింది' : 'Registration Submitted Successfully'}
            </h2>
            <p className="text-sm text-slate-300">
              {isTe
                ? `నమస్కారం ${pendingApprovalScreen.name}, మీ సర్వీస్ పార్టనర్ దరఖాస్తు సారథి అడ్మిన్ టీమ్ పరిశీలనలో ఉంది.`
                : `Dear ${pendingApprovalScreen.name}, your partner application is under administrative review.`}
            </p>
          </div>

          <div className="bg-slate-900/60 rounded-2xl p-4 text-left space-y-2 border border-slate-700 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">{isTe ? 'పార్టనర్ ID' : 'Partner ID'}:</span>
              <span className="font-mono font-bold text-amber-400">{pendingApprovalScreen.providerId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isTe ? 'కేటగిరీ' : 'Category'}:</span>
              <span className="font-semibold">{pendingApprovalScreen.category}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isTe ? 'ప్రాంతం' : 'Service City'}:</span>
              <span className="font-semibold">{pendingApprovalScreen.city}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isTe ? 'హోదా' : 'Status'}:</span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                {isTe ? 'పెండింగ్ (Pending)' : 'Pending Admin Verification'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-teal-900/20 border border-teal-500/30 rounded-2xl text-xs text-teal-200 text-left">
            <p className="font-semibold mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              {isTe ? 'తదుపరి దశలు:' : 'What happens next?'}
            </p>
            <p className="text-[11px] leading-relaxed text-teal-300/80">
              {isTe
                ? 'మీ డ్రైవింగ్ లైసెన్స్ / మెడికల్ కౌన్సిల్ డాక్యుమెంట్లు ధృవీకరించిన తర్వాత మీకు SMS ద్వారా సమాచారం అందుతుంది. ఆ తర్వాత మీరు ఆన్‌లైన్‌కి వెళ్లి సేవలను ప్రారంభించవచ్చు.'
                : 'Our administrative compliance team will verify your submitted documents and credentials. You will receive an SMS confirmation once approved to clock ONLINE and receive customer requests.'}
            </p>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => {
                setPendingApprovalScreen(null);
                setAuthMode('login');
              }}
              className="w-full py-3 bg-[#087F72] hover:bg-[#066358] text-white font-bold rounded-xl transition-all shadow-lg"
            >
              {isTe ? 'లాగిన్ పేజీకి వెళ్లండి' : 'Go to Partner Login'}
            </button>
            <button
              onClick={() => onSwitchRole('customer')}
              className="w-full py-2.5 text-xs text-slate-400 hover:text-white"
            >
              {isTe ? 'కస్టమర్ పోర్టల్‌కు వెళ్లండి' : 'Switch to Customer View'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between py-6 px-4 sm:px-6">
      {/* Top Bar with Language and Switch Back */}
      <div className="max-w-xl mx-auto w-full flex items-center justify-between py-2">
        <button
          onClick={() => onSwitchRole('customer')}
          className="text-xs font-semibold text-slate-400 hover:text-teal-400 transition-colors flex items-center gap-1.5"
        >
          <ChevronRight className="w-4 h-4 rotate-180" />
          <span>{isTe ? 'కస్టమర్ పోర్టల్' : 'Customer View'}</span>
        </button>

        <button
          onClick={onToggleLanguage}
          className="px-3 py-1 rounded-full border border-slate-700 bg-slate-800 text-xs font-bold text-teal-400 hover:bg-slate-700 transition-all"
        >
          {isTe ? 'English' : 'తెలుగు'}
        </button>
      </div>

      {/* Main Container */}
      <div className="max-w-xl mx-auto w-full bg-slate-800/90 backdrop-blur-xl border border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 my-auto">
        {/* Header Branding */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>SAARATHI PROVIDER PARTNER</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-white">
            {isTe ? 'మీ సేవ. మీ ఉపాధి.' : 'Your Service. Your Opportunity.'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            {isTe
              ? 'ఆంధ్రప్రదేశ్ ప్రజలకు మొబిలిటీ, హెల్త్‌కేర్ మరియు అత్యవసర సేవలను అందించండి.'
              : 'Empowering captains, doctors, healthcare workers & emergency volunteers across Andhra Pradesh.'}
          </p>
        </div>

        {/* Tab Switcher: Login vs Register */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-900 rounded-2xl border border-slate-700 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setErrorMessage(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              authMode === 'login'
                ? 'bg-[#087F72] text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isTe ? 'పార్టనర్ లాగిన్ (Login)' : '1. Existing Partner – Login'}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setErrorMessage(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              authMode === 'register'
                ? 'bg-[#087F72] text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isTe ? 'కొత్త రిజిస్ట్రేషన్ (Register)' : '2. New Partner – Register'}
          </button>
        </div>

        {/* Feedback messages */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* ----------------- 1. LOGIN MODE ----------------- */}
        {authMode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {/* Mobile Number Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-teal-400" />
                <span>{isTe ? 'రిజిస్టర్డ్ మొబైల్ నంబర్' : 'Registered Mobile Number'}</span>
              </label>
              <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl px-3 focus-within:border-teal-400 transition-all">
                <span className="text-xs font-bold text-slate-400 pr-2 border-r border-slate-700">+91</span>
                <input
                  type="tel"
                  maxLength={10}
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile number"
                  className="w-full bg-transparent px-3 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none font-mono"
                  required
                />
              </div>
            </div>

            {/* Login Method: Password vs OTP */}
            <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="loginMethod"
                  checked={loginMethod === 'password'}
                  onChange={() => setLoginMethod('password')}
                  className="text-teal-500 focus:ring-teal-400"
                />
                <span className={loginMethod === 'password' ? 'text-teal-300 font-bold' : ''}>
                  {isTe ? 'పాస్‌వర్డ్ ద్వారా లాగిన్' : 'Password Login'}
                </span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="loginMethod"
                  checked={loginMethod === 'otp'}
                  onChange={() => setLoginMethod('otp')}
                  className="text-teal-500 focus:ring-teal-400"
                />
                <span className={loginMethod === 'otp' ? 'text-teal-300 font-bold' : ''}>
                  {isTe ? 'OTP ద్వారా లాగిన్' : 'Mobile OTP Login'}
                </span>
              </label>
            </div>

            {loginMethod === 'password' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-teal-400" />
                  <span>{isTe ? 'పాస్‌వర్డ్' : 'Partner Password'}</span>
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-teal-400"
                  required
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={loginOtp}
                    onChange={(e) => setLoginOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-teal-400 font-mono tracking-widest text-center"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={isLoading || otpCountdown > 0}
                    className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all whitespace-nowrap"
                  >
                    {otpCountdown > 0 ? `Resend (${otpCountdown}s)` : (otpSent ? 'Resend OTP' : 'Send OTP')}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-[#087F72] hover:bg-[#066358] text-white font-bold rounded-xl transition-all shadow-lg shadow-teal-900/40 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isTe ? 'ధృవీకరిస్తోంది...' : 'Authenticating Partner...'}</span>
                </>
              ) : (
                <>
                  <span>{isTe ? 'పార్టనర్ డాష్‌బోర్డ్‌లోకి ప్రవేశించండి' : 'Enter Provider Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ----------------- 2. REGISTRATION MODE ----------------- */}
        {authMode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4 max-h-[560px] overflow-y-auto pr-1">
            <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-2xl text-xs text-teal-300 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-400" />
                {isTe ? 'అధికారిక సర్వీస్ పార్టనర్ రిజిస్ట్రేషన్' : 'Official Partner Enrollment'}
              </p>
              <p className="text-[11px] text-slate-300">
                {isTe
                  ? 'కొత్త రిజిస్ట్రేషన్లు సమర్పించిన తర్వాత పెండింగ్ స్టేటస్‌లో ఉంటాయి. అడ్మిన్ టీమ్ వెరిఫికేషన్ పూర్తయ్యాక ఆన్‌లైన్ వెళ్లవచ్చు.'
                  : 'All new partner accounts strictly start in PENDING status. Admin verification of credentials is required before going online.'}
              </p>
            </div>

            {/* Full Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'పూర్తి పేరు (Full Name)' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="e.g. Ramesh Varma"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'మొబైల్ నంబర్ (Phone)' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9848012345"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400 font-mono"
                  required
                />
              </div>
            </div>

            {/* Provider Category Selection (11 Categories) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {isTe ? 'సేవ విభాగం (Select Service Category) *' : 'Service Category *'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1 bg-slate-900/60 rounded-xl border border-slate-700">
                {providerCategories.map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setRegCategory(c.code)}
                      className={`p-2 rounded-lg text-left text-xs border flex items-center gap-2 transition-all ${
                        regCategory === c.code
                          ? 'bg-teal-900/50 border-teal-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-teal-400 flex-shrink-0" />
                      <div className="truncate">
                        <span className="font-semibold block truncate">{isTe ? c.nameTe : c.nameEn}</span>
                        <span className="text-[10px] text-slate-500 uppercase">{c.module}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Vehicle Details (Conditional for Transport/Ambulance/Delivery) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'వాహనం రకం (Vehicle Model)' : 'Vehicle Type / Model'}
                </label>
                <input
                  type="text"
                  value={regVehicleType}
                  onChange={(e) => setRegVehicleType(e.target.value)}
                  placeholder="e.g. Hero Splendor, Bajaj Auto"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'వాహనం నంబర్ (Registration No)' : 'Vehicle Plate Number'}
                </label>
                <input
                  type="text"
                  value={regVehicleNumber}
                  onChange={(e) => setRegVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. AP 31 BJ 9988"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400 font-mono uppercase"
                />
              </div>
            </div>

            {/* Professional Qualification / Licence */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'విద్యార్హత / లైసెన్స్ రకం' : 'Qualification / Licence'}
                </label>
                <input
                  type="text"
                  value={regQualification}
                  onChange={(e) => setRegQualification(e.target.value)}
                  placeholder="e.g. Commercial DL, MBBS, B.Sc Nursing"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'లైసెన్స్ / కౌన్సిల్ రిజిస్ట్రేషన్ సంఖ్య' : 'Licence / Council Number'}
                </label>
                <input
                  type="text"
                  value={regRegNumber}
                  onChange={(e) => setRegRegNumber(e.target.value)}
                  placeholder="e.g. AP31 202400921"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400 font-mono"
                />
              </div>
            </div>

            {/* Andhra Pradesh District Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'జిల్లా (Andhra Pradesh District)' : 'District in Andhra Pradesh'}
                </label>
                <select
                  value={regDistrict}
                  onChange={(e) => {
                    setRegDistrict(e.target.value);
                    setRegCity(e.target.value);
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400"
                >
                  <option value="Visakhapatnam">Visakhapatnam (విశాఖపట్నం)</option>
                  <option value="NTR / Vijayawada">NTR / Vijayawada (విజయవాడ)</option>
                  <option value="Guntur">Guntur (గుంటూరు)</option>
                  <option value="East Godavari">East Godavari / Rajamahendravaram</option>
                  <option value="Kakinada">Kakinada (కాకినాడ)</option>
                  <option value="West Godavari">West Godavari / Bhimavaram</option>
                  <option value="Krishna">Krishna / Machilipatnam</option>
                  <option value="Tirupati">Tirupati (తిరుపతి)</option>
                  <option value="Kurnool">Kurnool (కర్నూలు)</option>
                  <option value="Anantapur">Anantapur (అనంతపురం)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'సర్వీస్ ప్రదేశం / పట్టణం' : 'Service City / Hub'}
                </label>
                <input
                  type="text"
                  value={regCity}
                  onChange={(e) => setRegCity(e.target.value)}
                  placeholder="e.g. MVP Colony, Visakhapatnam"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            {/* Bank Info & Document */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'బ్యాంక్ ఖాతా / UPI ID (చెల్లింపుల కొరకు)' : 'Bank Account or UPI ID'}
                </label>
                <input
                  type="text"
                  value={regBankInfo}
                  onChange={(e) => setRegBankInfo(e.target.value)}
                  placeholder="partner@upi or A/C Number"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  {isTe ? 'డాక్యుమెంట్ రకం' : 'Document Proof Type'}
                </label>
                <select
                  value={regDocType}
                  onChange={(e) => setRegDocType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-teal-400"
                >
                  <option value="driving_licence">Driving Licence (DL)</option>
                  <option value="vehicle_rc">Vehicle RC Certificate</option>
                  <option value="medical_council_reg">Medical / Nursing Council Certificate</option>
                  <option value="first_aid_cert">Red Cross / First Aid Certificate</option>
                  <option value="aadhar_id">Aadhaar / National ID</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-[#087F72] hover:bg-[#066358] text-white font-bold rounded-xl transition-all shadow-lg shadow-teal-900/40 flex items-center justify-center gap-2 mt-4"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isTe ? 'సమర్పిస్తోంది...' : 'Submitting Partner Application...'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isTe ? 'దరఖాస్తును సమర్పించండి (Submit for Verification)' : 'Register & Submit for Verification'}</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Footer Info */}
      <div className="max-w-xl mx-auto w-full text-center text-[11px] text-slate-300 py-3">
        SAARATHI Provider Network • Government of Andhra Pradesh Mobility & Emergency Alliance
      </div>
    </div>
  );
};

