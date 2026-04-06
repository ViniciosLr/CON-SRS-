import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import { supabase } from '@/lib/supabase';

interface UserPreferences {
  id?: string;
  device_token: string;
  neighborhood_id?: string;
  notifications_enabled: boolean;
  notification_types: {
    route_started: boolean;
    approaching: boolean;
    arriving: boolean;
    completed: boolean;
  };
  language: string;
}

const PREFERENCES_KEY = 'user_preferences';

// 🆕 SISTEMA DE EVENTOS GLOBAL PARA SINCRONIZAÇÃO
const preferenceEvents = {
  listeners: new Set<(prefs: UserPreferences | null) => void>(),
  
  subscribe(listener: (prefs: UserPreferences | null) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  },
  
  notify(prefs: UserPreferences | null) {
    console.log('🔄 Global - Notificando', this.listeners.size, 'listeners');
    this.listeners.forEach(listener => listener(prefs));
  }
};

// 🆕 ESTADO GLOBAL COMPARTILHADO
let globalPreferences: UserPreferences | null = null;

export function useUserPreferences() {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPreferences();
  }, []);

  // 🆕 EFFECT PARA SINCRONIZAÇÃO AUTOMÁTICA ENTRE COMPONENTES
  useEffect(() => {
    console.log('🔄 Hook - Iniciando escuta de eventos globais');
    
    const unsubscribe = preferenceEvents.subscribe((newPrefs) => {
      if (newPrefs && newPrefs.device_token !== preferences?.device_token) {
        console.log('🔄 Hook - Recebida atualização GLOBAL:', newPrefs);
        setPreferences(newPrefs);
      }
    });

    return unsubscribe;
  }, [preferences?.device_token]);

  const generateDeviceToken = () => {
    const deviceInfo = Device.osName || 'unknown';
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2);
    return `${deviceInfo}-${timestamp}-${random}`;
  };

  const upsertPreferences = async (prefsToSync: UserPreferences) => {
    const validDbKeys = [
      'device_token',
      'neighborhood_id',
      'notifications_enabled',
      'notification_types',
      'language',
      'last_active', 
    ];
    
    let dataToUpsert: Partial<UserPreferences> = {};

    Object.keys(prefsToSync).forEach(key => {
      if (validDbKeys.includes(key) && prefsToSync[key as keyof UserPreferences] !== undefined) {
        dataToUpsert[key as keyof UserPreferences] = prefsToSync[key as keyof UserPreferences] as any;
      }
    });

    if (prefsToSync.id) {
      delete dataToUpsert.id;
    }

    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .upsert(dataToUpsert, { onConflict: 'device_token' }) 
        .select()
        .single();

      if (error) throw error;

      const finalId = data.id || prefsToSync.id;
      const updatedPrefs = { ...prefsToSync, id: finalId };
      
      await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(updatedPrefs));
      setPreferences(updatedPrefs);
      
      console.log('🔄 Hook - UPSERT no Supabase concluído');
    } catch (error) {
      console.error('🔄 Hook - Erro ao sincronizar/criar preferências com Supabase (UPSERT):', error);
      throw error;
    }
  };

  const loadPreferences = async () => {
    try {
      console.log('🔄 Hook - Carregando preferências...');
      
      const localPrefs = await AsyncStorage.getItem(PREFERENCES_KEY);

      if (localPrefs) {
        const parsedPrefs = JSON.parse(localPrefs);
        console.log('🔄 Hook - Preferences locais encontradas:', parsedPrefs);
        setPreferences(parsedPrefs);
        
        // 🆕 INICIALIZA ESTADO GLOBAL
        globalPreferences = parsedPrefs;
        console.log('🔄 Hook - Estado global inicializado');

        await syncWithSupabase(parsedPrefs);
      } else {
        console.log('🔄 Hook - Nenhuma preference local, criando novas...');
        await createNewPreferences();
      }
    } catch (error) {
      console.error('🔄 Hook - Erro ao carregar preferências:', error);
      await createNewPreferences();
    } finally {
      setLoading(false);
    }
  };

  const createNewPreferences = async () => {
    const newPreferences: UserPreferences = {
      device_token: generateDeviceToken(),
      notifications_enabled: true,
      notification_types: {
        route_started: true,
        approaching: true,
        arriving: true,
        completed: true,
      },
      language: 'pt-BR',
    };

    try {
      console.log('🔄 Hook - Criando novas preferências...');
      await upsertPreferences(newPreferences);
    } catch (error) {
      console.error('🔄 Hook - Erro ao criar preferências:', error);
      await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(newPreferences));
      setPreferences(newPreferences);
      
      // 🆕 ATUALIZA ESTADO GLOBAL MESMO COM ERRO NO SUPABASE
      globalPreferences = newPreferences;
      console.log('🔄 Hook - Preferences salvas apenas localmente devido a erro no Supabase');
    }
  };

  const syncWithSupabase = async (localPrefs: UserPreferences) => {
    const prefsToSync = {
      ...localPrefs,
      last_active: new Date().toISOString(),
    };

    try {
      console.log('🔄 Hook - Sincronizando com Supabase...');
      await upsertPreferences(prefsToSync);
    } catch (error) {
      console.error('🔄 Hook - Erro ao sincronizar com Supabase:', error);
    }
  };

  // ⭐⭐ FUNÇÃO ATUALIZADA COM SINCRONIZAÇÃO GLOBAL
  const updatePreferences = async (updates: Partial<UserPreferences>) => {
    console.log('🔄 Hook - updatePreferences chamado com:', updates);
    
    if (!preferences) {
      console.log('🔄 Hook - Nenhuma preference encontrada, ignorando update');
      return;
    }

    const updatedPreferences = { ...preferences, ...updates };
    console.log('🔄 Hook - Preferences atualizadas:', updatedPreferences);

    try {
      // ATUALIZAÇÃO LOCAL IMEDIATA
      await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(updatedPreferences));
      setPreferences(updatedPreferences);
      
      // 🆕 SINCRONIZAÇÃO GLOBAL - NOTIFICA TODOS OS COMPONENTES
      globalPreferences = updatedPreferences;
      preferenceEvents.notify(updatedPreferences);
      
      console.log('🔄 Hook - Preferences salvas e sincronizadas GLOBALMENTE');

      // Sincronização com Supabase em background
      syncWithSupabase(updatedPreferences).catch(error => {
        console.error('🔄 Hook - Erro na sincronização em background:', error);
      });
      
    } catch (error) {
      console.error('🔄 Hook - Erro ao atualizar preferências:', error);
    }
  };

  const clearPreferences = async () => {
    try {
      console.log('🔄 Hook - Limpando preferências...');
      
      await AsyncStorage.removeItem(PREFERENCES_KEY);
      setPreferences(null);
      
      // 🆕 LIMPA ESTADO GLOBAL
      globalPreferences = null;
      preferenceEvents.notify(null);
      
      console.log('🔄 Hook - Preferences limpas com sucesso');
    } catch (error) {
      console.error('🔄 Hook - Erro ao limpar preferências:', error);
    }
  };

  // ⭐⭐ FUNÇÃO PARA FORÇAR RECARREGAMENTO
  const refreshPreferences = async () => {
    try {
      console.log('🔄 Hook - Forçando recarregamento das preferences...');
      
      const localPrefs = await AsyncStorage.getItem(PREFERENCES_KEY);
      if (localPrefs) {
        const parsedPrefs = JSON.parse(localPrefs);
        setPreferences(parsedPrefs);
        
        // 🆕 ATUALIZA ESTADO GLOBAL NO REFRESH
        globalPreferences = parsedPrefs;
        preferenceEvents.notify(parsedPrefs);
        
        console.log('🔄 Hook - Preferences recarregadas e sincronizadas:', parsedPrefs);
      }
    } catch (error) {
      console.error('🔄 Hook - Erro ao recarregar preferences:', error);
    }
  };

  return {
    preferences,
    loading,
    updatePreferences,
    clearPreferences,
    refreshPreferences,
  };
}