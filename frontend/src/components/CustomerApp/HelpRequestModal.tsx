import React, { useState, useEffect } from 'react';
import { HandHeart, ShieldCheck, CheckCircle, X, MapPin } from 'lucide-react';
import { Language, UserLocation } from '../../types';
import { translations } from '../../translations';

interface HelpRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  userLocation?: UserLocation;
  initialHelpType?: string;
}

export const HelpRequestModal: React.FC<HelpRequestModalProps> = ({
  isOpen,
  onClose,
  language,
  userLocation,
  initialHelpType
}) => {
  const t = translations[language];
  const [helpType, setHelpType] = useState(initialHelpType || 'First Aid & Vital Check');
  const [description, setDescription] = useState('Need assistance with BP check and light bandage dressing at home.');
  const [address, setAddress] = useState(userLocation?.address || 'Current Residential Address, Andhra Pradesh');
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [confirmedBookingId, setConfirmedBookingId] = useState('');

  useEffect(() => {
    if (initialHelpType) setHelpType(initialHelpType);
  }, [initialHelpType]);

  useEffect(() => {
    if (userLocation?.address) setAddress(userLocation.address);
  }, [userLocation]);

  if (!isOpen) return null;

  const helperOptions = [
    'First Aid & Vital Check',
    'Accompaniment to Hospital / Bank',
    'Grocery / Essential Item Purchase',
    'Medicine Pickup from Dispensary',
    'General Neighborhood Assistance'
  ];

  const handleSubmit = async () => {
    const token = localStorage.getItem('saarathi_token');
    try {
      const res = await fetch('/api/help/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          helpType,
          description,
          address: address || userLocation?.address || 'Andhra Pradesh'
        })
      });
      if (res.ok) {
        const json = await res.json();
        setConfirmedBookingId(json.bookingId);
        setRequestSubmitted(true);
        setTimeout(() => {
          setRequestSubmitted(false);
          onClose();
        }, 2200);
      }
    } catch (e) {
      console.error('Help request failed', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#087F72] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-xl">
              <HandHeart className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">{t.helpTitle}</h2>
              <p className="text-xs text-emerald-100">
                {userLocation?.city ? `${userLocation.city} Volunteer Network` : t.helpSubtitle}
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
          {/* Helper Category */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 uppercase tracking-wide block">
              Type of Assistance Needed
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {helperOptions.map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setHelpType(opt)}
                  className={`p-2.5 rounded-xl border text-left font-bold transition-all ${
                    helpType === opt
                      ? 'border-[#087F72] bg-emerald-50 text-[#087F72] shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="font-bold text-slate-800 uppercase tracking-wide block">
              Describe Your Specific Need
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
            />
          </div>

          {/* Location */}
          <div className="space-y-1">
            <label className="font-bold text-slate-800 uppercase tracking-wide block">
              Assistance Location
            </label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Door number, street name, area"
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-500 font-semibold text-slate-800"
            />
          </div>

          {/* Community Trust Badge */}
          <div className="p-3 bg-teal-50/60 rounded-xl border border-teal-200 flex items-center gap-2 text-[11px] text-teal-900 font-medium">
            <ShieldCheck className="w-4 h-4 text-[#087F72] flex-shrink-0" />
            <span>Volunteers are identity-checked and earn Saarathi Community Hero points for service.</span>
          </div>

          {/* Submit Button */}
          {!requestSubmitted ? (
            <button
              type="button"
              onClick={handleSubmit}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-95 text-white font-black text-sm shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2"
            >
              <span>Broadcast Request to Nearby Helpers</span>
            </button>
          ) : (
            <div className="p-3.5 bg-emerald-100 rounded-2xl border border-emerald-300 text-emerald-900 text-xs font-bold text-center flex items-center justify-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-700" />
              <span>Assistance request broadcasted! Nearby verified volunteers have been alerted.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
