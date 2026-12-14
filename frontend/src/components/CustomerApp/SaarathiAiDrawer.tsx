import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Mic,
  Send,
  Volume2,
  VolumeX,
  ShieldAlert,
  PhoneCall,
  CheckCircle,
  X,
  Bot,
  User,
  ArrowRight,
  Stethoscope,
  Bike,
  Heart,
  Droplets,
  Languages,
  Loader2,
  Compass,
  Users,
  HandHeart,
  Pill,
  Minus
} from 'lucide-react';
import { Language } from '../../types';

interface SaarathiAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  userCity?: string;
  userAddress?: string;
  userLat?: number;
  userLng?: number;
  onExecuteAction: (action: any) => void;
}

export const SaarathiAiDrawer: React.FC<SaarathiAiDrawerProps> = ({
  isOpen,
  onClose,
  language,
  userCity = 'Andhra Pradesh',
  userAddress = 'Current Detected Location',
  userLat = 16.5062,
  userLng = 80.6480,
  onExecuteAction
}) => {
  // Explicit language selector: 'en' | 'te' | 'hi' (persisted in localStorage)
  const [aiLanguageMode, setAiLanguageMode] = useState<'en' | 'te' | 'hi'>(() => {
    try {
      const saved = localStorage.getItem('saarathi_ai_lang');
      if (saved === 'en' || saved === 'te' || saved === 'hi') return saved;
    } catch (e) {}
    return language === 'te' ? 'te' : 'en';
  });

  const handleLanguageChange = (newLang: 'en' | 'te' | 'hi') => {
    setAiLanguageMode(newLang);
    try {
      localStorage.setItem('saarathi_ai_lang', newLang);
    } catch (e) {}
  };

  const initialWelcomeText = aiLanguageMode === 'hi'
    ? "नमस्ते! मैं सारथी AI हूँ। आज मैं आपकी क्या मदद कर सकता हूँ?"
    : (aiLanguageMode === 'te'
      ? "నమస్కారం! నేను సారథి AI. ఈరోజు మీకు ఎలా సహాయపడగలను?"
      : "Hello! I'm Saarathi AI. How can I help you today?");

  // Preserved messages state
  const [messages, setMessages] = useState<any[]>([
    {
      id: 'm-1',
      role: 'assistant',
      text: initialWelcomeText,
      action: {
        type: 'QUICK_ACTIONS'
      }
    }
  ]);

  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 8 Mandatory Interactive Quick Actions
  const quickActions = [
    {
      id: 'ride',
      nameEn: 'Book a Ride',
      nameTe: 'రైడ్ బుకింగ్',
      nameHi: 'सवारी बुक करें',
      icon: Bike,
      query: aiLanguageMode === 'hi' ? 'मुझे सवारी चाहिए' : (aiLanguageMode === 'te' ? 'నాకు రైడ్ కావాలి' : 'Book a ride (Auto/Bike/Cab)'),
      color: 'bg-blue-50 text-blue-800 border-blue-200'
    },
    {
      id: 'doctor',
      nameEn: 'Find a Doctor',
      nameTe: 'వైద్యుల విజిట్',
      nameHi: 'डॉक्टर खोजें',
      icon: Stethoscope,
      query: aiLanguageMode === 'hi' ? 'घर पर डॉक्टर परामर्श' : (aiLanguageMode === 'te' ? 'వైద్యుల ఇంటి సంప్రదింపులు' : 'Find a doctor for home consultation'),
      color: 'bg-teal-50 text-teal-800 border-teal-200'
    },
    {
      id: 'sos',
      nameEn: 'Emergency Help',
      nameTe: 'అత్యవసర సహాయం',
      nameHi: 'आपातकालीन सहायता',
      icon: ShieldAlert,
      query: 'Emergency Help SOS 112',
      color: 'bg-red-50 text-red-800 border-red-200'
    },
    {
      id: 'care',
      nameEn: 'Elderly Care',
      nameTe: 'వృద్ధుల సంరక్షణ',
      nameHi: 'बुजुर्गों की देखभाल',
      icon: Users,
      query: aiLanguageMode === 'hi' ? 'बुजुर्गों की देखभाल' : (aiLanguageMode === 'te' ? 'వృద్ధుల సంరక్షణ వెల్‌నెస్' : 'Elderly care wellness checkin'),
      color: 'bg-amber-50 text-amber-800 border-amber-200'
    },
    {
      id: 'helper',
      nameEn: 'Nearby Helpers',
      nameTe: 'స్థానిక సహాయకులు',
      nameHi: 'नजदीकी सहायक',
      icon: HandHeart,
      query: aiLanguageMode === 'hi' ? 'नजदीकी सहायक खोजें' : (aiLanguageMode === 'te' ? 'స్థానిక సహాయకులు కావాలి' : 'Find nearby volunteer helpers'),
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200'
    },
    {
      id: 'medicine',
      nameEn: 'Medicine Assistance',
      nameTe: 'మందుల డెలివరీ',
      nameHi: 'दवा वितरण',
      icon: Pill,
      query: aiLanguageMode === 'hi' ? 'दवा वितरण चाहिए' : (aiLanguageMode === 'te' ? 'మందుల డెలివరీ కావాలి' : 'Need prescription medicine delivery'),
      color: 'bg-indigo-50 text-indigo-800 border-indigo-200'
    },
    {
      id: 'blood',
      nameEn: 'Blood Donors',
      nameTe: 'రక్తదాతల నెట్‌వర్క్',
      nameHi: 'रक्तदाता नेटवर्क',
      icon: Droplets,
      query: aiLanguageMode === 'hi' ? 'O+ रक्तदाता खोजें' : (aiLanguageMode === 'te' ? 'O+ రక్తదాతల వివరాలు' : 'Find O+ emergency blood donors'),
      color: 'bg-rose-50 text-rose-800 border-rose-200'
    },
    {
      id: 'support',
      nameEn: 'Contact Support',
      nameTe: 'కస్టమర్ సపోర్ట్',
      nameHi: 'ग्राहक सहायता',
      icon: PhoneCall,
      query: 'Customer care support help',
      color: 'bg-slate-100 text-slate-800 border-slate-300'
    }
  ];

  // Speech Recognition setup (Web Speech API)
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = aiLanguageMode === 'hi' ? 'hi-IN' : (aiLanguageMode === 'te' ? 'te-IN' : 'en-IN');

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
        handleSend(transcript);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, [aiLanguageMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!isOpen) return null;

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech Recognition is not supported on this browser. Please use text typing.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.lang = aiLanguageMode === 'hi' ? 'hi-IN' : (aiLanguageMode === 'te' ? 'te-IN' : 'en-IN');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const speakText = (text: string, responseLang?: string) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = responseLang === 'hi' ? 'hi-IN' : (responseLang === 'te' ? 'te-IN' : 'en-IN');
    utterance.rate = 1.0;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleSend = async (textToSend?: string) => {
    const queryText = textToSend || input;
    if (!queryText.trim()) return;

    const userMsg = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: queryText
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: queryText,
          language: aiLanguageMode,
          city: userCity,
          address: userAddress,
          lat: userLat,
          lng: userLng
        })
      });

      if (res.ok) {
        const json = await res.json();
        const aiMsg = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: json.reply,
          intent: json.intent,
          action: json.action,
          requiresConfirmation: json.requiresConfirmation,
          safetyNotice: json.safetyNotice,
          language: json.language
        };
        setMessages(prev => [...prev, aiMsg]);
        speakText(json.reply, json.language);
      }
    } catch (e) {
      console.error('AI chat error:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col h-[90vh] sm:h-[660px] overflow-hidden border border-slate-200 animate-in slide-in-from-bottom duration-300">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/20 text-white flex items-center justify-center shadow">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-white">SAARATHI AI</h3>
                <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 font-black text-[9px] uppercase">
                  Care Companion
                </span>
              </div>
              <p className="text-[11px] text-teal-200 flex items-center gap-1">
                <Compass className="w-3 h-3 text-amber-300" />
                <span>{userCity || 'Andhra Pradesh'} • Your Intelligent Care Companion</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setVoiceEnabled(!voiceEnabled);
                if (isSpeaking) window.speechSynthesis.cancel();
              }}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Toggle Voice Readout"
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Minimize Assistant"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Language Selection Pill Bar */}
        <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
            <Languages className="w-3.5 h-3.5 text-[#087F72]" />
            <span>AI Language:</span>
          </div>

          <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-sm font-bold">
            <button
              onClick={() => handleLanguageChange('en')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                aiLanguageMode === 'en'
                  ? 'bg-[#087F72] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              onClick={() => handleLanguageChange('te')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                aiLanguageMode === 'te'
                  ? 'bg-[#087F72] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              తెలుగు
            </button>
            <button
              onClick={() => handleLanguageChange('hi')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                aiLanguageMode === 'hi'
                  ? 'bg-[#087F72] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#123B5D] to-[#087F72] text-white flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div className={`max-w-[85%] space-y-2 ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`p-3.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                      isUser
                        ? 'bg-[#123B5D] text-white rounded-tr-none font-medium'
                        : 'bg-white text-slate-800 rounded-tl-none border border-slate-200'
                    }`}
                  >
                    <p className="whitespace-pre-line m-0 font-medium">{m.text}</p>

                    {/* Quick Action Shortcuts Grid (shown on welcome or request) */}
                    {m.action && m.action.type === 'QUICK_ACTIONS' && (
                      <div className="mt-3 space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Instant Assistance Shortcuts:
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {quickActions.map(action => {
                            const Icon = action.icon;
                            return (
                              <button
                                key={action.id}
                                onClick={() => handleSend(action.query)}
                                className={`p-2 rounded-xl border text-left flex items-center gap-1.5 hover:scale-[1.02] transition-all font-bold text-[11px] ${action.color}`}
                              >
                                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                                <span className="truncate">
                                  {aiLanguageMode === 'hi' ? action.nameHi : (aiLanguageMode === 'te' ? action.nameTe : action.nameEn)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Interactive Confirmation: Ride (Bike, Auto, Cab, Ambulance) */}
                    {m.action && (m.action.type === 'CONFIRM_RIDE' || m.action.destinationModal === 'ride') && (
                      <div className="mt-3 p-3 bg-teal-50/80 rounded-xl border border-teal-200 space-y-2">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span className="flex items-center gap-1 text-[#087F72]">
                            <Bike className="w-3.5 h-3.5" /> {(m.action.categoryCode || m.action.serviceCategory || 'ride').toUpperCase()}
                          </span>
                          {m.action.fare && <span className="text-sm font-black text-slate-900">₹{m.action.fare}</span>}
                        </div>
                        <div className="text-[11px] text-slate-600 space-y-0.5 font-medium">
                          {m.action.pickupAddress && <div>📍 Pickup: {m.action.pickupAddress}</div>}
                          {m.action.dropAddress && <div>🏁 Drop: {m.action.dropAddress}</div>}
                        </div>
                        <button
                          onClick={() => {
                            onExecuteAction(m.action);
                            onClose();
                          }}
                          className="w-full py-2.5 bg-[#087F72] hover:bg-teal-700 text-white rounded-xl font-black shadow-md text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5"
                        >
                          <span>{m.action.buttonText || `Book ${m.action.categoryCode || 'Ride'}`}</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}

                    {/* Interactive Confirmation: Doctor Visit */}
                    {m.action && (m.action.type === 'CONFIRM_DOCTOR_VISIT' || m.action.destinationModal === 'health') && (
                      <div className="mt-3 p-3 bg-blue-50/80 rounded-xl border border-blue-200 space-y-2">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span className="flex items-center gap-1 text-[#123B5D]">
                            <Stethoscope className="w-3.5 h-3.5" /> {m.action.doctorName || 'Verified Medical Practitioner'}
                          </span>
                          <span className="text-sm font-black text-slate-900">₹{m.action.fee || 499}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium">{m.action.qualification || 'MBBS / MD Doctor Home Consultation'}</p>
                        <button
                          onClick={() => {
                            onExecuteAction(m.action);
                            onClose();
                          }}
                          className="w-full py-2.5 bg-[#123B5D] hover:bg-blue-900 text-white rounded-xl font-black shadow-md text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5"
                        >
                          <span>{m.action.buttonText || 'Consult Doctor at Home'}</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}

                    {/* Interactive Emergency Alert */}
                    {m.action && (m.action.type === 'TRIGGER_SOS' || m.action.destinationModal === 'sos') && (
                      <div className="mt-3 p-3 bg-red-50 rounded-xl border-2 border-red-300 space-y-2.5">
                        <div className="flex items-center justify-between font-bold text-red-900">
                          <span className="flex items-center gap-1.5 text-red-600">
                            <ShieldAlert className="w-4 h-4 animate-bounce" />
                            Emergency Protocol
                          </span>
                          <span className="text-[10px] bg-red-200 text-red-950 px-2 py-0.5 rounded-full font-black">
                            112 / 108
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href="tel:112"
                            className="flex-1 py-1.5 bg-red-600 text-white rounded-lg text-center font-black flex items-center justify-center gap-1 text-xs shadow hover:bg-red-700"
                          >
                            <PhoneCall className="w-3 h-3 text-amber-300" /> Dial 112
                          </a>
                          <a
                            href="tel:108"
                            className="flex-1 py-1.5 bg-emerald-600 text-white rounded-lg text-center font-black flex items-center justify-center gap-1 text-xs shadow hover:bg-emerald-700"
                          >
                            <PhoneCall className="w-3 h-3 text-white" /> Dial 108
                          </a>
                        </div>

                        <button
                          onClick={() => {
                            onExecuteAction(m.action);
                            onClose();
                          }}
                          className="w-full py-2.5 bg-[#E53935] hover:bg-red-700 text-white rounded-xl font-black shadow-lg shadow-red-500/20 text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5"
                        >
                          <span>{m.action.buttonText || 'Open Emergency SOS Protocol'}</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}

                    {/* Blood Connect */}
                    {m.action && (m.action.type === 'OPEN_BLOOD_CONNECT' || m.action.destinationModal === 'blood') && (
                      <div className="mt-3 p-3 bg-rose-50 rounded-xl border border-rose-200 space-y-2">
                        <div className="flex items-center justify-between font-bold text-rose-900">
                          <span className="flex items-center gap-1 text-rose-600">
                            <Droplets className="w-3.5 h-3.5" /> {m.action.bloodGroup || 'Regional'} Blood Network
                          </span>
                          {m.action.donorsCount !== undefined && (
                            <span className="text-xs bg-rose-200 text-rose-950 px-2 py-0.5 rounded-full font-bold">
                              {m.action.donorsCount} Active Donors
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            onExecuteAction(m.action);
                            onClose();
                          }}
                          className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black shadow text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5"
                        >
                          <span>{m.action.buttonText || 'Open Blood Donor Network'}</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}

                    {/* Elderly Care & Wellness */}
                    {m.action && (m.action.type === 'RECORD_WELLNESS' || m.action.destinationModal === 'care') && (
                      <div className="mt-3 p-3 bg-amber-50 rounded-xl border border-amber-300 space-y-2">
                        <div className="flex items-center justify-between font-bold text-amber-950">
                          <span className="flex items-center gap-1 text-amber-800">
                            <Users className="w-3.5 h-3.5" /> Senior Citizen Care
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            onExecuteAction(m.action);
                            onClose();
                          }}
                          className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-black shadow text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5"
                        >
                          <span>{m.action.buttonText || 'Open Senior Citizen Care'}</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}

                    {/* Medicine Delivery & Helpers Navigation */}
                    {m.action && m.action.type === 'NAVIGATE_SERVICE' && (m.action.destinationModal === 'medicine' || m.action.destinationModal === 'help') && (
                      <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-300 space-y-2">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span className="flex items-center gap-1 text-[#087F72]">
                            {m.action.destinationModal === 'medicine' ? <Pill className="w-3.5 h-3.5 text-amber-500" /> : <HandHeart className="w-3.5 h-3.5 text-emerald-600" />}
                            <span>{m.action.destinationModal === 'medicine' ? 'Medicine Delivery Assistance' : 'Community Volunteer Helper'}</span>
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            onExecuteAction(m.action);
                            onClose();
                          }}
                          className="w-full py-2.5 bg-[#087F72] hover:bg-teal-700 text-white rounded-xl font-black shadow text-xs transition-all active:scale-98 flex items-center justify-center gap-1.5"
                        >
                          <span>{m.action.buttonText || 'Open Requested Service'}</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {m.safetyNotice && (
                    <div className="px-2 text-[10px] text-slate-500 font-medium">
                      🛡️ {m.safetyNotice}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-7 h-7 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium p-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#087F72]" />
              <span>Saarathi AI is formulating a verified response...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 bg-white border-t border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-2xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white transition-all">
              <input
                type="text"
                placeholder={
                  aiLanguageMode === 'hi'
                    ? 'टाइप करें: "मुझे ऑटो चाहिए" या "डॉक्टर की जरूरत है"'
                    : (aiLanguageMode === 'te'
                      ? 'టైప్ చేయండి: "నాకు ఆటో కావాలి" లేదా "వైద్యుల విజిట్"'
                      : 'Type: "I need an auto to hospital" or "Find doctor"')
                }
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 outline-none font-medium"
              />

              <button
                type="button"
                onClick={toggleListening}
                className={`p-1.5 rounded-full transition-all ${
                  isListening
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
                }`}
                title="Voice Input (Speech-to-Text)"
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-2xl bg-[#087F72] text-white hover:bg-teal-700 disabled:opacity-40 transition-all shadow-md active:scale-95 flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
