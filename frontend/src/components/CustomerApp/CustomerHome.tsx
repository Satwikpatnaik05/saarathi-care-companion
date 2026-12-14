import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Bike,
  Stethoscope,
  Users,
  HandHeart,
  Pill,
  Droplets,
  Siren,
  HeartPulse,
  Home,
  Clock,
  Bell,
  User,
  PhoneCall,
  MapPin,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Award,
  QrCode,
  LogIn,
  CheckCircle,
  Loader2,
  ArrowRightLeft
} from 'lucide-react';
import { Language, Booking, EmergencyIncident, User as UserType, UserLocation } from '../../types';
import { translations } from '../../translations';
import { MapViewer } from '../MapViewer';

interface CustomerHomeProps {
  language: Language;
  onOpenSos: () => void;
  onOpenRide: (vehicle?: 'bike' | 'auto' | 'cab' | 'ambulance') => void;
  onOpenHealth: (category?: 'doctor' | 'nurse') => void;
  onOpenCare: () => void;
  onOpenHelp: () => void;
  onOpenMedicine: () => void;
  onOpenBlood: () => void;
  onOpenProfile: () => void;
  onOpenAccountSwitch?: () => void;
  onOpenAi: () => void;
  onOpenFamilyCircle: () => void;
  onOpenSafetyPassport: () => void;
  onOpenCommunityHeroes: () => void;
  onOpenAuth: () => void;
  activeBooking: Booking | null;
  activeSos: EmergencyIncident | null;
  user: UserType | null;
  userLocation?: UserLocation;
  onRefreshGps?: () => void;
  onUpdateLocation?: (loc: any) => void;
  onOpenEditLocation?: () => void;
  onRefreshActiveRide?: () => void;
  onPayPendingRide?: (bookingId: string) => Promise<void>;
}

export const CustomerHome: React.FC<CustomerHomeProps> = ({
  language,
  onOpenSos,
  onOpenRide,
  onOpenHealth,
  onOpenCare,
  onOpenHelp,
  onOpenMedicine,
  onOpenBlood,
  onOpenProfile,
  onOpenAccountSwitch,
  onOpenAi,
  onOpenFamilyCircle,
  onOpenSafetyPassport,
  onOpenCommunityHeroes,
  onOpenAuth,
  activeBooking,
  activeSos,
  user,
  userLocation,
  onRefreshGps,
  onUpdateLocation,
  onOpenEditLocation,
  onRefreshActiveRide,
  onPayPendingRide
}) => {
  const t = translations[language];
  const [activeBottomNav, setActiveBottomNav] = useState<'home' | 'bookings' | 'notifications' | 'profile'>('home');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [historyRides, setHistoryRides] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Fetch ride history when Activity History modal opens
  useEffect(() => {
    if (!showHistoryModal) return;
    setLoadingHistory(true);
    const token = localStorage.getItem('saarathi_token');
    fetch('/api/rides/history', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) {
          setHistoryRides(data);
        }
      })
      .catch(e => console.error(e))
      .finally(() => setLoadingHistory(false));
  }, [showHistoryModal]);

  const isGenuinelyActiveRide = activeBooking && [
    'requested', 'accepted', 'driver_assigned', 'arriving', 'arrived', 'otp_verified', 'in_progress', 'started', 'en_route'
  ].includes(activeBooking.status);

  const isCompletedPaymentPending = activeBooking &&
    activeBooking.status === 'completed' &&
    activeBooking.payment_status === 'pending';

  const mainServices = [
    {
      id: 'ride',
      name: t.bookRide,
      telugu: 'ప్రయాణం (బైక్/ఆటో/క్యాబ్)',
      desc: 'Bike Taxi, Auto & Comfort Cabs',
      icon: Bike,
      color: 'from-blue-600 to-[#123B5D]',
      badge: 'Popular',
      onClick: () => onOpenRide('bike')
    },
    {
      id: 'doctor',
      name: t.doctorHome,
      telugu: 'వైద్యుల ఇంటి విజిట్',
      desc: 'Verified MBBS Doctors at Home',
      icon: Stethoscope,
      color: 'from-teal-600 to-[#087F72]',
      badge: 'Verified',
      onClick: () => onOpenHealth('doctor')
    },
    {
      id: 'care',
      name: t.careTitle,
      telugu: 'వృద్ధుల సంరక్షణ & తోడు',
      desc: 'Wellness Check-in & Companions',
      icon: Users,
      color: 'from-amber-500 to-[#FF9B32]',
      badge: 'Senior 60+',
      onClick: onOpenCare
    },
    {
      id: 'help',
      name: t.helpTitle,
      telugu: 'స్థానిక సహాయకులు (వాలంటీర్)',
      desc: 'First Aid & Errand Helpers',
      icon: HandHeart,
      color: 'from-emerald-600 to-teal-700',
      badge: 'Red Cross',
      onClick: onOpenHelp
    },
    {
      id: 'med',
      name: t.medTitle,
      telugu: 'మందుల డెలివరీ',
      desc: 'Prescription Medicine Delivery',
      icon: Pill,
      color: 'from-indigo-600 to-blue-700',
      badge: 'Pharmacy',
      onClick: onOpenMedicine
    },
    {
      id: 'blood',
      name: t.bloodTitle,
      telugu: 'రక్తదాతల నెట్‌వర్క్',
      desc: 'Emergency Voluntary Donors AP',
      icon: Droplets,
      color: 'from-rose-600 to-red-700',
      badge: 'Life Saver',
      onClick: onOpenBlood
    },
    {
      id: 'ambulance',
      name: t.ambulance,
      telugu: 'అంబులెన్స్ సపోర్ట్',
      desc: 'Basic & Advanced Life Support',
      icon: Siren,
      color: 'from-red-600 to-red-800',
      badge: 'Emergency',
      onClick: () => onOpenRide('ambulance')
    },
    {
      id: 'nurse',
      name: t.nurseHome,
      telugu: 'రిజిస్టర్డ్ నర్స్ సేవ',
      desc: 'Injections, Dressing & Care',
      icon: HeartPulse,
      color: 'from-cyan-600 to-teal-700',
      badge: 'APNC Reg',
      onClick: () => onOpenHealth('nurse')
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 text-slate-800">
      {/* Top Welcome & City Banner */}
      <div className="bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white px-5 pt-5 pb-7 rounded-b-3xl shadow-md">
        <div className="max-w-xl mx-auto space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-teal-200">
                {language === 'te' ? 'నమస్కారం!' : 'Welcome to Saarathi'}
              </span>
              <h1 className="text-xl font-black tracking-tight text-white m-0">
                {user?.name || (language === 'te' ? 'పౌరుడు' : 'Citizen')}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenEditLocation || onRefreshGps}
                className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 text-white shadow-sm hover:bg-white/25 transition-all text-left"
                title="Tap to change or edit location"
              >
                <MapPin className="w-4 h-4 text-amber-300 flex-shrink-0 animate-bounce" />
                <div className="leading-tight">
                  <span className="text-[9px] uppercase font-bold text-teal-200 block">Your Location</span>
                  <span className="text-xs font-black text-white truncate max-w-[120px] block">
                    {userLocation?.city ? `${userLocation.city}, AP` : 'Select Location'}
                  </span>
                </div>
                <span className="text-[9px] bg-white/20 px-1.5 py-0.5 rounded text-teal-100 font-bold ml-1">
                  EDIT
                </span>
              </button>

              {onOpenAccountSwitch && (
                <button
                  type="button"
                  onClick={onOpenAccountSwitch}
                  className="px-2.5 py-1.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors flex items-center gap-1.5"
                  title="Switch or Manage Accounts"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5 text-teal-200" />
                  <span className="hidden sm:inline">Switch</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenProfile}
                className="p-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white transition-colors"
                title="Profile & Settings"
              >
                <User className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-200 font-medium">
            {t.brandPromise}
          </p>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 -mt-4 space-y-5">
        {/* BIG PROMINENT RED EMERGENCY SOS CARD */}
        <div
          onClick={onOpenSos}
          className="relative overflow-hidden p-5 rounded-3xl bg-gradient-to-br from-red-600 to-[#E53935] text-white shadow-xl shadow-red-200 cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 border-2 border-red-400 group"
        >
          <div className="absolute -right-8 -bottom-8 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none group-hover:scale-125 transition-transform" />

          <div className="flex items-center justify-between relative z-10">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-black uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                <span>24/7 Rapid Emergency Response</span>
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight mt-1 m-0">
                {t.sosTitle}
              </h2>
              <p className="text-xs text-red-100 font-medium max-w-[260px] leading-relaxed">
                {t.sosSubtitle}
              </p>
            </div>

            <div className="w-16 h-16 rounded-2xl bg-white text-red-600 flex items-center justify-center font-black text-xl shadow-lg ring-4 ring-red-400/50 flex-shrink-0 animate-pulse">
              <ShieldAlert className="w-9 h-9" />
            </div>
          </div>

          {/* Quick Helplines speed dial pills */}
          <div className="mt-4 pt-3 border-t border-red-400/40 flex items-center justify-between text-xs font-bold">
            <span className="text-[11px] text-red-100">National Emergency:</span>
            <div className="flex items-center gap-2">
              <span className="bg-black/25 px-2.5 py-1 rounded-lg text-white font-mono font-bold flex items-center gap-1">
                <PhoneCall className="w-3 h-3 text-amber-300" /> 112
              </span>
              <span className="bg-black/25 px-2.5 py-1 rounded-lg text-white font-mono font-bold flex items-center gap-1">
                <PhoneCall className="w-3 h-3 text-emerald-300" /> 108
              </span>
            </div>
          </div>
        </div>

        {/* SAARATHI AI CARE COMPANION HERO CARD */}
        <div
          onClick={onOpenAi}
          className="p-4 rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-[#087F72] text-white shadow-lg cursor-pointer border border-blue-400/30 flex items-center justify-between transition-all hover:scale-[1.01]"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px] uppercase">
              <Sparkles className="w-3 h-3 text-slate-950" />
              <span>Voice & Smart Assist AI</span>
            </div>
            <h3 className="text-base font-black text-white m-0">
              {language === 'te' ? 'సారథి AI కేర్ కంపానియన్' : 'Ask Saarathi AI Companion'}
            </h3>
            <p className="text-[11px] text-slate-200">
              {language === 'te' ? 'వాయిస్‌తో మాట్లాడండి: "సిరిపురం వెళ్ళడానికి ఆటో కావాలి"' : 'Speak or type: "Need an auto to Siripuram"'}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white/20 text-white backdrop-blur shadow flex-shrink-0 animate-bounce">
            <Sparkles className="w-6 h-6 text-amber-300" />
          </div>
        </div>

        {/* ACTIVE LIVE BANNER IF ANY BOOKING OR SOS IN PROGRESS */}
        {activeSos && (
          <div
            onClick={onOpenSos}
            className="p-3.5 rounded-2xl bg-red-100 border-2 border-red-400 text-red-950 flex items-center justify-between shadow cursor-pointer animate-pulse"
          >
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0" />
              <div>
                <span className="text-xs font-bold block">Active Emergency Broadcast in Progress</span>
                <span className="text-[11px] text-red-800">
                  Search radius: {activeSos.current_radius_km} km • Tap to view tracking
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-red-600" />
          </div>
        )}

        {/* GENUINELY ACTIVE RIDE CARD */}
        {isGenuinelyActiveRide && (
          <div
            onClick={() => onOpenRide()}
            className="p-4 rounded-3xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 flex items-center justify-between shadow-md cursor-pointer hover:bg-emerald-100/70 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#087F72] text-white flex items-center justify-center shadow">
                <Bike className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black uppercase text-emerald-900 tracking-wide">
                    Active {activeBooking.category_code} Ride
                  </span>
                  <span className="px-1.5 py-0.2 rounded-md bg-emerald-200 text-emerald-900 text-[10px] font-black uppercase">
                    {activeBooking.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] text-emerald-800 font-medium">
                    Start OTP: <strong className="font-mono text-emerald-950 text-xs bg-white px-1.5 py-0.5 rounded border border-emerald-300">{activeBooking.otp}</strong>
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold">• Tap for Live GPS</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#087F72] flex-shrink-0" />
          </div>
        )}

        {/* COMPLETED RIDE – PAYMENT PENDING CARD (NOT AN ACTIVE RIDE) */}
        {isCompletedPaymentPending && (
          <div className="p-4 rounded-3xl bg-amber-50 border-2 border-amber-400 text-amber-950 shadow-md space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <div>
                  <h4 className="text-xs font-black text-amber-900 uppercase">Ride Completed – Payment Pending</h4>
                  <span className="text-[11px] text-amber-800 font-medium">
                    Trip finished. Total fare: <strong className="font-black text-slate-900 text-sm">₹{activeBooking.fare_amount}</strong>
                  </span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-black uppercase">
                Pay Due
              </span>
            </div>

            <div className="p-2.5 bg-white/80 rounded-2xl border border-amber-200 text-xs text-slate-700 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-medium">Pickup:</span>
                <span className="font-semibold truncate max-w-[220px]">{activeBooking.pickup_address}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-medium">Drop:</span>
                <span className="font-semibold truncate max-w-[220px]">{activeBooking.drop_address || 'Destination'}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 font-bold">
                <span>Payment Mode:</span>
                <span className="uppercase text-[#123B5D]">{activeBooking.payment_method || 'Cash'}</span>
              </div>
            </div>

            {activeBooking.payment_method === 'cash' ? (
              <div className="p-2.5 bg-amber-100/70 rounded-xl text-center text-xs text-amber-900 font-bold flex items-center justify-center gap-2">
                <span>Please pay ₹{activeBooking.fare_amount} in Cash to Captain. Awaiting Captain cash confirmation.</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onPayPendingRide && onPayPendingRide(activeBooking.id)}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2"
              >
                <span>Pay ₹{activeBooking.fare_amount} Now via UPI</span>
              </button>
            )}
          </div>
        )}

        {/* PART 4 UNIQUE MODULES SHORTCUT BAR */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={onOpenFamilyCircle}
            className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-blue-400 text-left transition-all"
          >
            <Users className="w-5 h-5 text-[#123B5D] mb-1" />
            <h4 className="text-xs font-black text-slate-800">Family Circle</h4>
            <span className="text-[9px] text-slate-500 font-medium">Location & Care</span>
          </button>

          <button
            onClick={onOpenSafetyPassport}
            className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-emerald-400 text-left transition-all"
          >
            <QrCode className="w-5 h-5 text-[#087F72] mb-1" />
            <h4 className="text-xs font-black text-slate-800">Safety Passport</h4>
            <span className="text-[9px] text-slate-500 font-medium">QR Medical Vault</span>
          </button>

          <button
            onClick={onOpenCommunityHeroes}
            className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm hover:border-amber-400 text-left transition-all"
          >
            <Award className="w-5 h-5 text-amber-500 mb-1" />
            <h4 className="text-xs font-black text-slate-800">Heroes Board</h4>
            <span className="text-[9px] text-slate-500 font-medium">Karma Points</span>
          </button>
        </div>

        {/* SECTION: MAIN SERVICES GRID */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 tracking-tight uppercase">
              {language === 'te' ? 'సేవలు' : 'Platform Services'}
            </h3>
            <span className="text-xs text-[#087F72] font-bold">Andhra Pradesh</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {mainServices.map(service => {
              const Icon = service.icon;
              return (
                <div
                  key={service.id}
                  onClick={service.onClick}
                  className="relative p-4 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all cursor-pointer flex flex-col justify-between group active:scale-95"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${service.color} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                      {service.badge}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-slate-900 tracking-tight leading-tight m-0">
                      {service.name}
                    </h4>
                    <p className="text-[11px] text-[#087F72] font-semibold mt-0.5 leading-tight">
                      {service.telugu}
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium mt-1 leading-snug">
                      {service.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* NEIGHBORHOOD GPS RADAR PREVIEW */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 tracking-tight uppercase">
              {language === 'te' ? 'సమీప సహాయ నెట్‌వర్క్' : 'Nearby Assistance Radar'}
            </h3>
            <span className="text-xs text-[#087F72] font-bold">
              {userLocation?.city || 'Andhra Pradesh'}
            </span>
          </div>
          <MapViewer
            customerLat={userLocation?.lat}
            customerLng={userLocation?.lng}
            customerAddress={userLocation?.address}
            onLocationChange={onUpdateLocation}
            onRefreshGps={onRefreshGps}
            gpsLoading={userLocation?.isLoading}
            gpsAccuracy={userLocation?.accuracy}
            gpsError={userLocation?.errorMessage}
            height="200px"
          />
        </div>
      </div>

      {/* BOTTOM NAVIGATION BAR */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg">
        <div className="max-w-md mx-auto px-6 py-2 flex items-center justify-between">
          <button
            onClick={() => setActiveBottomNav('home')}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeBottomNav === 'home' ? 'text-[#123B5D]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-bold">Home</span>
          </button>

          <button
            onClick={() => setShowHistoryModal(true)}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeBottomNav === 'bookings' ? 'text-[#123B5D]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span className="text-[10px] font-bold">Activity</span>
          </button>

          {/* Floating Center SOS Speed Button */}
          <button
            onClick={onOpenSos}
            className="flex flex-col items-center -mt-6"
            title="Instant SOS"
          >
            <div className="w-13 h-13 rounded-full bg-[#E53935] text-white flex items-center justify-center shadow-xl ring-4 ring-white animate-pulse">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <span className="text-[10px] font-black text-red-600 mt-1">SOS</span>
          </button>

          <button
            onClick={() => setShowNotificationsModal(true)}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeBottomNav === 'notifications' ? 'text-[#123B5D]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Bell className="w-5 h-5" />
            <span className="text-[10px] font-bold">Alerts</span>
          </button>

          <button
            onClick={onOpenProfile}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeBottomNav === 'profile' ? 'text-[#123B5D]' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-bold">Profile</span>
          </button>
        </div>
      </div>

      {/* Activity History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-slate-800 text-sm">Recent Activity History</h4>
              <button onClick={() => setShowHistoryModal(false)} className="text-slate-400">✕</button>
            </div>
            <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
              {loadingHistory ? (
                <div className="p-6 text-center text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#087F72]" />
                  <span>Loading history...</span>
                </div>
              ) : historyRides.length > 0 ? (
                historyRides.map(ride => (
                  <div key={ride.id} className="p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-200 transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 block capitalize">{ride.category_code} Ride</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                        ride.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                        ride.status === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {ride.status}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-600 block mt-1">
                      {ride.pickup_address} → {ride.drop_address || 'Destination'}
                    </span>
                    <div className="flex items-center justify-between mt-2 text-[11px] font-bold text-slate-700 pt-1.5 border-t border-slate-200/60">
                      <span>{ride.distance_km || 4.2} km • {new Date(ride.created_at).toLocaleDateString()}</span>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] uppercase px-1.5 py-0.2 rounded font-semibold ${
                          ride.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {ride.payment_method || 'cash'} • {ride.payment_status || 'paid'}
                        </span>
                        <span className="text-[#123B5D] font-black">₹{ride.fare_amount}</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 text-center text-slate-500">
                  <p className="font-semibold">No past bookings yet</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Completed and past rides will appear here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Modal */}
      {showNotificationsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-slate-800 text-sm">Notifications & Alerts</h4>
              <button onClick={() => setShowNotificationsModal(false)} className="text-slate-400">✕</button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="font-bold text-emerald-900 block">Location Safety Shield Active</span>
                <span className="text-[10px] text-emerald-700">
                  Connected to verified local emergency & mobility network in {userLocation?.city || 'Andhra Pradesh'}.
                </span>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                <span className="font-bold text-blue-900 block">Saarathi AI Companion</span>
                <span className="text-[10px] text-blue-700">
                  Telugu and English voice assistance active. Tap the floating AI button anytime for instant action.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
