import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { CustomerHome } from './components/CustomerApp/CustomerHome';
import { ProviderDashboard } from './components/ProviderApp/ProviderDashboard';
import { AdminDashboard } from './components/AdminApp/AdminDashboard';
import { SosModal } from './components/CustomerApp/SosModal';
import { RideBookingModal } from './components/CustomerApp/RideBookingModal';
import { HealthBookingModal } from './components/CustomerApp/HealthBookingModal';
import { ElderCareModal } from './components/CustomerApp/ElderCareModal';
import { HelpRequestModal } from './components/CustomerApp/HelpRequestModal';
import { MedicineModal } from './components/CustomerApp/MedicineModal';
import { BloodConnectModal } from './components/CustomerApp/BloodConnectModal';
import { ProfileModal } from './components/CustomerApp/ProfileModal';
import { FamilyCircleModal } from './components/CustomerApp/FamilyCircleModal';
import { SafetyPassportModal } from './components/CustomerApp/SafetyPassportModal';
import { CommunityHeroesModal } from './components/CustomerApp/CommunityHeroesModal';
import { AuthModal } from './components/CustomerApp/AuthModal';
import { WelcomeAuthScreen } from './components/CustomerApp/WelcomeAuthScreen';
import { ProviderWelcomeAuthScreen } from './components/ProviderApp/ProviderWelcomeAuthScreen';
import { LocationSelectModal } from './components/CustomerApp/LocationSelectModal';
import { FloatingAiButton } from './components/CustomerApp/FloatingAiButton';
import { SaarathiAiDrawer } from './components/CustomerApp/SaarathiAiDrawer';
import { AccountSwitchModal } from './components/CustomerApp/AccountSwitchModal';
import { saveAccount, removeSavedAccount, setActiveAccountId, SavedAccount } from './utils/accountManager';
import { Loader2 } from 'lucide-react';
import { AppRole, Language, User, EmergencyContact, Booking, EmergencyIncident, UserLocation } from './types';

export function App() {
  const [currentRole, setCurrentRole] = useState<AppRole>('customer');
  const [language, setLanguage] = useState<Language>('te'); // Default Telugu for AP launch
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(true);

  // Customer Authentication State (Mandatory Gate)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!localStorage.getItem('saarathi_token');
  });
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [activeUser, setActiveUser] = useState<User | null>(null);

  // Provider Partner Authentication State (Independent Session)
  const [isProviderAuthenticated, setIsProviderAuthenticated] = useState<boolean>(() => {
    return !!localStorage.getItem('saarathi_provider_token');
  });
  const [activeProviderUser, setActiveProviderUser] = useState<any | null>(null);

  // Central Dynamic Location State
  const [userLocation, setUserLocation] = useState<UserLocation>({
    lat: 16.5062,
    lng: 80.6480,
    address: 'Detecting actual device GPS in Andhra Pradesh...',
    city: 'Andhra Pradesh',
    district: 'Andhra Pradesh',
    state: 'Andhra Pradesh',
    accuracy: null,
    isLoading: false,
    permissionStatus: 'prompt',
    errorMessage: null
  });

  const [showLocationModal, setShowLocationModal] = useState<boolean>(false);

  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([
    { id: 'ec-1', name: 'Emergency Family Member', relationship: 'Family', phone: '9849098765', is_primary: 1 }
  ]);

  // Real-time Device GPS Detection
  const detectDeviceGps = () => {
    if (!navigator.geolocation) {
      setUserLocation(prev => ({
        ...prev,
        isLoading: false,
        permissionStatus: 'unavailable',
        errorMessage: 'Geolocation is not supported by your browser.'
      }));
      setShowLocationModal(true);
      return;
    }

    setUserLocation(prev => ({ ...prev, isLoading: true, errorMessage: null }));

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracy = pos.coords.accuracy;

        try {
          const res = await fetch(`/api/location/reverse-geocode?lat=${lat}&lng=${lng}`);
          if (res.ok) {
            const data = await res.json();
            setUserLocation({
              lat,
              lng,
              address: data.formattedAddress,
              city: data.city,
              district: data.district,
              state: data.state,
              accuracy,
              isLoading: false,
              permissionStatus: 'granted',
              errorMessage: null
            });
            return;
          }
        } catch (e) {}

        setUserLocation({
          lat,
          lng,
          address: `GPS (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E), Andhra Pradesh`,
          city: 'Andhra Pradesh',
          district: 'Andhra Pradesh',
          state: 'Andhra Pradesh',
          accuracy,
          isLoading: false,
          permissionStatus: 'granted',
          errorMessage: null
        });
      },
      (err) => {
        let msg = 'Location access is required. Please select your location manually.';
        let status: 'denied' | 'unavailable' = 'unavailable';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Location permission was denied. Please select or search your city.';
          status = 'denied';
        }
        setUserLocation(prev => ({
          ...prev,
          isLoading: false,
          permissionStatus: status,
          errorMessage: msg
        }));
        // If GPS is unavailable or denied, prompt user to select location manually
        setShowLocationModal(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Active Live Services
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [activeSos, setActiveSos] = useState<EmergencyIncident | null>(null);
  const [acceptedHelper, setAcceptedHelper] = useState<any | null>(null);

  const fetchActiveRide = async () => {
    try {
      const token = localStorage.getItem('saarathi_token');
      const res = await fetch('/api/rides/active', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (data.active && data.ride) {
          setActiveBooking(data.ride);
        } else {
          setActiveBooking(null);
        }
      }
    } catch (e) {
      console.error('Error syncing active ride:', e);
    }
  };

  // Check saved session on mount
  useEffect(() => {
    const token = localStorage.getItem('saarathi_token');
    if (token) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.user) {
          setActiveUser(data.user);
          setIsAuthenticated(true);
          saveAccount({
            id: data.user.id,
            userId: data.user.id,
            name: data.user.name,
            phone: data.user.phone,
            role: 'customer',
            token,
            lastActiveAt: new Date().toISOString()
          });
          if (data.emergencyContacts && data.emergencyContacts.length > 0) {
            setEmergencyContacts(data.emergencyContacts);
          }
          if (data.user.preferred_language) {
            setLanguage(data.user.preferred_language);
          }
          // After session verification, query device GPS and active ride
          detectDeviceGps();
          fetchActiveRide();
        } else {
          localStorage.removeItem('saarathi_token');
          setIsAuthenticated(false);
          setActiveUser(null);
        }
      })
      .catch(() => {
        setIsAuthenticated(false);
        setActiveUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
    } else {
      setIsAuthenticated(false);
      setActiveUser(null);
      setAuthChecking(false);
    }

    // Verify provider partner session if saved
    const provToken = localStorage.getItem('saarathi_provider_token');
    if (provToken) {
      fetch('/api/provider/me', {
        headers: { Authorization: `Bearer ${provToken}` }
      })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.provider) {
          setActiveProviderUser(data.provider);
          setIsProviderAuthenticated(true);
          saveAccount({
            id: data.provider.id,
            userId: data.provider.user_id || data.provider.id,
            name: data.provider.full_name || data.provider.name,
            phone: data.provider.phone,
            role: 'provider',
            token: provToken,
            providerId: data.provider.id,
            category: data.provider.category_code,
            vehicleNumber: data.provider.vehicle_number,
            verificationStatus: data.provider.verification_status,
            lastActiveAt: new Date().toISOString()
          });
        } else {
          localStorage.removeItem('saarathi_provider_token');
          setIsProviderAuthenticated(false);
          setActiveProviderUser(null);
        }
      })
      .catch(() => {
        // Retain state on temporary network issue
      });
    } else {
      setIsProviderAuthenticated(false);
      setActiveProviderUser(null);
    }
  }, []);

  const handleManualLocationChange = (loc: { lat: number; lng: number; address: string; city: string; district: string }) => {
    setUserLocation(prev => ({
      ...prev,
      lat: loc.lat,
      lng: loc.lng,
      address: loc.address,
      city: loc.city,
      district: loc.district,
      isLoading: false,
      permissionStatus: 'manual',
      errorMessage: null
    }));
  };

  const handleLoginSuccess = (user: User, token: string, extraData?: any) => {
    setActiveUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('saarathi_token', token);
    saveAccount({
      id: user.id,
      userId: user.id,
      name: user.name,
      phone: user.phone,
      role: 'customer',
      token,
      lastActiveAt: new Date().toISOString()
    });
    if (user.preferred_language) setLanguage(user.preferred_language);
    if (extraData?.emergencyContacts && extraData.emergencyContacts.length > 0) {
      setEmergencyContacts(extraData.emergencyContacts);
    }
    if (extraData?.profile?.city) {
      setUserLocation(prev => ({
        ...prev,
        city: extraData.profile.city,
        address: extraData.profile.address || `${extraData.profile.city}, Andhra Pradesh`
      }));
    }
    // Ask for location permission upon login and restore active ride
    detectDeviceGps();
    fetchActiveRide();
  };

  const handleSwitchAccount = async (account: SavedAccount) => {
    // 1. Clear current in-memory user-specific states to prevent any state leakage
    setActiveBooking(null);
    setActiveSos(null);
    setAcceptedHelper(null);
    setEmergencyContacts([]);
    setAiPrefillRide(null);
    setAiPrefillHealth(null);
    setAiPrefillMedicine(null);
    setAiPrefillBlood(null);
    setAiPrefillHelp(null);

    if (account.role === 'customer') {
      localStorage.setItem('saarathi_token', account.token);
      setActiveAccountId(account.id);

      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${account.token}` }
      });
      if (!res.ok) {
        removeSavedAccount(account.id);
        throw new Error('Saved session expired. Please sign in again.');
      }
      const data = await res.json();
      setActiveUser(data.user);
      setIsAuthenticated(true);
      setCurrentRole('customer');
      if (data.emergencyContacts && data.emergencyContacts.length > 0) {
        setEmergencyContacts(data.emergencyContacts);
      }
      if (data.user.preferred_language) {
        setLanguage(data.user.preferred_language);
      }
      detectDeviceGps();
      fetchActiveRide();
    } else if (account.role === 'provider') {
      localStorage.setItem('saarathi_provider_token', account.token);
      setActiveAccountId(account.id);

      const res = await fetch('/api/provider/me', {
        headers: { Authorization: `Bearer ${account.token}` }
      });
      if (!res.ok) {
        removeSavedAccount(account.id);
        throw new Error('Saved provider session expired. Please sign in again.');
      }
      const data = await res.json();
      setActiveProviderUser(data.provider);
      setIsProviderAuthenticated(true);
      setCurrentRole('provider');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('saarathi_token');
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setIsAuthenticated(false);
    setActiveUser(null);
    setEmergencyContacts([]);
    setActiveBooking(null);
    setActiveSos(null);
    setAcceptedHelper(null);
  };

  // Modals State
  const [showSosModal, setShowSosModal] = useState<boolean>(false);
  const [showRideModal, setShowRideModal] = useState<boolean>(false);
  const [showHealthModal, setShowHealthModal] = useState<boolean>(false);
  const [showCareModal, setShowCareModal] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showMedicineModal, setShowMedicineModal] = useState<boolean>(false);
  const [showBloodModal, setShowBloodModal] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [showFamilyCircleModal, setShowFamilyCircleModal] = useState<boolean>(false);
  const [showSafetyPassportModal, setShowSafetyPassportModal] = useState<boolean>(false);
  const [showCommunityHeroesModal, setShowCommunityHeroesModal] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showAiDrawer, setShowAiDrawer] = useState<boolean>(false);
  const [showAccountSwitchModal, setShowAccountSwitchModal] = useState<boolean>(false);

  // WebSocket Connection for Real-Time Event Dispatch
  useEffect(() => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(`ws://${window.location.hostname}:5000`);
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'EMERGENCY_STATUS_UPDATE') {
            if (payload.data.status === 'helper_accepted') {
              setAcceptedHelper(payload.data.helper);
            }
          } else if (payload.type === 'RIDE_STATUS_UPDATE') {
            if (payload.status === 'completed' && payload.paymentStatus === 'paid') {
              setActiveBooking(null);
            } else if (payload.status === 'cancelled' || payload.status === 'failed') {
              setActiveBooking(null);
            } else {
              setActiveBooking(prev => {
                if (!prev || prev.id !== payload.bookingId) return prev;
                return {
                  ...prev,
                  status: payload.status,
                  payment_status: payload.paymentStatus || prev.payment_status,
                  provider_name: payload.providerName || prev.provider_name,
                  vehicle_type: payload.vehicleType || prev.vehicle_type,
                  vehicle_number: payload.vehicleNumber || prev.vehicle_number,
                  provider_phone: payload.providerPhone || prev.provider_phone
                };
              });
            }
          } else if (payload.type === 'PAYMENT_CONFIRMED') {
            setActiveBooking(prev => {
              if (prev && prev.id === payload.bookingId) {
                return null;
              }
              return prev;
            });
          }
        } catch (e) {}
      };
    } catch (e) {}
    return () => {
      if (ws) ws.close();
    };
  }, []);

  // API Handlers
  const handleTriggerSos = async (data: { customerName: string; customerPhone: string; lat: number; lng: number; address: string }) => {
    try {
      const res = await fetch('/api/sos/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (res.ok) {
        const json = await res.json();
        const incident: EmergencyIncident = {
          id: json.incidentId,
          customer_id: activeUser ? activeUser.id : 'user-cust-1',
          customer_name: data.customerName,
          customer_phone: data.customerPhone,
          lat: data.lat,
          lng: data.lng,
          address: data.address,
          current_radius_km: json.currentRadiusKm || 2.0,
          status: 'active',
          escalation_level: json.escalationLevel || 1,
          created_at: new Date().toISOString()
        };
        setActiveSos(incident);
        return json;
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancelSos = async (incidentId: string, reason: string, isFalseAlarm: boolean) => {
    try {
      await fetch('/api/sos/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidentId, reason, isFalseAlarm })
      });
    } catch (e) {}
    setActiveSos(null);
    setAcceptedHelper(null);
  };

  const handleExpandRadius = async (incidentId: string, radiusKm: number) => {
    try {
      const res = await fetch('/api/sos/expand-radius', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidentId, radiusKm })
      });
      if (res.ok) {
        const json = await res.json();
        setActiveSos(prev => prev ? { ...prev, current_radius_km: json.newRadiusKm, escalation_level: json.escalationLevel } : null);
      }
    } catch (e) {}
  };

  const handleRequestRide = async (data: any) => {
    try {
      const token = localStorage.getItem('saarathi_token');
      const res = await fetch('/api/rides/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(data)
      });
      if (res.ok) {
        const json = await res.json();
        const booking: Booking = {
          id: json.bookingId,
          service_module: 'MOVE',
          category_code: data.categoryCode,
          customer_id: activeUser ? activeUser.id : 'user-cust-1',
          customer_name: activeUser?.name || 'Citizen Rider',
          status: 'accepted',
          pickup_address: data.pickupAddress,
          pickup_lat: data.pickupLat,
          pickup_lng: data.pickupLng,
          drop_address: data.dropAddress,
          drop_lat: data.dropLat,
          drop_lng: data.dropLng,
          distance_km: json.distanceKm,
          fare_amount: json.estimatedFare,
          otp: json.otp,
          payment_method: data.paymentMethod || 'cash',
          payment_status: 'pending',
          created_at: new Date().toISOString()
        };
        setActiveBooking(booking);
        return json;
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePayPendingRide = async (bookingId: string) => {
    try {
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, method: 'upi' })
      });
      if (orderRes.ok) {
        const orderData = await orderRes.json();
        const verifyRes = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId,
            orderId: orderData.orderId,
            paymentId: `pay_mock_${Date.now()}`,
            signature: 'mock_signature_valid'
          })
        });
        if (verifyRes.ok) {
          fetchActiveRide();
          alert('Payment Successful! ₹' + (orderData.amount || '') + ' received via UPI. Ride moved to history.');
        }
      }
    } catch (e) {
      console.error('Payment error:', e);
    }
  };

  const handleCancelRide = async (bookingId: string) => {
    try {
      await fetch(`/api/rides/${bookingId}/cancel`, { method: 'POST' });
    } catch (e) {}
    setActiveBooking(null);
  };

  const handleAddContact = async (contact: { name: string; relationship: string; phone: string; is_primary: number }) => {
    const newContact: EmergencyContact = {
      id: `ec-${Date.now()}`,
      ...contact
    };
    setEmergencyContacts(prev => [...prev, newContact]);
  };

  const handleDeleteContact = async (id: string) => {
    setEmergencyContacts(prev => prev.filter(c => c.id !== id));
  };

  const handleUpdateProfile = async (data: any) => {
    setActiveUser(prev => prev ? { ...prev, name: data.name } : null);
  };

  // AI Prefill state for deep navigation into modals
  const [aiPrefillRide, setAiPrefillRide] = useState<{
    vehicle?: 'bike' | 'auto' | 'cab' | 'ambulance';
    pickupAddress?: string;
    pickupLat?: number;
    pickupLng?: number;
    dropAddress?: string;
    dropLat?: number;
    dropLng?: number;
  } | null>(null);

  const [aiPrefillHealth, setAiPrefillHealth] = useState<{
    tab?: 'doctor' | 'nurse';
    symptoms?: string;
  } | null>(null);

  const [aiPrefillMedicine, setAiPrefillMedicine] = useState<{
    notes?: string;
  } | null>(null);

  const [aiPrefillBlood, setAiPrefillBlood] = useState<{
    bloodGroup?: string;
  } | null>(null);

  const [aiPrefillHelp, setAiPrefillHelp] = useState<{
    helpType?: string;
  } | null>(null);

  // Execute Action suggested by Saarathi AI
  const handleExecuteAiAction = (action: any) => {
    // 1. Automatically close AI drawer to show target service screen
    setShowAiDrawer(false);

    // 2. Identify destination modal
    const dest = action.destinationModal || (
      action.type === 'CONFIRM_RIDE' ? 'ride' :
      action.type === 'CONFIRM_DOCTOR_VISIT' ? 'health' :
      action.type === 'TRIGGER_SOS' ? 'sos' :
      action.type === 'OPEN_BLOOD_CONNECT' ? 'blood' :
      action.type === 'RECORD_WELLNESS' ? 'care' :
      'ride'
    );

    // 3. Prepopulate data and navigate directly
    if (dest === 'ride') {
      const v = (action.categoryCode || action.serviceCategory || action.prefill?.vehicle || 'bike') as 'bike' | 'auto' | 'cab' | 'ambulance';
      setAiPrefillRide({
        vehicle: ['bike', 'auto', 'cab', 'ambulance'].includes(v) ? v : 'bike',
        pickupAddress: action.pickupAddress || action.prefill?.pickupAddress || userLocation.address,
        pickupLat: action.pickupLat || action.prefill?.pickupLat || userLocation.lat,
        pickupLng: action.pickupLng || action.prefill?.pickupLng || userLocation.lng,
        dropAddress: action.dropAddress || action.prefill?.dropAddress,
        dropLat: action.dropLat || action.prefill?.dropLat,
        dropLng: action.dropLng || action.prefill?.dropLng
      });
      setShowRideModal(true);
    } else if (dest === 'health') {
      setAiPrefillHealth({
        tab: action.serviceCategory === 'nurse' ? 'nurse' : 'doctor',
        symptoms: action.problemDescription || action.prefill?.symptoms || 'Doctor Home Consultation & Checkup'
      });
      setShowHealthModal(true);
    } else if (dest === 'sos') {
      setShowSosModal(true);
    } else if (dest === 'care') {
      setShowCareModal(true);
    } else if (dest === 'medicine') {
      setAiPrefillMedicine({
        notes: action.prefill?.notes || 'Prescription medicines delivery'
      });
      setShowMedicineModal(true);
    } else if (dest === 'blood') {
      setAiPrefillBlood({
        bloodGroup: action.bloodGroup || 'All'
      });
      setShowBloodModal(true);
    } else if (dest === 'help') {
      setAiPrefillHelp({
        helpType: action.prefill?.helpType || 'Essential Local Assistance'
      });
      setShowHelpModal(true);
    } else if (dest === 'family') {
      setShowFamilyCircleModal(true);
    } else if (dest === 'passport') {
      setShowSafetyPassportModal(true);
    }
  };

  // 1. Initial Authentication Check Loader
  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white space-y-3">
        <div className="w-16 h-16 rounded-3xl bg-white text-[#123B5D] flex items-center justify-center font-black text-3xl shadow-2xl animate-pulse">
          స
        </div>
        <div className="flex items-center gap-2 text-teal-300 text-xs font-bold">
          <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
          <span>Verifying Secure Session...</span>
        </div>
      </div>
    );
  }

  // 2. Mandatory Authentication Gate for Customer Screen
  if (!isAuthenticated && currentRole === 'customer') {
    return (
      <WelcomeAuthScreen
        language={language}
        onToggleLanguage={() => setLanguage(l => (l === 'en' ? 'te' : 'en'))}
        onLoginSuccess={handleLoginSuccess}
        onSwitchRole={setCurrentRole}
      />
    );
  }

  // 3. Authenticated Application Interface
  return (
    <div className="min-h-screen bg-slate-200/80 flex flex-col font-sans">
      {/* Top Universal Navbar */}
      <Header
        currentRole={currentRole}
        onSelectRole={setCurrentRole}
        language={language}
        onToggleLanguage={() => setLanguage(l => (l === 'en' ? 'te' : 'en'))}
        isMobileViewport={isMobileViewport}
        onToggleViewport={() => setIsMobileViewport(v => !v)}
        activeUser={activeUser}
        activeProviderUser={activeProviderUser}
        onOpenProfile={() => setShowProfileModal(true)}
        onOpenAccountSwitch={() => setShowAccountSwitchModal(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex justify-center items-start py-0 md:py-6">
        <div
          className={`w-full transition-all duration-300 ${
            isMobileViewport
              ? 'max-w-md bg-white min-h-[840px] md:rounded-[40px] md:shadow-2xl md:border-8 md:border-slate-800 overflow-hidden relative'
              : 'max-w-7xl mx-auto bg-white min-h-screen shadow-md rounded-2xl overflow-hidden'
          }`}
        >
          {/* Mobile Status Bar Simulation */}
          {isMobileViewport && (
            <div className="hidden md:flex items-center justify-between px-6 py-2 bg-slate-900 text-white text-[11px] font-semibold select-none">
              <span>9:41</span>
              <div className="w-20 h-4 bg-slate-800 rounded-full mx-auto" />
              <span>5G • 100%</span>
            </div>
          )}

          {/* Persona View Rendering */}
          {currentRole === 'customer' && (
            <CustomerHome
              language={language}
              onOpenSos={() => setShowSosModal(true)}
              onOpenRide={(v) => {
                if (v) setAiPrefillRide({ vehicle: v });
                setShowRideModal(true);
              }}
              onOpenHealth={(cat) => {
                if (cat) setAiPrefillHealth({ tab: cat });
                setShowHealthModal(true);
              }}
              onOpenCare={() => setShowCareModal(true)}
              onOpenHelp={() => setShowHelpModal(true)}
              onOpenMedicine={() => setShowMedicineModal(true)}
              onOpenBlood={() => setShowBloodModal(true)}
              onOpenProfile={() => setShowProfileModal(true)}
              onOpenAccountSwitch={() => setShowAccountSwitchModal(true)}
              onOpenAi={() => setShowAiDrawer(true)}
              onOpenFamilyCircle={() => setShowFamilyCircleModal(true)}
              onOpenSafetyPassport={() => setShowSafetyPassportModal(true)}
              onOpenCommunityHeroes={() => setShowCommunityHeroesModal(true)}
              onOpenAuth={() => setShowAuthModal(true)}
              activeBooking={activeBooking}
              activeSos={activeSos}
              user={activeUser}
              userLocation={userLocation}
              onRefreshGps={detectDeviceGps}
              onUpdateLocation={handleManualLocationChange}
              onOpenEditLocation={() => setShowLocationModal(true)}
              onRefreshActiveRide={fetchActiveRide}
              onPayPendingRide={handlePayPendingRide}
            />
          )}

          {currentRole === 'provider' && (
            !isProviderAuthenticated ? (
              <ProviderWelcomeAuthScreen
                language={language}
                onToggleLanguage={() => setLanguage(l => (l === 'en' ? 'te' : 'en'))}
                onLoginSuccess={(providerData, token) => {
                  setIsProviderAuthenticated(true);
                  setActiveProviderUser(providerData);
                  localStorage.setItem('saarathi_provider_token', token);
                  saveAccount({
                    id: providerData.id,
                    userId: providerData.user_id || providerData.id,
                    name: providerData.full_name || providerData.name,
                    phone: providerData.phone,
                    role: 'provider',
                    token,
                    providerId: providerData.id,
                    category: providerData.category_code,
                    vehicleNumber: providerData.vehicle_number,
                    verificationStatus: providerData.verification_status,
                    lastActiveAt: new Date().toISOString()
                  });
                }}
                onSwitchRole={setCurrentRole}
              />
            ) : (
              <ProviderDashboard
                language={language}
                initialProvider={activeProviderUser}
                onLogout={() => {
                  setIsProviderAuthenticated(false);
                  setActiveProviderUser(null);
                  localStorage.removeItem('saarathi_provider_token');
                }}
              />
            )
          )}

          {currentRole === 'admin' && (
            <AdminDashboard language={language} />
          )}
        </div>
      </main>

      {/* FLOATING SAARATHI AI ASSISTANT BUTTON (Rendered only on Customer Screens) */}
      {isAuthenticated && currentRole === 'customer' && (
        <FloatingAiButton
          onClick={() => setShowAiDrawer(true)}
          isOpen={showAiDrawer}
          language={language}
        />
      )}

      {/* Customer Modals */}
      <SosModal
        isOpen={showSosModal}
        onClose={() => setShowSosModal(false)}
        language={language}
        user={activeUser}
        userLocation={userLocation}
        onTriggerSos={handleTriggerSos}
        onCancelSos={handleCancelSos}
        onExpandRadius={handleExpandRadius}
        activeIncident={activeSos}
        acceptedHelper={acceptedHelper}
      />

      <RideBookingModal
        isOpen={showRideModal}
        onClose={() => {
          setShowRideModal(false);
          setAiPrefillRide(null);
        }}
        language={language}
        currentUser={activeUser}
        userLocation={userLocation}
        onRequestRide={handleRequestRide}
        activeBooking={activeBooking}
        onCancelRide={handleCancelRide}
        onResetActiveBooking={() => setActiveBooking(null)}
        initialVehicle={aiPrefillRide?.vehicle}
        initialPickupAddress={aiPrefillRide?.pickupAddress}
        initialPickupLat={aiPrefillRide?.pickupLat}
        initialPickupLng={aiPrefillRide?.pickupLng}
        initialDropAddress={aiPrefillRide?.dropAddress}
        initialDropLat={aiPrefillRide?.dropLat}
        initialDropLng={aiPrefillRide?.dropLng}
      />

      <HealthBookingModal
        isOpen={showHealthModal}
        onClose={() => {
          setShowHealthModal(false);
          setAiPrefillHealth(null);
        }}
        language={language}
        user={activeUser}
        userLocation={userLocation}
        initialCategory={aiPrefillHealth?.tab}
        initialSymptoms={aiPrefillHealth?.symptoms}
      />

      <ElderCareModal
        isOpen={showCareModal}
        onClose={() => setShowCareModal(false)}
        language={language}
        user={activeUser}
        userLocation={userLocation}
        onTriggerSos={() => {
          setShowCareModal(false);
          setShowSosModal(true);
        }}
      />

      <HelpRequestModal
        isOpen={showHelpModal}
        onClose={() => {
          setShowHelpModal(false);
          setAiPrefillHelp(null);
        }}
        language={language}
        userLocation={userLocation}
        initialHelpType={aiPrefillHelp?.helpType}
      />

      <MedicineModal
        isOpen={showMedicineModal}
        onClose={() => {
          setShowMedicineModal(false);
          setAiPrefillMedicine(null);
        }}
        language={language}
        user={activeUser}
        userLocation={userLocation}
        initialNotes={aiPrefillMedicine?.notes}
      />

      <BloodConnectModal
        isOpen={showBloodModal}
        onClose={() => {
          setShowBloodModal(false);
          setAiPrefillBlood(null);
        }}
        language={language}
        user={activeUser}
        userLocation={userLocation}
        initialBloodGroup={aiPrefillBlood?.bloodGroup}
      />

      <FamilyCircleModal
        isOpen={showFamilyCircleModal}
        onClose={() => setShowFamilyCircleModal(false)}
        language={language}
        user={activeUser}
        userLocation={userLocation}
      />

      <SafetyPassportModal
        isOpen={showSafetyPassportModal}
        onClose={() => setShowSafetyPassportModal(false)}
        language={language}
        user={activeUser}
        userLocation={userLocation}
      />

      <CommunityHeroesModal
        isOpen={showCommunityHeroesModal}
        onClose={() => setShowCommunityHeroesModal(false)}
        language={language}
        userLocation={userLocation}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        language={language}
        detectedCity={userLocation.city}
        detectedAddress={userLocation.address}
        onLoginSuccess={handleLoginSuccess}
      />

      <ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        language={language}
        user={activeUser}
        emergencyContacts={emergencyContacts}
        onAddContact={handleAddContact}
        onDeleteContact={handleDeleteContact}
        onUpdateProfile={handleUpdateProfile}
        onLogout={handleLogout}
        onOpenAccountSwitch={() => setShowAccountSwitchModal(true)}
      />

      {/* Account Switching & Multi-Profile Management Modal */}
      <AccountSwitchModal
        isOpen={showAccountSwitchModal}
        onClose={() => setShowAccountSwitchModal(false)}
        language={language}
        currentAccount={
          currentRole === 'provider' && activeProviderUser
            ? {
                id: activeProviderUser.id,
                name: activeProviderUser.full_name || activeProviderUser.name || 'Provider',
                phone: activeProviderUser.phone || '',
                role: 'provider',
                category: activeProviderUser.category_code
              }
            : (activeUser ? {
                id: activeUser.id,
                name: activeUser.name,
                phone: activeUser.phone,
                role: 'customer'
              } : null)
        }
        onSwitchAccount={handleSwitchAccount}
        onAddAnotherAccount={() => {
          if (currentRole === 'provider') {
            setIsProviderAuthenticated(false);
          } else {
            setShowAuthModal(true);
          }
        }}
        onOpenProfile={() => setShowProfileModal(true)}
        onLogout={currentRole === 'provider' ? () => {
          setIsProviderAuthenticated(false);
          setActiveProviderUser(null);
          localStorage.removeItem('saarathi_provider_token');
        } : handleLogout}
      />

      {/* Central Location Management Modal */}
      <LocationSelectModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        language={language}
        currentLocation={userLocation}
        onSelectLocation={handleManualLocationChange}
        onTriggerGps={detectDeviceGps}
      />

      {/* SAARATHI AI ASSISTANT DRAWER */}
      <SaarathiAiDrawer
        isOpen={showAiDrawer}
        onClose={() => setShowAiDrawer(false)}
        language={language}
        userCity={userLocation.city}
        userAddress={userLocation.address}
        userLat={userLocation.lat}
        userLng={userLocation.lng}
        onExecuteAction={handleExecuteAiAction}
      />
    </div>
  );
}

export default App;
