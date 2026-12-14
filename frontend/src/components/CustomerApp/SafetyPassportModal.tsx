import React, { useState, useEffect } from 'react';
import { ShieldCheck, Heart, AlertCircle, Save, QrCode, X, CheckCircle, Hospital } from 'lucide-react';
import { Language, User, UserLocation } from '../../types';

interface SafetyPassportModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user?: User | null;
  userLocation?: UserLocation;
}

export const SafetyPassportModal: React.FC<SafetyPassportModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  userLocation
}) => {
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [regularMedications, setRegularMedications] = useState('');
  const [preferredHospital, setPreferredHospital] = useState(
    userLocation?.city ? `Government General Hospital (GGH), ${userLocation.city}` : 'District Government General Hospital (GGH)'
  );
  const [donorPledge, setDonorPledge] = useState(true);
  const [accessConsent, setAccessConsent] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [qrToken, setQrToken] = useState(`SAARATHI-PASSPORT-${user?.phone || 'CITIZEN'}`);

  useEffect(() => {
    if (user?.phone) {
      setQrToken(`SAARATHI-PASSPORT-${user.phone}`);
    }
  }, [user]);

  useEffect(() => {
    if (userLocation?.city) {
      setPreferredHospital(`Government General Hospital (GGH), ${userLocation.city}`);
    }
  }, [userLocation]);

  useEffect(() => {
    if (isOpen) {
      loadPassport();
    }
  }, [isOpen, user]);

  const loadPassport = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const res = await fetch('/api/safety-passport', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const p = await res.json();
        if (p) {
          setBloodGroup(p.blood_group || 'O+');
          setAllergies(p.allergies || '');
          setChronicConditions(p.chronic_conditions || '');
          setRegularMedications(p.regular_medications || '');
          setPreferredHospital(
            p.preferred_hospital ||
            (userLocation?.city ? `Government General Hospital (GGH), ${userLocation.city}` : 'Government General Hospital (GGH)')
          );
          setDonorPledge(Boolean(p.emergency_donor_pledge));
          setAccessConsent(Boolean(p.emergency_access_consent));
          setQrToken(p.qr_emergency_token || `SAARATHI-PASSPORT-${user?.phone || 'CITIZEN'}`);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (!isOpen) return null;

  const handleSave = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const res = await fetch('/api/safety-passport', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          bloodGroup,
          allergies,
          chronicConditions,
          regularMedications,
          preferredHospital,
          donorPledge,
          accessConsent
        })
      });
      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#087F72] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-xl">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">
                {language === 'te' ? 'సారథి సేఫ్టీ పాస్‌పోర్ట్' : 'Saarathi Safety Passport'}
              </h2>
              <p className="text-xs text-emerald-100">
                {language === 'te' ? 'అత్యవసర వైద్య సమాచారం & ఐడీ' : 'Voluntary Emergency Medical Vault'}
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
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* QR Emergency Token Banner */}
          <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-emerald-900 uppercase">Secure Emergency QR ID</span>
              <div className="font-mono text-xs font-black text-slate-800">{qrToken}</div>
              <p className="text-[10px] text-emerald-700">Paramedics & 108 drivers can scan to view critical medical data.</p>
            </div>
            <div className="p-2 bg-white rounded-xl shadow-xs border border-emerald-300">
              <QrCode className="w-8 h-8 text-[#087F72]" />
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Blood Group</label>
                <select
                  value={bloodGroup}
                  onChange={e => setBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Preferred Referral Hospital</label>
                <input
                  type="text"
                  value={preferredHospital}
                  onChange={e => setPreferredHospital(e.target.value)}
                  placeholder="Government General Hospital (GGH)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Critical Drug Allergies</label>
              <input
                type="text"
                value={allergies}
                onChange={e => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Sulfa drugs, None"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Chronic Medical Conditions</label>
              <input
                type="text"
                value={chronicConditions}
                onChange={e => setChronicConditions(e.target.value)}
                placeholder="e.g. Type-2 Diabetes, Hypertension, Asthma"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Current Regular Medications</label>
              <input
                type="text"
                value={regularMedications}
                onChange={e => setRegularMedications(e.target.value)}
                placeholder="e.g. Daily morning and evening prescriptions"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              />
            </div>

            {/* Consents */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={accessConsent}
                  onChange={e => setAccessConsent(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                />
                <span className="text-[11px] text-slate-700 font-semibold">
                  Allow verified 108 paramedics and doctors access during active SOS alerts
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={donorPledge}
                  onChange={e => setDonorPledge(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                />
                <span className="text-[11px] text-slate-700 font-semibold">
                  Pledge as emergency voluntary blood donor in regional database
                </span>
              </label>
            </div>
          </div>

          {/* Save Button */}
          <button
            type="button"
            onClick={handleSave}
            className="w-full py-3.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-95 text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            {savedSuccess ? (
              <>
                <CheckCircle className="w-4 h-4 text-emerald-200" />
                <span>Safety Passport Saved!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Safety Passport</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
