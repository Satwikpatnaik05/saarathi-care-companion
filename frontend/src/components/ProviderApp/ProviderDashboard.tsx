import React, { useState, useEffect } from 'react';
import {
  Bike,
  Car,
  Stethoscope,
  HeartPulse,
  HandHeart,
  Siren,
  ShieldAlert,
  Power,
  CheckCircle,
  XCircle,
  MapPin,
  Navigation,
  PhoneCall,
  DollarSign,
  Star,
  FileText,
  AlertTriangle,
  UploadCloud,
  ChevronRight,
  ShieldCheck,
  Loader2,
  RefreshCw,
  Wallet,
  LogOut,
  Radio,
  Clock
} from 'lucide-react';
import { Language } from '../../types';
import { translations } from '../../translations';
import { MapViewer } from '../MapViewer';
import { KycDocumentUploadView } from './KycDocumentUploadView';

interface ProviderDashboardProps {
  language: Language;
  onLogout?: () => void;
  initialProvider?: any;
}

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  language,
  onLogout,
  initialProvider
}) => {
  const t = translations[language];

  const [activeProviderData, setActiveProviderData] = useState<any>(initialProvider || null);
  const activeProvider = activeProviderData || initialProvider || {
    id: initialProvider?.id || 'prov-1',
    full_name: initialProvider?.full_name || 'Provider Partner',
    category_code: initialProvider?.category_code || 'bike',
    vehicle_type: initialProvider?.vehicle_type || 'Commercial Vehicle',
    vehicle_number: initialProvider?.vehicle_number || '',
    qualification: initialProvider?.qualification || 'Transport Badge',
    verification_status: initialProvider?.verification_status || 'verified',
    is_online: 1,
    rating: initialProvider?.rating || 5.0,
    total_trips: initialProvider?.total_trips || 0,
    total_earnings: initialProvider?.total_earnings || 0
  };
  const activeProviderId = activeProvider.id;

  const [availabilityStatus, setAvailabilityStatus] = useState<'ONLINE' | 'OFFLINE' | 'BUSY' | 'TEMPORARILY_UNAVAILABLE'>('ONLINE');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'requests' | 'active_trip' | 'history' | 'earnings' | 'kyc'>('requests');

  // Live Backend Data States
  const [availableRequests, setAvailableRequests] = useState<any[]>([]);
  const [activeRide, setActiveRide] = useState<any | null>(null);
  const [completedRides, setCompletedRides] = useState<any[]>([]);
  const [providerStats, setProviderStats] = useState({
    trips: activeProvider.total_trips || activeProvider.trips || 0,
    earnings: activeProvider.total_earnings || activeProvider.earnings || 0,
    rating: activeProvider.rating || 5.0
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  // OTP Verification state
  const [otpInput, setOtpInput] = useState<string>('');
  const [otpError, setOtpError] = useState<string>('');
  const [docSubmitted, setDocSubmitted] = useState<boolean>(false);

  // Fetch provider dashboard from backend with PERSISTENT availability
  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('saarathi_provider_token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/provider/dashboard?providerId=${activeProviderId}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setAvailableRequests(data.availableRequests || data.availableRides || []);
        setActiveRide(data.activeRide || null);
        setCompletedRides(data.completedRides || []);

        if (data.provider) {
          setActiveProviderData(data.provider);
          setProviderStats({
            trips: data.provider.total_trips ?? data.provider.trips ?? 0,
            earnings: data.provider.total_earnings ?? data.provider.earnings ?? 0,
            rating: data.provider.rating ?? 5.0
          });
        }

        // Set persistent availability status directly from database
        const status = data.availabilityStatus || (data.isOnline ? 'ONLINE' : 'OFFLINE');
        setAvailabilityStatus(status);
        setIsOnline(status === 'ONLINE' || Boolean(data.isOnline));
      }
    } catch (e) {
      console.error('Error loading provider dashboard:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [activeProviderId]);

  // Heartbeat Ping while online (every 60s)
  useEffect(() => {
    if (isOnline || availabilityStatus === 'ONLINE') {
      const hb = setInterval(() => {
        const token = localStorage.getItem('saarathi_provider_token');
        fetch('/api/provider/heartbeat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ providerId: activeProviderId })
        }).catch(() => {});
      }, 60000);
      return () => clearInterval(hb);
    }
  }, [isOnline, availabilityStatus, activeProviderId]);

  // WebSocket for Live Requests, Availability changes, and Payment Updates
  useEffect(() => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(`ws://${window.location.hostname}:5000`);
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'PROVIDER_AVAILABILITY_CHANGED') {
            if (payload.providerId === activeProviderId) {
              setAvailabilityStatus(payload.status);
              setIsOnline(payload.isOnline ?? payload.status === 'ONLINE');
            }
          } else if (payload.type === 'RIDE_REQUEST_CREATED') {
            const reqCategory = payload.categoryCode || payload.booking?.category_code;
            const myCategory = activeProvider.category_code;
            const isVerified = (activeProvider.verification_status || activeProvider.status) === 'verified';
            if (isOnline && isVerified && reqCategory && myCategory && reqCategory === myCategory) {
              const newJob = payload.booking || {
                id: payload.bookingId,
                category_code: payload.categoryCode,
                pickup_address: payload.pickupAddress,
                drop_address: payload.dropAddress,
                distance_km: payload.distanceKm,
                fare_amount: payload.fare,
                customer_name: payload.customerName,
                customer_phone: payload.customerPhone,
                payment_method: payload.paymentMethod
              };
              setAvailableRequests(prev => {
                if (prev.some(r => r.id === newJob.id)) return prev;
                return [newJob, ...prev];
              });
            }
          } else if (payload.type === 'RIDE_STATUS_UPDATE') {
            if (payload.status === 'completed' && payload.paymentStatus === 'paid') {
              loadDashboardData();
            } else {
              setActiveRide((prev: any) => {
                if (prev && prev.id === payload.bookingId) {
                  return { ...prev, status: payload.status, payment_status: payload.paymentStatus || prev.payment_status };
                }
                return prev;
              });
            }
          } else if (payload.type === 'PAYMENT_CONFIRMED') {
            loadDashboardData();
          }
        } catch (e) {}
      };
    } catch (e) {}
    return () => {
      if (ws) ws.close();
    };
  }, [activeProviderId]);

  // Set Availability Status (Single source of truth via backend API)
  const handleSetAvailability = async (targetStatus: 'ONLINE' | 'OFFLINE') => {
    const isVerified = (activeProvider.verification_status || activeProvider.status) === 'verified';
    if (targetStatus === 'ONLINE' && !isVerified) {
      alert(language === 'te'
        ? 'ధృవీకరణ పెండింగ్‌లో ఉంది: అడ్మిన్ ఆమోదం పొందిన తర్వాత మాత్రమే మీరు ఆన్‌లైన్‌కి వెళ్లగలరు.'
        : 'Account verification pending. Admin approval of professional licences is required before going online.');
      return;
    }

    if (targetStatus === 'OFFLINE') {
      if (activeRide && ['accepted', 'en_route', 'arrived', 'started', 'in_progress'].includes(activeRide.status)) {
        alert(language === 'te'
          ? 'మీరు ప్రస్తుతం యాక్టివ్ ట్రిప్‌లో ఉన్నారు. ట్రిప్ పూర్తయ్యే వరకు లేదా రద్దు అయ్యే వరకు ఆఫ్‌లైన్‌కి వెళ్లలేరు.'
          : 'Cannot go offline while on an active trip. Please complete or cancel the active booking first.');
        return;
      }

      // Mandatory Confirmation Prompt on GO OFFLINE
      const confirmed = window.confirm(
        language === 'te'
          ? 'మీరు ఖచ్చితంగా ఆఫ్‌లైన్‌కి వెళ్లాలనుకుంటున్నారా? మీకు కొత్త సర్వీస్ అభ్యర్థనలు రావడం ఆగిపోతుంది.'
          : 'Are you sure you want to go OFFLINE? You will stop receiving customer service requests.'
      );
      if (!confirmed) return;
    }

    setActionLoading(true);
    try {
      const token = localStorage.getItem('saarathi_provider_token');
      const resolvedProviderId = activeProviderData?.id || activeProviderId;
      const res = await fetch('/api/provider/availability', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          providerId: resolvedProviderId,
          status: targetStatus
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.availabilityStatus === targetStatus) {
        setAvailabilityStatus(targetStatus);
        setIsOnline(targetStatus === 'ONLINE');
      } else {
        alert(data.error || 'Failed to update provider status');
      }
    } catch (e: any) {
      console.error('Error toggling availability:', e);
      alert(language === 'te'
        ? 'నెట్‌వర్క్ సమస్య: సర్వర్ కనెక్ట్ కాలేదు. దయచేసి మీ ఇంటర్నెట్ కనెక్షన్ తనిఖీ చేయండి.'
        : 'Network connection failed. Could not update availability status. Please check your internet connection.');
    } finally {
      setActionLoading(false);
    }
  };

  // Explicit Provider Logout (Clock out & clear session)
  const handleProviderLogout = async () => {
    const confirmLogout = window.confirm(
      language === 'te'
        ? 'మీరు లాగ్ అవుట్ చేయాలనుకుంటున్నారా? మీ హోదా ఆఫ్‌లైన్‌కి మార్చబడుతుంది.'
        : 'Are you sure you want to log out? Your status will be clocked OFFLINE.'
    );
    if (!confirmLogout) return;

    try {
      const token = localStorage.getItem('saarathi_provider_token');
      await fetch('/api/provider/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ providerId: activeProviderId })
      });
    } catch (e) {}

    localStorage.removeItem('saarathi_provider_token');
    if (onLogout) {
      onLogout();
    }
  };

  const handleUploadKyc = async () => {
    try {
      const res = await fetch('/api/provider/kyc/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: activeProvider.id,
          docType: 'commercial_license',
          docNumber: 'AP/DOC/2026/01'
        })
      });
      if (res.ok) {
        setDocSubmitted(true);
      }
    } catch (e) {
      setDocSubmitted(true);
    }
  };

  // 1. Accept Incoming Request
  const handleAcceptJob = async (jobId: string) => {
    if ((activeProvider.verification_status || activeProvider.status) !== 'verified') {
      alert('Action blocked: Unverified providers cannot accept restricted service requests.');
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rides/${jobId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: activeProvider.id })
      });
      if (res.ok) {
        const data = await res.json();
        setActiveRide(data.booking || { id: jobId, status: 'accepted' });
        setActiveTab('active_trip');
        setAvailableRequests(prev => prev.filter(r => r.id !== jobId));
      } else {
        const err = await res.json();
        alert(err.error || 'Could not accept ride');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
      loadDashboardData();
    }
  };

  // 2. Mark Arrived at Pickup
  const handleMarkArrived = async () => {
    if (!activeRide) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rides/${activeRide.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'arrived', providerId: activeProvider.id })
      });
      if (res.ok) {
        setActiveRide((prev: any) => ({ ...prev, status: 'arrived' }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  // 3. Verify OTP with Backend (Dynamic Cryptographic Verification)
  const handleVerifyOtp = async () => {
    if (!activeRide) return;
    if (!otpInput.trim() || otpInput.trim().length !== 4) {
      setOtpError('Please enter the 4-digit OTP shown on the customer screen.');
      return;
    }
    setActionLoading(true);
    setOtpError('');
    try {
      const res = await fetch(`/api/rides/${activeRide.id}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: otpInput.trim(), providerId: activeProvider.id })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveRide((prev: any) => ({ ...prev, status: 'in_progress' }));
        setOtpInput('');
        setOtpError('');
      } else {
        setOtpError(data.error || 'Invalid OTP. Please check with customer.');
      }
    } catch (e: any) {
      setOtpError('Network error verifying OTP');
    } finally {
      setActionLoading(false);
    }
  };

  // 4. Complete Ride
  const handleCompleteRide = async () => {
    if (!activeRide) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rides/${activeRide.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: activeProvider.id })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.paymentStatus === 'paid') {
          // If already paid via UPI, clear active ride immediately and refresh
          setActiveRide(null);
          loadDashboardData();
          alert('Ride completed and payment settled online!');
        } else {
          // Cash pending confirmation
          setActiveRide((prev: any) => ({
            ...prev,
            status: 'completed',
            payment_status: 'pending'
          }));
        }
      } else {
        alert(data.error || 'Error completing ride');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  // 5. Confirm Cash Received
  const handleConfirmCash = async () => {
    if (!activeRide) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rides/${activeRide.id}/confirm-cash`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: activeProvider.id })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`Cash payment of ₹${data.amount || activeRide.fare_amount} confirmed! Ride moved to completed history.`);
        setActiveRide(null);
        loadDashboardData();
      } else {
        alert(data.error || 'Error confirming cash payment');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] pb-20 text-slate-800">
      {/* Top Provider Bar */}
      <div className="bg-[#087F72] text-white px-5 pt-4 pb-6 shadow-md">
        <div className="max-w-4xl mx-auto space-y-3">
          {/* Provider Bar Top Controls: Persona Switcher, Status Controls & Logout */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center font-black text-sm shadow-inner">
                {(activeProvider.full_name || activeProvider.name || 'P').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-white">{activeProvider.full_name || activeProvider.name}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/20 text-teal-100 font-bold uppercase">
                    {activeProvider.category_code || activeProvider.category || 'Partner'}
                  </span>
                </div>
                <span className="text-[10px] text-emerald-200 block">
                  {activeProvider.vehicle_number || activeProvider.vehicle || activeProvider.qualification || 'AP Certified Captain'}
                </span>
              </div>

              <button
                type="button"
                onClick={loadDashboardData}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors ml-1"
                title="Refresh dashboard data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Availability Status Display & Direct Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Status Badge */}
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-black/25 border border-white/20">
                {availabilityStatus === 'ONLINE' ? (
                  <>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-emerald-300">ONLINE</span>
                  </>
                ) : availabilityStatus === 'BUSY' ? (
                  <>
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                    <span className="text-amber-300">ON TRIP (BUSY)</span>
                  </>
                ) : (
                  <>
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                    <span className="text-slate-300">OFFLINE</span>
                  </>
                )}
              </div>

              {/* Status Action Buttons */}
              {availabilityStatus !== 'ONLINE' ? (
                <button
                  type="button"
                  onClick={() => handleSetAvailability('ONLINE')}
                  disabled={actionLoading}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 font-black text-xs transition-all shadow flex items-center gap-1.5 cursor-pointer"
                  title={(activeProvider.verification_status || activeProvider.status) !== 'verified' ? 'Account verification pending' : 'Clock in ONLINE to receive nearby requests'}
                >
                  {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                  <span>{actionLoading ? 'UPDATING...' : 'GO ONLINE'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetAvailability('OFFLINE')}
                  disabled={actionLoading}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-black text-xs transition-all shadow flex items-center gap-1.5 cursor-pointer"
                  title="Clock out OFFLINE"
                >
                  {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                  <span>{actionLoading ? 'UPDATING...' : 'GO OFFLINE'}</span>
                </button>
              )}

              {/* Explicit Provider Logout Button */}
              <button
                type="button"
                onClick={handleProviderLogout}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1 border border-white/20 transition-all"
                title="Clock out and Log Out of Provider Portal"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>

          {/* Provider Card Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white text-[#087F72] flex items-center justify-center font-black text-2xl shadow-lg">
                {(activeProvider.fullName || activeProvider.full_name || activeProvider.name || 'P').charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-white m-0">
                    {activeProvider.fullName || activeProvider.full_name || activeProvider.name}
                  </h2>
                  {(activeProvider.verification_status || activeProvider.status) === 'verified' ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-300 text-slate-950 text-[10px] font-black uppercase flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> {t.verified}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {t.pendingVerification}
                    </span>
                  )}
                </div>
                <p className="text-xs text-emerald-100 font-medium">
                  {activeProvider.qualification || 'Commercial Driving Licence'}
                </p>
                <p className="text-[11px] text-teal-200">
                  {activeProvider.vehicle_type ? `${activeProvider.vehicle_type} (${activeProvider.vehicle_number})` : activeProvider.vehicle} • {activeProvider.service_area || activeProvider.area || 'Visakhapatnam'}
                </p>
              </div>
            </div>

            <div className="hidden sm:block text-right">
              <span className="text-2xl font-black text-white">₹{providerStats.earnings}</span>
              <p className="text-xs text-emerald-100">Total Earnings ({providerStats.trips} trips)</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-3 space-y-4">
        {/* Verification Warning Alert if Provider is Pending */}
        {(activeProvider.verification_status || activeProvider.status) !== 'verified' && (
          <div className="p-4 bg-amber-50 rounded-2xl border-2 border-amber-400 text-amber-950 flex items-start gap-3 shadow-md">
            <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-black">Account Verification in Progress</h4>
              <p className="text-xs leading-relaxed">
                As per safety and regulatory compliance, professional medical and transportation providers must have their state council registrations and driving badges approved by the Saarathi operations desk before accepting customer bookings.
              </p>
              <button
                onClick={() => setActiveTab('kyc')}
                className="mt-1 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow"
              >
                View / Upload KYC Documents
              </button>
            </div>
          </div>
        )}

        {/* Dashboard Navigation Tabs - 5 Distinct Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm text-xs font-bold">
          <button
            onClick={() => setActiveTab('requests')}
            className={`py-2 px-2.5 rounded-xl transition-all truncate text-center ${
              activeTab === 'requests'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            1. New Requests ({availableRequests.length})
          </button>
          <button
            onClick={() => setActiveTab('active_trip')}
            className={`py-2 px-2.5 rounded-xl transition-all truncate text-center ${
              activeTab === 'active_trip'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            2. Active Service {activeRide ? '●' : ''}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-2 px-2.5 rounded-xl transition-all truncate text-center ${
              activeTab === 'history'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            3. Ride History ({completedRides.length})
          </button>
          <button
            onClick={() => setActiveTab('earnings')}
            className={`py-2 px-2.5 rounded-xl transition-all truncate text-center ${
              activeTab === 'earnings'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            4. Earnings (₹{providerStats.earnings})
          </button>
          <button
            onClick={() => setActiveTab('kyc')}
            className={`py-2 px-2.5 rounded-xl transition-all truncate text-center ${
              activeTab === 'kyc'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            5. KYC & Licenses
          </button>
        </div>

        {/* TAB 1: LIVE RADAR / INCOMING REQUESTS */}
        {activeTab === 'requests' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-800 uppercase">Incoming Nearby Requests</h3>
              <span className="text-xs font-semibold text-emerald-700">
                {isOnline ? 'Radar Active • Real-time DB Dispatch' : 'Go Online to receive requests'}
              </span>
            </div>

            {isOnline ? (
              availableRequests.length > 0 ? (
                <div className="space-y-3">
                  {availableRequests.map(job => (
                    <div
                      key={job.id}
                      className="p-4 rounded-3xl border-2 border-slate-200 hover:border-slate-300 bg-white shadow-md transition-all"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2.5 rounded-2xl bg-[#123B5D] text-white">
                            <Bike className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-slate-900 text-sm">
                                {job.passenger_name
                                  ? `${job.passenger_name} (via ${job.customer_name || 'Customer'})`
                                  : (job.customer_name || 'Verified Customer')}
                              </h4>
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase">
                                {job.category_code || 'ride'}
                              </span>
                            </div>
                            {job.passenger_phone && (
                              <span className="text-[10px] text-blue-700 font-semibold block">
                                Passenger Phone: +91 {job.passenger_phone} {job.passenger_relationship ? `(${job.passenger_relationship})` : ''}
                              </span>
                            )}
                            {job.patient_name && (
                              <span className="text-[10px] text-red-700 font-semibold block">
                                Patient: {job.patient_name} {job.assistance_type ? `• ${job.assistance_type}` : ''}
                              </span>
                            )}
                            <span className="text-xs text-slate-500 font-medium">
                              {job.distance_km || 4.2} km • {job.payment_method ? `Mode: ${job.payment_method.toUpperCase()}` : 'Cash'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-base font-black text-[#123B5D]">
                            ₹{job.fare_amount || 54}
                          </span>
                          <p className="text-[10px] text-slate-400">Net Fare</p>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 text-xs space-y-1.5">
                        <div className="flex items-center gap-2 text-slate-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" />
                          <span className="font-semibold truncate">{job.pickup_address}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 flex-shrink-0" />
                          <span className="truncate">{job.drop_address || 'Destination'}</span>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="mt-4 flex items-center gap-3">
                        <button
                          disabled={actionLoading}
                          onClick={() => handleAcceptJob(job.id)}
                          className="flex-1 py-3 px-4 rounded-2xl font-black text-xs text-white shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 bg-[#087F72] hover:bg-[#065F55]"
                        >
                          <CheckCircle className="w-4 h-4" />
                          <span>{t.accept}</span>
                        </button>

                        <button
                          onClick={() => setAvailableRequests(jobs => jobs.filter(j => j.id !== job.id))}
                          className="py-3 px-4 rounded-2xl border border-slate-300 hover:bg-slate-100 font-bold text-xs text-slate-600 transition-colors"
                        >
                          {t.reject}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 space-y-2">
                  <Navigation className="w-10 h-10 text-emerald-400 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-700">No new ride requests available.</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Waiting for nearby {activeProvider.category_code || 'service'} requests from customers in your area.
                  </p>
                </div>
              )
            ) : (
              <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
                <Power className="w-12 h-12 text-slate-300 mx-auto" />
                <h4 className="text-base font-bold text-slate-700">You Are Currently Offline</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Turn your status Online to begin receiving nearby ride bookings, home medical visits and emergency assistance alerts.
                </p>
                <button
                  onClick={() => handleSetAvailability('ONLINE')}
                  className="px-5 py-2.5 rounded-xl bg-[#087F72] hover:bg-emerald-800 text-white font-bold text-xs shadow"
                >
                  Go Online Now
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ACTIVE SERVICE PROGRESSION */}
        {activeTab === 'active_trip' && (
          <div className="space-y-4">
            {activeRide ? (
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-md space-y-4">
                {/* Status Bar */}
                <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Navigation className="w-5 h-5 text-emerald-700" />
                    <div>
                      <h4 className="text-xs font-bold text-emerald-950 uppercase">Current Service Stage</h4>
                      <p className="text-xs text-emerald-700 font-black">
                        {(activeRide.status === 'accepted' || activeRide.status === 'en_route') && 'Navigating to Customer Pickup Point'}
                        {activeRide.status === 'arrived' && 'Arrived at Pickup • Awaiting Customer Start OTP'}
                        {(activeRide.status === 'in_progress' || activeRide.status === 'started') && 'Trip in Progress to Destination'}
                        {activeRide.status === 'completed' && 'Trip Completed • Payment Settlement'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black text-[#123B5D]">₹{activeRide.fare_amount || 54} Fare</span>
                    <span className="text-[10px] block font-bold text-slate-500 uppercase">
                      {activeRide.payment_method || 'Cash'}
                    </span>
                  </div>
                </div>

                {/* Rider Contact Card */}
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">
                      {activeRide.passenger_name ? 'Passenger (via Customer)' : 'Customer'}
                    </span>
                    <h5 className="font-bold text-slate-900 text-sm">
                      {activeRide.passenger_name
                        ? `${activeRide.passenger_name} (via ${activeRide.customer_name || 'Customer'})`
                        : (activeRide.customer_name || 'Verified Customer')}
                    </h5>
                    {activeRide.passenger_phone && (
                      <p className="text-xs text-blue-800 font-semibold">
                        Passenger: +91 {activeRide.passenger_phone} ({activeRide.passenger_relationship || 'Family'})
                      </p>
                    )}
                    {activeRide.patient_name && (
                      <p className="text-xs text-red-700 font-bold">
                        Patient: {activeRide.patient_name} {activeRide.assistance_type ? `• Assistance: ${activeRide.assistance_type}` : ''}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 mt-0.5">{activeRide.pickup_address}</p>
                  </div>
                  <a
                    href={`tel:${activeRide.passenger_phone || activeRide.customer_phone || '9849012345'}`}
                    className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow flex-shrink-0"
                    title="Call"
                  >
                    <PhoneCall className="w-4 h-4" />
                  </a>
                </div>

                {/* Live Navigation Map */}
                <MapViewer
                  customerLat={activeRide.pickup_lat || 16.5062}
                  customerLng={activeRide.pickup_lng || 80.6480}
                  customerAddress={activeRide.pickup_address}
                  destinationLat={activeRide.drop_lat}
                  destinationLng={activeRide.drop_lng}
                  driverLat={16.9950}
                  driverLng={81.7850}
                  driverType="bike"
                  height="200px"
                />

                {/* OTP Validation for Starting Trip */}
                {activeRide.status === 'arrived' && (
                  <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 space-y-2">
                    <label className="text-xs font-bold text-blue-950 block">
                      Enter 4-Digit Ride Start OTP Provided by Rider
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={4}
                        value={otpInput}
                        onChange={e => setOtpInput(e.target.value)}
                        placeholder="4 digits"
                        className="px-3 py-2 rounded-xl border border-blue-300 font-mono text-center tracking-widest font-black text-sm w-32 focus:outline-none bg-white"
                      />
                      <button
                        disabled={actionLoading}
                        onClick={handleVerifyOtp}
                        className="py-2 px-4 rounded-xl bg-[#123B5D] hover:bg-blue-900 text-white font-bold text-xs shadow flex items-center gap-1.5"
                      >
                        {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Verify & Start Ride</span>
                      </button>
                    </div>
                    {otpError && <p className="text-xs text-red-600 font-bold">{otpError}</p>}
                  </div>
                )}

                {/* Progression Action Steps */}
                <div className="pt-2">
                  {(activeRide.status === 'accepted' || activeRide.status === 'en_route') && (
                    <button
                      disabled={actionLoading}
                      onClick={handleMarkArrived}
                      className="w-full py-3 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] text-white font-black text-xs shadow transition-all flex items-center justify-center gap-1.5"
                    >
                      {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>I Have Arrived at Pickup Point</span>
                    </button>
                  )}

                  {(activeRide.status === 'in_progress' || activeRide.status === 'started') && (
                    <button
                      disabled={actionLoading}
                      onClick={handleCompleteRide}
                      className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow transition-all flex items-center justify-center gap-1.5"
                    >
                      {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Reached Destination • Complete Trip</span>
                    </button>
                  )}

                  {/* Cash Collection Step if ride completed and payment is cash/pending */}
                  {activeRide.status === 'completed' && activeRide.payment_status === 'pending' && (
                    <div className="p-4 bg-amber-50 rounded-2xl border-2 border-amber-300 text-center space-y-3">
                      <Wallet className="w-8 h-8 text-amber-600 mx-auto" />
                      <div>
                        <h4 className="text-sm font-black text-amber-950">Cash Collection Pending</h4>
                        <p className="text-xs text-amber-800 font-medium mt-0.5">
                          Please collect <strong className="text-slate-900 text-base font-black">₹{activeRide.fare_amount || 54}</strong> in cash from the rider.
                        </p>
                      </div>

                      <button
                        disabled={actionLoading}
                        onClick={handleConfirmCash}
                        className="w-full py-3 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2"
                      >
                        {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                        <CheckCircle className="w-4 h-4" />
                        <span>Confirm Cash Received (₹{activeRide.fare_amount || 54})</span>
                      </button>
                    </div>
                  )}

                  {/* UPI Online Paid confirmation */}
                  {activeRide.status === 'completed' && activeRide.payment_status === 'paid' && (
                    <div className="p-4 bg-emerald-100 rounded-2xl text-center space-y-2">
                      <CheckCircle className="w-8 h-8 text-emerald-700 mx-auto" />
                      <h4 className="text-sm font-black text-emerald-950">Trip Successfully Settled!</h4>
                      <p className="text-xs text-emerald-800">
                        Fare of ₹{activeRide.fare_amount || 54} received and credited to your earnings.
                      </p>
                      <button
                        onClick={() => {
                          setActiveRide(null);
                          setActiveTab('requests');
                          loadDashboardData();
                        }}
                        className="mt-2 py-2 px-4 rounded-xl bg-[#087F72] text-white font-bold text-xs"
                      >
                        Ready for Next Request
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-3xl border border-slate-200">
                <Navigation className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-700">No Active Service In Progress</h4>
                <p className="text-xs text-slate-500 mt-1">Accept a request from the Live Radar to manage navigation and trip lifecycle.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RIDE HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase">Completed Service History</h4>
                  <p className="text-[11px] text-slate-500">All trips completed and settled in Andhra Pradesh</p>
                </div>
                <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full font-bold">
                  {completedRides.length} Recorded
                </span>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {completedRides.length > 0 ? (
                  completedRides.map((ride: any) => (
                    <div key={ride.id} className="py-3 flex items-start justify-between">
                      <div className="space-y-1">
                        <span className="font-bold text-slate-800 block">
                          {ride.pickup_address} → {ride.drop_address || 'Destination'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                          <span>{ride.distance_km || 4.2} km</span>
                          <span>•</span>
                          <span className="uppercase font-semibold">{ride.payment_method || 'CASH'}</span>
                          <span>•</span>
                          <span>{new Date(ride.created_at).toLocaleString()}</span>
                          {ride.passenger_name && (
                            <>
                              <span>•</span>
                              <span className="text-blue-700 font-bold">Passenger: {ride.passenger_name}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-emerald-700 text-sm block">+₹{ride.fare_amount}</span>
                        <span className="text-[9px] text-slate-400 font-medium">Settled</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-slate-400 text-xs space-y-1">
                    <Navigation className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="font-semibold text-slate-600">No completed trips recorded yet.</p>
                    <p className="text-[11px]">When you finish trips, they will automatically appear here.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: EARNINGS & SETTLEMENTS */}
        {activeTab === 'earnings' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 text-center shadow-sm">
                <DollarSign className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                <span className="text-lg font-black text-slate-900 block">₹{providerStats.earnings}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase">Total Earnings</span>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200 text-center shadow-sm">
                <Navigation className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                <span className="text-lg font-black text-slate-900 block">{providerStats.trips}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase">Completed Services</span>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200 text-center shadow-sm">
                <Star className="w-5 h-5 text-amber-500 mx-auto mb-1 fill-amber-400" />
                <span className="text-lg font-black text-slate-900 block">★ {providerStats.rating}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase">Customer Rating</span>
              </div>
            </div>

            {/* Daily & Weekly Payout Summary */}
            <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase">Payout & Direct Bank Settlement</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold uppercase">Daily Settlement</span>
                  <div className="text-base font-black text-[#123B5D]">₹{Math.round(providerStats.earnings * 0.4)}</div>
                  <span className="text-[10px] text-emerald-600 font-semibold">Credited to Registered UPI</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold uppercase">Weekly Net Total</span>
                  <div className="text-base font-black text-[#123B5D]">₹{providerStats.earnings}</div>
                  <span className="text-[10px] text-slate-500">100% Platform Fee Subsidy</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: KYC & LICENCES */}
        {activeTab === 'kyc' && (
          <KycDocumentUploadView
            language={language}
            provider={activeProvider}
            onKycUpdated={loadDashboardData}
          />
        )}
      </div>
    </div>
  );
};