import React, { useState } from 'react';
import {
  MapPin,
  Crosshair,
  Search,
  Home,
  Briefcase,
  Bookmark,
  Check,
  X,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { Language, UserLocation, LocationSearchResult } from '../../types';
import { MapViewer } from '../MapViewer';

interface LocationSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  currentLocation: UserLocation;
  onSelectLocation: (loc: { lat: number; lng: number; address: string; city: string; district: string }) => void;
  onTriggerGps: () => void;
}

export const LocationSelectModal: React.FC<LocationSelectModalProps> = ({
  isOpen,
  onClose,
  language,
  currentLocation,
  onSelectLocation,
  onTriggerGps
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCoords, setSelectedCoords] = useState({
    lat: currentLocation.lat || 16.5062,
    lng: currentLocation.lng || 80.6480,
    address: currentLocation.address || '',
    city: currentLocation.city || 'Andhra Pradesh',
    district: currentLocation.district || 'Andhra Pradesh'
  });

  // Saved Addresses State
  const [savedAddresses, setSavedAddresses] = useState([
    { id: 'addr-1', label: 'Home', address: 'Main Road, Center, Rajamahendravaram', city: 'Rajamahendravaram', district: 'East Godavari', lat: 17.0005, lng: 81.7800 },
    { id: 'addr-2', label: 'Work', address: 'Bhanugudi Junction, Kakinada', city: 'Kakinada', district: 'Kakinada', lat: 16.9604, lng: 82.2381 }
  ]);

  const [savingLabel, setSavingLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSearch = async (val: string) => {
    setSearchQuery(val);
    if (!val || val.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const res = await fetch(`/api/location/search?q=${encodeURIComponent(val)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (res: LocationSearchResult) => {
    const updated = {
      lat: res.lat,
      lng: res.lng,
      address: res.address,
      city: res.city,
      district: res.district
    };
    setSelectedCoords(updated);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleConfirm = () => {
    onSelectLocation(selectedCoords);
    onClose();
  };

  const handleSaveCurrentAsFavorite = () => {
    const newEntry = {
      id: `addr-${Date.now()}`,
      label: savingLabel,
      address: selectedCoords.address,
      city: selectedCoords.city,
      district: selectedCoords.district,
      lat: selectedCoords.lat,
      lng: selectedCoords.lng
    };
    setSavedAddresses(prev => [newEntry, ...prev]);
    setShowSaveSuccess(true);
    setTimeout(() => setShowSaveSuccess(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/15 rounded-xl">
              <MapPin className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight">Select Your Location</h2>
              <p className="text-[11px] text-teal-200">
                {language === 'te' ? 'మీ ప్రాంతాన్ని లేదా GPS లొకేషన్ ఎంచుకోండి' : 'Accurate service discovery across Andhra Pradesh & India'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
          {/* Quick GPS Action Button */}
          <button
            type="button"
            onClick={() => {
              onTriggerGps();
              onClose();
            }}
            className="w-full py-3 px-4 rounded-2xl bg-teal-50 border-2 border-[#087F72] text-[#087F72] font-black text-xs flex items-center justify-center gap-2 hover:bg-teal-100 transition-all active:scale-98 shadow-sm"
          >
            {currentLocation.isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#087F72]" />
            ) : (
              <Crosshair className="w-4 h-4 text-[#087F72]" />
            )}
            <span>Use Real-Time Device GPS Location</span>
          </button>

          {/* Search Box */}
          <div className="relative">
            <label className="block text-slate-700 font-bold mb-1">
              Search Any City, Town, or Colony
            </label>
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 focus-within:border-[#087F72] focus-within:bg-white transition-all">
              <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <input
                type="text"
                placeholder="Search Rajamahendravaram, Kakinada, Vijayawada, Guntur..."
                value={searchQuery}
                onChange={e => handleSearch(e.target.value)}
                className="w-full bg-transparent outline-none font-medium text-slate-800"
              />
              {isSearching && <Loader2 className="w-4 h-4 animate-spin text-[#087F72]" />}
            </div>

            {/* Autocomplete Results */}
            {searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-48 overflow-y-auto divide-y divide-slate-100 z-30">
                {searchResults.map((res, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSelectSearchResult(res)}
                    className="w-full text-left p-2.5 hover:bg-teal-50 flex items-start gap-2 transition-colors"
                  >
                    <MapPin className="w-4 h-4 text-[#087F72] flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-800">{res.name}</div>
                      <div className="text-[10px] text-slate-500 line-clamp-1">{res.address}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Map with Draggable Pin */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-slate-700 font-bold">
                Drag Pin or Click on Map to Adjust Location
              </label>
              <span className="text-[10px] text-slate-500 font-mono">
                {selectedCoords.lat.toFixed(4)}, {selectedCoords.lng.toFixed(4)}
              </span>
            </div>
            <MapViewer
              customerLat={selectedCoords.lat}
              customerLng={selectedCoords.lng}
              customerAddress={selectedCoords.address}
              onLocationChange={(loc) => setSelectedCoords(loc)}
              showSearch={false}
              height="200px"
            />
          </div>

          {/* Currently Selected Location Banner */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-start gap-2">
            <MapPin className="w-4 h-4 text-[#087F72] flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Selected Address</span>
              <span className="font-bold text-slate-800 text-xs block leading-snug">
                {selectedCoords.address || `${selectedCoords.city}, Andhra Pradesh`}
              </span>
            </div>
          </div>

          {/* Saved Addresses Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">Saved Places</span>
              <div className="flex items-center gap-1">
                {(['Home', 'Work'] as const).map(lbl => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setSavingLabel(lbl)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                      savingLabel === lbl ? 'bg-[#123B5D] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Save as {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleSaveCurrentAsFavorite}
                  className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold transition-all"
                >
                  Save
                </button>
              </div>
            </div>

            {showSaveSuccess && (
              <div className="p-2 bg-emerald-50 text-emerald-800 rounded-lg text-[11px] font-bold flex items-center gap-1.5 animate-in fade-in">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Saved address successfully!</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {savedAddresses.map(addr => (
                <button
                  key={addr.id}
                  type="button"
                  onClick={() => {
                    setSelectedCoords({
                      lat: addr.lat,
                      lng: addr.lng,
                      address: addr.address,
                      city: addr.city,
                      district: addr.district
                    });
                  }}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#087F72] hover:bg-teal-50/50 text-left transition-all"
                >
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs mb-0.5">
                    {addr.label === 'Home' ? <Home className="w-3.5 h-3.5 text-[#087F72]" /> : <Briefcase className="w-3.5 h-3.5 text-[#123B5D]" />}
                    <span>{addr.label}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{addr.address}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Confirm Button */}
          <button
            type="button"
            onClick={handleConfirm}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#123B5D] to-[#087F72] text-white font-black text-xs shadow-lg shadow-teal-900/20 hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>Confirm & Apply Location Everywhere</span>
          </button>
        </div>
      </div>
    </div>
  );
};

