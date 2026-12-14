import React, { useState, useEffect, useRef } from 'react';
import {
  Bike,
  Car,
  ShieldCheck,
  MapPin,
  Navigation,
  Clock,
  CreditCard,
  Star,
  X,
  CheckCircle,
  PhoneCall,
  AlertCircle,
  Search,
  Loader2,
  Building2,
  Train,
  Cross,
  RotateCcw,
  Home,
  ThumbsUp
} from 'lucide-react';
import { Language, Booking, UserLocation, LocationSearchResult } from '../../types';
import { translations } from '../../translations';
import { MapViewer } from '../MapViewer';

interface RideBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  currentUser?: any;
  userLocation?: UserLocation;
  onRequestRide: (data: any) => Promise<any>;
  activeBooking: Booking | null;
  onCancelRide: (bookingId: string) => Promise<any>;
  onResetActiveBooking?: () => void;
  initialVehicle?: 'bike' | 'auto' | 'cab' | 'ambulance';
  initialPickupAddress?: string;
  initialPickupLat?: number;
  initialPickupLng?: number;
  initialDropAddress?: string;
  initialDropLat?: number;
  initialDropLng?: number;
}

// Distance utility
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(1.0, Math.round(R * c * 10) / 10);
}

export const RideBookingModal: React.FC<RideBookingModalProps> = ({
  isOpen,
  onClose,
  language,
  currentUser,
  userLocation,
  onRequestRide,
  activeBooking,
  onCancelRide,
  onResetActiveBooking,
  initialVehicle,
  initialPickupAddress,
  initialPickupLat,
  initialPickupLng,
  initialDropAddress,
  initialDropLat,
  initialDropLng
}) => {
  const t = translations[language];
  const [selectedVehicle, setSelectedVehicle] = useState<'bike' | 'auto' | 'cab' | 'ambulance'>(
    initialVehicle || 'bike'
  );

  // Dynamic Pickup State
  const [pickupAddress, setPickupAddress] = useState(
    initialPickupAddress || userLocation?.address || 'Current Location, Andhra Pradesh'
  );
  const [pickupLat, setPickupLat] = useState(initialPickupLat || userLocation?.lat || 16.5062);
  const [pickupLng, setPickupLng] = useState(initialPickupLng || userLocation?.lng || 80.6480);

  // Dynamic Drop State
  const defaultCity = userLocation?.city || 'City';
  const [dropAddress, setDropAddress] = useState(
    initialDropAddress || `${defaultCity} Central Railway Station / Bus Complex`
  );
  const [dropLat, setDropLat] = useState(initialDropLat || (userLocation?.lat || 16.5062) + 0.035);
  const [dropLng, setDropLng] = useState(initialDropLng || (userLocation?.lng || 80.6480) + 0.035);

  // "Who are you booking for?" (Uber / Rapido style)
  const [bookingFor, setBookingFor] = useState<'myself' | 'other'>('myself');
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [passengerRelationship, setPassengerRelationship] = useState('Family');
  const [shareTripUpdates, setShareTripUpdates] = useState(true);

  // Ambulance specific details
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [contactPersonName, setContactPersonName] = useState('');
  const [contactPersonPhone, setContactPersonPhone] = useState('');
  const [emergencyDescription, setEmergencyDescription] = useState('');
  const [assistanceType, setAssistanceType] = useState('Stretcher Transfer');
  const [accessibilityNotes, setAccessibilityNotes] = useState('');
  const [patientCondition, setPatientCondition] = useState('Stretcher Transfer');
  const [bookingFormError, setBookingFormError] = useState('');

  // Autocomplete States
  const [pickupInput, setPickupInput] = useState('');
  const [pickupSuggestions, setPickupSuggestions] = useState<LocationSearchResult[]>([]);
  const [isSearchingPickup, setIsSearchingPickup] = useState(false);
  const [showPickupDropdown, setShowPickupDropdown] = useState(false);
  const [pickupActiveIndex, setPickupActiveIndex] = useState(-1);

  const [dropInput, setDropInput] = useState('');
  const [dropSuggestions, setDropSuggestions] = useState<LocationSearchResult[]>([]);
  const [isSearchingDrop, setIsSearchingDrop] = useState(false);
  const [showDropDropdown, setShowDropDropdown] = useState(false);
  const [dropActiveIndex, setDropActiveIndex] = useState(-1);

  const pickupContainerRef = useRef<HTMLDivElement>(null);
  const dropContainerRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<'plan' | 'searching' | 'accepted' | 'completed'>('plan');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'cash' | 'upi'>('cash');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);

  // Synchronize when initial props change (e.g. from Saarathi AI Action Navigation)
  useEffect(() => {
    if (initialVehicle) {
      setSelectedVehicle(initialVehicle);
    }
  }, [initialVehicle]);

  useEffect(() => {
    if (initialPickupAddress) {
      setPickupAddress(initialPickupAddress);
      if (initialPickupLat) setPickupLat(initialPickupLat);
      if (initialPickupLng) setPickupLng(initialPickupLng);
    }
  }, [initialPickupAddress, initialPickupLat, initialPickupLng]);

  useEffect(() => {
    if (initialDropAddress) {
      setDropAddress(initialDropAddress);
      if (initialDropLat) setDropLat(initialDropLat);
      if (initialDropLng) setDropLng(initialDropLng);
    }
  }, [initialDropAddress, initialDropLat, initialDropLng]);

  // Sync when userLocation updates (if no custom initial props passed)
  useEffect(() => {
    if (userLocation?.address && !initialPickupAddress) {
      setPickupAddress(userLocation.address);
      setPickupLat(userLocation.lat);
      setPickupLng(userLocation.lng);
      if (!initialDropAddress) {
        setDropLat(userLocation.lat + 0.035);
        setDropLng(userLocation.lng + 0.035);
        setDropAddress(`${userLocation.city || 'City'} Central Railway Station / Bus Complex`);
      }
    }
  }, [userLocation]);

  // Click outside listener to dismiss suggestion dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickupContainerRef.current && !pickupContainerRef.current.contains(event.target as Node)) {
        setShowPickupDropdown(false);
      }
      if (dropContainerRef.current && !dropContainerRef.current.contains(event.target as Node)) {
        setShowDropDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Compute dynamic distance
  const distanceKm = calculateDistance(pickupLat, pickupLng, dropLat, dropLng);

  const vehicleOptions = [
    {
      code: 'bike',
      name: t.bikeTaxi,
      icon: Bike,
      fare: 25 + Math.round((distanceKm - 1) * 9),
      eta: '2 mins away',
      seats: '1 passenger',
      popular: true
    },
    {
      code: 'auto',
      name: t.autoRickshaw,
      icon: Car,
      fare: 35 + Math.round((distanceKm - 1) * 14),
      eta: '3 mins away',
      seats: '3 passengers',
      popular: false
    },
    {
      code: 'cab',
      name: t.comfortCab,
      icon: Car,
      fare: 70 + Math.round((distanceKm - 1) * 20),
      eta: '5 mins away',
      seats: '4 passengers with AC',
      popular: false
    },
    {
      code: 'ambulance',
      name: t.ambulance,
      icon: ShieldCheck,
      fare: 300 + Math.round((distanceKm - 1) * 25),
      eta: '4 mins away',
      seats: 'Patient + Attendant',
      popular: false
    }
  ];

  useEffect(() => {
    if (activeBooking) {
      if (activeBooking.status === 'requested') setStep('searching');
      else if (['accepted', 'en_route', 'arrived', 'started'].includes(activeBooking.status)) setStep('accepted');
      else if (activeBooking.status === 'completed') setStep('completed');
    }
  }, [activeBooking]);

  // Debounced search for Pickup
  useEffect(() => {
    if (!showPickupDropdown) return;
    const timer = setTimeout(async () => {
      setIsSearchingPickup(true);
      try {
        const query = pickupInput.trim();
        const cityParam = userLocation?.city ? `&city=${encodeURIComponent(userLocation.city)}` : '';
        const coordParams = `&lat=${pickupLat}&lng=${pickupLng}`;
        const res = await fetch(`/api/location/search?q=${encodeURIComponent(query)}${cityParam}${coordParams}`);
        if (res.ok) {
          const data = await res.json();
          setPickupSuggestions(data);
          setShowPickupDropdown(true);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsSearchingPickup(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [pickupInput, showPickupDropdown]);

  // Debounced search for Drop
  useEffect(() => {
    if (!showDropDropdown) return;
    const timer = setTimeout(async () => {
      setIsSearchingDrop(true);
      try {
        const query = dropInput.trim();
        const cityParam = userLocation?.city ? `&city=${encodeURIComponent(userLocation.city)}` : '';
        const coordParams = `&lat=${pickupLat}&lng=${pickupLng}`;
        const res = await fetch(`/api/location/search?q=${encodeURIComponent(query)}${cityParam}${coordParams}`);
        if (res.ok) {
          const data = await res.json();
          setDropSuggestions(data);
          setShowDropDropdown(true);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsSearchingDrop(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [dropInput, showDropDropdown]);

  if (!isOpen) return null;

  const handleSelectPickup = (place: LocationSearchResult) => {
    setPickupAddress(place.address);
    setPickupLat(place.lat);
    setPickupLng(place.lng);
    setPickupInput('');
    setShowPickupDropdown(false);
  };

  const handleUseCurrentGpsForPickup = () => {
    if (userLocation?.address) {
      setPickupAddress(userLocation.address);
      setPickupLat(userLocation.lat);
      setPickupLng(userLocation.lng);
    }
    setPickupInput('');
    setShowPickupDropdown(false);
  };

  const handleSelectDrop = (place: LocationSearchResult) => {
    setDropAddress(place.address);
    setDropLat(place.lat);
    setDropLng(place.lng);
    setDropInput('');
    setShowDropDropdown(false);
  };

  const handleBook = async () => {
    if (isSubmittingBooking) return;
    setBookingFormError('');

    if (bookingFor === 'other') {
      if (!passengerName.trim()) {
        setBookingFormError(
          language === 'te'
            ? 'దయచేసి ప్రయాణీకుడి పూర్తి పేరు నమోదు చేయండి'
            : (language === 'hi' ? 'कृपया यात्री का पूरा नाम दर्ज करें' : 'Please enter passenger full name')
        );
        return;
      }
      const cleanPhone = passengerPhone.replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        setBookingFormError(
          language === 'te'
            ? 'దయచేసి సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి'
            : (language === 'hi' ? 'कृपया 10 अंकों का मान्य मोबाइल नंबर दर्ज करें' : 'Please enter a valid 10-digit mobile number')
        );
        return;
      }
    }

    if (selectedVehicle === 'ambulance' && contactPersonPhone) {
      const cleanContactPhone = contactPersonPhone.replace(/\D/g, '');
      if (cleanContactPhone.length !== 10) {
        setBookingFormError(
          language === 'te'
            ? 'దయచేసి కాంటాక్ట్ పర్సన్ 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి'
            : (language === 'hi' ? 'कृपया संपर्क व्यक्ति का 10 अंकों का मोबाइल नंबर दर्ज करें' : 'Please enter a valid 10-digit contact phone number')
        );
        return;
      }
    }

    setIsSubmittingBooking(true);
    setStep('searching');
    try {
      await onRequestRide({
        categoryCode: selectedVehicle,
        pickupAddress,
        pickupLat,
        pickupLng,
        dropAddress,
        dropLat,
        dropLng,
        paymentMethod: selectedPaymentMethod,
        bookingFor,
        passengerName: bookingFor === 'other' ? passengerName.trim() : undefined,
        passengerPhone: bookingFor === 'other' ? passengerPhone.trim() : undefined,
        passengerRelationship: bookingFor === 'other' ? passengerRelationship : undefined,
        shareTripUpdates: bookingFor === 'other' ? (shareTripUpdates ? 1 : 0) : 0,
        patientName: selectedVehicle === 'ambulance' ? (patientName.trim() || undefined) : undefined,
        patientAge: selectedVehicle === 'ambulance' && patientAge ? parseInt(patientAge) : undefined,
        contactPersonName: selectedVehicle === 'ambulance' ? (contactPersonName.trim() || undefined) : undefined,
        contactPersonPhone: selectedVehicle === 'ambulance' ? (contactPersonPhone.trim() || undefined) : undefined,
        emergencyDescription: selectedVehicle === 'ambulance' ? (emergencyDescription.trim() || undefined) : undefined,
        assistanceType: selectedVehicle === 'ambulance' ? assistanceType : undefined,
        accessibilityNotes: selectedVehicle === 'ambulance' ? (accessibilityNotes.trim() || undefined) : undefined,
        patientNotes: selectedVehicle === 'ambulance' ? (patientCondition || assistanceType) : undefined
      });
    } catch (err) {
      console.error(err);
      setStep('plan');
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleSimulateCompletion = async () => {
    if (activeBooking?.id) {
      try {
        await fetch(`/api/rides/${activeBooking.id}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ providerId: activeBooking.provider_id || 'prov-1' })
        });
      } catch (e) {}
    }
    setStep('completed');
  };

  const handlePayment = async (method: 'upi' | 'cash') => {
    if (method === 'cash') {
      setPaymentDone(true);
      return;
    }
    setIsProcessingPayment(true);
    setPaymentError('');
    try {
      const targetBookingId = activeBooking?.id;
      const fare = vehicleOptions.find(v => v.code === selectedVehicle)?.fare || 54;
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: targetBookingId, method: 'upi', amount: fare })
      });
      if (!orderRes.ok) throw new Error('Payment order failed');
      const orderData = await orderRes.json();

      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: targetBookingId,
          orderId: orderData.orderId,
          paymentId: `pay_mock_${Date.now()}`,
          signature: 'valid_mock_signature'
        })
      });
      if (!verifyRes.ok) throw new Error('Payment verification failed');
      setPaymentDone(true);
    } catch (e: any) {
      setPaymentError(e.message || 'Payment processing failed');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleFeedbackSubmit = async () => {
    if (!activeBooking?.id) return;
    setIsSubmittingFeedback(true);
    try {
      await fetch('/api/ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          providerId: activeBooking.provider_id,
          rating,
          comment: feedbackComment || 'Satisfied with service'
        })
      });
      setFeedbackSubmitted(true);
    } catch (e) {
      setFeedbackSubmitted(true);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleBookAnother = () => {
    // Fresh booking form: clear previous pickup, drop, passenger/patient details, payment state, and booking state
    setPickupAddress(userLocation?.address || 'Current Location, Andhra Pradesh');
    setPickupLat(userLocation?.lat || 16.5062);
    setPickupLng(userLocation?.lng || 80.6480);
    setPickupInput('');
    setDropAddress('');
    setDropLat((userLocation?.lat || 16.5062) + 0.035);
    setDropLng((userLocation?.lng || 80.6480) + 0.035);
    setDropInput('');
    setBookingFor('myself');
    setPassengerName('');
    setPassengerPhone('');
    setPassengerRelationship('Family');
    setShareTripUpdates(true);
    setPatientName('');
    setPatientAge('');
    setContactPersonName('');
    setContactPersonPhone('');
    setEmergencyDescription('');
    setAssistanceType('Stretcher Transfer');
    setAccessibilityNotes('');
    setPatientCondition('Stretcher Transfer');
    setBookingFormError('');
    setPaymentDone(false);
    setPaymentError('');
    setIsProcessingPayment(false);
    setRating(5);
    setFeedbackComment('');
    setFeedbackSubmitted(false);
    setStep('plan');
    if (onResetActiveBooking) {
      onResetActiveBooking();
    }
  };

  const handleGoHome = () => {
    handleBookAnother();
    onClose();
  };

  const renderLocationIcon = (item: any) => {
    const text = (item.name + ' ' + (item.type || '')).toLowerCase();
    if (text.includes('hospital') || text.includes('ggh') || text.includes('medical') || text.includes('clinic')) {
      return <Cross className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />;
    }
    if (text.includes('railway') || text.includes('station') || text.includes('bus') || text.includes('transit') || text.includes('terminal')) {
      return <Train className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />;
    }
    if (text.includes('junction') || text.includes('circle') || text.includes('road') || text.includes('commercial') || text.includes('mall')) {
      return <Building2 className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />;
    }
    return <MapPin className="w-3.5 h-3.5 text-[#087F72] flex-shrink-0" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl">
              <Bike className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">{t.moveTitle}</h2>
              <p className="text-xs text-blue-200">
                {userLocation?.city ? `${userLocation.city} Regional Mobility` : t.brandPromise}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
          {step === 'plan' && (
            <div className="space-y-4">
              {/* Pickup and Drop Inputs with Professional Autocomplete Dropdowns */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
                {/* 1. PICKUP LOCATION FIELD */}
                <div ref={pickupContainerRef} className="relative">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-[#087F72] ring-4 ring-emerald-100 flex-shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t.pickupLocation}</label>
                        {isSearchingPickup && <Loader2 className="w-3 h-3 text-[#087F72] animate-spin" />}
                      </div>
                      <input
                        type="text"
                        placeholder="Search pickup area, landmark or station..."
                        value={showPickupDropdown ? pickupInput : pickupAddress}
                        onFocus={() => {
                          setPickupInput('');
                          setShowPickupDropdown(true);
                          setShowDropDropdown(false);
                        }}
                        onChange={e => {
                          setPickupInput(e.target.value);
                          setShowPickupDropdown(true);
                        }}
                        onKeyDown={e => {
                          if (e.key === 'ArrowDown') {
                            setPickupActiveIndex(prev => Math.min(prev + 1, pickupSuggestions.length - 1));
                          } else if (e.key === 'ArrowUp') {
                            setPickupActiveIndex(prev => Math.max(prev - 1, 0));
                          } else if (e.key === 'Enter' && pickupActiveIndex >= 0) {
                            handleSelectPickup(pickupSuggestions[pickupActiveIndex]);
                          } else if (e.key === 'Escape') {
                            setShowPickupDropdown(false);
                          }
                        }}
                        className="w-full text-xs font-semibold text-slate-900 bg-transparent focus:outline-none placeholder:text-slate-400 placeholder:font-normal"
                      />
                    </div>
                  </div>

                  {/* Pickup Autocomplete Dropdown */}
                  {showPickupDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border-2 border-emerald-400 max-h-56 overflow-y-auto divide-y divide-slate-100 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                      {/* Quick Use Device GPS Button */}
                      <button
                        type="button"
                        onClick={handleUseCurrentGpsForPickup}
                        className="w-full text-left p-2.5 hover:bg-emerald-50 bg-emerald-50/40 transition-colors flex items-center gap-2"
                      >
                        <div className="p-1.5 rounded-lg bg-emerald-600 text-white">
                          <Navigation className="w-3.5 h-3.5 animate-pulse" />
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                            <span>Use Current Device GPS Location</span>
                            <span className="text-[9px] bg-emerald-200 text-emerald-900 px-1.5 py-0.2 rounded font-black">ACTIVE</span>
                          </div>
                          <div className="text-[10px] text-emerald-700 line-clamp-1">
                            {userLocation?.address || 'High accuracy real-time device coordinate'}
                          </div>
                        </div>
                      </button>

                      {/* Matching suggestions */}
                      {pickupSuggestions.map((place, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectPickup(place)}
                          className={`w-full text-left p-2.5 hover:bg-teal-50 transition-colors flex items-start gap-2 ${
                            pickupActiveIndex === idx ? 'bg-teal-50' : ''
                          }`}
                        >
                          <div className="p-1 rounded-md bg-slate-100 mt-0.5">
                            {renderLocationIcon(place)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-900 truncate">{place.name}</span>
                              {(place as any).distance && (
                                <span className="text-[10px] text-slate-500 font-semibold ml-2 whitespace-nowrap">
                                  {(place as any).distance}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 line-clamp-1">{place.address}</div>
                          </div>
                        </button>
                      ))}

                      {pickupSuggestions.length === 0 && !isSearchingPickup && (
                        <div className="p-3 text-center text-[11px] text-slate-500">
                          Type any area, landmark, or city in Andhra Pradesh & India...
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. DROP DESTINATION FIELD */}
                <div ref={dropContainerRef} className="border-t border-slate-200 pt-2 relative">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-[#FF9B32] ring-4 ring-orange-100 flex-shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t.dropLocation}</label>
                        {isSearchingDrop && <Loader2 className="w-3 h-3 text-[#087F72] animate-spin" />}
                      </div>
                      <input
                        type="text"
                        placeholder="Search destination in Andhra Pradesh & India..."
                        value={showDropDropdown ? dropInput : dropAddress}
                        onFocus={() => {
                          setDropInput('');
                          setShowDropDropdown(true);
                          setShowPickupDropdown(false);
                        }}
                        onChange={e => {
                          setDropInput(e.target.value);
                          setShowDropDropdown(true);
                        }}
                        onKeyDown={e => {
                          if (e.key === 'ArrowDown') {
                            setDropActiveIndex(prev => Math.min(prev + 1, dropSuggestions.length - 1));
                          } else if (e.key === 'ArrowUp') {
                            setDropActiveIndex(prev => Math.max(prev - 1, 0));
                          } else if (e.key === 'Enter' && dropActiveIndex >= 0) {
                            handleSelectDrop(dropSuggestions[dropActiveIndex]);
                          } else if (e.key === 'Escape') {
                            setShowDropDropdown(false);
                          }
                        }}
                        className="w-full text-xs font-semibold text-slate-900 bg-transparent focus:outline-none placeholder:text-slate-400 placeholder:font-normal"
                      />
                    </div>
                  </div>

                  {/* Drop Autocomplete Dropdown */}
                  {showDropDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border-2 border-orange-400 max-h-56 overflow-y-auto divide-y divide-slate-100 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                      {dropSuggestions.map((place, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectDrop(place)}
                          className={`w-full text-left p-2.5 hover:bg-orange-50/70 transition-colors flex items-start gap-2 ${
                            dropActiveIndex === idx ? 'bg-orange-50' : ''
                          }`}
                        >
                          <div className="p-1 rounded-md bg-slate-100 mt-0.5">
                            {renderLocationIcon(place)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-900 truncate">{place.name}</span>
                              {(place as any).distance && (
                                <span className="text-[10px] text-[#087F72] font-bold ml-2 whitespace-nowrap bg-teal-50 px-1.5 py-0.2 rounded border border-teal-100">
                                  {(place as any).distance}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 line-clamp-1">{place.address}</div>
                          </div>
                        </button>
                      ))}

                      {dropSuggestions.length === 0 && !isSearchingDrop && (
                        <div className="p-3 text-center text-[11px] text-slate-500">
                          Type any area, landmark, or city in Andhra Pradesh & India...
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Map Preview with real dynamic coordinates */}
              <MapViewer
                customerLat={pickupLat}
                customerLng={pickupLng}
                customerAddress={pickupAddress}
                destinationLat={dropLat}
                destinationLng={dropLng}
                destinationAddress={dropAddress}
                height="170px"
              />

              {/* Who are you booking for? (Uber / Rapido style) */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    {language === 'te' ? 'ఎవరి కోసం బుక్ చేస్తున్నారు?' : (language === 'hi' ? 'किसके लिए बुक कर रहे हैं?' : 'Who are you booking for?')}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {bookingFor === 'myself' ? 'Self Trip' : 'Booking for Passenger'}
                  </span>
                </div>

                {/* 2 Toggle Buttons: Myself vs Someone Else */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingFor('myself');
                      setBookingFormError('');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border-2 ${
                      bookingFor === 'myself'
                        ? 'border-[#087F72] bg-emerald-50 text-emerald-950 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span>👤 {language === 'te' ? 'నా కోసం (Myself)' : (language === 'hi' ? 'मेरे लिए (Myself)' : 'For Myself')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBookingFor('other');
                      setBookingFormError('');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border-2 ${
                      bookingFor === 'other'
                        ? 'border-[#087F72] bg-emerald-50 text-emerald-950 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span>👥 {language === 'te' ? 'వేరొకరి కోసం' : (language === 'hi' ? 'किसी और के लिए' : 'Someone Else')}</span>
                  </button>
                </div>

                {/* If Someone Else: Show Passenger Fields */}
                {bookingFor === 'other' && (
                  <div className="pt-2 border-t border-slate-200 space-y-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                        {language === 'te' ? 'ప్రయాణీకుడి పూర్తి పేరు *' : (language === 'hi' ? 'यात्री का पूरा नाम *' : 'Passenger Full Name *')}
                      </label>
                      <input
                        type="text"
                        value={passengerName}
                        onChange={e => setPassengerName(e.target.value)}
                        placeholder="e.g. Ramesh Kumar"
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:outline-none focus:ring-1 focus:ring-[#087F72]"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                          {language === 'te' ? 'మొబైల్ నంబర్ (10 అంకెలు) *' : (language === 'hi' ? 'मोबाइल नंबर (10 अंक) *' : '10-Digit Mobile *')}
                        </label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1.5 text-xs text-slate-400 font-mono">+91</span>
                          <input
                            type="tel"
                            maxLength={10}
                            value={passengerPhone}
                            onChange={e => setPassengerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="9849012345"
                            className="w-full pl-10 pr-2 py-1.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-900 bg-white focus:outline-none focus:ring-1 focus:ring-[#087F72]"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                          {language === 'te' ? 'సంబంధం' : (language === 'hi' ? 'संबंध' : 'Relationship')}
                        </label>
                        <select
                          value={passengerRelationship}
                          onChange={e => setPassengerRelationship(e.target.value)}
                          className="w-full px-2 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:outline-none focus:ring-1 focus:ring-[#087F72]"
                        >
                          <option value="Family">Family Member</option>
                          <option value="Friend">Friend</option>
                          <option value="Colleague">Colleague / Work</option>
                          <option value="Neighbor">Neighbor</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </div>

                    {/* Trip Updates Consent */}
                    <label className="flex items-center gap-2 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={shareTripUpdates}
                        onChange={e => setShareTripUpdates(e.target.checked)}
                        className="rounded text-[#087F72] focus:ring-[#087F72] w-4 h-4"
                      />
                      <span className="text-[11px] text-slate-600">
                        {language === 'te'
                          ? 'డ్రైవర్ సమాచారం మరియు లైవ్ స్టేటస్ SMS ద్వారా ప్రయాణీకుడికి పంపండి'
                          : (language === 'hi'
                            ? 'ड्राइवर का विवरण और लाइव लोकेशन एसएमएस द्वारा यात्री को भेजें'
                            : 'Send driver details & live status via SMS to passenger')}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {/* Vehicle Options */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Choose Ride Type</label>
                  <span className="text-[11px] font-bold text-[#087F72] bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                    Est. {distanceKm} km
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {vehicleOptions.map(veh => {
                    const Icon = veh.icon;
                    const isSelected = selectedVehicle === veh.code;
                    return (
                      <div
                        key={veh.code}
                        onClick={() => setSelectedVehicle(veh.code as any)}
                        className={`relative p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[#087F72] bg-emerald-50/50 shadow-md ring-1 ring-emerald-400'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        {veh.popular && (
                          <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                            Fastest
                          </span>
                        )}
                        <div className="flex items-center gap-2 mb-1">
                          <div
                            className={`p-1.5 rounded-lg ${
                              isSelected ? 'bg-[#087F72] text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-xs font-bold text-slate-900 block">{veh.name}</span>
                            <span className="text-[10px] text-slate-500 font-medium">{veh.eta}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-100">
                          <span className="text-xs text-slate-400">{veh.seats}</span>
                          <span className="text-sm font-black text-[#123B5D]">₹{veh.fare}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Select Payment Method
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentMethod('cash')}
                    className={`p-2.5 rounded-xl text-left border-2 transition-all ${
                      selectedPaymentMethod === 'cash'
                        ? 'border-[#087F72] bg-emerald-50 text-emerald-950 font-black shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 font-bold hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xs block">💵 Cash on Drop</span>
                    <span className="text-[10px] text-slate-500 block font-normal">Pay direct to driver</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentMethod('upi')}
                    className={`p-2.5 rounded-xl text-left border-2 transition-all ${
                      selectedPaymentMethod === 'upi'
                        ? 'border-[#087F72] bg-emerald-50 text-emerald-950 font-black shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 font-bold hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xs block">⚡ UPI Online</span>
                    <span className="text-[10px] text-slate-500 block font-normal">GPay / PhonePe / Paytm</span>
                  </button>
                </div>
              </div>

              {/* Ambulance Specific Emergency Patient Details */}
              {selectedVehicle === 'ambulance' && (
                <div className="p-3.5 bg-red-50 rounded-2xl border border-red-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-black text-red-900 uppercase">
                    <div className="flex items-center gap-1.5">
                      <Cross className="w-3.5 h-3.5 text-red-600" />
                      <span>Emergency Patient & Transfer Details</span>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-200 text-red-950 font-bold">Priority BLS/ALS</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Patient Full Name</label>
                      <input
                        type="text"
                        value={patientName}
                        onChange={e => setPatientName(e.target.value)}
                        placeholder="e.g. Anand Kumar"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Age (Years)</label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={patientAge}
                        onChange={e => setPatientAge(e.target.value)}
                        placeholder="e.g. 58"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Contact Person Name</label>
                      <input
                        type="text"
                        value={contactPersonName}
                        onChange={e => setContactPersonName(e.target.value)}
                        placeholder="Attendant name"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Contact Phone</label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={contactPersonPhone}
                        onChange={e => setContactPersonPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit phone"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Assistance Type</label>
                      <select
                        value={assistanceType}
                        onChange={e => {
                          setAssistanceType(e.target.value);
                          setPatientCondition(e.target.value);
                        }}
                        className="w-full px-2 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400"
                      >
                        <option value="Stretcher Transfer">Stretcher Required</option>
                        <option value="Wheelchair Support">Wheelchair Support</option>
                        <option value="Oxygen Support">Oxygen Support Needed</option>
                        <option value="Normal Assistance">Normal / Walking Assistance</option>
                        <option value="Critical Cardiac">Critical / ICU Support</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Emergency Condition</label>
                      <input
                        type="text"
                        value={emergencyDescription}
                        onChange={e => setEmergencyDescription(e.target.value)}
                        placeholder="e.g. Chest pain, breathlessness"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Accessibility Notes</label>
                    <input
                      type="text"
                      value={accessibilityNotes}
                      onChange={e => setAccessibilityNotes(e.target.value)}
                      placeholder="e.g. 2nd floor, no elevator, narrow entrance"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-red-400"
                    />
                  </div>
                </div>
              )}

              {/* Form Validation Error Banner */}
              {bookingFormError && (
                <div className="p-2.5 bg-red-50 text-red-800 border border-red-300 rounded-xl text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{bookingFormError}</span>
                </div>
              )}

              {/* Booking Confirmation Button (Always requires user explicit click) */}
              <button
                disabled={isSubmittingBooking}
                onClick={handleBook}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-95 text-white font-black text-sm shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmittingBooking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{selectedVehicle === 'ambulance' ? 'Dispatching Ambulance...' : 'Requesting Ride...'}</span>
                  </>
                ) : (
                  <>
                    <span>{selectedVehicle === 'ambulance' ? '🚑 Confirm & Dispatch Ambulance' : t.findDrivers}</span>
                    <span className="bg-emerald-800/40 px-2 py-0.5 rounded-md text-xs font-bold">
                      ₹{vehicleOptions.find(v => v.code === selectedVehicle)?.fare}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {step === 'searching' && (
            <div className="text-center py-6 space-y-4">
              <div className="relative mx-auto w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center text-[#087F72]">
                <Bike className="w-10 h-10 animate-bounce" />
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-20"></span>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-800">{t.searchingCaptain}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Connecting with verified captains nearby in {userLocation?.city || 'your area'}...
                </p>
              </div>

              <MapViewer
                customerLat={pickupLat}
                customerLng={pickupLng}
                customerAddress={pickupAddress}
                height="170px"
              />

              <button
                onClick={() => setStep('plan')}
                className="py-2 px-6 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 text-xs font-bold"
              >
                Cancel Search
              </button>
            </div>
          )}

          {step === 'accepted' && (
            <div className="space-y-4">
              {/* Captain Found Header */}
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h4 className="text-xs font-bold text-emerald-900">{t.captainFound}</h4>
                    <span className="text-[10px] text-emerald-700">Ravi Varma • AP Transport Verified</span>
                  </div>
                </div>
                {/* 4-digit Ride Start OTP */}
                <div className="bg-white px-2.5 py-1 rounded-xl border border-emerald-300 text-center shadow-sm">
                  <span className="text-[9px] text-slate-400 block font-bold uppercase">OTP</span>
                  <span className="text-sm font-black text-[#123B5D] tracking-widest font-mono">
                    {activeBooking?.otp || '----'}
                  </span>
                </div>
              </div>

              {/* Map with En Route Captain */}
              <MapViewer
                customerLat={pickupLat}
                customerLng={pickupLng}
                customerAddress={pickupAddress}
                destinationLat={dropLat}
                destinationLng={dropLng}
                driverLat={pickupLat + 0.005}
                driverLng={pickupLng + 0.005}
                driverType={selectedVehicle}
                driverName="Ravi Varma"
                height="190px"
              />

              {/* Passenger or Patient Details in Active Ride */}
              {(bookingFor === 'other' || activeBooking?.booking_for === 'other' || activeBooking?.passenger_name) && (
                <div className="p-2.5 bg-blue-50/70 rounded-xl border border-blue-200 text-xs text-blue-900 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="font-bold">Passenger:</span>
                    <span className="truncate">{activeBooking?.passenger_name || passengerName} ({activeBooking?.passenger_phone || passengerPhone})</span>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 flex-shrink-0">
                    {activeBooking?.passenger_relationship || passengerRelationship}
                  </span>
                </div>
              )}
              {selectedVehicle === 'ambulance' && (patientName || activeBooking?.patient_name) && (
                <div className="p-2.5 bg-red-50/80 rounded-xl border border-red-200 text-xs text-red-900 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 truncate">
                    <Cross className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                    <span className="font-bold">Patient:</span>
                    <span className="truncate">{activeBooking?.patient_name || patientName}</span>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-800 flex-shrink-0">
                    {activeBooking?.assistance_type || assistanceType}
                  </span>
                </div>
              )}

              {/* Captain Contact Card */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#123B5D] text-white flex items-center justify-center font-bold text-sm">
                    R
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-800">Ravi Varma</span>
                      <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center gap-0.5">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> 4.9
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">AP Transport Verified Captain</span>
                  </div>
                </div>

                <a
                  href="tel:9440112233"
                  className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow"
                  title="Call Captain"
                >
                  <PhoneCall className="w-4 h-4" />
                </a>
              </div>

              {/* Complete Trip for Testing */}
              <div className="p-3 bg-blue-50 rounded-2xl border border-blue-200 text-xs text-blue-900 flex items-center justify-between">
                <span className="font-semibold">Simulate Ride Completion:</span>
                <button
                  onClick={handleSimulateCompletion}
                  className="px-3 py-1 rounded-lg bg-[#123B5D] text-white font-bold text-xs shadow hover:bg-blue-900"
                >
                  Complete Trip
                </button>
              </div>
            </div>
          )}

          {step === 'completed' && (
            <div className="py-4 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle className="w-9 h-9" />
              </div>

              <div className="text-center">
                <h3 className="text-lg font-black text-slate-900">
                  {selectedVehicle === 'ambulance' ? 'Ambulance Trip Completed!' : 'Trip Completed!'}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedVehicle === 'ambulance' ? 'Emergency transfer completed safely.' : `Total payable fare for ${distanceKm} km`}
                </p>
                <div className="text-3xl font-black text-[#123B5D] mt-1">
                  ₹{vehicleOptions.find(v => v.code === selectedVehicle)?.fare}
                </div>
              </div>

              {/* Ride Summary Card */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-700 space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                  <span className="font-bold text-slate-600 uppercase text-[10px] tracking-wide">
                    {selectedVehicle === 'ambulance' ? '🚑 Ambulance BLS' : `${selectedVehicle.toUpperCase()} Service`}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full font-black text-[10px] uppercase ${
                    paymentDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {paymentDone ? 'Payment Settled' : 'Payment Due'}
                  </span>
                </div>
                <div className="space-y-1 text-[11px]">
                  <div className="flex items-start gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 flex-shrink-0" />
                    <span className="truncate"><strong>From:</strong> {pickupAddress}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 mt-1 flex-shrink-0" />
                    <span className="truncate"><strong>To:</strong> {dropAddress || 'Destination'}</span>
                  </div>
                  {(bookingFor === 'other' || activeBooking?.booking_for === 'other' || activeBooking?.passenger_name) && (
                    <div className="pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-700 flex items-center justify-between">
                      <span className="truncate"><strong>Passenger:</strong> {activeBooking?.passenger_name || passengerName} ({activeBooking?.passenger_phone || passengerPhone})</span>
                      <span className="text-[9px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-bold ml-1 flex-shrink-0">{activeBooking?.passenger_relationship || passengerRelationship}</span>
                    </div>
                  )}
                  {selectedVehicle === 'ambulance' && (patientName || activeBooking?.patient_name) && (
                    <div className="pt-1.5 border-t border-slate-200/70 text-[11px] text-red-900 flex items-center justify-between">
                      <span className="truncate"><strong>Patient:</strong> {activeBooking?.patient_name || patientName}</span>
                      <span className="text-[9px] bg-red-100 text-red-800 px-1.5 py-0.2 rounded font-bold ml-1 flex-shrink-0">{activeBooking?.assistance_type || assistanceType}</span>
                    </div>
                  )}
                </div>
              </div>

              {paymentError && (
                <div className="p-2.5 bg-red-50 text-red-700 rounded-xl text-xs font-bold border border-red-200">
                  {paymentError}
                </div>
              )}

              {!paymentDone ? (
                <div className="space-y-3 pt-1">
                  <div className="text-xs font-bold text-slate-700 text-left">Choose Payment Option</div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      disabled={isProcessingPayment}
                      onClick={() => handlePayment('upi')}
                      className="p-3 rounded-2xl border-2 border-emerald-500 bg-emerald-50 hover:bg-emerald-100 text-left flex flex-col justify-between transition-all"
                    >
                      <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        {isProcessingPayment && <Loader2 className="w-3 h-3 animate-spin" />}
                        <span>UPI Instant</span>
                      </span>
                      <span className="text-[10px] text-emerald-700 font-medium">GPay / PhonePe / Paytm</span>
                    </button>
                    <button
                      disabled={isProcessingPayment}
                      onClick={() => handlePayment('cash')}
                      className="p-3 rounded-2xl border-2 border-slate-200 hover:border-slate-300 bg-white text-left flex flex-col justify-between transition-all"
                    >
                      <span className="text-xs font-bold text-slate-800">Cash Payment</span>
                      <span className="text-[10px] text-slate-500 font-medium">Pay directly to Captain</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-emerald-50 rounded-2xl text-emerald-800 text-xs font-bold border border-emerald-200 flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Payment Verified & Saved to Ride History!</span>
                </div>
              )}

              {/* Optional Rating / Feedback Section (Does NOT block next booking) */}
              <div className="p-3.5 bg-slate-50/70 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    {language === 'te' ? 'సేవా సమీక్ష (ఐచ్ఛికం)' : 'Service Feedback (Optional)'}
                  </span>
                  <span className="text-[10px] text-slate-400">Optional</span>
                </div>
                
                <div className="flex justify-center gap-2 py-1">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button key={s} type="button" onClick={() => setRating(s)} className="p-1">
                      <Star
                        className={`w-6 h-6 transition-all ${
                          s <= rating ? 'fill-amber-400 text-amber-400 scale-110' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                {!feedbackSubmitted ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={feedbackComment}
                      onChange={e => setFeedbackComment(e.target.value)}
                      placeholder={language === 'te' ? 'మీ అనుభవం ఎలా ఉంది? (ఐచ్ఛికం)' : 'Share a quick note (Optional)'}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      disabled={isSubmittingFeedback}
                      onClick={handleFeedbackSubmit}
                      className="py-1 px-3 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-[11px] transition-colors"
                    >
                      {isSubmittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </div>
                ) : (
                  <div className="text-[11px] font-bold text-emerald-700 flex items-center justify-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Thank you for your rating!</span>
                  </div>
                )}
              </div>

              {/* TWO CLEAR ACTIONS: "Book Another Ambulance" and "Go to Home" */}
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={handleBookAnother}
                  className="w-full py-3.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-95 text-white font-black text-sm shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {selectedVehicle === 'ambulance' ? 'Book Another Ambulance' : 'Book Another Ride'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleGoHome}
                  className="w-full py-3 px-4 rounded-2xl border-2 border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-2"
                >
                  <Home className="w-4 h-4 text-slate-500" />
                  <span>Go to Home</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
