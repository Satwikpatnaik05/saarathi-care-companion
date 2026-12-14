import React, { useEffect, useRef, useState } from 'react';
import {
  Navigation,
  ShieldAlert,
  Car,
  Bike,
  Cross,
  Compass,
  Search,
  Crosshair,
  ZoomIn,
  ZoomOut,
  MapPin,
  Loader2,
  AlertTriangle,
  Check,
  X
} from 'lucide-react';
import { LocationSearchResult } from '../types';

declare const L: any; // Leaflet CDN global
declare const google: any; // Google Maps global

interface MapViewerProps {
  customerLat?: number;
  customerLng?: number;
  customerAddress?: string;
  destinationLat?: number;
  destinationLng?: number;
  destinationAddress?: string;
  driverLat?: number;
  driverLng?: number;
  driverType?: 'bike' | 'auto' | 'cab' | 'ambulance' | 'doctor';
  driverName?: string;
  sosRadiusKm?: number;
  isSosActive?: boolean;
  height?: string;
  interactive?: boolean;
  showSearch?: boolean;
  onLocationChange?: (location: { lat: number; lng: number; address: string; city: string; district: string }) => void;
  gpsAccuracy?: number | null;
  gpsLoading?: boolean;
  gpsError?: string | null;
  onRefreshGps?: () => void;
}

export const MapViewer: React.FC<MapViewerProps> = ({
  customerLat = 16.5062, // Default center of Andhra Pradesh (Vijayawada region)
  customerLng = 80.6480,
  customerAddress = 'Detecting current location in Andhra Pradesh...',
  destinationLat,
  destinationLng,
  destinationAddress,
  driverLat,
  driverLng,
  driverType = 'auto',
  driverName,
  sosRadiusKm,
  isSosActive = false,
  height = '340px',
  interactive = true,
  showSearch = true,
  onLocationChange,
  gpsAccuracy,
  gpsLoading = false,
  gpsError = null,
  onRefreshGps
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapInstance = useRef<any>(null);
  const customerMarkerRef = useRef<any>(null);
  const destinationMarkerRef = useRef<any>(null);
  const driverMarkerRef = useRef<any>(null);
  const sosCircleRef = useRef<any>(null);
  const routeLineRef = useRef<any>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(14);
  const [currentCoords, setCurrentCoords] = useState({ lat: customerLat, lng: customerLng });
  const [displayAddress, setDisplayAddress] = useState(customerAddress);

  const getVehicleEmoji = (type: string) => {
    switch (type) {
      case 'bike': return '🛵';
      case 'auto': return '🛺';
      case 'cab': return '🚗';
      case 'ambulance': return '🚑';
      case 'doctor':
      case 'nurse': return '🩺';
      default: return '🚗';
    }
  };

  // Sync state when props change
  useEffect(() => {
    if (customerLat && customerLng) {
      setCurrentCoords({ lat: customerLat, lng: customerLng });
    }
    if (customerAddress) {
      setDisplayAddress(customerAddress);
    }
  }, [customerLat, customerLng, customerAddress]);

  // Initialize Map (Leaflet OpenStreetMap or Canvas fallback)
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Check if Leaflet is loaded
    if (typeof L !== 'undefined' && !leafletMapInstance.current) {
      try {
        const map = L.map(mapContainerRef.current, {
          center: [currentCoords.lat, currentCoords.lng],
          zoom: zoomLevel,
          zoomControl: false,
          attributionControl: false
        });

        // Add OpenStreetMap Tile Layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          subdomains: ['a', 'b', 'c']
        }).addTo(map);

        // Custom icon generator
        const createHtmlIcon = (bgColor: string, text: string) => {
          return L.divIcon({
            className: 'custom-leaflet-marker',
            html: `<div style="background-color: ${bgColor}; color: white; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.3); border: 3px solid white; font-weight: bold; font-size: 13px;">${text}</div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17]
          });
        };

        // Customer pin (draggable if interactive)
        const customerIcon = createHtmlIcon(isSosActive ? '#E53935' : '#123B5D', isSosActive ? 'SOS' : '📍');
        const marker = L.marker([currentCoords.lat, currentCoords.lng], {
          icon: customerIcon,
          draggable: interactive
        }).addTo(map);

        marker.on('dragend', async (e: any) => {
          const newPos = e.target.getLatLng();
          handlePinMove(newPos.lat, newPos.lng);
        });

        if (interactive) {
          map.on('click', async (e: any) => {
            marker.setLatLng(e.latlng);
            handlePinMove(e.latlng.lat, e.latlng.lng);
          });
        }

        customerMarkerRef.current = marker;
        leafletMapInstance.current = map;

        // Auto-handle resizing when modals or tabs expand
        if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
          const ro = new ResizeObserver(() => {
            map.invalidateSize();
          });
          ro.observe(mapContainerRef.current);
          (map as any)._saarathiResizeObserver = ro;
        }

        setTimeout(() => {
          map.invalidateSize();
        }, 200);
      } catch (e) {
        console.warn('Leaflet map initialization notice:', e);
      }
    }

    return () => {
      if (leafletMapInstance.current) {
        if ((leafletMapInstance.current as any)._saarathiResizeObserver) {
          (leafletMapInstance.current as any)._saarathiResizeObserver.disconnect();
        }
        leafletMapInstance.current.remove();
        leafletMapInstance.current = null;
      }
    };
  }, []);

  // Update Leaflet marker position when coordinates change
  useEffect(() => {
    if (leafletMapInstance.current && customerMarkerRef.current) {
      customerMarkerRef.current.setLatLng([currentCoords.lat, currentCoords.lng]);
      leafletMapInstance.current.setView([currentCoords.lat, currentCoords.lng], zoomLevel);

      // Invalidate size to ensure clean tile render
      leafletMapInstance.current.invalidateSize();

      // Handle SOS radius circle
      if (sosCircleRef.current) {
        leafletMapInstance.current.removeLayer(sosCircleRef.current);
        sosCircleRef.current = null;
      }

      if (isSosActive && typeof L !== 'undefined') {
        const radiusMeters = (sosRadiusKm || 2) * 1000;
        sosCircleRef.current = L.circle([currentCoords.lat, currentCoords.lng], {
          color: '#E53935',
          fillColor: '#E53935',
          fillOpacity: 0.15,
          radius: radiusMeters,
          dashArray: '5, 5'
        }).addTo(leafletMapInstance.current);
      }

      // Handle destination marker & line
      if (destinationLat && destinationLng && typeof L !== 'undefined') {
        if (!destinationMarkerRef.current) {
          const destIcon = L.divIcon({
            className: 'custom-dest-marker',
            html: `<div style="background-color: #D97706; color: white; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(217,119,6,0.35); border: 3px solid white; font-weight: bold; font-size: 14px;">🏁</div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17]
          });
          destinationMarkerRef.current = L.marker([destinationLat, destinationLng], { icon: destIcon }).addTo(leafletMapInstance.current);
        } else {
          destinationMarkerRef.current.setLatLng([destinationLat, destinationLng]);
        }

        // Draw route polyline
        if (routeLineRef.current) {
          leafletMapInstance.current.removeLayer(routeLineRef.current);
        }
        routeLineRef.current = L.polyline(
          [[currentCoords.lat, currentCoords.lng], [destinationLat, destinationLng]],
          { color: '#087F72', weight: 4, opacity: 0.8, dashArray: '8, 6' }
        ).addTo(leafletMapInstance.current);
      }

      // Handle driver live vehicle marker
      if (driverLat && driverLng && typeof L !== 'undefined') {
        const vehicleEmoji = getVehicleEmoji(driverType);
        if (!driverMarkerRef.current) {
          const driverIcon = L.divIcon({
            className: 'custom-driver-marker',
            html: `<div style="background-color: #087F72; color: white; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(8,127,114,0.45); border: 3px solid white; font-size: 17px;" title="${driverName || 'Driver'}">${vehicleEmoji}</div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18]
          });
          driverMarkerRef.current = L.marker([driverLat, driverLng], { icon: driverIcon, zIndexOffset: 1000 }).addTo(leafletMapInstance.current);
          if (driverName) {
            driverMarkerRef.current.bindTooltip(driverName, { permanent: false, direction: 'top' });
          }
        } else {
          driverMarkerRef.current.setLatLng([driverLat, driverLng]);
        }
      } else if (driverMarkerRef.current && leafletMapInstance.current) {
        leafletMapInstance.current.removeLayer(driverMarkerRef.current);
        driverMarkerRef.current = null;
      }
    }
  }, [currentCoords, isSosActive, sosRadiusKm, destinationLat, destinationLng, driverLat, driverLng, driverType, driverName, zoomLevel]);

  // Handle Pin Movement & Reverse Geocode
  const handlePinMove = async (lat: number, lng: number) => {
    setCurrentCoords({ lat, lng });
    setIsGeocoding(true);
    try {
      const res = await fetch(`/api/location/reverse-geocode?lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const data = await res.json();
        setDisplayAddress(data.formattedAddress);
        if (onLocationChange) {
          onLocationChange({
            lat,
            lng,
            address: data.formattedAddress,
            city: data.city,
            district: data.district
          });
        }
      }
    } catch (err) {
      console.error('Reverse geocode failed:', err);
    } finally {
      setIsGeocoding(false);
    }
  };

  // Search autocomplete query
  const handleSearch = async (val: string) => {
    setSearchQuery(val);
    if (!val || val.trim().length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    setIsSearching(true);
    try {
      const res = await fetch(`/api/location/search?q=${encodeURIComponent(val)}`);
      if (res.ok) {
        const results = await res.json();
        setSearchResults(results);
        setShowSearchResults(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  // Select place from search
  const handleSelectPlace = (place: LocationSearchResult) => {
    setSearchQuery('');
    setShowSearchResults(false);
    setCurrentCoords({ lat: place.lat, lng: place.lng });
    setDisplayAddress(place.address);

    if (leafletMapInstance.current) {
      leafletMapInstance.current.setView([place.lat, place.lng], 15);
      if (customerMarkerRef.current) {
        customerMarkerRef.current.setLatLng([place.lat, place.lng]);
      }
    }

    if (onLocationChange) {
      onLocationChange({
        lat: place.lat,
        lng: place.lng,
        address: place.address,
        city: place.city,
        district: place.district
      });
    }
  };

  // Zoom controls
  const handleZoomIn = () => {
    setZoomLevel(z => Math.min(z + 1, 18));
    if (leafletMapInstance.current) leafletMapInstance.current.zoomIn();
  };

  const handleZoomOut = () => {
    setZoomLevel(z => Math.max(z - 1, 8));
    if (leafletMapInstance.current) leafletMapInstance.current.zoomOut();
  };

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden shadow-inner border border-slate-200 bg-[#E2E8F0] select-none"
      style={{ height }}
    >
      {/* 1. MAP CANVAS / TILES CONTAINER */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full z-0" />

      {/* Fallback Vector Coordinate Grid (renders if Leaflet tiles are loading or offline) */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="saarathiGrid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#64748B" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#saarathiGrid)" />
        </svg>
      </div>

      {/* 2. TOP LOCATION SEARCH BAR */}
      {showSearch && (
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20">
          <div className="relative">
            <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl shadow-lg border border-slate-200">
              <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <input
                type="text"
                placeholder="Search Rajamahendravaram, Kakinada, Vijayawada, Guntur..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => { if (searchResults.length > 0) setShowSearchResults(true); }}
                className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 outline-none font-medium"
              />
              {isSearching ? (
                <Loader2 className="w-4 h-4 text-[#087F72] animate-spin flex-shrink-0" />
              ) : searchQuery ? (
                <button
                  onClick={() => { setSearchQuery(''); setShowSearchResults(false); }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>

            {/* Autocomplete Dropdown */}
            {showSearchResults && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-52 overflow-y-auto divide-y divide-slate-100 z-30 animate-in fade-in slide-in-from-top-1">
                {searchResults.map((res, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelectPlace(res)}
                    className="w-full text-left p-2.5 hover:bg-teal-50 transition-colors flex items-start gap-2"
                  >
                    <MapPin className="w-4 h-4 text-[#087F72] flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">{res.name}</div>
                      <div className="text-[10px] text-slate-500 line-clamp-1">{res.address}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. FLOATING ACTION CONTROLS (Right Side) */}
      <div className="absolute top-14 right-2.5 z-10 flex flex-col gap-1.5">
        {/* Recenter to Current GPS */}
        {onRefreshGps && (
          <button
            onClick={onRefreshGps}
            disabled={gpsLoading}
            className="p-2 rounded-xl bg-white shadow-md border border-slate-200 text-slate-700 hover:text-[#087F72] hover:bg-slate-50 transition-all flex items-center justify-center active:scale-95"
            title="Detect Device GPS"
          >
            {gpsLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#087F72]" />
            ) : (
              <Crosshair className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Zoom In */}
        <button
          onClick={handleZoomIn}
          className="p-2 rounded-xl bg-white shadow-md border border-slate-200 text-slate-700 hover:text-slate-900 transition-all flex items-center justify-center active:scale-95"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        {/* Zoom Out */}
        <button
          onClick={handleZoomOut}
          className="p-2 rounded-xl bg-white shadow-md border border-slate-200 text-slate-700 hover:text-slate-900 transition-all flex items-center justify-center active:scale-95"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
      </div>

      {/* 4. GPS STATUS INDICATOR (Top Left) */}
      <div className="absolute top-14 left-2.5 z-10 flex flex-col gap-1 pointer-events-none">
        {gpsLoading ? (
          <div className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[10px] font-bold shadow flex items-center gap-1.5 animate-pulse">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Detecting Real-Time GPS...</span>
          </div>
        ) : gpsError ? (
          <div className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-bold shadow flex items-center gap-1.5">
            <AlertTriangle className="w-3 h-3" />
            <span>GPS Unavailable • Search Manual Location</span>
          </div>
        ) : (
          <div className="px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur text-slate-700 text-[10px] font-semibold shadow-sm border border-slate-200 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
            <span>GPS Active: {gpsAccuracy ? `±${Math.round(gpsAccuracy)}m` : 'Accurate'}</span>
          </div>
        )}
      </div>

      {/* 5. DRIVER MARKER OVERLAY (Fallback for offline/canvas mode) */}
      {driverLat && !leafletMapInstance.current && (
        <div className="absolute top-[40%] right-[30%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10 animate-bounce">
          <div className="p-2 rounded-full bg-[#087F72] text-white shadow-xl ring-4 ring-emerald-200">
            {driverType === 'bike' && <Bike className="w-4 h-4" />}
            {driverType === 'auto' && <Car className="w-4 h-4" />}
            {driverType === 'cab' && <Car className="w-4 h-4" />}
            {driverType === 'ambulance' && <Cross className="w-4 h-4" />}
            {driverType === 'doctor' && <Cross className="w-4 h-4" />}
          </div>
          <div className="mt-1 px-2 py-0.5 rounded-md bg-[#087F72] text-white text-[9px] font-bold shadow whitespace-nowrap">
            {driverName || 'Captain En Route'} (3 min away)
          </div>
        </div>
      )}

      {/* 6. BOTTOM ADDRESS HUD BANNER */}
      <div className="absolute bottom-2 left-2.5 right-2.5 z-10 pointer-events-none">
        <div className="px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur shadow-md border border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
          <div className="flex items-center gap-1.5 truncate max-w-[75%]">
            <MapPin className="w-3.5 h-3.5 text-[#087F72] flex-shrink-0" />
            <span className="truncate">
              {isGeocoding ? 'Updating address...' : displayAddress}
            </span>
          </div>
          <span className="text-[9px] font-mono text-slate-400 ml-1 flex-shrink-0">
            {currentCoords.lat.toFixed(4)}, {currentCoords.lng.toFixed(4)}
          </span>
        </div>
      </div>
    </div>
  );
};
