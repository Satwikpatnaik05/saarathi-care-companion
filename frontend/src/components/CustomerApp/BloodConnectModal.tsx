import React, { useState, useEffect } from 'react';
import { Droplets, PhoneCall, AlertCircle, X, CheckCircle, Search, MapPin, Hospital } from 'lucide-react';
import { Language, User, UserLocation } from '../../types';
import { translations } from '../../translations';

interface BloodConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user?: User | null;
  userLocation?: UserLocation;
  initialBloodGroup?: string;
}

export const BloodConnectModal: React.FC<BloodConnectModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  userLocation,
  initialBloodGroup
}) => {
  const t = translations[language];
  const [selectedGroup, setSelectedGroup] = useState<string>(initialBloodGroup || 'All');
  const [requestMode, setRequestMode] = useState<boolean>(false);
  const [patientName, setPatientName] = useState<string>(user?.name || '');
  const [hospitalName, setHospitalName] = useState<string>(
    userLocation?.city ? `Government General Hospital (GGH), ${userLocation.city}` : 'District Government Hospital (GGH)'
  );
  const [units, setUnits] = useState<number>(2);
  const [contactPhone, setContactPhone] = useState<string>(user?.phone || '');
  const [city, setCity] = useState<string>(userLocation?.city || 'Andhra Pradesh');
  const [requestSent, setRequestSent] = useState<boolean>(false);
  const [requestId, setRequestId] = useState<string>('');
  const [donors, setDonors] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const bloodGroups = ['All', 'O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];

  useEffect(() => {
    if (initialBloodGroup) {
      setSelectedGroup(initialBloodGroup);
    }
  }, [initialBloodGroup]);

  useEffect(() => {
    if (user?.name) setPatientName(user.name);
    if (user?.phone) setContactPhone(user.phone);
  }, [user]);

  useEffect(() => {
    if (userLocation?.city) {
      setCity(userLocation.city);
      setHospitalName(`Government General Hospital (GGH), ${userLocation.city}`);
    }
  }, [userLocation]);

  useEffect(() => {
    if (isOpen) {
      loadDonors();
    }
  }, [isOpen, selectedGroup, city]);

  const loadDonors = async () => {
    setLoading(true);
    try {
      const groupParam = selectedGroup !== 'All' ? `bloodGroup=${encodeURIComponent(selectedGroup)}` : '';
      const cityParam = userLocation?.city ? `city=${encodeURIComponent(userLocation.city)}` : '';
      const queryParams = [groupParam, cityParam].filter(Boolean).join('&');
      const url = `/api/blood/donors${queryParams ? `?${queryParams}` : ''}`;

      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setDonors(json.donors || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleSendBloodBroadcast = async () => {
    const token = localStorage.getItem('saarathi_token');
    try {
      const res = await fetch('/api/blood/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          patientName: patientName || user?.name || 'Citizen',
          bloodGroup: selectedGroup === 'All' ? 'O+' : selectedGroup,
          unitsNeeded: units,
          hospitalName,
          city: city || userLocation?.city || 'Andhra Pradesh',
          contactNumber: contactPhone || user?.phone || 'Emergency Contact',
          urgency: 'High'
        })
      });
      if (res.ok) {
        const json = await res.json();
        setRequestId(json.requestId);
        setRequestSent(true);
        setTimeout(() => {
          setRequestSent(false);
          setRequestMode(false);
        }, 2500);
      }
    } catch (e) {
      console.error('Blood broadcast failed', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#E53935] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-xl">
              <Droplets className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">{t.bloodTitle}</h2>
              <p className="text-xs text-rose-100">
                {city ? `${city} Regional Blood Network` : t.bloodSubtitle}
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
          {/* Blood Group Filter Selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-slate-700 uppercase tracking-wide">Filter by Blood Group</span>
              <button
                type="button"
                onClick={() => setRequestMode(!requestMode)}
                className="text-red-600 font-bold hover:underline"
              >
                {requestMode ? '← Back to Donor Registry' : '+ Post Urgent Blood Request'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {bloodGroups.map(bg => (
                <button
                  key={bg}
                  onClick={() => setSelectedGroup(bg)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all text-xs ${
                    selectedGroup === bg
                      ? 'bg-[#E53935] text-white shadow-xs scale-105'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          {!requestMode ? (
            /* Donors List */
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">
                  Active Donors Found ({donors.length})
                </span>
                <span className="text-[10px] text-slate-500">Voluntary & Verified Donors</span>
              </div>

              <div className="space-y-2">
                {donors.map(d => (
                  <div
                    key={d.id}
                    className="p-3 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition-all flex items-center justify-between shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-100 text-[#E53935] flex items-center justify-center font-black text-sm">
                        {d.blood_group}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-slate-900 text-xs">{d.name}</h4>
                          <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                            Available
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-red-600" />
                          <span>{d.city}, {d.district}</span>
                        </p>
                      </div>
                    </div>

                    <a
                      href={`tel:${d.phone}`}
                      className="px-3 py-1.5 bg-[#087F72] hover:bg-teal-700 text-white rounded-xl font-bold flex items-center gap-1 text-xs shadow-xs"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Contact</span>
                    </a>
                  </div>
                ))}

                {donors.length === 0 && !loading && (
                  <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500">
                    No active donors listed for group {selectedGroup} in {city}. Click "+ Post Urgent Blood Request" above to broadcast an urgent alert to regional donors.
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Post Urgent Request Form */
            <div className="bg-rose-50/70 p-4 rounded-2xl border-2 border-rose-300 space-y-3">
              <div className="flex items-center gap-2 text-rose-900 font-bold">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Post Urgent Hospital Blood Requirement</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Patient Name</label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={e => setPatientName(e.target.value)}
                    placeholder="Patient Name"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Units Required</label>
                  <input
                    type="number"
                    value={units}
                    onChange={e => setUnits(parseInt(e.target.value) || 1)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Hospital Name & City</label>
                <input
                  type="text"
                  value={hospitalName}
                  onChange={e => setHospitalName(e.target.value)}
                  placeholder="Hospital Name and Area"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">City / District</label>
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Contact Phone</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              {!requestSent ? (
                <button
                  type="button"
                  onClick={handleSendBloodBroadcast}
                  className="w-full py-3 bg-[#E53935] hover:bg-red-700 text-white rounded-xl font-bold shadow-md text-xs transition-all"
                >
                  Broadcast Urgent Blood Alert
                </button>
              ) : (
                <div className="p-3 bg-emerald-100 rounded-xl text-emerald-900 font-bold text-center">
                  Urgent blood broadcast alert dispatched to verified donors!
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
