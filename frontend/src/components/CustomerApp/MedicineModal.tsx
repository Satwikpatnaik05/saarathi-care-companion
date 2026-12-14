import React, { useState, useEffect } from 'react';
import { Pill, UploadCloud, CheckCircle, FileText, X, AlertCircle, MapPin } from 'lucide-react';
import { Language, User, UserLocation } from '../../types';
import { translations } from '../../translations';

interface MedicineModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user?: User | null;
  userLocation?: UserLocation;
  initialNotes?: string;
}

export const MedicineModal: React.FC<MedicineModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  userLocation,
  initialNotes
}) => {
  const t = translations[language];
  const [medicineList, setMedicineList] = useState(
    initialNotes || 'Paracetamol 650mg (1 strip), ORS sachet (2 packs), Vitamin C 500mg'
  );
  const [address, setAddress] = useState(userLocation?.address || 'Residential Address, Andhra Pradesh');
  const [patientName, setPatientName] = useState(user?.name || 'Citizen');
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string>('');

  useEffect(() => {
    if (user?.name) setPatientName(user.name);
  }, [user]);

  useEffect(() => {
    if (userLocation?.address) setAddress(userLocation.address);
  }, [userLocation]);

  useEffect(() => {
    if (initialNotes) setMedicineList(initialNotes);
  }, [initialNotes]);

  if (!isOpen) return null;

  const currentCity = userLocation?.city || 'Local Area';
  const partnerPharmacy = `Apollo / MedPlus Pharmacy (${currentCity})`;

  const handleOrder = async () => {
    const token = localStorage.getItem('saarathi_token');
    try {
      const res = await fetch('/api/medicine/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          medicineList,
          deliveryAddress: address,
          pharmacyName: partnerPharmacy,
          patientName: patientName || user?.name || 'Citizen'
        })
      });
      if (res.ok) {
        const json = await res.json();
        setConfirmedOrderId(json.orderId);
        setOrderPlaced(true);
        setTimeout(() => {
          setOrderPlaced(false);
          onClose();
        }, 2200);
      }
    } catch (e) {
      console.error('Medicine order failed', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#123B5D] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl">
              <Pill className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">{t.medTitle}</h2>
              <p className="text-xs text-blue-200">
                {userLocation?.city ? `${userLocation.city} Pharmacy Delivery` : t.medSubtitle}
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

        {/* Pharmacy Legal Disclaimer */}
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2.5 flex items-start gap-2 text-[11px] text-blue-900 leading-tight">
          <AlertCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
          <span>
            Pharmacy Compliance: Schedule H and restricted medicines are strictly verified by a licensed pharmacist before dispatch. No unauthorized sale of controlled substances is permitted.
          </span>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* Pharmacy Selection */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Assigned Licensed Partner</span>
              <h4 className="text-xs font-bold text-slate-800">{partnerPharmacy}</h4>
              <p className="text-[10px] text-teal-700 font-semibold mt-0.5">Verified D&C Act Compliant Dispenser</p>
            </div>
            <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
              Open Now
            </span>
          </div>

          {/* Patient Details */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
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
              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Delivery Home Address</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Door No, Street Name, Landmark"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
              />
            </div>
          </div>

          {/* Prescription Upload / Medicine List */}
          <div className="space-y-2">
            <label className="font-bold text-slate-800 uppercase tracking-wide block">
              Required Medicines / Prescription Text
            </label>
            <textarea
              value={medicineList}
              onChange={e => setMedicineList(e.target.value)}
              rows={3}
              placeholder="List medicine names, dosage, and strip quantity..."
              className="w-full p-3 rounded-2xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
            />
          </div>

          {/* Prescription Upload Simulation */}
          <div className="p-4 border-2 border-dashed border-slate-300 rounded-2xl text-center hover:bg-slate-50 transition-colors cursor-pointer">
            <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-1" />
            <span className="text-xs font-bold text-slate-700 block">Upload Prescription Slip (Optional)</span>
            <span className="text-[10px] text-slate-400">Doctor prescription photo (JPG, PNG, PDF up to 5MB)</span>
          </div>

          {/* Confirmation */}
          {!orderPlaced ? (
            <button
              type="button"
              onClick={handleOrder}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-95 text-white font-black text-sm shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2"
            >
              <span>Confirm & Dispatch Medicine Request</span>
            </button>
          ) : (
            <div className="p-3.5 bg-emerald-100 rounded-2xl border border-emerald-300 text-emerald-900 text-xs font-bold text-center flex items-center justify-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-700" />
              <span>Medicine order #{confirmedOrderId.slice(-6)} placed! Licensed delivery partner dispatched to your address.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
