import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Platform, Text } from 'react-native';
import { supabase } from '@/lib/supabase';

interface Neighborhood {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

interface TruckLocation {
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
}

interface GoogleMapViewProps {
  selectedNeighborhoodId?: string;
  showTruckLocation?: boolean;
  truckLocation?: TruckLocation | null;
  neighborhoods?: Neighborhood[];
  style?: any;
}

export default function GoogleMapView({
  selectedNeighborhoodId,
  showTruckLocation = false,
  truckLocation,
  neighborhoods = [],
  style
}: GoogleMapViewProps) {
  const [mapNeighborhoods, setMapNeighborhoods] = useState<Neighborhood[]>([]);
  const [loading, setLoading] = useState(true);

  // Coordenadas centrais de Santa Rita do Sapucaí
  const SANTA_RITA_CENTER = {
    latitude: -22.2506,
    longitude: -45.7081,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  useEffect(() => {
    if (neighborhoods.length > 0) {
      setMapNeighborhoods(neighborhoods);
      setLoading(false);
    } else {
      loadNeighborhoodsFromAPI();
    }
  }, [neighborhoods]);

  const loadNeighborhoodsFromAPI = async () => {
    try {
      // Buscar bairros do banco de dados
      const { data, error } = await supabase
        .from('neighborhoods')
        .select('id, name, slug');

      if (error) throw error;

      // Geocodificar cada bairro usando Google Maps API
      const geocodedNeighborhoods = await Promise.all(
        (data || []).map(async (neighborhood) => {
          const coordinates = await geocodeNeighborhood(neighborhood.name);
          return {
            id: neighborhood.id,
            name: neighborhood.name,
            latitude: coordinates.latitude,
            longitude: coordinates.longitude,
          };
        })
      );

      setMapNeighborhoods(geocodedNeighborhoods);
    } catch (error) {
      console.error('Erro ao carregar bairros:', error);
    } finally {
      setLoading(false);
    }
  };

  const geocodeNeighborhood = async (neighborhoodName: string) => {
    try {
      const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
      
      if (!apiKey) {
        console.warn('⚠️ Google Maps API Key não configurada no .env');
        throw new Error('API Key não encontrada');
      }
      
      const address = `${neighborhoodName}, Santa Rita do Sapucaí, MG, Brasil`;
      
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`
      );
      
      const data = await response.json();
      
      if (data.status === 'REQUEST_DENIED') {
        console.error('❌ Google Maps API: Acesso negado. Verifique a chave da API');
        throw new Error('API Key inválida');
      }
      
      if (data.status === 'OVER_QUERY_LIMIT') {
        console.error('❌ Google Maps API: Limite de consultas excedido');
        throw new Error('Limite de API excedido');
      }
      
      if (data.results && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        console.log(`✅ Geocodificado: ${neighborhoodName} -> ${location.lat}, ${location.lng}`);
        return {
          latitude: location.lat,
          longitude: location.lng,
        };
      }
    } catch (error) {
      console.error(`Erro ao geocodificar ${neighborhoodName}:`, error);
    }
    
    // Fallback para coordenadas próximas ao centro
    console.log(`⚠️ Usando coordenadas fallback para: ${neighborhoodName}`);
    return {
      latitude: SANTA_RITA_CENTER.latitude + (Math.random() - 0.5) * 0.02,
      longitude: SANTA_RITA_CENTER.longitude + (Math.random() - 0.5) * 0.02,
    };
  };

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.webContainer, style]}>
        <Text style={styles.webText}>
          🗺️ Mapa disponível apenas no app mobile
        </Text>
        <Text style={styles.webSubtext}>
          Baixe o app para ver a localização em tempo real
        </Text>
        {selectedNeighborhoodId && (
          <View style={styles.webMapInfo}>
            <Text style={styles.webMapInfoText}>
              Bairro selecionado: {mapNeighborhoods.find(n => n.id === selectedNeighborhoodId)?.name || 'Carregando...'}
            </Text>
            {showTruckLocation && truckLocation && (
              <Text style={styles.webMapInfoText}>
                🚛 Caminhão ativo na região
              </Text>
            )}
          </View>
        )}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.loadingContainer, style]}>
        <Text style={styles.loadingText}>Carregando mapa...</Text>
      </View>
    );
  }

  // Para mobile, mostrar placeholder até implementar mapa nativo
  return (
    <View style={[styles.mobileContainer, style]}>
      <Text style={styles.mobileText}>
        🗺️ Mapa em Desenvolvimento
      </Text>
      <Text style={styles.mobileSubtext}>
        Funcionalidade será implementada em breve
      </Text>
      {selectedNeighborhoodId && (
        <View style={styles.mobileMapInfo}>
          <Text style={styles.mobileMapInfoText}>
            📍 Bairro: {mapNeighborhoods.find(n => n.id === selectedNeighborhoodId)?.name || 'Carregando...'}
          </Text>
          {showTruckLocation && truckLocation && (
            <Text style={styles.mobileMapInfoText}>
              🚛 Caminhão ativo ({truckLocation.speed.toFixed(0)} km/h)
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  webContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    padding: 20,
  },
  webText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  webSubtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  webMapInfo: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  webMapInfoText: {
    fontSize: 14,
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 4,
  },
  mobileContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    padding: 20,
  },
  mobileText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  mobileSubtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  mobileMapInfo: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  mobileMapInfoText: {
    fontSize: 14,
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
  },
  truckMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  truckIcon: {
    fontSize: 24,
  },
});