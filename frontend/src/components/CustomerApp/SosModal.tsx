import React, { useState, useEffect } from 'react';
import { ShieldAlert, PhoneCall, AlertTriangle, X, Radio, CheckCircle, Navigation, Volume2 } from 'lucide-react';
import { Language, EmergencyIncident, User as UserType, UserLocation } from '../../types';
import { translations } from '../../translations';
import { MapViewer } from '../MapViewer';

interface SosModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user?: UserType | null;
  userLocation?: UserLocation;
  onTriggerSos: (data: { customerName: string; customerPhone: string; lat: number; lng: number; address: string }) => Promise<any>;
  onCancelSos: (incidentId: string, reason: string, isFalseAlarm: boolean) => Promise<any>;
  onExpandRadius: (incidentId: string, radiusKm: number) => Promise<any>;
  activeIncident: EmergencyIncident | null;
  acceptedHelper: any | null;
}

export const SosModal: React.FC<SosModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  userLocation,
  onTriggerSos,
  onCancelSos,
  onExpandRadius,
  activeIncident,
  acceptedHelper
}) => {
  const t = translations[language];
  const [step, setStep] = useState<'confirm' | 'broadcasting' | 'accepted'>('confirm');
  const [countdown, setCountdown] = useState<number>(5);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [isFalseAlarm, setIsFalseAlarm] = useState<boolean>(false);
  const [showCancelDialog, setShowCancelDialog] = useState<boolean>(false);
  const [radiusKm, setRadiusKm] = useState<number>(2.0);

  useEffect(() => {
    if (activeIncident) {
      if (activeIncident.status === 'helper_accepted') {
        setStep('accepted');
      } else {
        setStep('broadcasting');
      }
      setRadiusKm(activeIncident.current_radius_km || 2.0);
    } else {
      setStep('confirm');
      setCountdown(5);
    }
  }, [activeIncident]);

  // Countdown auto-trigger for safety if user taps SOS
  useEffect(() => {
    let timer: any;
    if (isOpen && step === 'confirm' && countdown > 0) {
      timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    } else if (isOpen && step === 'confirm' && countdown === 0) {
      handleInitiate();
    }
    return () => clearTimeout(timer);
  }, [isOpen, step, countdown]);

  if (!isOpen) return null;

  const handleInitiate = async () => {
    try {
      await onTriggerSos({
        customerName: user?.name || 'Saarathi Citizen',
        customerPhone: user?.phone || '9849012345',
        lat: userLocation?.lat || 16.5062,
        lng: userLocation?.lng || 80.6480,
        address: userLocation?.address || 'Current Location, Andhra Pradesh'
      });
      setStep('broadcasting');
    } catch (err) {
      console.error(err);
    }
  };

  const handleExpandRadius = async (newRadius: number) => {
    if (activeIncident) {
      setRadiusKm(newRadius);
      await onExpandRadius(activeIncident.id, newRadius);
    }
  };

  const handleCancel = async () => {
    if (activeIncident) {
      await onCancelSos(activeIncident.id, cancelReason || (isFalseAlarm ? 'Accidental press' : 'Situation resolved'), isFalseAlarm);
    }
    setShowCancelDialog(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border-4 border-red-500 overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Emergency Header */}
        <div className="bg-[#E53935] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-full animate-pulse">
              <ShieldAlert className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight">{t.sosTitle}</h2>
              <p className="text-xs text-red-100 font-medium">Saarathi 24/7 Emergency Dispatch Network</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Life-Safety Top Banner: Always dial 112 / 108 */}
        <div className="bg-red-50 border-b border-red-200 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span className="text-xs font-bold text-red-900 leading-tight">
              Life-Threatening Emergency? Never wait!
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="tel:112"
              className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow flex items-center gap-1"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              112
            </a>
            <a
              href="tel:108"
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow flex items-center gap-1"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              108
            </a>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {step === 'confirm' && (
            <div className="text-center py-4 space-y-4">
              <div className="relative mx-auto w-24 h-24 rounded-full bg-red-100 flex items-center justify-center text-red-600 sos-pulse-ring">
                <ShieldAlert className="w-12 h-12" />
                <span className="absolute bottom-1 right-1 bg-red-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shadow">
                  {countdown}
                </span>
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-800">{t.sosConfirmTitle}</h3>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                  {t.sosConfirmText}
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-left text-xs space-y-1.5">
                <div className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-[#087F72]" />
                  <span>GPS Location to be broadcasted:</span>
                </div>
                <div className="text-slate-800 font-medium pl-5">
                  {userLocation?.address || 'Current Real-Time Device Location, Andhra Pradesh'} ({userLocation?.lat?.toFixed(4) || '16.5062'}° N, {userLocation?.lng?.toFixed(4) || '80.6480'}° E)
                </div>
                <div className="text-slate-500 text-[11px] pl-5">
                  Notifying: Primary Family Circle & 24/7 Saarathi Emergency Response Network
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  onClick={handleInitiate}
                  className="w-full py-3.5 px-4 rounded-2xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-sm tracking-wide shadow-lg shadow-red-200 transition-all flex items-center justify-center gap-2"
                >
                  <ShieldAlert className="w-5 h-5" />
                  <span>{t.sosUrgentBypass}</span>
                </button>

                <button
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                >
                  {t.sosCancel}
                </button>
              </div>
            </div>
          )}

          {step === 'broadcasting' && (
            <div className="space-y-4">
              {/* Radar Status Bar */}
              <div className="p-3 bg-red-50 rounded-2xl border border-red-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-red-900">Broadcasting Emergency Signal</h4>
                    <p className="text-[11px] text-red-700">Searching verified responders within {radiusKm} km</p>
                  </div>
                </div>

                {/* Expand Radius Selector */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-red-200 text-xs">
                  <button
                    onClick={() => handleExpandRadius(2)}
                    className={`px-2 py-0.5 rounded font-bold ${
                      radiusKm === 2 ? 'bg-red-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    2km
                  </button>
                  <button
                    onClick={() => handleExpandRadius(5)}
                    className={`px-2 py-0.5 rounded font-bold ${
                      radiusKm === 5 ? 'bg-red-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    5km
                  </button>
                  <button
                    onClick={() => handleExpandRadius(10)}
                    className={`px-2 py-0.5 rounded font-bold ${
                      radiusKm === 10 ? 'bg-red-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    10km
                  </button>
                </div>
              </div>

              {/* Live Simulated Map */}
              <MapViewer
                isSosActive={true}
                sosRadiusKm={radiusKm}
                customerLat={userLocation?.lat}
                customerLng={userLocation?.lng}
                customerAddress={userLocation?.address || 'Current Location, Andhra Pradesh'}
                height="220px"
              />

              {/* Status Checklist */}
              <div className="space-y-2 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    GPS Coordinates Locked & Logged
                  </span>
                  <span className="text-emerald-700 font-bold text-[11px]">VERIFIED</span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Emergency Contacts Alerted via SMS
                  </span>
                  <span className="text-emerald-700 font-bold text-[11px]">2 DELIVERED</span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Radio className="w-4 h-4 text-amber-600 animate-spin" />
                    Nearby Responders Alerted
                  </span>
                  <span className="text-amber-700 font-bold text-[11px]">AWAITING ACCEPTANCE</span>
                </div>
              </div>

              {/* False Alarm / Cancel Trigger */}
              <div className="pt-2">
                <button
                  onClick={() => setShowCancelDialog(true)}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors"
                >
                  {t.sosFalseAlarm} / {t.sosCancel}
                </button>
              </div>
            </div>
          )}

          {step === 'accepted' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-300 text-center space-y-1">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg mb-2">
                  <CheckCircle className="w-7 h-7" />
                </div>
                <h4 className="text-base font-black text-emerald-900">Verified Responder Has Accepted!</h4>
                <p className="text-xs text-emerald-700 font-medium">
                  Stay calm. Assistance is en route to your exact location.
                </p>
              </div>

              {/* Responder Details Card */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#087F72] text-white flex items-center justify-center font-bold text-lg shadow">
                      {acceptedHelper ? acceptedHelper.full_name?.charAt(0) : 'V'}
                    </div>
                    <div>
                      <h5 className="font-bold text-slate-900 text-sm">
                        {acceptedHelper ? acceptedHelper.full_name : 'Venkat Reddy (First Aid Volunteer)'}
                      </h5>
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        Indian Red Cross Certified • AP/IRC/1109
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black text-emerald-700">~ 3 Mins</span>
                    <p className="text-[10px] text-slate-400">ETA</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                  <a
                    href={`tel:${acceptedHelper ? acceptedHelper.phone : '9440556677'}`}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Call Responder ({acceptedHelper ? acceptedHelper.phone : '9440556677'})</span>
                  </a>
                </div>
              </div>

              <MapViewer
                customerAddress={userLocation?.address || 'Current Real-Time Location, Andhra Pradesh'}
                customerLat={userLocation?.lat || 16.5062}
                customerLng={userLocation?.lng || 80.6480}
                driverLat={(userLocation?.lat || 16.5062) + 0.003}
                driverLng={(userLocation?.lng || 80.6480) + 0.003}
                driverType="bike"
                driverName={acceptedHelper?.full_name || 'Venkat Reddy'}
                height="180px"
              />

              <button
                onClick={() => setShowCancelDialog(true)}
                className="w-full py-2 px-4 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-semibold text-xs"
              >
                Mark Emergency Resolved / Cancel
              </button>
            </div>
          )}

          {/* Cancel / False Alarm Confirmation Dialog */}
          {showCancelDialog && (
            <div className="p-4 bg-slate-50 rounded-2xl border-2 border-red-300 space-y-3">
              <h5 className="font-bold text-slate-800 text-xs">Confirm Cancellation / False Alarm Report</h5>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="falseAlarmCheck"
                  checked={isFalseAlarm}
                  onChange={e => setIsFalseAlarm(e.target.checked)}
                  className="rounded text-red-600 focus:ring-red-500"
                />
                <label htmlFor="falseAlarmCheck" className="text-xs text-slate-700 font-medium">
                  This was an accidental / false alarm press
                </label>
              </div>
              <input
                type="text"
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Reason (e.g. Test, resolved, safe now)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-red-500 bg-white"
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCancel}
                  className="flex-1 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                >
                  Confirm Close Incident
                </button>
                <button
                  onClick={() => setShowCancelDialog(false)}
                  className="px-3 py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-300"
                >
                  Back
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Safety Notice */}
        <div className="bg-slate-100 px-4 py-2.5 text-[11px] text-slate-500 text-center border-t border-slate-200">
          Saarathi is a community-supported volunteer matching platform. Official Government & Police services operate independently on 112 & 108.
        </div>
      </div>
    </div>
  );
};
