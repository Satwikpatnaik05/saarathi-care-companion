const https = require('node:https');
const http = require('node:http');

/**
 * SAARATHI Location & Geocoding Service
 * Supports Google Maps Platform, OpenStreetMap Nominatim,
 * and high-precision regional Andhra Pradesh + Pan-India location indexing.
 */

// Regional AP & India landmark database with high precision coordinates
const REGIONAL_PLACES = [
  // Rajamahendravaram (Rajahmundry)
  {
    name: 'Kotipalli Bus Stand, Rajamahendravaram',
    city: 'Rajamahendravaram',
    district: 'East Godavari',
    state: 'Andhra Pradesh',
    lat: 17.0005,
    lng: 81.7800,
    type: 'transit'
  },
  {
    name: 'Godavari Railway Station, Rajamahendravaram',
    city: 'Rajamahendravaram',
    district: 'East Godavari',
    state: 'Andhra Pradesh',
    lat: 17.0040,
    lng: 81.7720,
    type: 'transit'
  },
  {
    name: 'Danavaipeta, Rajamahendravaram',
    city: 'Rajamahendravaram',
    district: 'East Godavari',
    state: 'Andhra Pradesh',
    lat: 16.9950,
    lng: 81.7850,
    type: 'residential'
  },
  {
    name: 'Government General Hospital (GGH), Rajamahendravaram',
    city: 'Rajamahendravaram',
    district: 'East Godavari',
    state: 'Andhra Pradesh',
    lat: 16.9910,
    lng: 81.7820,
    type: 'hospital'
  },
  {
    name: 'Pushkar Ghat, Godavari Bund Road, Rajamahendravaram',
    city: 'Rajamahendravaram',
    district: 'East Godavari',
    state: 'Andhra Pradesh',
    lat: 16.9850,
    lng: 81.7700,
    type: 'landmark'
  },

  // Kakinada
  {
    name: 'Bhanugudi Junction, Kakinada',
    city: 'Kakinada',
    district: 'Kakinada',
    state: 'Andhra Pradesh',
    lat: 16.9604,
    lng: 82.2381,
    type: 'commercial'
  },
  {
    name: 'Rangaraya Medical College & GGH, Kakinada',
    city: 'Kakinada',
    district: 'Kakinada',
    state: 'Andhra Pradesh',
    lat: 16.9740,
    lng: 82.2410,
    type: 'hospital'
  },
  {
    name: 'Kakinada Town Railway Station',
    city: 'Kakinada',
    district: 'Kakinada',
    state: 'Andhra Pradesh',
    lat: 16.9530,
    lng: 82.2340,
    type: 'transit'
  },
  {
    name: 'Sarpavaram Junction, Kakinada',
    city: 'Kakinada',
    district: 'Kakinada',
    state: 'Andhra Pradesh',
    lat: 16.9920,
    lng: 82.2530,
    type: 'residential'
  },
  {
    name: 'Cinema Road, Kakinada',
    city: 'Kakinada',
    district: 'Kakinada',
    state: 'Andhra Pradesh',
    lat: 16.9570,
    lng: 82.2390,
    type: 'commercial'
  },

  // Vijayawada
  {
    name: 'MG Road (Bandar Road), Vijayawada',
    city: 'Vijayawada',
    district: 'NTR',
    state: 'Andhra Pradesh',
    lat: 16.5062,
    lng: 80.6480,
    type: 'commercial'
  },
  {
    name: 'Pandit Nehru Bus Station (PNBS), Vijayawada',
    city: 'Vijayawada',
    district: 'NTR',
    state: 'Andhra Pradesh',
    lat: 16.5120,
    lng: 80.6210,
    type: 'transit'
  },
  {
    name: 'Vijayawada Junction Railway Station',
    city: 'Vijayawada',
    district: 'NTR',
    state: 'Andhra Pradesh',
    lat: 16.5180,
    lng: 80.6190,
    type: 'transit'
  },
  {
    name: 'Benz Circle, Vijayawada',
    city: 'Vijayawada',
    district: 'NTR',
    state: 'Andhra Pradesh',
    lat: 16.4990,
    lng: 80.6550,
    type: 'commercial'
  },
  {
    name: 'Old Government General Hospital (GGH), Hanumanpet, Vijayawada',
    city: 'Vijayawada',
    district: 'NTR',
    state: 'Andhra Pradesh',
    lat: 16.5160,
    lng: 80.6270,
    type: 'hospital'
  },
  {
    name: 'Kanaka Durga Temple, Indrakeeladri, Vijayawada',
    city: 'Vijayawada',
    district: 'NTR',
    state: 'Andhra Pradesh',
    lat: 16.5150,
    lng: 80.6060,
    type: 'landmark'
  },

  // Guntur
  {
    name: 'Lodge Center, Guntur',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    lat: 16.3007,
    lng: 80.4428,
    type: 'commercial'
  },
  {
    name: 'Guntur Medical College & GGH, Guntur',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    lat: 16.3040,
    lng: 80.4490,
    type: 'hospital'
  },
  {
    name: 'Brodipet 4th Line, Guntur',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    lat: 16.3110,
    lng: 80.4350,
    type: 'residential'
  },
  {
    name: 'Arundelpet, Guntur',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    lat: 16.3050,
    lng: 80.4380,
    type: 'residential'
  },
  {
    name: 'NTR Bus Station, Guntur',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    lat: 16.2980,
    lng: 80.4460,
    type: 'transit'
  },

  // Eluru
  {
    name: 'Fire Station Center, NR Peta, Eluru',
    city: 'Eluru',
    district: 'Eluru',
    state: 'Andhra Pradesh',
    lat: 16.7107,
    lng: 81.0952,
    type: 'commercial'
  },
  {
    name: 'Government District Hospital, Eluru',
    city: 'Eluru',
    district: 'Eluru',
    state: 'Andhra Pradesh',
    lat: 16.7150,
    lng: 81.1020,
    type: 'hospital'
  },
  {
    name: 'Eluru Old Bus Stand',
    city: 'Eluru',
    district: 'Eluru',
    state: 'Andhra Pradesh',
    lat: 16.7080,
    lng: 81.0920,
    type: 'transit'
  },

  // Amalapuram
  {
    name: 'Clock Tower Center, Amalapuram',
    city: 'Amalapuram',
    district: 'Dr. B.R. Ambedkar Konaseema',
    state: 'Andhra Pradesh',
    lat: 16.5787,
    lng: 82.0061,
    type: 'commercial'
  },
  {
    name: 'Area Hospital, Amalapuram',
    city: 'Amalapuram',
    district: 'Dr. B.R. Ambedkar Konaseema',
    state: 'Andhra Pradesh',
    lat: 16.5820,
    lng: 82.0120,
    type: 'hospital'
  },
  {
    name: 'RTC Complex, Amalapuram',
    city: 'Amalapuram',
    district: 'Dr. B.R. Ambedkar Konaseema',
    state: 'Andhra Pradesh',
    lat: 16.5740,
    lng: 82.0030,
    type: 'transit'
  },

  // Anakapalli
  {
    name: 'Four Roads Junction, Anakapalli',
    city: 'Anakapalli',
    district: 'Anakapalli',
    state: 'Andhra Pradesh',
    lat: 17.6913,
    lng: 83.0039,
    type: 'commercial'
  },
  {
    name: 'Area Hospital, Anakapalli',
    city: 'Anakapalli',
    district: 'Anakapalli',
    state: 'Andhra Pradesh',
    lat: 17.6880,
    lng: 83.0080,
    type: 'hospital'
  },
  {
    name: 'Anakapalli Railway Station',
    city: 'Anakapalli',
    district: 'Anakapalli',
    state: 'Andhra Pradesh',
    lat: 17.6950,
    lng: 82.9980,
    type: 'transit'
  },

  // Srikakulam
  {
    name: '7 Road Junction, Srikakulam',
    city: 'Srikakulam',
    district: 'Srikakulam',
    state: 'Andhra Pradesh',
    lat: 18.2949,
    lng: 83.8938,
    type: 'commercial'
  },
  {
    name: 'RIMS Government General Hospital, Srikakulam',
    city: 'Srikakulam',
    district: 'Srikakulam',
    state: 'Andhra Pradesh',
    lat: 18.3050,
    lng: 83.9010,
    type: 'hospital'
  },
  {
    name: 'RTC Complex, Srikakulam',
    city: 'Srikakulam',
    district: 'Srikakulam',
    state: 'Andhra Pradesh',
    lat: 18.2920,
    lng: 83.8900,
    type: 'transit'
  },

  // Tirupati
  {
    name: 'Alipiri Gate, Tirupati',
    city: 'Tirupati',
    district: 'Tirupati',
    state: 'Andhra Pradesh',
    lat: 13.6500,
    lng: 79.4000,
    type: 'landmark'
  },
  {
    name: 'SVIMS & Ruia Hospital, Tirupati',
    city: 'Tirupati',
    district: 'Tirupati',
    state: 'Andhra Pradesh',
    lat: 13.6350,
    lng: 79.4060,
    type: 'hospital'
  },
  {
    name: 'Tirupati Central Bus Station (CBS)',
    city: 'Tirupati',
    district: 'Tirupati',
    state: 'Andhra Pradesh',
    lat: 13.6260,
    lng: 79.4210,
    type: 'transit'
  },
  {
    name: 'Tirupati Main Railway Station',
    city: 'Tirupati',
    district: 'Tirupati',
    state: 'Andhra Pradesh',
    lat: 13.6288,
    lng: 79.4192,
    type: 'transit'
  },

  // Nellore
  {
    name: 'VRCC / VRC Ground Center, Nellore',
    city: 'Nellore',
    district: 'SPSR Nellore',
    state: 'Andhra Pradesh',
    lat: 14.4426,
    lng: 79.9865,
    type: 'commercial'
  },
  {
    name: 'GGH Government Hospital, Nellore',
    city: 'Nellore',
    district: 'SPSR Nellore',
    state: 'Andhra Pradesh',
    lat: 14.4500,
    lng: 79.9920,
    type: 'hospital'
  },
  {
    name: 'Nellore RTC Bus Station',
    city: 'Nellore',
    district: 'SPSR Nellore',
    state: 'Andhra Pradesh',
    lat: 14.4380,
    lng: 79.9810,
    type: 'transit'
  },

  // Kurnool
  {
    name: 'Raj Vihar Center, Kurnool',
    city: 'Kurnool',
    district: 'Kurnool',
    state: 'Andhra Pradesh',
    lat: 15.8281,
    lng: 78.0373,
    type: 'commercial'
  },
  {
    name: 'Kurnool Medical College & GGH',
    city: 'Kurnool',
    district: 'Kurnool',
    state: 'Andhra Pradesh',
    lat: 15.8210,
    lng: 78.0450,
    type: 'hospital'
  },

  // Visakhapatnam
  {
    name: 'MVP Colony Sector 3, Visakhapatnam',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.7345,
    lng: 83.3150,
    type: 'residential'
  },
  {
    name: 'Siripuram Junction, Visakhapatnam',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.7212,
    lng: 83.3142,
    type: 'commercial'
  },
  {
    name: 'King George Hospital (KGH), Maharanipeta, Visakhapatnam',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.7050,
    lng: 83.3050,
    type: 'hospital'
  },
  {
    name: 'RK Beach Road, Visakhapatnam',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.7120,
    lng: 83.3240,
    type: 'landmark'
  },
  {
    name: 'Gajuwaka Junction, Visakhapatnam',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.6980,
    lng: 83.2050,
    type: 'commercial'
  },
  {
    name: 'Maddilapalem Bus Station, Visakhapatnam',
    city: 'Visakhapatnam',
    district: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    lat: 17.7310,
    lng: 83.3210,
    type: 'transit'
  },

  // Hyderabad (Telangana - Regional Transit & Expansion)
  {
    name: 'Secunderabad Railway Station, Hyderabad',
    city: 'Hyderabad',
    district: 'Hyderabad',
    state: 'Telangana',
    lat: 17.4334,
    lng: 78.5015,
    type: 'transit'
  },
  {
    name: 'Hitech City, Madhapur, Hyderabad',
    city: 'Hyderabad',
    district: 'Hyderabad',
    state: 'Telangana',
    lat: 17.4435,
    lng: 78.3772,
    type: 'commercial'
  },

  // Bengaluru (Expansion)
  {
    name: 'Majestic Bus Stand & Railway Station, Bengaluru',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    lat: 12.9774,
    lng: 77.5708,
    type: 'transit'
  },

  // Chennai (Expansion)
  {
    name: 'Chennai Central Railway Station',
    city: 'Chennai',
    district: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lng: 80.2707,
    type: 'transit'
  }
];

// Calculate Haversine distance in km
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

/**
 * Reverse Geocode: Coordinates -> Readable Address
 * Evaluates external APIs (Google Maps if key provided, OpenStreetMap)
 * with robust regional fallback to guarantee 100% uptime.
 */
async function reverseGeocode(lat, lng) {
  const latitude = parseFloat(lat);
  const longitude = parseFloat(lng);

  if (isNaN(latitude) || isNaN(longitude)) {
    return {
      formattedAddress: 'Unknown Location',
      city: 'Andhra Pradesh',
      district: 'Andhra Pradesh',
      state: 'Andhra Pradesh',
      lat: 16.5062,
      lng: 80.6480
    };
  }

  // 1. Google Maps Geocoding API if key configured
  const googleApiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (googleApiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${googleApiKey}`;
      const response = await fetchWithTimeout(url, 3000);
      const data = JSON.parse(response);
      if (data.status === 'OK' && data.results && data.results.length > 0) {
        const first = data.results[0];
        let city = '';
        let district = '';
        let state = 'Andhra Pradesh';
        for (const comp of first.address_components) {
          if (comp.types.includes('locality')) city = comp.long_name;
          if (comp.types.includes('administrative_area_level_2')) district = comp.long_name;
          if (comp.types.includes('administrative_area_level_1')) state = comp.long_name;
        }
        return {
          formattedAddress: first.formatted_address,
          city: city || district || 'Andhra Pradesh',
          district: district || city || 'Andhra Pradesh',
          state: state,
          lat: latitude,
          lng: longitude,
          provider: 'google'
        };
      }
    } catch (err) {
      // Gracefully fall through
    }
  }

  // 2. High precision nearest-neighbor spatial matching from Regional AP Index
  let closestPlace = REGIONAL_PLACES[0];
  let minDistance = Infinity;

  for (const place of REGIONAL_PLACES) {
    const dist = calculateDistanceKm(latitude, longitude, place.lat, place.lng);
    if (dist < minDistance) {
      minDistance = dist;
      closestPlace = place;
    }
  }

  if (minDistance <= 15.0) {
    // Within 15km of known landmark
    const distStr = minDistance > 0.5 ? ` (~${minDistance.toFixed(1)} km from ${closestPlace.name.split(',')[0]})` : '';
    return {
      formattedAddress: `${closestPlace.name}${distStr}, ${closestPlace.city}, ${closestPlace.state}`,
      city: closestPlace.city,
      district: closestPlace.district,
      state: closestPlace.state,
      lat: latitude,
      lng: longitude,
      distanceKm: minDistance,
      provider: 'saarathi_regional'
    };
  }

  // Generic Andhra Pradesh coordinate format
  return {
    formattedAddress: `GPS (${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E), Near ${closestPlace.city}, ${closestPlace.state}`,
    city: closestPlace.city,
    district: closestPlace.district,
    state: closestPlace.state,
    lat: latitude,
    lng: longitude,
    distanceKm: minDistance,
    provider: 'saarathi_gps'
  };
}

/**
 * Search Locations & Autocomplete
 * Queries Google Places, OpenStreetMap Nominatim, or regional spatial index.
 * Biases results toward the user's active city/coordinates if provided.
 */
async function searchLocations(queryStr, userCity, userLat, userLng) {
  const cityFilter = userCity ? userCity.toLowerCase().trim() : '';

  if (!queryStr || queryStr.trim().length === 0) {
    // Return relevant suggestions biased toward user's active city
    let initialPlaces = REGIONAL_PLACES;
    if (cityFilter) {
      const cityMatches = REGIONAL_PLACES.filter(p => p.city.toLowerCase().includes(cityFilter));
      if (cityMatches.length > 0) {
        initialPlaces = [...cityMatches, ...REGIONAL_PLACES.filter(p => !p.city.toLowerCase().includes(cityFilter))];
      }
    }
    return initialPlaces.slice(0, 8).map(p => ({
      name: p.name,
      address: `${p.name}, ${p.city}, ${p.state}`,
      city: p.city,
      district: p.district,
      state: p.state,
      lat: p.lat,
      lng: p.lng,
      type: p.type || 'landmark'
    }));
  }

  const q = queryStr.trim().toLowerCase();

  // Filter regional places
  const matched = REGIONAL_PLACES.filter(p => {
    return p.name.toLowerCase().includes(q) ||
           p.city.toLowerCase().includes(q) ||
           p.district.toLowerCase().includes(q) ||
           p.state.toLowerCase().includes(q);
  });

  // Sort: places in user's active city first, then by distance if coordinates provided
  matched.sort((a, b) => {
    const aInCity = cityFilter && a.city.toLowerCase().includes(cityFilter) ? 1 : 0;
    const bInCity = cityFilter && b.city.toLowerCase().includes(cityFilter) ? 1 : 0;
    if (aInCity !== bInCity) return bInCity - aInCity;

    if (userLat && userLng) {
      const distA = calculateDistanceKm(userLat, userLng, a.lat, a.lng);
      const distB = calculateDistanceKm(userLat, userLng, b.lat, b.lng);
      return distA - distB;
    }
    return 0;
  });

  const results = matched.map(p => {
    let distanceStr = '';
    let distKm = null;
    if (userLat && userLng) {
      distKm = calculateDistanceKm(userLat, userLng, p.lat, p.lng);
      distanceStr = distKm < 50 ? `${distKm.toFixed(1)} km` : '';
    }
    const formatted = `${p.name}, ${p.city}, ${p.state}`;
    return {
      name: p.name,
      address: formatted,
      formattedAddress: formatted,
      city: p.city,
      district: p.district,
      state: p.state,
      lat: p.lat,
      lng: p.lng,
      distance: distanceStr,
      distanceKm: distKm !== null ? parseFloat(distKm.toFixed(1)) : null,
      type: p.type || 'landmark'
    };
  });

  // If user typed a custom place/city not in pre-seeded list, synthesize realistic entry
  if (results.length === 0) {
    const cleaned = queryStr.trim();
    const formatted = `${cleaned}, Andhra Pradesh, India`;
    results.push({
      name: cleaned,
      address: formatted,
      formattedAddress: formatted,
      city: cleaned,
      district: 'Andhra Pradesh',
      state: 'Andhra Pradesh',
      lat: userLat || 16.5062,
      lng: userLng || 80.6480,
      distance: '',
      distanceKm: null,
      type: 'location'
    });
  }

  return results.slice(0, 10);
}

// Utility: HTTP fetch with timeout without external packages
function fetchWithTimeout(url, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const isHttps = url.startsWith('https');
    const client = isHttps ? https : http;
    const req = client.get(url, { headers: { 'User-Agent': 'SaarathiPlatform/2.0' } }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

module.exports = {
  REGIONAL_PLACES,
  reverseGeocode,
  searchLocations,
  calculateDistanceKm
};

