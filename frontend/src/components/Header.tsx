import React from 'react';
import { Logo } from './Logo';
import { Language, AppRole, User } from '../types';
import { translations } from '../translations';
import { Smartphone, Monitor, Globe, ShieldAlert, User as UserIcon, PhoneCall } from 'lucide-react';

interface HeaderProps {
  currentRole: AppRole;
  onSelectRole: (role: AppRole) => void;
  language: Language;
  onToggleLanguage: () => void;
  isMobileViewport: boolean;
  onToggleViewport: () => void;
  activeUser: User | null;
  activeProviderUser?: any;
  onOpenProfile: () => void;
  onOpenAccountSwitch?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  onSelectRole,
  language,
  onToggleLanguage,
  isMobileViewport,
  onToggleViewport,
  activeUser,
  activeProviderUser,
  onOpenProfile,
  onOpenAccountSwitch
}) => {
  const t = translations[language];

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm transition-all">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <div className="cursor-pointer" onClick={() => onSelectRole('customer')}>
          <Logo size="md" showTagline={!isMobileViewport} />
        </div>

        {/* 3 Main Role-Based Application Switcher */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => onSelectRole('customer')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              currentRole === 'customer'
                ? 'bg-[#123B5D] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{t.customerTab}</span>
          </button>

          <button
            onClick={() => onSelectRole('provider')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              currentRole === 'provider'
                ? 'bg-[#087F72] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{t.providerTab}</span>
          </button>

          <button
            onClick={() => onSelectRole('admin')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              currentRole === 'admin'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.adminTab}</span>
          </button>
        </div>

        {/* Right Tools: Language, Viewport Switch, 112 Speed dial, User profile */}
        <div className="flex items-center gap-2">
          {/* Direct 112 / 108 Safety Indicator */}
          <a
            href="tel:112"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 text-xs font-bold transition-colors"
            title="Dial National Emergency 112"
          >
            <PhoneCall className="w-3.5 h-3.5 text-red-600 animate-pulse" />
            <span>112</span>
          </a>

          {/* Bilingual Language Switcher */}
          <button
            onClick={onToggleLanguage}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 shadow-sm transition-all"
            title="Toggle Language / భాష మార్చండి"
          >
            <Globe className="w-3.5 h-3.5 text-[#087F72]" />
            <span>{language === 'en' ? 'తెలుగు' : 'English'}</span>
          </button>

          {/* Viewport Frame Toggle (Mobile App vs Desktop) */}
          <button
            onClick={onToggleViewport}
            className={`p-1.5 rounded-lg border text-xs font-medium transition-colors hidden md:flex items-center gap-1 ${
              isMobileViewport
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title={isMobileViewport ? 'Switch to Full Screen Desktop' : 'Switch to Mobile Smartphone Frame'}
          >
            {isMobileViewport ? <Monitor className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
          </button>

          {/* User Profile & Account Menu Pill */}
          <button
            onClick={onOpenAccountSwitch || onOpenProfile}
            className="flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-800 transition-colors shadow-sm"
            title="Account Menu & Switcher"
          >
            <div className={`w-6 h-6 rounded-full text-white flex items-center justify-center font-black text-[11px] shadow-sm ${
              currentRole === 'provider' ? 'bg-[#087F72]' : 'bg-[#123B5D]'
            }`}>
              {currentRole === 'provider'
                ? (activeProviderUser?.full_name?.charAt(0) || activeProviderUser?.name?.charAt(0) || 'P')
                : (activeUser ? activeUser.name.charAt(0) : 'U')}
            </div>
            <span className="hidden sm:inline max-w-[100px] truncate font-bold text-slate-900">
              {currentRole === 'provider'
                ? (activeProviderUser?.full_name?.split(' ')[0] || 'Provider')
                : (activeUser ? activeUser.name.split(' ')[0] : 'Citizen')}
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-white text-slate-700 uppercase font-black border border-slate-200/80">
              {currentRole === 'provider' ? 'Partner' : 'Citizen'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
