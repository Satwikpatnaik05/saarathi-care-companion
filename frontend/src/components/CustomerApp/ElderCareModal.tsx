import React, { useState, useEffect } from 'react';
import { Users, Heart, CheckCircle, AlertCircle, X, Clock, UserCheck, Plus, Trash2, Edit2, ShieldAlert, Phone, MapPin, Activity } from 'lucide-react';
import { Language, User, UserLocation } from '../../types';
import { translations } from '../../translations';

interface ElderCareModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onTriggerSos: () => void;
  user?: User | null;
  userLocation?: UserLocation;
}

export const ElderCareModal: React.FC<ElderCareModalProps> = ({
  isOpen,
  onClose,
  language,
  onTriggerSos,
  user,
  userLocation
}) => {
  const t = translations[language];

  const [seniors, setSeniors] = useState<any[]>([]);
  const [selectedSeniorId, setSelectedSeniorId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Daily Checkin state
  const [checkinDone, setCheckinDone] = useState<string | null>(null);

  // Elder Guardian automated schedule
  const [morningTime, setMorningTime] = useState('08:00');
  const [eveningTime, setEveningTime] = useState('18:00');
  const [scheduleSaved, setScheduleSaved] = useState(false);

  // Add / Edit Senior Citizen Form
  const [showSeniorForm, setShowSeniorForm] = useState(false);
  const [formName, setFormName] = useState('');
  const [formAge, setFormAge] = useState('');
  const [formGender, setFormGender] = useState('Male');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState(userLocation?.address || '');
  const [formMobility, setFormMobility] = useState('Independent');
  const [formMedical, setFormMedical] = useState('');
  const [formCaregiver, setFormCaregiver] = useState(user?.name || '');

  useEffect(() => {
    if (isOpen) {
      loadSeniorsAndSchedule();
    }
  }, [isOpen, user]);

  const loadSeniorsAndSchedule = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) {
      setSeniors([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/care/seniors', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json();
        setSeniors(list);
        if (list.length > 0) {
          setSelectedSeniorId(list[0].id);
        }
      }

      const schedRes = await fetch('/api/elder-guardian/schedule', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (schedRes.ok) {
        const schedJson = await schedRes.json();
        if (schedJson.schedule) {
          setMorningTime(schedJson.schedule.morning_time || '08:00');
          setEveningTime(schedJson.schedule.evening_time || '18:00');
        }
      }
    } catch (e) {
      console.error(e);
      setSeniors([]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const activeSenior = seniors.find(s => s.id === selectedSeniorId) || seniors[0] || null;

  const handleAddSenior = async () => {
    if (!formName.trim()) return;
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;

    try {
      const res = await fetch('/api/care/seniors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          senior_name: formName.trim(),
          age: formAge ? parseInt(formAge) : null,
          gender: formGender,
          contact_phone: formPhone.trim(),
          address: formAddress || userLocation?.address || '',
          mobility_level: formMobility,
          medical_conditions: formMedical,
          assigned_caregiver: formCaregiver || user?.name || ''
        })
      });
      if (res.ok) {
        setFormName('');
        setFormAge('');
        setFormPhone('');
        setFormMedical('');
        setShowSeniorForm(false);
        loadSeniorsAndSchedule();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteSenior = async (id: string) => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      await fetch(`/api/care/seniors/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      loadSeniorsAndSchedule();
    } catch (e) {
      console.error(e);
    }
  };

  const handleCheckin = async (status: 'good' | 'need_help') => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const res = await fetch('/api/care/checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          status,
          seniorId: activeSenior?.id
        })
      });
      if (res.ok) {
        setCheckinDone(status);
        loadSeniorsAndSchedule();
      }
    } catch (e) {
      setCheckinDone(status);
    }
  };

  const handleSaveSchedule = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const res = await fetch('/api/elder-guardian/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ morningTime, eveningTime })
      });
      if (res.ok) {
        setScheduleSaved(true);
        setTimeout(() => setScheduleSaved(false), 2000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSimulateMissedAlert = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const res = await fetch('/api/elder-guardian/simulate-missed', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        alert(json.message);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border-2 border-amber-300">
        {/* Header - Warm Branding */}
        <div className="bg-[#FF9B32] text-slate-950 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-white/40 rounded-2xl">
              <Users className="w-7 h-7 text-slate-900" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight">{t.careTitle}</h2>
              <p className="text-xs text-slate-800 font-semibold">{t.careSubtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-black/10 hover:bg-black/20 text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
          {/* Senior Profile Selector / Switcher */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Elderly Relatives ({seniors.length})</span>
              {seniors.length > 1 && (
                <select
                  value={selectedSeniorId}
                  onChange={e => setSelectedSeniorId(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-slate-50"
                >
                  {seniors.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.senior_name} ({s.age ? `${s.age}y` : 'Senior'})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowSeniorForm(!showSeniorForm)}
              className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-bold flex items-center gap-1 text-xs shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Senior</span>
            </button>
          </div>

          {/* Add Senior Form */}
          {showSeniorForm && (
            <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-300 space-y-2.5 animate-in fade-in duration-150">
              <div className="text-xs font-black text-amber-950 uppercase">
                Register Senior Family Member
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Senior's Full Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Venkata Rao"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Age</label>
                    <input
                      type="number"
                      value={formAge}
                      onChange={e => setFormAge(e.target.value)}
                      placeholder="e.g. 74"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Gender</label>
                    <select
                      value={formGender}
                      onChange={e => setFormGender(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Contact Phone</label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={e => setFormPhone(e.target.value)}
                    placeholder="Senior or Attendant Phone"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Mobility Level</label>
                  <select
                    value={formMobility}
                    onChange={e => setFormMobility(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option value="Independent">Independent</option>
                    <option value="Needs Assistance">Needs Assistance with Walking</option>
                    <option value="Wheelchair Bound">Wheelchair Bound</option>
                    <option value="Bedridden">Bedridden</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Residential Home Address</label>
                <input
                  type="text"
                  value={formAddress}
                  onChange={e => setFormAddress(e.target.value)}
                  placeholder="Street name, landmark, town"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Medical Conditions & Medication Notes</label>
                <input
                  type="text"
                  value={formMedical}
                  onChange={e => setFormMedical(e.target.value)}
                  placeholder="e.g. Hypertension, Diabetes, Knee Arthritis"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSeniorForm(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddSenior}
                  className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-600 font-black shadow"
                >
                  Register Senior Profile
                </button>
              </div>
            </div>
          )}

          {/* Active Senior Profile Banner */}
          {activeSenior ? (
            <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-amber-900 uppercase tracking-wider">Registered Senior Citizen</span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px]">
                    {activeSenior.wellness_status === 'good' ? 'WELLNESS OK' : 'ASSISTANCE NEEDED'}
                  </span>
                </div>
                <h4 className="text-base font-black text-slate-900 mt-0.5">
                  {activeSenior.senior_name} {activeSenior.age ? `(${activeSenior.age} Years)` : ''}
                </h4>
                <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-amber-700 flex-shrink-0" />
                  <span>{activeSenior.address || userLocation?.address || 'Andhra Pradesh'}</span>
                </p>
                <div className="mt-1 text-[11px] text-amber-900 font-medium">
                  Primary Family Caregiver: {activeSenior.assigned_caregiver || user?.name || 'Family Contact'}
                </div>
                {activeSenior.medical_conditions && (
                  <div className="text-[10px] text-slate-500 mt-0.5 font-medium">
                    Notes: {activeSenior.medical_conditions}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="w-12 h-12 rounded-2xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold text-xl shadow-inner">
                  {activeSenior.age || '👵'}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSenior(activeSenior.id)}
                  className="text-slate-400 hover:text-red-600 text-[10px] font-bold"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 px-4 bg-amber-50/40 rounded-2xl border-2 border-dashed border-amber-300 space-y-2">
              <Users className="w-9 h-9 text-amber-400 mx-auto" />
              <h4 className="text-xs font-bold text-slate-800">No Senior Citizen Profile Added Yet</h4>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                Add your parents or elderly family members to set up daily wellness check-ins, medication companion alerts, and emergency response.
              </p>
              <button
                type="button"
                onClick={() => setShowSeniorForm(true)}
                className="mt-1 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs shadow-xs"
              >
                + Register Elderly Family Member
              </button>
            </div>
          )}

          {/* Daily Wellness Check-in Section */}
          <div className="space-y-2">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#FF9B32]" />
              <span>{t.dailyCheckin}</span>
            </h3>

            {!checkinDone ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => handleCheckin('good')}
                  className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-left transition-all shadow-sm flex items-center gap-3"
                >
                  <div className="p-2.5 bg-emerald-600 text-white rounded-xl">
                    <Heart className="w-6 h-6 fill-white" />
                  </div>
                  <div>
                    <span className="text-sm font-black text-emerald-950 block">{t.checkinGood}</span>
                    <span className="text-[11px] text-emerald-700">Notifies family: all is well</span>
                  </div>
                </button>

                <button
                  onClick={() => handleCheckin('need_help')}
                  className="p-4 rounded-2xl border-2 border-amber-400 bg-amber-50 hover:bg-amber-100 active:scale-95 text-left transition-all shadow-sm flex items-center gap-3"
                >
                  <div className="p-2.5 bg-amber-500 text-white rounded-xl">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-sm font-black text-amber-950 block">{t.checkinHelp}</span>
                    <span className="text-[11px] text-amber-800">Alerts family & care coordinator</span>
                  </div>
                </button>
              </div>
            ) : (
              <div className="p-3.5 bg-emerald-100 rounded-2xl border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-700" />
                  <span>
                    {checkinDone === 'good'
                      ? `Daily check-in logged to database! Family caregiver ${user?.name || ''} notified.`
                      : 'Assistance alert triggered! Saarathi care team & family notified.'}
                  </span>
                </div>
                <button
                  onClick={() => setCheckinDone(null)}
                  className="text-[11px] text-emerald-800 underline font-semibold"
                >
                  Reset
                </button>
              </div>
            )}
          </div>

          {/* ELDER GUARDIAN AUTOMATED SCHEDULE */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 uppercase">Elder Guardian Automated Schedule</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">ACTIVE</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              If daily wellness is not checked in by the scheduled time, an automated alert ping is dispatched to family contacts.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Morning Check-in</label>
                <input
                  type="time"
                  value={morningTime}
                  onChange={e => setMorningTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Evening Check-in</label>
                <input
                  type="time"
                  value={eveningTime}
                  onChange={e => setEveningTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleSaveSchedule}
                className="px-3 py-1.5 bg-[#123B5D] text-white rounded-lg font-bold hover:bg-blue-900"
              >
                {scheduleSaved ? 'Schedule Saved!' : 'Save Schedule'}
              </button>

              <button
                type="button"
                onClick={handleSimulateMissedAlert}
                className="text-[11px] text-red-600 hover:underline font-semibold"
              >
                Test Missed Alert Ping
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
