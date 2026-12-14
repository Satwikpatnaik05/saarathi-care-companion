import React, { useState } from 'react';
import {
  ShieldCheck,
  User,
  Phone,
  Lock,
  ArrowRight,
  Globe,
  KeyRound,
  AlertCircle,
  CheckCircle,
  Eye,
  EyeOff,
  Loader2,
  HeartHandshake,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { Language, User as UserType } from '../../types';

interface WelcomeAuthScreenProps {
  language: Language;
  onToggleLanguage: () => void;
  onLoginSuccess: (user: UserType, token: string, extraData?: any) => void;
  onSwitchRole: (role: 'provider' | 'admin') => void;
}

export const WelcomeAuthScreen: React.FC<WelcomeAuthScreenProps> = ({
  language,
  onToggleLanguage,
  onLoginSuccess,
  onSwitchRole
}) => {
  // Navigation: 'welcome' | 'register' | 'login'
  const [authView, setAuthView] = useState<'welcome' | 'register' | 'login'>('welcome');

  // Login Form State
  const [loginPhone, setLoginPhone] = useState('9849012345');
  const [loginMethod, setLoginMethod] = useState<'otp' | 'password'>('otp');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Registration Form State
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regLang, setRegLang] = useState<Language>(language);
  const [regCity, setRegCity] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regEmergencyName, setRegEmergencyName] = useState('');
  const [regEmergencyPhone, setRegEmergencyPhone] = useState('');
  const [regEmergencyRel, setRegEmergencyRel] = useState('Family');
  const [regTerms, setRegTerms] = useState(false);

  // Registration OTP step
  const [regOtpStep, setRegOtpStep] = useState(false);
  const [regOtp, setRegOtp] = useState('');

  // UI / Feedback State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // 1. Send Login OTP
  const handleSendLoginOtp = async () => {
    if (!loginPhone || loginPhone.replace(/[^0-9]/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: loginPhone })
      });
      const data = await res.json();
      if (res.ok) {
        setLoginOtpSent(true);
        if (data.devOtp) setLoginOtp(data.devOtp);
        setSuccessMsg(
          data.isDemo
            ? 'Development Mode: Demo OTP auto-filled (123456).'
            : 'Verification OTP sent to mobile number.'
        );
      } else {
        setError(data.error || 'Failed to dispatch verification code');
      }
    } catch (e) {
      setLoginOtpSent(true);
      setLoginOtp('123456');
    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginPhone || loginPhone.replace(/[^0-9]/g, '').length < 10) {
      setError('Valid 10-digit mobile number is required');
      return;
    }
    if (loginMethod === 'otp' && !loginOtp) {
      setError('Please enter the 6-digit OTP code');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: loginPhone,
          otp: loginMethod === 'otp' ? loginOtp : undefined,
          password: loginMethod === 'password' ? loginPassword : undefined
        })
      });

      const data = await res.json();
      if (res.ok) {
        if (rememberMe) {
          localStorage.setItem('saarathi_token', data.token);
        }
        onLoginSuccess(data.user, data.token, data);
      } else {
        if (data.code === 'USER_NOT_FOUND') {
          setError('No account found with this mobile number. Please register as a New User.');
        } else {
          setError(data.error || 'Authentication failed. Please verify credentials.');
        }
      }
    } catch (err) {
      setError('Connection error. Please ensure backend server is reachable.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Initiate Registration (Dispatches OTP first)
  const handleInitiateRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      setError('Full Name is required');
      return;
    }
    if (!regPhone || regPhone.replace(/[^0-9]/g, '').length < 10) {
      setError('Valid 10-digit mobile number is required');
      return;
    }
    if (regPassword && regPassword !== regConfirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }
    if (!regTerms) {
      setError('You must accept the Terms of Service & Privacy Policy to register.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      // Step 1: Send verification OTP to new phone number
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: regPhone })
      });
      const data = await res.json();

      if (res.ok) {
        setRegOtpStep(true);
        if (data.devOtp) setRegOtp(data.devOtp);
        setSuccessMsg(
          data.isDemo
            ? 'Development Mode: Demo OTP generated (123456).'
            : `Verification OTP dispatched to +91 ${regPhone}.`
        );
      } else {
        setError(data.error || 'Failed to dispatch verification code');
      }
    } catch (err) {
      setRegOtpStep(true);
      setRegOtp('123456');
    } finally {
      setLoading(false);
    }
  };

  // 4. Verify OTP and Complete Registration
  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regOtp || regOtp.length < 6) {
      setError('Please enter the 6-digit verification OTP');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          phone: regPhone,
          email: regEmail.trim(),
          password: regPassword,
          preferred_language: regLang,
          city: regCity.trim() || 'Andhra Pradesh',
          district: regCity.trim() || 'Andhra Pradesh',
          address: regAddress.trim(),
          emergency_contact_name: regEmergencyName.trim(),
          emergency_contact_phone: regEmergencyPhone.trim(),
          emergency_contact_relationship: regEmergencyRel,
          terms_accepted: regTerms,
          otp: regOtp
        })
      });

      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('saarathi_token', data.token);
        onLoginSuccess(data.user, data.token, data);
      } else {
        if (data.code === 'USER_EXISTS') {
          setError('An account with this mobile number already exists! Please click "Existing User – Login".');
        } else {
          setError(data.error || 'Registration failed');
        }
      }
    } catch (err) {
      setError('Connection error while creating account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 selection:bg-[#087F72] selection:text-white">
      {/* Container Frame */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Top Brand Banner */}
        <div className="bg-gradient-to-br from-[#123B5D] via-[#0E3554] to-[#087F72] text-white p-6 text-center relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-teal-400/10 rounded-full blur-2xl pointer-events-none" />

          {/* Language Switcher Button */}
          <button
            onClick={onToggleLanguage}
            className="absolute top-4 right-4 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
            title="Toggle Language / భాష మార్చండి"
          >
            <Globe className="w-3.5 h-3.5 text-amber-300" />
            <span>{language === 'te' ? 'English' : 'తెలుగు'}</span>
          </button>

          {/* Official Emblem Logo */}
          <div className="w-16 h-16 mx-auto rounded-3xl bg-white text-[#123B5D] flex items-center justify-center font-black text-3xl shadow-xl border-2 border-amber-300/40 mb-3">
            స
          </div>

          <h1 className="text-2xl font-black text-white tracking-tight m-0">
            SAARATHI (సారథి)
          </h1>
          <p className="text-xs font-bold text-amber-300 mt-1 uppercase tracking-wider">
            Your Trusted Companion • Every Need. One Platform.
          </p>
          <p className="text-[11px] text-teal-200 mt-0.5 font-medium">
            {language === 'te'
              ? 'రవాణా, వైద్యులు, వృద్ధుల సంరక్షణ మరియు 24/7 అత్యవసర సాయం'
              : 'Mobility, Healthcare, Elderly Care & 24/7 Rapid Emergency Response'}
          </p>
        </div>

        {/* FEEDBACK & ALERTS */}
        {error && (
          <div className="mx-5 mt-4 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <span>{error}</span>
              {error.includes('already exists') && (
                <button
                  type="button"
                  onClick={() => { setAuthView('login'); setError(null); }}
                  className="block mt-1 font-bold text-[#087F72] hover:underline"
                >
                  Click here to Login directly →
                </button>
              )}
            </div>
          </div>
        )}

        {successMsg && (
          <div className="mx-5 mt-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* VIEW 1: FIRST WELCOME SCREEN (TWO PROMINENT OPTIONS) */}
        {/* ---------------------------------------------------- */}
        {authView === 'welcome' && (
          <div className="p-6 space-y-6">
            <div className="text-center space-y-1">
              <h2 className="text-base font-black text-slate-800">
                Welcome to SAARATHI
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Please select how you would like to proceed:
              </p>
            </div>

            <div className="space-y-3.5">
              {/* Option 1: NEW USER – CREATE ACCOUNT */}
              <button
                type="button"
                onClick={() => { setAuthView('register'); setError(null); setSuccessMsg(null); }}
                className="w-full p-4 rounded-2xl bg-gradient-to-r from-[#087F72] to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white font-black text-sm shadow-xl shadow-teal-900/20 active:scale-98 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-white/20 text-white group-hover:scale-110 transition-transform">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <span className="block font-black tracking-wide text-xs uppercase text-teal-200">First Time Here?</span>
                    <span className="block text-sm font-black">NEW USER – CREATE ACCOUNT</span>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Option 2: EXISTING USER – LOGIN */}
              <button
                type="button"
                onClick={() => { setAuthView('login'); setError(null); setSuccessMsg(null); }}
                className="w-full p-4 rounded-2xl bg-gradient-to-r from-[#123B5D] to-[#1E4E79] hover:from-[#0E3554] hover:to-[#123B5D] text-white font-black text-sm shadow-xl shadow-blue-950/20 active:scale-98 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-white/20 text-white group-hover:scale-110 transition-transform">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <span className="block font-black tracking-wide text-xs uppercase text-blue-200">Already a Member?</span>
                    <span className="block text-sm font-black">EXISTING USER – LOGIN</span>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>

            {/* Provider and Admin Portals Access */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-4 text-xs font-bold text-slate-500">
              <button
                type="button"
                onClick={() => onSwitchRole('provider')}
                className="hover:text-[#087F72] transition-colors"
              >
                Service Partner Portal →
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => onSwitchRole('admin')}
                className="hover:text-slate-900 transition-colors"
              >
                Admin Console →
              </button>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------- */}
        {/* VIEW 2: EXISTING USER LOGIN                          */}
        {/* ---------------------------------------------------- */}
        {authView === 'login' && (
          <form onSubmit={handleLoginSubmit} className="p-6 space-y-4 text-xs animate-in fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900 m-0">Member Login</h2>
                <p className="text-slate-500 text-[11px]">Enter your registered mobile number</p>
              </div>
              <button
                type="button"
                onClick={() => { setAuthView('welcome'); setError(null); }}
                className="text-xs font-bold text-[#087F72] hover:underline"
              >
                ← Back
              </button>
            </div>

            {/* Mobile Number Input */}
            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Registered Mobile Number (మొబైల్ నంబర్)
              </label>
              <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50 rounded-2xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white transition-all">
                <span className="font-bold text-slate-500 text-sm">+91</span>
                <input
                  type="tel"
                  placeholder="Enter 10-digit number (e.g. 9849012345)"
                  value={loginPhone}
                  onChange={e => setLoginPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  required
                  className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm"
                />
              </div>
            </div>

            {/* Method Toggle: OTP vs Password */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-600 font-medium">Authentication via:</span>
              <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setLoginMethod('otp')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    loginMethod === 'otp' ? 'bg-[#087F72] text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  OTP Code
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMethod('password')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    loginMethod === 'password' ? 'bg-[#123B5D] text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Password
                </button>
              </div>
            </div>

            {/* OTP Mode */}
            {loginMethod === 'otp' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-slate-700 font-bold">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={handleSendLoginOtp}
                    disabled={loading}
                    className="text-[#087F72] font-black hover:underline"
                  >
                    {loginOtpSent ? 'Resend Code' : 'Request OTP'}
                  </button>
                </div>
                <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50 rounded-2xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                  <KeyRound className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Enter 6-digit OTP (demo: 123456)"
                    value={loginOtp}
                    onChange={e => setLoginOtp(e.target.value.slice(0, 6))}
                    className="w-full bg-transparent outline-none font-mono font-black text-sm tracking-widest text-slate-900"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Password
                </label>
                <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50 rounded-2xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                  <Lock className="w-4 h-4 text-slate-400" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    placeholder="Enter password"
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    className="w-full bg-transparent outline-none text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(s => !s)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="rounded text-[#087F72] focus:ring-0"
                />
                <span className="text-slate-600 font-medium">Keep me logged in</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white font-black text-sm shadow-xl shadow-teal-900/20 hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>Verify & Enter SAARATHI</span>
            </button>

            <div className="text-center pt-2">
              <span className="text-slate-500">Need a new account? </span>
              <button
                type="button"
                onClick={() => { setAuthView('register'); setError(null); }}
                className="font-bold text-[#087F72] hover:underline"
              >
                Create Account
              </button>
            </div>
          </form>
        )}

        {/* ---------------------------------------------------- */}
        {/* VIEW 3: NEW USER REGISTRATION FORM                   */}
        {/* ---------------------------------------------------- */}
        {authView === 'register' && (
          <div className="p-6 space-y-4 text-xs animate-in fade-in max-h-[500px] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900 m-0">Create Citizen Account</h2>
                <p className="text-slate-500 text-[11px]">Join Andhra Pradesh's Trusted Care & Mobility Network</p>
              </div>
              <button
                type="button"
                onClick={() => { setAuthView('welcome'); setError(null); }}
                className="text-xs font-bold text-[#087F72] hover:underline"
              >
                ← Back
              </button>
            </div>

            {!regOtpStep ? (
              <form onSubmit={handleInitiateRegistration} className="space-y-3.5">
                {/* Full Name */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Full Name (పూర్తి పేరు) *
                  </label>
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                    <User className="w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="e.g. Anand Kumar / Ramesh Varma"
                      value={regName}
                      onChange={e => setRegName(e.target.value)}
                      required
                      className="w-full bg-transparent outline-none font-medium text-slate-900"
                    />
                  </div>
                </div>

                {/* Mobile Number */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Mobile Number (మొబైల్ నంబర్) *
                  </label>
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                    <span className="font-bold text-slate-500">+91</span>
                    <input
                      type="tel"
                      placeholder="Enter 10-digit number"
                      value={regPhone}
                      onChange={e => setRegPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                      required
                      className="w-full bg-transparent outline-none font-semibold text-slate-900"
                    />
                  </div>
                </div>

                {/* Email Address (Optional) */}
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="citizen@example.com"
                    value={regEmail}
                    onChange={e => setRegEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus:border-[#087F72] focus:bg-white outline-none"
                  />
                </div>

                {/* Password & Confirm Password */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Password</label>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      placeholder="Create password"
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus:border-[#087F72] focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Confirm Password</label>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      placeholder="Confirm password"
                      value={regConfirmPassword}
                      onChange={e => setRegConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus:border-[#087F72] focus:bg-white outline-none"
                    />
                  </div>
                </div>

                {/* Preferred Language & City */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Preferred Language</label>
                    <select
                      value={regLang}
                      onChange={e => setRegLang(e.target.value as 'te' | 'en')}
                      className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 font-bold text-slate-800 outline-none"
                    >
                      <option value="te">తెలుగు (Telugu)</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">City / Town</label>
                    <input
                      type="text"
                      placeholder="e.g. Rajamahendravaram"
                      value={regCity}
                      onChange={e => setRegCity(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 font-medium text-slate-800 outline-none"
                    />
                  </div>
                </div>

                {/* Emergency Contact */}
                <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-[#087F72]">
                    <HeartHandshake className="w-4 h-4" />
                    <span>Emergency Contact (అత్యవసర కాంటాక్ట్)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Contact Name (e.g. Spouse)"
                      value={regEmergencyName}
                      onChange={e => setRegEmergencyName(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 text-xs outline-none"
                    />
                    <input
                      type="tel"
                      placeholder="Mobile (10 digits)"
                      value={regEmergencyPhone}
                      onChange={e => setRegEmergencyPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                      className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Consent */}
                <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={regTerms}
                    onChange={e => setRegTerms(e.target.checked)}
                    required
                    className="rounded text-[#087F72] focus:ring-0 mt-0.5"
                  />
                  <span className="text-[11px] text-slate-600 leading-snug">
                    I agree to SAARATHI Terms of Service, Privacy Policy & Emergency Response Guidelines.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-[#087F72] hover:bg-teal-700 text-white font-black text-sm shadow-xl shadow-teal-900/20 active:scale-98 transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  <span>Verify Mobile Number (Send OTP)</span>
                </button>
              </form>
            ) : (
              /* OTP Verification Step for Registration */
              <form onSubmit={handleCompleteRegistration} className="space-y-4 pt-2">
                <div className="p-3 bg-teal-50 rounded-2xl border border-teal-200 text-teal-900 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#087F72]" />
                    <span>Enter Mobile Verification Code</span>
                  </div>
                  <p className="text-[11px] text-teal-700">
                    A 6-digit OTP code has been sent to <strong>+91 {regPhone}</strong>.
                  </p>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    6-Digit Verification OTP
                  </label>
                  <input
                    type="text"
                    placeholder="Enter OTP (demo: 123456)"
                    value={regOtp}
                    onChange={e => setRegOtp(e.target.value.slice(0, 6))}
                    required
                    className="w-full p-3 bg-slate-50 rounded-2xl border border-slate-200 font-mono font-black text-center text-lg tracking-widest text-slate-900 outline-none focus:border-[#087F72] focus:bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#087F72] to-[#123B5D] text-white font-black text-sm shadow-xl shadow-teal-900/20 active:scale-98 transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  <span>Verify & Activate Account</span>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setRegOtpStep(false)}
                    className="text-xs text-slate-500 font-bold hover:underline"
                  >
                    ← Edit Details / Change Number
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

