import React from 'react';
import { Bot, Sparkles, MessageSquareHeart } from 'lucide-react';
import { Language } from '../../types';

interface FloatingAiButtonProps {
  onClick: () => void;
  isOpen: boolean;
  language: Language;
}

export const FloatingAiButton: React.FC<FloatingAiButtonProps> = ({
  onClick,
  isOpen,
  language
}) => {
  if (isOpen) return null; // Hide floating trigger when chatbot window is already open

  return (
    <div className="fixed bottom-20 right-4 md:bottom-24 md:right-8 z-40 select-none">
      <div className="relative group">
        {/* Subtle Ambient Glowing Pulse Ring */}
        <span className="absolute -inset-1 rounded-full bg-gradient-to-r from-[#123B5D] to-[#087F72] opacity-75 blur-md group-hover:opacity-100 transition-opacity animate-pulse" />

        {/* Circular Floating Button */}
        <button
          onClick={onClick}
          className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[#123B5D] via-[#0D4B6E] to-[#087F72] text-white flex items-center justify-center shadow-2xl border-2 border-white/50 active:scale-90 hover:scale-105 transition-all duration-200"
          title="Open SAARATHI AI – Your Intelligent Care Companion"
          aria-label="Open SAARATHI AI"
        >
          {/* Friendly AI Robot / Assistant Icon */}
          <div className="relative">
            <Bot className="w-7 h-7 text-white" />
            <Sparkles className="w-3.5 h-3.5 text-amber-300 absolute -top-1 -right-1.5 animate-spin" style={{ animationDuration: '4s' }} />
          </div>

          {/* Mini active badge */}
          <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-white ring-2 ring-emerald-200" />
        </button>

        {/* Hover / Persistent Tooltip Badge */}
        <div className="absolute right-full top-1/2 -translate-y-1/2 mr-3 px-3 py-1.5 rounded-2xl bg-slate-900/90 backdrop-blur-md text-white text-[11px] font-bold shadow-xl border border-white/10 whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity pointer-events-none flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
          <span>{language === 'te' ? 'సారథి AI కేర్ కంపానియన్' : 'SAARATHI AI Companion'}</span>
        </div>
      </div>
    </div>
  );
};

