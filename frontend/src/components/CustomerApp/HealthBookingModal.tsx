import React, { useState, useEffect } from 'react';
import { Stethoscope, HeartPulse, ShieldCheck, MapPin, X, CheckCircle, AlertTriangle, User as UserIcon } from 'lucide-react';
import { Language, User, UserLocation } from '../../types';
import { translations } from '../../translations';

interface HealthBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user?: User | null;
  userLocation?: UserLocation;
  initialCategory?: 'doctor' | 'nurse';
  initialSymptoms?: string;
}

export const HealthBookingModal: React.FC<HealthBookingModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  userLocation,
  initialCategory,
  initialSymptoms
}) => {
  const t = translations[language];
  const [activeTab, setActiveTab] = useState<'doctor' | 'nurse'>(initialCategory || 'doctor');
  const [patientName, setPatientName] = useState(user?.name || '');
  const [patientAge, setPatientAge] = useState('35');
  const [symptoms, setSymptoms] = useState(initialSymptoms || 'General health consultation & checkup');
  const [address, setAddress] = useState(userLocation?.address || 'Current Residential Address, Andhra Pradesh');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [confirmedBookingId, setConfirmedBookingId] = useState<string>('');
  const [practitioners, setPractitioners] = useState<any[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialCategory) {
      setActiveTab(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (initialSymptoms) {
      setSymptoms(initialSymptoms);
    }
  }, [initialSymptoms]);

  useEffect(() => {
    if (user?.name) {
      setPatientName(user.name);
    }
  }, [user]);

  useEffect(() => {
    if (userLocation?.address) {
      setAddress(userLocation.address);
    }
  }, [userLocation]);

  useEffect(() => {
    if (isOpen) {
      loadPractitioners();
    }
  }, [isOpen, activeTab]);

  const loadPractitioners = async () => {
    setLoading(true);
    const category = activeTab === 'doctor' ? 'doctor_visit' : 'nurse_visit';
    try {
      const res = await fetch(`/api/health/providers?categoryCode=${category}`);
      if (res.ok) {
        const data = await res.json();
        setPractitioners(data);
        if (data.length > 0) {
          setSelectedProviderId(data[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (!selectedProviderId) return;
    const token = localStorage.getItem('saarathi_token');
    try {
      const res = await fetch('/api/health/book', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          providerId: selectedProviderId,
          patientName: patientName || user?.name || 'Citizen',
          patientAge,
          problemDescription: symptoms,
          address: address || userLocation?.address || 'Andhra Pradesh'
        })
      });
      if (res.ok) {
        const json = await res.json();
        setConfirmedBookingId(json.bookingId);
        setBookingConfirmed(true);
        setTimeout(() => {
          setBookingConfirmed(false);
          onClose();
        }, 2200);
      }
    } catch (e) {
      console.error('Health booking failed', e);
    }
  };

  const selectedDoc = practitioners.find(p => p.id === selectedProviderId) || practitioners[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#087F72] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-xl">
              <Stethoscope className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">{t.healthTitle}</h2>
              <p className="text-xs text-emerald-100">
                {userLocation?.city ? `${userLocation.city} Verified Healthcare Providers` : 'Verified Healthcare at your Doorstep'}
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
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
          {/* Tab Switcher */}
          <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              onClick={() => setActiveTab('doctor')}
              className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'doctor'
                  ? 'bg-white text-[#087F72] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Stethoscope className="w-4 h-4" />
              <span>{t.doctorHome} (₹499)</span>
            </button>
            <button
              onClick={() => setActiveTab('nurse')}
              className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'nurse'
                  ? 'bg-white text-[#087F72] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HeartPulse className="w-4 h-4" />
              <span>{t.nurseHome} (₹299)</span>
            </button>
          </div>

          {/* Patient Details Section */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 uppercase tracking-wide">Patient Information</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                Private & Secure
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Patient Name</label>
                <input
                  type="text"
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  placeholder="Patient Full Name"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Patient Age</label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={e => setPatientAge(e.target.value)}
                  placeholder="Age"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Home Visit Address</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Full residential address"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Symptoms / Reason for Visit</label>
              <textarea
                value={symptoms}
                onChange={e => setSymptoms(e.target.value)}
                rows={2}
                placeholder="Briefly describe health concern (e.g. fever, BP check, dressing)..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
              />
            </div>
          </div>

          {/* Verified Practitioner Card */}
          <div className="space-y-2">
            <span className="font-bold text-slate-800 uppercase tracking-wide">Available Verified Practitioners</span>
            <div className="space-y-2">
              {practitioners.map(doc => {
                const isSelected = selectedProviderId === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedProviderId(doc.id)}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-[#087F72] bg-emerald-50/50 shadow-sm ring-1 ring-emerald-300'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-100 text-[#087F72] flex items-center justify-center font-bold text-sm">
                        {doc.full_name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-slate-900">{doc.full_name}</h4>
                          <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase">
                            APMC Verified
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">{doc.qualification}</p>
                        <p className="text-[10px] text-teal-700 font-semibold">{doc.service_area || 'Regional Andhra Pradesh'}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-black text-[#123B5D] block">
                        ₹{activeTab === 'doctor' ? 499 : 299}
                      </span>
                      <span className="text-[10px] text-slate-400">Doorstep visit</span>
                    </div>
                  </div>
                );
              })}

              {practitioners.length === 0 && !loading && (
                <div className="p-4 bg-slate-50 rounded-2xl text-center text-slate-500 text-xs">
                  Connecting to active verified practitioners in {userLocation?.city || 'your district'}...
                </div>
              )}
            </div>
          </div>

          {/* Legal / Medical Safety Notice */}
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-2xl text-[10px] text-blue-900 leading-tight">
            🛡️ <strong>MEDICAL SAFETY:</strong> Saarathi AI does NOT independently diagnose conditions or prescribe medications. Registered medical council doctors conduct all examinations. For life-threatening emergencies, call 108 immediately.
          </div>

          {/* Confirmation Button */}
          {!bookingConfirmed ? (
            <button
              type="button"
              onClick={handleConfirm}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-95 text-white font-black text-sm shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2"
            >
              <span>{activeTab === 'doctor' ? 'Confirm Doctor Home Visit (₹499)' : 'Confirm Nurse Home Visit (₹299)'}</span>
            </button>
          ) : (
            <div className="p-3.5 bg-emerald-100 rounded-2xl border border-emerald-300 text-emerald-900 text-xs font-bold text-center flex items-center justify-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-700" />
              <span>Visit Confirmed! Practitioner {selectedDoc?.full_name} is scheduled to arrive at your address.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
