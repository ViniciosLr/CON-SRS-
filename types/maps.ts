export interface NeighborhoodPolygon {
  id: string;
  name: string;
  coordinates: number[][];
  status: 'pending' | 'in_progress' | 'completed';
  color: string;
}

export interface TruckLocation {
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
  timestamp: string;
}

export interface ServiceRequest {
  id: string;
  latitude: number;
  longitude: number;
  status: 'pending' | 'notified' | 'collected';
  address: string;
  user_id: string;
  neighborhood_id: string;
  created_at: string;
}

export interface NotificationData {
  id: string;
  user_id: string;
  neighborhood_id: string;
  truck_id: string;
  message: string;
  type: 'entered' | 'collecting' | 'completed';
  sent_at: string;
}