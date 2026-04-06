import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Platform, Alert, Text } from 'react-native';
import MapView, { Polygon, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { usePolygonDetection } from '@/hooks/usePolygonDetection';
import { supabase } from '@/lib/supabase';
import { ServiceRequest } from '@/types/maps';

interface MapViewComponentProps {
  isDriverMode?: boolean;
  selectedNeighborhoodId?: string;
  showUserLocation?: boolean;
}

interface TruckLocation {
  id: string;
  driver_id: string;
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
  updated_at: string;
}

export default function MapViewComponent({ 
  isDriverMode = false, 
  selectedNeighborhoodId,
  showUserLocation = true 
}: MapViewComponentProps) {
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [truckLocations, setTruckLocations] = useState<TruckLocation[]>([]); // ✅ MÚLTIPLOS CAMINHÕES
  const [mapRegion, setMapRegion] = useState({
    latitude: -22.2506,
    longitude: -45.7081,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

  const { 
    currentLocation, 
    neighborhoods, 
    currentNeighborhood,
    startLocationTracking 
  } = usePolygonDetection(isDriverMode);

  useEffect(() => {
    requestLocationPermission();
    loadServiceRequests();
    loadTruckLocations(); // ✅ CARREGA DADOS INICIAIS
    
    // ✅ CANAL REALTIME PARA TODOS OS CAMINHÕES
    const unsubscribe = subscribeToTruckLocations();
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (selectedNeighborhoodId && currentLocation) {
      centerMapOnNeighborhood(selectedNeighborhoodId);
    }
  }, [selectedNeighborhoodId, currentLocation]);

  // ✅ FUNÇÃO CORRIGIDA: Carrega TODOS os caminhões ativos
  const loadTruckLocations = async () => {
    try {
      console.log('🚛 Buscando TODOS os caminhões no banco...');
      
      const { data, error } = await supabase
        .from('truck_locations')
        .select('*')
        .gte('updated_at', new Date(Date.now() - 30 * 60 * 1000).toISOString()) // últimos 30min
        .order('updated_at', { ascending: false });

      if (error) throw error;
      
      console.log('📍 Caminhões encontrados:', data?.length || 0);
      
      if (data && data.length > 0) {
        console.log('✅ Caminhões carregados:', data.map(t => ({
          id: t.driver_id,
          lat: t.latitude,
          lng: t.longitude
        })));
        setTruckLocations(data);
      } else {
        console.log('⚠️ Nenhum caminhão ativo encontrado');
        setTruckLocations([]);
      }
    } catch (error) {
      console.error('❌ Erro ao carregar caminhões:', error);
    }
  };

  // ✅ CANAL REALTIME CORRIGIDO
  const subscribeToTruckLocations = () => {
    console.log('📡 Iniciando canal realtime para caminhões...');
    
    const channel = supabase
      .channel('truck-locations-realtime')
      .on(
        'postgres_changes',
        { 
          event: '*', 
          schema: 'public', 
          table: 'truck_locations' 
        },
        (payload) => {
          console.log('🔄 Atualização realtime recebida:', payload);
          loadTruckLocations(); // ✅ RECARREGA TODOS OS DADOS
        }
      )
      .subscribe((status) => {
        console.log('📡 Status do canal realtime:', status);
      });

    return () => {
      console.log('🔴 Removendo canal realtime');
      supabase.removeChannel(channel);
    };
  };

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permissão necessária',
          'O app precisa acessar sua localização para mostrar sua posição no mapa.'
        );
        return;
      }

      if (showUserLocation) {
        const location = await Location.getCurrentPositionAsync({});
        setMapRegion({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });
      }
    } catch (error) {
      console.error('Erro ao solicitar permissão:', error);
    }
  };

  const centerMapOnNeighborhood = (neighborhoodId: string) => {
    const neighborhood = neighborhoods.find(n => n.id === neighborhoodId);
    if (!neighborhood) return;

    const coords = neighborhood.coordinates;
    const centerLat = coords.reduce((sum, coord) => sum + coord[1], 0) / coords.length;
    const centerLng = coords.reduce((sum, coord) => sum + coord[0], 0) / coords.length;

    setMapRegion({
      latitude: centerLat,
      longitude: centerLng,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  };

  const loadServiceRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('service_requests')
        .select('*')
        .in('status', ['pending', 'notified']);

      if (error) throw error;
      setServiceRequests(data || []);
    } catch (error) {
      console.error('Erro ao carregar solicitações:', error);
    }
  };

  const getPolygonColor = (neighborhood: any) => {
    if (selectedNeighborhoodId === neighborhood.id) {
      return 'rgba(59, 130, 246, 0.3)';
    }
    
    switch (neighborhood.status) {
      case 'pending':
        return 'rgba(148, 163, 184, 0.3)';
      case 'in_progress':
        return 'rgba(59, 130, 246, 0.3)';
      case 'completed':
        return 'rgba(16, 185, 129, 0.3)';
      default:
        return 'rgba(148, 163, 184, 0.3)';
    }
  };

  const getPolygonStrokeColor = (neighborhood: any) => {
    if (selectedNeighborhoodId === neighborhood.id) {
      return '#3b82f6';
    }
    
    switch (neighborhood.status) {
      case 'pending':
        return '#94a3b8';
      case 'in_progress':
        return '#3b82f6';
      case 'completed':
        return '#10b981';
      default:
        return '#94a3b8';
    }
  };

  // ✅ DEBUG: Mostra estado atual
  useEffect(() => {
    console.log('📍 Estado dos truckLocations:', {
      total: truckLocations.length,
      caminhoes: truckLocations.map(t => ({
        id: t.driver_id,
        lat: t.latitude,
        lng: t.longitude
      }))
    });
  }, [truckLocations]);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webContainer}>
        <View style={styles.webContent}>
          <Text style={styles.webTitle}>🗺️ Mapa Interativo</Text>
          <Text style={styles.webSubtitle}>
            Disponível apenas no aplicativo móvel
          </Text>
          {selectedNeighborhoodId && (
            <View style={styles.webInfo}>
              <Text style={styles.webInfoText}>
                📍 Bairro selecionado: {neighborhoods.find(n => n.id === selectedNeighborhoodId)?.name}
              </Text>
              {truckLocations.length > 0 && (
                <Text style={styles.webInfoText}>
                  🚛 {truckLocations.length} caminhão(ões) ativo(s)
                </Text>
              )}
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        region={mapRegion}
        showsUserLocation={showUserLocation}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        showsBuildings={false}
        showsTraffic={false}
        showsIndoors={false}
        onRegionChangeComplete={setMapRegion}
      >
        {/* Polígonos dos Bairros */}
        {neighborhoods.map((neighborhood) => (
          <Polygon
            key={neighborhood.id}
            coordinates={neighborhood.coordinates.map(coord => ({
              latitude: coord[1],
              longitude: coord[0]
            }))}
            fillColor={getPolygonColor(neighborhood)}
            strokeColor={getPolygonStrokeColor(neighborhood)}
            strokeWidth={selectedNeighborhoodId === neighborhood.id ? 3 : 2}
          />
        ))}

        {/* Solicitações de Serviço */}
        {serviceRequests.map((request) => (
          <Marker
            key={request.id}
            coordinate={{
              latitude: request.latitude,
              longitude: request.longitude
            }}
            title={`Solicitação ${request.status}`}
            description={request.address}
            pinColor={request.status === 'pending' ? 'red' : 'orange'}
          />
        ))}

        {/* ✅ LOCALIZAÇÃO DE TODOS OS CAMINHÕES */}
        {truckLocations.map((truck) => (
          <Marker
            key={`truck-${truck.driver_id}`}
            coordinate={{
              latitude: Number(truck.latitude),
              longitude: Number(truck.longitude)
            }}
            title="Caminhão de Coleta"
            description={`Velocidade: ${truck.speed ? truck.speed.toFixed(0) : 0} km/h`}
            rotation={truck.heading || 0}
          >
            <View style={styles.truckMarker}>
              <Text style={styles.truckIcon}>🚛</Text>
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  webContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  webContent: {
    padding: 40,
    alignItems: 'center',
  },
  webTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  webSubtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  webInfo: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  webInfoText: {
    fontSize: 14,
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 4,
  },
  truckMarker: {
    backgroundColor: '#3b82f6',
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  truckIcon: {
    fontSize: 20,
  },
});