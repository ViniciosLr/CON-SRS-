import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_KEY = 'neighborhood_device_id';

export const useNeighborhoodStorage = () => {
  const [deviceId, setDeviceId] = useState<string | null>(null);

  const getOrCreateDeviceId = async (): Promise<string> => {
    try {
      let storedDeviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
      
      if (!storedDeviceId) {
        storedDeviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        await AsyncStorage.setItem(DEVICE_ID_KEY, storedDeviceId);
      }
      
      setDeviceId(storedDeviceId);
      return storedDeviceId;
    } catch (error) {
      const fallbackId = `device_${Date.now()}`;
      setDeviceId(fallbackId);
      return fallbackId;
    }
  };

  const saveNeighborhoodSelection = async (neighborhood: {
    id: string;
    name: string;
  }) => {
    try {
      const deviceId = await getOrCreateDeviceId();
      
      const { data, error } = await supabase.rpc('upsert_neighborhood_selection', {
        p_device_id: deviceId,
        p_neighborhood_id: neighborhood.id,
        p_neighborhood_name: neighborhood.name,
        p_device_token: null
      });

      if (error) {
        console.error('❌ Erro ao salvar no banco:', error);
        throw error;
      }

      console.log('✅ Bairro salvo no banco:', neighborhood.name);
      return data;
    } catch (error) {
      console.error('❌ Erro grave:', error);
      throw error;
    }
  };

  const loadNeighborhoodSelection = async () => {
    try {
      const deviceId = await getOrCreateDeviceId();
      
      const { data, error } = await supabase
        .from('neighborhood_selections')
        .select('*')
        .eq('device_id', deviceId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }
      
      return data;
    } catch (error) {
      console.error('Erro ao carregar seleção:', error);
      return null;
    }
  };

  return {
    deviceId,
    saveNeighborhoodSelection,
    loadNeighborhoodSelection,
    getOrCreateDeviceId
  };
};