export type Language = 'en' | 'te' | 'hi';
export type AppRole = 'customer' | 'provider' | 'admin';

export interface User {
  id: string;
  phone: string;
  name: string;
  email: string;
  role: string;
  preferred_language: Language;
  avatar?: string;
  is_blocked: number;
}

export interface UserProfile {
  user_id: string;
  address?: string;
  city?: string;
  district?: string;
  blood_group?: string;
  emergency_notes?: string;
  is_senior_citizen?: number;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  is_primary: number;
}

export interface ServiceCategory {
  id: string;
  code: string;
  module: 'MOVE' | 'HEALTH' | 'CARE' | 'HELP' | 'MED' | 'BLOOD';
  name_en: string;
  name_te: string;
  icon: string;
  description_en?: string;
  description_te?: string;
  base_fare: number;
  per_km_rate: number;
  requires_verification: number;
  is_active: number;
}

export interface Provider {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  category_code: string;
  service_module: string;
  vehicle_type?: string;
  vehicle_number?: string;
  qualification?: string;
  registration_number?: string;
  service_area: string;
  current_lat: number;
  current_lng: number;
  is_online: number;
  verification_status: 'pending' | 'verified' | 'rejected';
  rating: number;
  total_ratings: number;
  total_trips: number;
  total_earnings: number;
}

export interface Booking {
  id: string;
  service_module: string;
  category_code: string;
  customer_id: string;
  customer_name?: string;
  customer_phone?: string;
  provider_id?: string;
  provider_name?: string;
  provider_phone?: string;
  vehicle_type?: string;
  vehicle_number?: string;
  status: 'requested' | 'accepted' | 'driver_assigned' | 'en_route' | 'arriving' | 'arrived' | 'otp_verified' | 'in_progress' | 'started' | 'completed' | 'cancelled' | 'failed';
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  drop_address?: string;
  drop_lat?: number;
  drop_lng?: number;
  distance_km: number;
  fare_amount: number;
  otp?: string;
  payment_method?: 'cash' | 'upi';
  payment_status: 'pending' | 'paid' | 'failed' | 'cash_due';
  payment_transaction_id?: string;
  payment_order_id?: string;
  special_notes?: string;
  booking_for?: 'myself' | 'other';
  passenger_name?: string;
  passenger_phone?: string;
  passenger_relationship?: string;
  share_trip_updates?: number;
  patient_name?: string;
  patient_age?: number;
  contact_person_name?: string;
  contact_person_phone?: string;
  emergency_description?: string;
  assistance_type?: string;
  accessibility_notes?: string;
  started_at?: string;
  completed_at?: string;
  paid_at?: string;
  created_at: string;
}

export interface EmergencyIncident {
  id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  lat: number;
  lng: number;
  address: string;
  current_radius_km: number;
  status: 'active' | 'helper_accepted' | 'escalated_to_112' | 'resolved' | 'false_alarm';
  accepted_helper_id?: string;
  escalation_level: number;
  created_at: string;
  resolved_at?: string;
}

export interface BloodDonor {
  id: string;
  name: string;
  phone: string;
  blood_group: string;
  city: string;
  district: string;
  lat: number;
  lng: number;
  is_available: number;
  last_donation_date?: string;
}

export interface BloodRequest {
  id: string;
  patient_name: string;
  blood_group: string;
  units_needed: number;
  hospital_name: string;
  city: string;
  contact_number: string;
  urgency: string;
  status: string;
  created_at: string;
}

export interface UserLocation {
  lat: number;
  lng: number;
  address: string;
  city: string;
  district: string;
  state: string;
  accuracy: number | null;
  isLoading: boolean;
  permissionStatus: 'prompt' | 'granted' | 'denied' | 'error' | 'manual' | 'unavailable';
  errorMessage: string | null;
}

export interface LocationSearchResult {
  name: string;
  address: string;
  city: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
}
