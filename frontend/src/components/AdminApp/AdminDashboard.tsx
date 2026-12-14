import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Users,
  UserCheck,
  CheckCircle,
  XCircle,
  Radio,
  Settings,
  PhoneCall,
  Eye,
  FileText,
  RotateCcw,
  AlertTriangle,
  ExternalLink,
  Calendar,
  CreditCard,
  MapPin,
  Navigation
} from 'lucide-react';
import { Language } from '../../types';
import { translations } from '../../translations';
import { MapViewer } from '../MapViewer';

interface AdminDashboardProps {
  language: Language;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  language
}) => {
  const t = translations[language];
  const [activeTab, setActiveTab] = useState<'emergencies' | 'kyc' | 'live_map' | 'users' | 'categories'>('emergencies');
  const [liveMapData, setLiveMapData] = useState<any>({ emergencies: [], onlineProviders: [], activeRides: [], summary: {} });

  // Live operational metrics from DB
  const [metrics, setMetrics] = useState({
    totalUsers: 1420,
    totalProviders: 84,
    activeProviders: 28,
    liveEmergencies: 1,
    pendingVerifications: 1,
    completedTrips: 940,
    totalRevenue: 18450
  });

  const [pendingProviders, setPendingProviders] = useState<any[]>([]);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ url: string; fileName: string; docType: string } | null>(null);

  useEffect(() => {
    loadAllAdminData();
  }, [activeTab]);

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      // 1. Metrics
      const mRes = await fetch('/api/admin/metrics');
      if (mRes.ok) {
        const mData = await mRes.json();
        setMetrics(mData);
      }

      // 2. Pending KYC
      const pRes = await fetch('/api/admin/providers?status=pending');
      if (pRes.ok) {
        const pData = await pRes.json();
        setPendingProviders(pData);
      }

      // 3. Emergencies
      const eRes = await fetch('/api/admin/emergencies');
      if (eRes.ok) {
        const eData = await eRes.json();
        setEmergencies(eData);
      }

      // 4. Users
      const uRes = await fetch('/api/admin/users');
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsersList(uData);
      }

      // 5. Categories
      const cRes = await fetch('/api/admin/categories');
      if (cRes.ok) {
        const cData = await cRes.json();
        setCategories(cData);
      }

      // 6. Live Map Operations Data
      const lmRes = await fetch('/api/admin/live-map');
      if (lmRes.ok) {
        const lmData = await lmRes.json();
        setLiveMapData(lmData);
      }
    } catch (e) {
      console.error('Failed to load admin data', e);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveProvider = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/kyc/provider/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approve', comments: 'Government identity and professional licences verified and approved.' })
      });
      if (res.ok) {
        loadAllAdminData();
        alert(`Provider ${id} KYC approved and verified! Partner can now clock ONLINE.`);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRejectProvider = async (id: string) => {
    const reason = window.prompt(
      'Enter reason for KYC rejection (this will be displayed to the provider):',
      'Submitted identity or license proof is illegible, expired, or invalid. Please upload authentic documents.'
    );
    if (!reason) return;

    try {
      const res = await fetch(`/api/admin/kyc/provider/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'reject', rejectionReason: reason })
      });
      if (res.ok) {
        loadAllAdminData();
        alert(`Provider ${id} rejected with notice: "${reason}"`);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRequestResubmission = async (id: string) => {
    const note = window.prompt(
      'Enter guidance note for document resubmission:',
      'Please re-upload a higher resolution photo or scan of your commercial driving licence / council cert.'
    );
    if (!note) return;

    try {
      const res = await fetch(`/api/admin/kyc/provider/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'request_resubmission', rejectionReason: note })
      });
      if (res.ok) {
        loadAllAdminData();
        alert(`Resubmission requested from provider ${id}.`);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleExpandEmergencyRadius = async (id: string, newRadius: number) => {
    try {
      const res = await fetch('/api/sos/expand-radius', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidentId: id, radiusKm: newRadius })
      });
      if (res.ok) {
        loadAllAdminData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleResolveEmergency = async (id: string) => {
    try {
      const res = await fetch('/api/sos/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidentId: id, reason: 'Resolved by Central Emergency Coordinator', isFalseAlarm: false })
      });
      if (res.ok) {
        loadAllAdminData();
        alert(`Incident ${id} marked as resolved and safely closed.`);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleBlock = async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/toggle-block`, { method: 'POST' });
      if (res.ok) {
        loadAllAdminData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 text-slate-800">
      {/* Top Admin Header */}
      <div className="bg-slate-900 text-white px-6 py-5 shadow-lg border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500 text-slate-950 rounded-2xl font-black">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-white m-0">
                  SAARATHI CENTRAL COMMAND
                </h1>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase">
                  Live Operations
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Government of Andhra Pradesh Pilot Monitoring Desk • Role: Emergency Coordinator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="tel:112"
              className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow flex items-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Direct Police / 112 Hotline</span>
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* KPI METRIC CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Registered Citizens</span>
            <div className="text-lg sm:text-xl font-black text-slate-900 mt-1">{metrics.totalUsers}</div>
            <span className="text-[10px] text-emerald-600 font-bold">Andhra Pradesh</span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Service Partners</span>
            <div className="text-lg sm:text-xl font-black text-[#087F72] mt-1">{metrics.totalProviders}</div>
            <span className="text-[10px] text-slate-500 font-medium">Registered units</span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Active Online Now</span>
            <div className="text-lg sm:text-xl font-black text-emerald-600 mt-1 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              {metrics.activeProviders}
            </div>
            <span className="text-[10px] text-slate-500 font-medium">GPS Radar Active</span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-white border-2 border-red-300 shadow-sm bg-red-50/40">
            <span className="text-[10px] font-bold text-red-700 uppercase">Live Emergency SOS</span>
            <div className="text-lg sm:text-xl font-black text-red-600 mt-1 flex items-center gap-1">
              <Radio className="w-4 h-4 animate-spin text-red-600" />
              {emergencies.filter(e => e.status === 'active').length} Active
            </div>
            <span className="text-[10px] text-red-600 font-bold">Priority Radar</span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-amber-700 uppercase">Pending KYC</span>
            <div className="text-lg sm:text-xl font-black text-amber-600 mt-1">{pendingProviders.length}</div>
            <span className="text-[10px] text-amber-700 font-semibold">Requires Review</span>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Platform Volume</span>
            <div className="text-lg sm:text-xl font-black text-[#123B5D] mt-1">₹{metrics.totalRevenue}</div>
            <span className="text-[10px] text-slate-500 font-medium">Completed: {metrics.completedTrips}</span>
          </div>
        </div>

        {/* ADMIN TAB SELECTOR */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs font-bold no-scrollbar">
          <button
            onClick={() => setActiveTab('emergencies')}
            className={`px-3 sm:px-4 py-2 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'emergencies'
                ? 'bg-red-600 text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Live Emergency Escalation ({emergencies.filter(e => e.status === 'active').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('live_map')}
            className={`px-3 sm:px-4 py-2 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'live_map'
                ? 'bg-[#123B5D] text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>Live Operations Map ({liveMapData.onlineProviders?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('kyc')}
            className={`px-3 sm:px-4 py-2 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'kyc'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>KYC Verification Queue ({pendingProviders.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-3 sm:px-4 py-2 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-[#123B5D] text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>User & Partner Directory ({usersList.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`px-3 sm:px-4 py-2 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'categories'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Service Categories & Fares</span>
          </button>
        </div>

        {/* TAB 1: EMERGENCY INCIDENT ESCALATION CONSOLE */}
        {activeTab === 'emergencies' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 uppercase">Emergency Incidents Real-time Desk</h3>
                <p className="text-xs text-slate-500">
                  Monitor SOS activations, expand search radiuses and coordinate dispatch.
                </p>
              </div>
              <span className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-3 py-1 rounded-xl">
                Auto-escalation active
              </span>
            </div>

            {emergencies.filter(e => e.status === 'active' || e.status === 'helper_accepted').length > 0 ? (
              <div className="space-y-3">
                {emergencies
                  .filter(e => e.status === 'active' || e.status === 'helper_accepted')
                  .map(inc => (
                    <div
                      key={inc.id}
                      className="p-5 rounded-3xl border-2 border-red-400 bg-white shadow-lg space-y-3"
                    >
                      <div className="flex items-start justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3">
                          <div className="p-3 bg-red-600 text-white rounded-2xl animate-pulse">
                            <ShieldAlert className="w-7 h-7" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-base font-black text-slate-900">{inc.customer_name}</h4>
                              <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-black uppercase">
                                Escalation Level {inc.escalation_level}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                {inc.status.toUpperCase()}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">{inc.address}</p>
                            <span className="text-xs font-mono font-bold text-slate-700">Phone: +91 {inc.customer_phone}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${inc.customer_phone}`}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                          >
                            <PhoneCall className="w-3.5 h-3.5" /> Call Citizen
                          </a>
                          <button
                            onClick={() => handleResolveEmergency(inc.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow"
                          >
                            Mark Resolved
                          </button>
                        </div>
                      </div>

                      {/* Radius Expansion Controls */}
                      <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between flex-wrap gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700">Current Search Radius:</span>
                          <span className="font-black text-red-600 bg-red-100 px-2 py-0.5 rounded">
                            {inc.current_radius_km} km
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500 text-[11px]">Expand Search Radius:</span>
                          <button
                            onClick={() => handleExpandEmergencyRadius(inc.id, 2)}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                              inc.current_radius_km === 2 ? 'bg-red-600 text-white' : 'bg-white border text-slate-700'
                            }`}
                          >
                            2 km
                          </button>
                          <button
                            onClick={() => handleExpandEmergencyRadius(inc.id, 5)}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                              inc.current_radius_km === 5 ? 'bg-red-600 text-white' : 'bg-white border text-slate-700'
                            }`}
                          >
                            5 km
                          </button>
                          <button
                            onClick={() => handleExpandEmergencyRadius(inc.id, 10)}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                              inc.current_radius_km === 10 ? 'bg-red-600 text-white' : 'bg-white border text-slate-700'
                            }`}
                          >
                            10 km (District Escalate)
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-3xl border border-slate-200">
                <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-800">All Clear • No Active SOS Emergencies</h4>
                <p className="text-xs text-slate-500 mt-1">24/7 background listener is active for Andhra Pradesh.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PROVIDER KYC APPROVAL QUEUE */}
        {activeTab === 'kyc' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900 uppercase">Provider KYC Approval Queue</h3>
              <p className="text-xs text-slate-500">
                Verify medical registration numbers, driving badges and certifications before unlocking professional service access.
              </p>
            </div>

            {pendingProviders.length > 0 ? (
              <div className="space-y-4">
                {pendingProviders.map(p => (
                  <div
                    key={p.id}
                    className="p-5 rounded-3xl border border-amber-300 bg-amber-50/30 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between flex-wrap gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-slate-900">{p.full_name}</h4>
                          <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-bold uppercase">
                            {p.category_code}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">ID: {p.id}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{p.service_area} • Registered: +91 {p.phone}</p>
                        <p className="text-xs font-mono font-bold text-slate-800 mt-1">
                          Qualification / Registration: {p.qualification || 'Commercial Driving Licence'}
                        </p>
                        {p.vehicle_number && (
                          <p className="text-xs text-teal-800 font-mono mt-0.5">
                            Vehicle: {p.vehicle_type} • {p.vehicle_number}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => handleApproveProvider(p.id)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow flex items-center gap-1.5 transition-all"
                        >
                          <CheckCircle className="w-4 h-4" />
                          <span>Approve KYC</span>
                        </button>
                        <button
                          onClick={() => handleRejectProvider(p.id)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow flex items-center gap-1.5 transition-all"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Reject KYC</span>
                        </button>
                        <button
                          onClick={() => handleRequestResubmission(p.id)}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow flex items-center gap-1.5 transition-all"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Request Resubmission</span>
                        </button>
                      </div>
                    </div>

                    {/* Submitted KYC Documents Vault List */}
                    <div className="pt-3 border-t border-amber-200/60 space-y-2">
                      <span className="text-xs font-black text-slate-800 uppercase tracking-wider block">
                        Submitted Verification Documents ({p.documents?.length || 0}):
                      </span>

                      {p.documents && p.documents.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                          {p.documents.map((d: any) => (
                            <div
                              key={d.id}
                              className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="w-5 h-5 text-rose-500 flex-shrink-0" />
                                <div className="min-w-0">
                                  <span className="font-bold text-xs text-slate-900 block truncate">
                                    {d.doc_type?.replace(/_/g, ' ').toUpperCase()}
                                  </span>
                                  <span className="text-[10px] text-slate-500 font-mono block truncate">
                                    {d.file_name || d.doc_number || d.id}
                                  </span>
                                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                                    d.status === 'verified'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : d.status === 'rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}>
                                    {d.status || 'pending'}
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setPreviewDoc({
                                  url: d.doc_url,
                                  fileName: d.file_name || d.doc_type,
                                  docType: d.doc_type
                                })}
                                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-teal-800 font-bold text-[11px] flex items-center gap-1 flex-shrink-0 transition-colors"
                                title="View Document Securely"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 italic p-2 bg-amber-100/40 rounded-xl">
                          No document files uploaded yet. Initial registration record awaiting verification.
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-3xl border border-slate-200">
                <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-800">All KYC Applications Processed</h4>
                <p className="text-xs text-slate-500 mt-1">No pending verification documents in queue.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB: LIVE OPERATIONS MAP */}
        {activeTab === 'live_map' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase">Live Operations & Field Radar</h3>
                <p className="text-xs text-slate-500">Real-time GPS tracking of active emergencies, online providers, and ongoing bookings</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                  {liveMapData.emergencies?.filter((e: any) => e.status !== 'resolved' && e.status !== 'cancelled').length || 0} Emergencies
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                  {liveMapData.onlineProviders?.length || 0} Online Providers
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 font-bold">
                  {liveMapData.activeRides?.length || 0} Ongoing Trips
                </span>
              </div>
            </div>

            {/* Interactive Leaflet Map */}
            <MapViewer
              customerLat={liveMapData.emergencies?.[0]?.lat || 16.5062}
              customerLng={liveMapData.emergencies?.[0]?.lng || 80.6480}
              customerAddress={liveMapData.emergencies?.[0]?.address || 'Andhra Pradesh Live Command Center'}
              driverLat={liveMapData.onlineProviders?.[0]?.current_lat || 16.5100}
              driverLng={liveMapData.onlineProviders?.[0]?.current_lng || 80.6450}
              driverType="ambulance"
              driverName={liveMapData.onlineProviders?.[0]?.name || 'Field Unit'}
              isSosActive={liveMapData.emergencies?.some((e: any) => e.status === 'active')}
              sosRadiusKm={3.0}
              height="380px"
            />

            {/* Live Units Quick List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Active Emergency Incidents ({liveMapData.emergencies?.length || 0})
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {liveMapData.emergencies && liveMapData.emergencies.length > 0 ? (
                    liveMapData.emergencies.slice(0, 5).map((em: any) => (
                      <div key={em.id} className="p-2 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                        <div className="truncate max-w-[70%]">
                          <span className="font-bold text-red-900 block truncate">{em.user_name} • {em.emergency_type}</span>
                          <span className="text-[10px] text-slate-500 truncate block">{em.address}</span>
                        </div>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          em.status === 'active' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {em.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-400 text-center py-2 text-[11px]">No active emergency incidents</div>
                  )}
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Online Verified Field Units ({liveMapData.onlineProviders?.length || 0})
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {liveMapData.onlineProviders && liveMapData.onlineProviders.length > 0 ? (
                    liveMapData.onlineProviders.slice(0, 5).map((p: any) => (
                      <div key={p.id} className="p-2 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-900 block">{p.name}</span>
                          <span className="text-[10px] text-slate-500">{p.category} • {p.vehicle_type || 'Vehicle verified'}</span>
                        </div>
                        <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                          ONLINE
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-400 text-center py-2 text-[11px]">No providers currently online</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: USER & PARTNER DIRECTORY FROM DB */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-3 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase">User & Partner Directory</h3>
                <p className="text-xs text-slate-500">Block or flag suspicious accounts across Andhra Pradesh</p>
              </div>
            </div>

            {/* Mobile Card View (< sm) */}
            <div className="block sm:hidden space-y-2.5">
              {usersList.map(u => (
                <div key={u.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 text-xs block">{u.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">+91 {u.phone}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      u.is_blocked === 1 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {u.is_blocked === 1 ? 'BLOCKED' : 'ACTIVE'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[11px]">
                    <span className="text-slate-500">Role: <strong className="capitalize text-slate-800">{u.role}</strong> • Trips: <strong>{u.trips_count || 0}</strong></span>
                    <button
                      onClick={() => handleToggleBlock(u.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        u.is_blocked === 1
                          ? 'bg-slate-200 text-slate-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.is_blocked === 1 ? 'Unblock' : 'Block'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View (>= sm) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                    <th className="pb-2">Name & Mobile</th>
                    <th className="pb-2">Platform Role</th>
                    <th className="pb-2">Completed Services</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 font-bold text-slate-800">
                        {u.name}
                        <span className="block text-[11px] font-normal text-slate-400 font-mono">+91 {u.phone}</span>
                      </td>
                      <td className="py-3 text-slate-600 capitalize">{u.role}</td>
                      <td className="py-3 text-slate-700 font-bold">{u.trips_count || 0}</td>
                      <td className="py-3">
                        {u.is_blocked === 1 ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                            BLOCKED
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            ACTIVE
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleToggleBlock(u.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                            u.is_blocked === 1
                              ? 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {u.is_blocked === 1 ? 'Unblock' : 'Block Account'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: SERVICE CATEGORIES & PRICING */}
        {activeTab === 'categories' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase">Service Categories & Base Fares</h3>
              <p className="text-xs text-slate-500">Configurable fare structures and regulatory requirements</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.map(c => (
                <div key={c.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900">{c.name_en} ({c.name_te})</span>
                      <span className="px-1.5 py-0.2 bg-slate-200 text-slate-700 rounded text-[9px] font-mono font-bold">
                        {c.module}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Base: ₹{c.base_fare} {c.per_km_rate > 0 ? `+ ₹${c.per_km_rate}/km` : '(Flat Fee)'}
                    </span>
                    <span className="text-[10px] text-emerald-700 font-bold block">
                      Requires Verification: {c.requires_verification ? 'YES (Mandatory)' : 'NO'}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
                    Active
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Document Viewer Modal for Admin KYC Review */}
        {previewDoc && (
          <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{previewDoc.fileName}</h4>
                  <span className="text-[10px] text-slate-500 font-mono">Category: {previewDoc.docType}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="max-h-[65vh] overflow-auto flex items-center justify-center p-4 bg-slate-50 rounded-2xl">
                <div className="p-6 text-center space-y-3">
                  <FileText className="w-16 h-16 text-rose-500 mx-auto" />
                  <p className="text-xs font-bold text-slate-800">Secure Document Record</p>
                  <p className="text-[11px] text-slate-500">Government credential archived in private storage vault.</p>
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold shadow hover:bg-slate-800 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Document File</span>
                  </a>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
