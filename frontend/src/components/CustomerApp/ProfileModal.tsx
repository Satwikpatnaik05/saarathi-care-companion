import React, { useState, useEffect } from 'react';
import { User, Phone, MapPin, Heart, Shield, Plus, Trash2, X, Check, Save, LogOut, Calendar, AlertTriangle, FileText, Activity, ArrowRightLeft } from 'lucide-react';
import { Language, EmergencyContact, User as UserType } from '../../types';
import { translations } from '../../translations';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user: UserType | null;
  emergencyContacts: EmergencyContact[];
  onAddContact: (contact: { name: string; relationship: string; phone: string; is_primary: number }) => Promise<any>;
  onDeleteContact: (id: string) => Promise<any>;
  onUpdateProfile: (data: any) => Promise<any>;
  onLogout?: () => void;
  onOpenAccountSwitch?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  emergencyContacts,
  onAddContact,
  onDeleteContact,
  onUpdateProfile,
  onLogout,
  onOpenAccountSwitch
}) => {
  const t = translations[language];

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('Not Specified');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [allergies, setAllergies] = useState('');
  const [medicalConditions, setMedicalConditions] = useState('');
  const [regularMedications, setRegularMedications] = useState('');
  const [notes, setNotes] = useState('');
  const [preferredHospital, setPreferredHospital] = useState('');

  const [loading, setLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Emergency contact form
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactRel, setNewContactRel] = useState('Family');
  const [showAddContact, setShowAddContact] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadPatientProfile();
    }
  }, [isOpen, user]);

  const loadPatientProfile = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/patient/profile', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setName(data.user.name || '');
          setPhone(data.user.phone || '');
          setEmail(data.user.email || '');
        }
        if (data.profile) {
          setAddress(data.profile.address || '');
          setCity(data.profile.city || '');
          setDistrict(data.profile.district || '');
          setDob(data.profile.dob || '');
          setGender(data.profile.gender || 'Not Specified');
          setBloodGroup(data.profile.blood_group || 'O+');
          setAllergies(data.profile.allergies || '');
          setMedicalConditions(data.profile.medical_conditions || '');
          setRegularMedications(data.profile.regular_medications || '');
          setNotes(data.profile.emergency_notes || '');
          setPreferredHospital(data.profile.preferred_hospital || '');
        }
      }
    } catch (e) {
      console.error('Failed to load patient profile:', e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleSaveProfile = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const payload = {
        name,
        email,
        dob,
        gender,
        address,
        city,
        district,
        blood_group: bloodGroup,
        allergies,
        medical_conditions: medicalConditions,
        regular_medications: regularMedications,
        emergency_notes: notes,
        preferred_hospital: preferredHospital
      };

      const res = await fetch('/api/patient/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        await onUpdateProfile({
          name,
          address,
          bloodGroup,
          emergencyNotes: notes
        });
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch (e) {
      console.error('Save patient profile error:', e);
    }
  };

  const handleAddEmergencyContact = async () => {
    if (!newContactName || !newContactPhone) return;
    await onAddContact({
      name: newContactName,
      relationship: newContactRel,
      phone: newContactPhone,
      is_primary: 0
    });
    setNewContactName('');
    setNewContactPhone('');
    setShowAddContact(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#123B5D] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 text-white flex items-center justify-center font-bold text-xl shadow">
              {name ? name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black tracking-tight">{name || 'Citizen'}</h2>
                <span className="px-2 py-0.2 rounded bg-emerald-500 text-white font-bold text-[10px] uppercase">
                  Verified Patient
                </span>
              </div>
              <p className="text-xs text-blue-200">+91 {phone} • {city || 'Andhra Pradesh'}</p>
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
          {/* Personal Identity Details */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
            <h4 className="font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#123B5D]" />
              <span>Personal Identity & Account</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Registered Phone (Read-Only)</label>
                <input
                  type="text"
                  value={phone}
                  disabled
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 font-semibold cursor-not-allowed"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={e => setDob(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={e => setGender(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-xs"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Not Specified">Not Specified</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Registered Home Address</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Door No, Street Name, Landmark"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">City / Town</label>
                <input
                  type="text"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  placeholder="e.g. Rajamahendravaram / Kakinada"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={e => setDistrict(e.target.value)}
                  placeholder="e.g. East Godavari / Krishna"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Medical & Patient Details */}
          <div className="bg-emerald-50/50 p-3.5 rounded-2xl border border-emerald-200 space-y-2.5">
            <h4 className="font-bold text-emerald-950 uppercase tracking-wide flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-700" />
              <span>Patient Medical Information (Voluntary & Encrypted)</span>
            </h4>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Blood Group</label>
                <select
                  value={bloodGroup}
                  onChange={e => setBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
                  placeholder="e.g. Government General Hospital (GGH)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Known Drug or Food Allergies</label>
              <input
                type="text"
                value={allergies}
                onChange={e => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Sulfa, Peanuts, None"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Existing Medical Conditions</label>
              <input
                type="text"
                value={medicalConditions}
                onChange={e => setMedicalConditions(e.target.value)}
                placeholder="e.g. Type-2 Diabetes, Hypertension, Asthma"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Regular Daily Medications</label>
              <input
                type="text"
                value={regularMedications}
                onChange={e => setRegularMedications(e.target.value)}
                placeholder="e.g. Metformin 500mg (Morning), BP tablet (Night)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Special Emergency Instructions</label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={2}
                placeholder="Instructions for first responders and doctors..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Emergency Contacts Management */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-red-600" />
                <span>Emergency Contacts ({emergencyContacts.length})</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowAddContact(!showAddContact)}
                className="text-[#087F72] font-bold flex items-center gap-1 hover:underline text-[11px]"
              >
                <Plus className="w-3.5 h-3.5" /> Add Contact
              </button>
            </div>

            {showAddContact && (
              <div className="p-3 bg-white rounded-xl border border-slate-300 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newContactName}
                    onChange={e => setNewContactName(e.target.value)}
                    placeholder="Contact Name"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                  <input
                    type="tel"
                    value={newContactPhone}
                    onChange={e => setNewContactPhone(e.target.value)}
                    placeholder="10-digit Mobile"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={newContactRel}
                    onChange={e => setNewContactRel(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white flex-1"
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Sibling">Sibling</option>
                    <option value="Friend">Friend</option>
                    <option value="Neighbor">Neighbor</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddEmergencyContact}
                    className="px-3 py-1.5 bg-[#087F72] text-white rounded-lg font-bold hover:bg-teal-700"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {emergencyContacts.map(c => (
                <div key={c.id} className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800">{c.name}</span>
                    <span className="text-[10px] text-slate-500 ml-1.5">({c.relationship})</span>
                    <div className="text-[11px] text-slate-600 font-semibold">+91 {c.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteContact(c.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {emergencyContacts.length === 0 && (
                <p className="text-[11px] text-slate-500 py-1">No emergency contacts added yet.</p>
              )}
            </div>
          </div>

          {/* Action Buttons: Save & Logout */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleSaveProfile}
              className="w-full py-3 rounded-2xl bg-[#087F72] hover:bg-[#065F55] active:scale-98 text-white font-black shadow-md flex items-center justify-center gap-2 transition-all"
            >
              {saveSuccess ? (
                <>
                  <Check className="w-4 h-4 text-emerald-200" />
                  <span>Profile & Patient Data Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Patient & Medical Profile</span>
                </>
              )}
            </button>

            {onOpenAccountSwitch && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountSwitch();
                }}
                className="w-full py-2.5 rounded-2xl border-2 border-slate-200 hover:border-teal-400 bg-slate-50 hover:bg-teal-50 text-slate-800 font-bold flex items-center justify-center gap-2 transition-all text-xs"
              >
                <ArrowRightLeft className="w-4 h-4 text-teal-600" />
                <span>Switch / Manage Accounts</span>
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full py-2.5 rounded-2xl border-2 border-red-200 hover:border-red-400 bg-red-50 hover:bg-red-100 text-red-700 font-bold flex items-center justify-center gap-2 transition-all"
              >
                <LogOut className="w-4 h-4 text-red-600" />
                <span>Log Out of SAARATHI</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
