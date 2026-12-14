import React, { useState, useEffect } from 'react';
import { Award, Star, ShieldCheck, Heart, Siren, X, Trophy, ChevronRight } from 'lucide-react';
import { Language, UserLocation } from '../../types';

interface CommunityHeroesModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  userLocation?: UserLocation;
}

export const CommunityHeroesModal: React.FC<CommunityHeroesModalProps> = ({
  isOpen,
  onClose,
  language,
  userLocation
}) => {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadLeaderboard();
    }
  }, [isOpen]);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/community-heroes/leaderboard');
      if (res.ok) {
        const json = await res.json();
        setLeaderboard(json.leaderboard || []);
        setActivities(json.recentActivities || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-[#FF9B32] text-slate-950 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/40 rounded-xl">
              <Trophy className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">
                {language === 'te' ? 'సారథి కమ్యూనిటీ హీరోస్' : 'Saarathi Community Heroes'}
              </h2>
              <p className="text-xs text-slate-800 font-semibold">
                {language === 'te' ? 'ఆంధ్రప్రదేశ్ స్వచ్ఛంద సేవకుల గౌరవం' : 'Volunteer Karma Points & Leaderboard'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-slate-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* Karma Points Guide */}
          <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between">
            <div>
              <h4 className="font-bold text-amber-950 text-xs">How Volunteers Earn Karma Points</h4>
              <p className="text-[10px] text-amber-800">
                SOS Response: +200 pts • Blood Donation: +150 pts • Elder Care: +100 pts
              </p>
            </div>
            <Award className="w-6 h-6 text-amber-600 flex-shrink-0" />
          </div>

          {/* Leaderboard Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-bold text-slate-700">
              <span>Top Community Champions</span>
              <span className="text-[11px] text-slate-400 font-normal">
                {userLocation?.district || userLocation?.city ? `${userLocation.district || userLocation.city} District` : 'Andhra Pradesh'}
              </span>
            </div>

            {loading ? (
              <div className="p-4 text-center text-slate-500">Loading leaderboard...</div>
            ) : leaderboard.length > 0 ? (
              leaderboard.map((hero, idx) => (
                <div
                  key={hero.id}
                  className="p-3 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 shadow-sm flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${
                        idx === 0
                          ? 'bg-amber-400 text-slate-950 shadow ring-2 ring-amber-300'
                          : idx === 1
                          ? 'bg-slate-300 text-slate-800'
                          : idx === 2
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h5 className="font-bold text-slate-900 text-xs">{hero.full_name}</h5>
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                          {hero.badge_level}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">{hero.qualification} • {hero.service_area}</p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-600 mt-0.5">
                        <span>🚨 {hero.emergency_responses_count} SOS</span>
                        <span>🩸 {hero.blood_donations_count} Blood</span>
                        <span>👵 {hero.elder_care_hours}h Elder Care</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-sm font-black text-[#123B5D]">{hero.karma_points}</span>
                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Karma Pts</span>
                  </div>
                </div>
              ))
            ) : null}
          </div>

          {/* Recent Impact Ledger */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <h4 className="font-bold text-slate-800 text-xs uppercase">Recent Verified Community Deeds</h4>
            <div className="space-y-1.5">
              {activities.map(act => (
                <div
                  key={act.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <span className="font-bold text-slate-800 block text-xs">{act.hero_name}</span>
                    <span className="text-[10px] text-slate-500">{act.description}</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">+{act.points_awarded} pts</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

