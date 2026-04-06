export interface Database {
  public: {
    Tables: {
      neighborhoods: {
        Row: {
          id: string;
          name: string;
          slug: string;
          estimated_duration: string;
          population: number;
          area_km2: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          estimated_duration?: string;
          population?: number;
          area_km2?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          estimated_duration?: string;
          population?: number;
          area_km2?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      routes: {
        Row: {
          id: string;
          name: string;
          description: string;
          driver_id: string | null;
          is_active: boolean;
          estimated_duration: string;
          start_time: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string;
          driver_id?: string | null;
          is_active?: boolean;
          estimated_duration?: string;
          start_time?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string;
          driver_id?: string | null;
          is_active?: boolean;
          estimated_duration?: string;
          start_time?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      route_neighborhoods: {
        Row: {
          id: string;
          route_id: string;
          neighborhood_id: string;
          order_sequence: number;
          estimated_arrival: string | null;
          notes: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          route_id: string;
          neighborhood_id: string;
          order_sequence: number;
          estimated_arrival?: string | null;
          notes?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          route_id?: string;
          neighborhood_id?: string;
          order_sequence?: number;
          estimated_arrival?: string | null;
          notes?: string;
          created_at?: string;
        };
      };
      drivers: {
        Row: {
          id: string;
          employee_id: string;
          full_name: string;
          phone: string | null;
          license_number: string;
          license_category: string;
          hire_date: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          employee_id: string;
          full_name: string;
          phone?: string | null;
          license_number: string;
          license_category?: string;
          hire_date?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          employee_id?: string;
          full_name?: string;
          phone?: string | null;
          license_number?: string;
          license_category?: string;
          hire_date?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      collection_sessions: {
        Row: {
          id: string;
          route_id: string;
          driver_id: string;
          session_date: string;
          started_at: string | null;
          paused_at: string | null;
          resumed_at: string | null;
          completed_at: string | null;
          status: 'pending' | 'active' | 'paused' | 'completed' | 'cancelled';
          total_duration: string | null;
          distance_km: number | null;
          observations: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          route_id: string;
          driver_id: string;
          session_date?: string;
          started_at?: string | null;
          paused_at?: string | null;
          resumed_at?: string | null;
          completed_at?: string | null;
          status?: 'pending' | 'active' | 'paused' | 'completed' | 'cancelled';
          total_duration?: string | null;
          distance_km?: number | null;
          observations?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          route_id?: string;
          driver_id?: string;
          session_date?: string;
          started_at?: string | null;
          paused_at?: string | null;
          resumed_at?: string | null;
          completed_at?: string | null;
          status?: 'pending' | 'active' | 'paused' | 'completed' | 'cancelled';
          total_duration?: string | null;
          distance_km?: number | null;
          observations?: string;
          created_at?: string;
        };
      };
      gps_tracking: {
        Row: {
          id: string;
          session_id: string;
          latitude: number;
          longitude: number;
          accuracy: number;
          speed: number;
          heading: number;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          latitude: number;
          longitude: number;
          accuracy?: number;
          speed?: number;
          heading?: number;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          latitude?: number;
          longitude?: number;
          accuracy?: number;
          speed?: number;
          heading?: number;
          recorded_at?: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          session_id: string | null;
          neighborhood_id: string | null;
          type: 'route_started' | 'approaching' | 'arriving' | 'paused' | 'resumed' | 'completed';
          title: string;
          message: string;
          data: Record<string, any>;
          sent_at: string | null;
          scheduled_for: string | null;
          status: 'pending' | 'sent' | 'failed' | 'cancelled';
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id?: string | null;
          neighborhood_id?: string | null;
          type: 'route_started' | 'approaching' | 'arriving' | 'paused' | 'resumed' | 'completed';
          title: string;
          message: string;
          data?: Record<string, any>;
          sent_at?: string | null;
          scheduled_for?: string | null;
          status?: 'pending' | 'sent' | 'failed' | 'cancelled';
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string | null;
          neighborhood_id?: string | null;
          type?: 'route_started' | 'approaching' | 'arriving' | 'paused' | 'resumed' | 'completed';
          title?: string;
          message?: string;
          data?: Record<string, any>;
          sent_at?: string | null;
          scheduled_for?: string | null;
          status?: 'pending' | 'sent' | 'failed' | 'cancelled';
          created_at?: string;
        };
      };
      user_preferences: {
        Row: {
          id: string;
          device_token: string;
          neighborhood_id: string | null;
          notifications_enabled: boolean;
          notification_types: Record<string, boolean>;
          language: string;
          last_active: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          device_token: string;
          neighborhood_id?: string | null;
          notifications_enabled?: boolean;
          notification_types?: Record<string, boolean>;
          language?: string;
          last_active?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          device_token?: string;
          neighborhood_id?: string | null;
          notifications_enabled?: boolean;
          notification_types?: Record<string, boolean>;
          language?: string;
          last_active?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      routes_with_neighborhoods: {
        Row: {
          id: string;
          name: string;
          description: string;
          driver_id: string | null;
          driver_name: string | null;
          is_active: boolean;
          estimated_duration: string;
          start_time: string;
          neighborhoods: Array<{
            id: string;
            name: string;
            slug: string;
            order_sequence: number;
            estimated_arrival: string | null;
            notes: string;
          }>;
          total_neighborhoods: number;
          created_at: string;
          updated_at: string;
        };
      };
      current_collection_status: {
        Row: {
          neighborhood_id: string;
          neighborhood_name: string;
          neighborhood_slug: string;
          route_id: string | null;
          route_name: string | null;
          collection_status: string;
          started_at: string | null;
          paused_at: string | null;
          completed_at: string | null;
          session_date: string | null;
          truck_latitude: number | null;
          truck_longitude: number | null;
          last_gps_update: string | null;
          truck_speed: number | null;
          truck_heading: number | null;
        };
      };
      active_trucks_location: {
        Row: {
          session_id: string;
          route_id: string;
          route_name: string;
          driver_id: string;
          driver_name: string;
          status: string;
          started_at: string;
          latitude: number;
          longitude: number;
          accuracy: number;
          speed: number;
          heading: number;
          last_update: string;
          seconds_since_update: number;
        };
      };
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
  };
}