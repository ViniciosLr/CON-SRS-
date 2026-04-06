import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Configuração específica para Expo
    storage: undefined, // Usar storage padrão do Expo
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  realtime: {
    // Configurações para real-time
    params: {
      eventsPerSecond: 2,
    },
  },
});

// Configurações específicas para diferentes ambientes
if (typeof window !== 'undefined') {
  // Cliente web
  console.log('🔌 Supabase client initialized for web');
} else {
  // Cliente mobile
  console.log('🔌 Supabase client initialized for mobile');
}