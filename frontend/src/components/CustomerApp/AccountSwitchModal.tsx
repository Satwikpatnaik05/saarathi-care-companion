import React, { useState, useEffect } from 'react';
import {
  User,
  ShieldCheck,
  LogOut,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowRightLeft,
  X,
  Smartphone,
  Briefcase,
  AlertCircle
} from 'lucide-react';
import { Language } from '../../types';
import { translations } from '../../translations';
import { getSavedAccounts, removeSavedAccount, SavedAccount } from '../../utils/accountManager';

interface AccountSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  currentAccount: {
    id: string;
    name: string;
    phone: string;
    role: 'customer' | 'provider' | 'admin';
    category?: string;
  } | null;
  onSwitchAccount: (account: SavedAccount) => Promise<void>;
  onAddAnotherAccount: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export const AccountSwitchModal: React.FC<AccountSwitchModalProps> = ({
  isOpen,
  onClose,
  language,
  currentAccount,
  onSwitchAccount,
  onAddAnotherAccount,
  onOpenProfile,
  onLogout
}) => {
  const t = translations[language];
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);
  const [isSwitching, setIsSwitching] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSavedAccounts(getSavedAccounts());
      setSwitchError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRemoveAccount = (e: React.MouseEvent, accId: string) => {
    e.stopPropagation();
    const confirmed = window.confirm(
      language === 'te'
        ? 'ఈ ఖాతాను పరికరం నుండి తొలగించాలనుకుంటున్నారా? (సర్వర్ నుండి ఖాతా తొలగించబడదు)'
        : 'Remove this saved account from this device? (The account will remain active on the server)'
    );
    if (!confirmed) return;
    removeSavedAccount(accId);
    setSavedAccounts(getSavedAccounts());
  };

  const handleSelectAccount = async (account: SavedAccount) => {
    if (currentAccount && currentAccount.id === account.id && currentAccount.role === account.role) {
      onClose();
      return;
    }
    setIsSwitching(account.id);
    setSwitchError(null);
    try {
      await onSwitchAccount(account);
      onClose();
    } catch (err: any) {
      setSwitchError(err.message || 'Failed to switch account. Please log in again.');
    } finally {
      setIsSwitching(null);
    }
  };

  const otherAccounts = savedAccounts.filter(
    a => !(currentAccount && a.id === currentAccount.id && a.role === currentAccount.role)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/15 rounded-xl">
              <ArrowRightLeft className="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <h3 className="font-black text-sm uppercase tracking-wide">
                {language === 'te' ? 'ఖాతా మార్పిడి' : 'Switch & Manage Accounts'}
              </h3>
              <p className="text-[11px] text-teal-100 font-medium">
                {language === 'te' ? 'సురక్షిత ఖాతా నిర్వహణ' : 'Multi-Account Session Hub'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {switchError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{switchError}</span>
            </div>
          )}

          {/* Current Active Account Card */}
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
              {language === 'te' ? 'ప్రస్తుత సక్రియ ఖాతా' : 'Currently Active Account'}
            </span>
            <div className="p-3.5 rounded-2xl bg-slate-50 border-2 border-emerald-500/80 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#123B5D] text-white flex items-center justify-center font-black text-base shadow">
                  {currentAccount?.name ? currentAccount.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-sm text-slate-900 truncate max-w-[170px]">
                      {currentAccount?.name || 'Saarathi User'}
                    </h4>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Active
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-600 font-medium">
                    <span className="flex items-center gap-1">
                      <Smartphone className="w-3 h-3 text-slate-400" />
                      {currentAccount?.phone || 'No phone'}
                    </span>
                    <span>•</span>
                    <span className="capitalize font-bold text-[#087F72]">
                      {currentAccount?.role === 'provider'
                        ? (currentAccount.category ? `${currentAccount.category} Partner` : 'Provider Partner')
                        : 'Citizen Account'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Other Saved Accounts Section */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                {language === 'te' ? 'సేవ్ చేసిన ఇతర ఖాతాలు' : 'Other Saved Accounts'}
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                {otherAccounts.length} {language === 'te' ? 'ఖాతాలు' : 'available'}
              </span>
            </div>

            {otherAccounts.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                {otherAccounts.map(account => (
                  <div
                    key={`${account.role}-${account.id}`}
                    onClick={() => handleSelectAccount(account)}
                    className="p-3 rounded-2xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 bg-white transition-all cursor-pointer flex items-center justify-between shadow-sm group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white ${
                        account.role === 'provider' ? 'bg-[#087F72]' : 'bg-slate-700'
                      }`}>
                        {account.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h5 className="font-bold text-xs text-slate-900 group-hover:text-teal-900">
                            {account.name}
                          </h5>
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-black uppercase ${
                            account.role === 'provider'
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {account.role === 'provider' ? 'Provider' : 'Customer'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 block">
                          {account.phone} {account.category ? `• ${account.category}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isSwitching === account.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectAccount(account);
                        }}
                        className="py-1 px-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] shadow-sm transition-all"
                      >
                        {isSwitching === account.id ? 'Switching...' : 'Switch'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleRemoveAccount(e, account.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Remove from device"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">
                  {language === 'te' ? 'ఇతర ఖాతాలు సేవ్ కాలేదు' : 'No other saved accounts on this device'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {language === 'te'
                    ? 'మరొక ఖాతాను జోడించడానికి క్రింది బటన్ నొక్కండి.'
                    : 'Tap "Add Another Account" below to log in or register with another phone number.'}
                </p>
              </div>
            )}
          </div>

          {/* Actions Menu */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onAddAnotherAccount();
              }}
              className="w-full py-2.5 px-4 rounded-2xl border-2 border-dashed border-teal-500 hover:border-teal-600 bg-teal-50/50 hover:bg-teal-50 text-teal-900 font-bold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <Plus className="w-4 h-4 text-teal-700" />
              <span>{language === 'te' ? '+ మరొక ఖాతాను జోడించండి' : '+ Add Another Account'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProfile();
                }}
                className="py-2.5 px-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <User className="w-3.5 h-3.5 text-slate-600" />
                <span>{language === 'te' ? 'ప్రొఫైల్ నిర్వహణ' : 'Manage Profile'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="py-2.5 px-3 rounded-2xl border border-red-200 bg-red-50/60 hover:bg-red-100 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-red-600" />
                <span>{language === 'te' ? 'లాగ్ అవుట్' : 'Log Out'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
