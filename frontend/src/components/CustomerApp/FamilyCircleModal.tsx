import React, { useState, useEffect } from 'react';
import { Users, UserPlus, MapPin, Radio, Shield, Trash2, X, AlertTriangle, CheckCircle, Navigation, Phone, Bell, Heart } from 'lucide-react';
import { Language, User, UserLocation } from '../../types';

interface FamilyCircleModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user?: User | null;
  userLocation?: UserLocation;
}

export const FamilyCircleModal: React.FC<FamilyCircleModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  userLocation
}) => {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('Spouse');
  const [locationSharingConsent, setLocationSharingConsent] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [alertSent, setAlertSent] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadMembers();
    }
  }, [isOpen, user]);

  const loadMembers = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) {
      setMembers([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/family-circle', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setMembers(Array.isArray(json) ? json : []);
      }
    } catch (e) {
      console.error(e);
      setMembers([]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleAddMember = async () => {
    if (!name.trim() || !phone.trim()) return;
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;

    try {
      const res = await fetch('/api/family-circle/member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          relationship,
          locationSharingConsent
        })
      });
      if (res.ok) {
        setName('');
        setPhone('');
        setShowAddForm(false);
        loadMembers();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteMember = async (id: string) => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      await fetch(`/api/family-circle/member/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      loadMembers();
    } catch (e) {
      console.error(e);
    }
  };

  const handleBroadcastAlert = async () => {
    const token = localStorage.getItem('saarathi_token');
    if (!token) return;
    try {
      const res = await fetch('/api/family-circle/alert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: `Family Priority Alert from ${user?.name || 'Family Member'}: Please check in immediately.`,
          lat: userLocation?.lat,
          lng: userLocation?.lng
        })
      });
      if (res.ok) {
        setAlertSent(true);
        setTimeout(() => setAlertSent(false), 3000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-[#123B5D] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl">
              <Users className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">
                {language === 'te' ? 'సారథి ఫ్యామిలీ సర్కిల్' : 'Saarathi Family Circle'}
              </h2>
              <p className="text-xs text-blue-200">
                {user?.name ? `${user.name}'s Family Circle` : 'Shared Care & Mutual Protection'}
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
          {/* Family Urgent Ping Card */}
          <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-300 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black text-amber-950 uppercase">Family Urgent Priority Ping</h4>
              <p className="text-[11px] text-amber-800">Sends immediate SMS & push notifications to all circle members</p>
            </div>
            <button
              onClick={handleBroadcastAlert}
              disabled={members.length === 0}
              className={`px-3 py-1.5 rounded-xl text-white text-xs font-bold shadow flex items-center gap-1 transition-all ${
                members.length === 0
                  ? 'bg-slate-400 cursor-not-allowed opacity-60'
                  : 'bg-amber-600 hover:bg-amber-700 active:scale-95'
              }`}
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>{alertSent ? 'Alert Dispatched!' : 'Ping Circle'}</span>
            </button>
          </div>

          {/* Members List Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#087F72]" />
                <span>Circle Members ({members.length})</span>
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="text-[#087F72] hover:underline flex items-center gap-1 font-bold"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Family Member</span>
              </button>
            </div>

            {/* Add Member Form */}
            {showAddForm && (
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-300 space-y-2.5 animate-in fade-in duration-150">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  New Family Member Details
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Full Name (e.g. Priya Varma)"
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="10-digit Mobile Number"
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Relationship</label>
                    <select
                      value={relationship}
                      onChange={e => setRelationship(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Brother">Brother</option>
                      <option value="Sister">Sister</option>
                      <option value="Grandfather">Grandfather</option>
                      <option value="Grandmother">Grandmother</option>
                      <option value="Relative">Relative</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2 pt-4">
                    <input
                      type="checkbox"
                      id="locConsent"
                      checked={locationSharingConsent}
                      onChange={e => setLocationSharingConsent(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                    />
                    <label htmlFor="locConsent" className="text-[11px] font-semibold text-slate-700">
                      Consent to mutual location sharing
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddMember}
                    className="px-4 py-1.5 rounded-xl bg-[#087F72] text-white hover:bg-teal-700 font-black shadow"
                  >
                    Add Member
                  </button>
                </div>
              </div>
            )}

            {/* Empty State when no members exist */}
            {members.length === 0 && !loading && (
              <div className="text-center py-8 px-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-2">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-xs font-bold text-slate-700">Your Family Circle is Empty</h4>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
                  Add your family members (parents, spouse, children) to enable mutual safety monitoring, consent-based location tracking, and instant emergency broadcast alerts.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mt-2 px-4 py-2 bg-[#087F72] text-white rounded-xl font-bold text-xs shadow hover:bg-teal-700"
                >
                  + Add First Family Member
                </button>
              </div>
            )}

            {/* Member Cards */}
            <div className="space-y-2">
              {members.map(m => (
                <div
                  key={m.id}
                  className="p-3 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition-all shadow-xs flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#087F72] flex items-center justify-center font-bold text-sm border border-teal-200">
                      {m.member_name ? m.member_name.charAt(0).toUpperCase() : 'F'}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 text-xs">{m.member_name}</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {m.relationship}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>+91 {m.member_phone}</span>
                        <span>•</span>
                        <span className="flex items-center gap-0.5 text-emerald-600 font-medium">
                          <Shield className="w-3 h-3" />
                          {m.location_sharing_consent ? 'Location Sharing Active' : 'Emergency Contact Only'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <a
                      href={`tel:${m.member_phone}`}
                      className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                      title="Call Family Member"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(m.id)}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                      title="Remove Member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
