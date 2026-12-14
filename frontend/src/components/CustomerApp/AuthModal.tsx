import React, { useState } from 'react';
import {
  Phone,
  KeyRound,
  Shield,
  CheckCircle,
  X,
  ArrowRight,
  User,
  MapPin,
  Lock,
  HeartHandshake,
  AlertCircle,
  Loader2,
  Globe,
  Sparkles
} from 'lucide-react';
import { Language, User as UserType } from '../../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  detectedCity?: string;
  detectedAddress?: string;
  onLoginSuccess: (user: UserType, token: string, extraData?: any) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  language,
  detectedCity = 'Andhra Pradesh',
  detectedAddress = '',
  onLoginSuccess
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');

  // Existing User Login State
  const [loginPhone, setLoginPhone] = useState('');
  const [loginMethod, setLoginMethod] = useState<'otp' | 'password'>('otp');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // New User Registration State
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regLang, setRegLang] = useState<Language>(language);
  const [regCity, setRegCity] = useState(detectedCity || 'Andhra Pradesh');
  const [regAddress, setRegAddress] = useState(detectedAddress || '');
  const [regEmergencyName, setRegEmergencyName] = useState('');
  const [regEmergencyPhone, setRegEmergencyPhone] = useState('');
  const [regEmergencyRel, setRegEmergencyRel] = useState('Family');
  const [regTerms, setRegTerms] = useState(true);
  const [regOtp, setRegOtp] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);

  // Shared status state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // 1. Send OTP for Login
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
        setSuccessMsg('OTP dispatched successfully to your registered mobile number.');
      } else {
        setError(data.error || 'Failed to dispatch OTP');
      }
    } catch (e) {
      setLoginOtpSent(true);
      setLoginOtp('');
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
        onClose();
      } else {
        if (data.code === 'USER_NOT_FOUND') {
          setError('No account found with this phone number. Please click "New User - Create Account" above to register.');
        } else {
          setError(data.error || 'Login failed. Please check your credentials.');
        }
      }
    } catch (err) {
      setError('Server connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Send OTP for Registration
  const handleSendRegOtp = async () => {
    if (!regPhone || regPhone.replace(/[^0-9]/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: regPhone })
      });
      const data = await res.json();
      if (res.ok) {
        setRegOtpSent(true);
        if (data.devOtp) setRegOtp(data.devOtp);
        setSuccessMsg('Verification code sent to mobile number.');
      } else {
        setError(data.error || 'Failed to dispatch verification code');
      }
    } catch (e) {
      setRegOtpSent(true);
      setRegOtp('');
    } finally {
      setLoading(false);
    }
  };

  // 4. Submit Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      setError('Please enter your full name');
      return;
    }
    if (!regPhone || regPhone.replace(/[^0-9]/g, '').length < 10) {
      setError('Valid 10-digit mobile number is required');
      return;
    }
    if (!regTerms) {
      setError('You must accept the terms & conditions to proceed');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          phone: regPhone,
          email: regEmail,
          password: regPassword,
          preferred_language: regLang,
          city: regCity,
          district: regCity,
          address: regAddress,
          emergency_contact_name: regEmergencyName,
          emergency_contact_phone: regEmergencyPhone,
          emergency_contact_relationship: regEmergencyRel,
          terms_accepted: regTerms
        })
      });

      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('saarathi_token', data.token);
        onLoginSuccess(data.user, data.token, data);
        onClose();
      } else {
        if (data.code === 'USER_EXISTS') {
          setError('An account with this mobile number already exists! Please switch to the "Existing User - Login" tab.');
        } else {
          setError(data.error || 'Registration failed');
        }
      }
    } catch (err) {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white p-5 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-12 h-12 mx-auto rounded-2xl bg-white text-[#123B5D] flex items-center justify-center font-black text-2xl mb-2 shadow-lg">
            స
          </div>
          <h2 className="text-lg font-black text-white tracking-tight">
            SAARATHI (సారథి)
          </h2>
          <p className="text-xs text-teal-200 font-medium">
            {language === 'te' ? 'మీ నమ్మకమైన తోడు • ప్రతి అవసరానికి ఒకే వేదిక' : 'Your Trusted Companion • Every Need, One Platform'}
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-bold">
          <button
            onClick={() => { setTab('login'); setError(null); setSuccessMsg(null); }}
            className={`flex-1 py-3 text-center border-b-2 transition-all ${
              tab === 'login'
                ? 'border-[#087F72] text-[#087F72] bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Existing User – Login
          </button>
          <button
            onClick={() => { setTab('register'); setError(null); setSuccessMsg(null); }}
            className={`flex-1 py-3 text-center border-b-2 transition-all ${
              tab === 'register'
                ? 'border-[#087F72] text-[#087F72] bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            New User – Create Account
          </button>
        </div>

        {/* Alerts / Error Messages */}
        {error && (
          <div className="m-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <span>{error}</span>
              {error.includes('already exists') && (
                <button
                  type="button"
                  onClick={() => { setTab('login'); setError(null); }}
                  className="block mt-1 font-bold text-[#087F72] hover:underline"
                >
                  Click here to Login now →
                </button>
              )}
            </div>
          </div>
        )}

        {successMsg && (
          <div className="m-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* TAB 1: EXISTING USER LOGIN */}
        {tab === 'login' && (
          <form onSubmit={handleLoginSubmit} className="p-5 space-y-4 text-xs">
            <div>
              <label className="block text-slate-700 font-bold mb-1">
                Registered Mobile Number (మొబైల్ నంబర్)
              </label>
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white transition-all">
                <span className="font-bold text-slate-500">+91</span>
                <input
                  type="tel"
                  placeholder="Enter 10-digit mobile number"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  className="w-full bg-transparent outline-none font-semibold text-slate-800"
                />
              </div>
            </div>

            {/* Login Method Toggle: OTP vs Password */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Verification mode:</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLoginMethod('otp')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    loginMethod === 'otp' ? 'bg-[#087F72] text-white shadow-sm' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Login with OTP
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMethod('password')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    loginMethod === 'password' ? 'bg-[#087F72] text-white shadow-sm' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Password
                </button>
              </div>
            </div>

            {loginMethod === 'otp' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-700 font-bold">
                    6-Digit Verification OTP
                  </label>
                  <button
                    type="button"
                    onClick={handleSendLoginOtp}
                    disabled={loading}
                    className="text-[#087F72] font-bold hover:underline"
                  >
                    {loginOtpSent ? 'Resend OTP' : 'Request OTP'}
                  </button>
                </div>
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                  <KeyRound className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Enter 6-digit OTP"
                    value={loginOtp}
                    onChange={(e) => setLoginOtp(e.target.value.slice(0, 6))}
                    className="w-full bg-transparent outline-none font-mono font-bold tracking-widest text-slate-800"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Account Password
                </label>
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                  <Lock className="w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full bg-transparent outline-none text-slate-800"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded text-[#087F72] focus:ring-0"
                />
                <span className="text-slate-600 font-medium">Remember me on this device</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white font-bold shadow-lg shadow-teal-900/20 hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>Secure Login to Saarathi</span>
            </button>
          </form>
        )}

        {/* TAB 2: NEW USER REGISTRATION */}
        {tab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="p-5 space-y-3.5 text-xs max-h-[480px] overflow-y-auto">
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
                  onChange={(e) => setRegName(e.target.value)}
                  required
                  className="w-full bg-transparent outline-none font-medium text-slate-800"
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
                  onChange={(e) => setRegPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  required
                  className="w-full bg-transparent outline-none font-semibold text-slate-800"
                />
              </div>
            </div>

            {/* Email Address (Optional) */}
            <div>
              <label className="block text-slate-700 font-medium mb-1">
                Email Address (ఐచ్ఛికం - Optional)
              </label>
              <input
                type="email"
                placeholder="citizen@example.com"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus:border-[#087F72] focus:bg-white outline-none"
              />
            </div>

            {/* Preferred Language & City */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Language (భాష)
                </label>
                <select
                  value={regLang}
                  onChange={(e) => setRegLang(e.target.value as 'te' | 'en')}
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 font-semibold text-slate-800 outline-none"
                >
                  <option value="te">తెలుగు (Telugu)</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  City / Town (నగరం)
                </label>
                <input
                  type="text"
                  value={regCity}
                  onChange={(e) => setRegCity(e.target.value)}
                  placeholder="e.g. Rajamahendravaram"
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 font-medium text-slate-800 outline-none"
                />
              </div>
            </div>

            {/* Full Street Address */}
            <div>
              <label className="block text-slate-700 font-medium mb-1">
                Residential Address / Landmark
              </label>
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white">
                <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Door No, Street, Colony..."
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="w-full bg-transparent outline-none text-slate-800"
                />
              </div>
            </div>

            {/* Emergency Contact Information */}
            <div className="p-3 rounded-2xl bg-teal-50/60 border border-teal-200 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-[#087F72]">
                <HeartHandshake className="w-4 h-4" />
                <span>Primary Emergency Contact (అత్యవసర కాంటాక్ట్)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Contact Name (e.g. Spouse)"
                  value={regEmergencyName}
                  onChange={(e) => setRegEmergencyName(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 text-xs outline-none"
                />
                <input
                  type="tel"
                  placeholder="Mobile (10 digits)"
                  value={regEmergencyPhone}
                  onChange={(e) => setRegEmergencyPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 text-xs outline-none"
                />
              </div>
            </div>

            {/* Terms and conditions */}
            <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={regTerms}
                onChange={(e) => setRegTerms(e.target.checked)}
                className="rounded text-[#087F72] focus:ring-0 mt-0.5"
              />
              <span className="text-[11px] text-slate-600 leading-snug">
                I agree to SAARATHI Terms of Service, Privacy Policy & Emergency Response Guidelines.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#087F72] to-[#123B5D] text-white font-bold shadow-lg shadow-teal-900/20 hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              <span>Create Account & Start</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
