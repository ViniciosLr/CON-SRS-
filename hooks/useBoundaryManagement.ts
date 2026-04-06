import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, X, Check, Upload, Download } from 'lucide-react-native';
import MapView, { Polygon, Marker } from 'react-native-maps';
import { supabase } from '@/lib/supabase';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { usePolygonDetection } from '@/hooks/usePolygonDetection';
import { useBoundaryManagement } from '@/hooks/useBoundaryManagement';

interface Neighborhood {
  id: string;
  name: string;
  slug: string;
  polygon_coordinates: number[][];
  status: 'pending' | 'in_progress' | 'completed';
}

interface TruckLocation {
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
}

export default function MapScreen() {
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<Neighborhood | null>(null);
  const [truckLocations, setTruckLocations] = useState<TruckLocation[]>([]);
  const [showNeighborhoodModal, setShowNeighborhoodModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  
  const { preferences, updatePreferences } = useUserPreferences();
  const { currentLocation, startLocationTracking } = usePolygonDetection(false);
  
  // 🎯 NOVO HOOK - Substitui o estado local de neighborhoods
  const { 
    boundaries: neighborhoods, 
    loading: boundariesLoading,
    loadBoundaries,
    importGeoJSONToNeighborhoods 
  } = useBoundaryManagement();

  // Coordenadas centrais de Santa Rita do Sapucaí
  const SANTA_RITA_CENTER = {
    latitude: -22.2506,
    longitude: -45.7081,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  const [mapRegion, setMapRegion] = useState(SANTA_RITA_CENTER);

  useEffect(() => {
    // 🎯 AGORA USA loadBoundaries em vez de loadNeighborhoods
    loadBoundaries();
    loadTruckLocations();
    
    // Real-time subscription para caminhões
    const trucksChannel = supabase
      .channel('truck-locations')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'truck_locations' },
        () => loadTruckLocations()
      )
      .subscribe();

    // Real-time subscription para status dos bairros
    const neighborhoodsChannel = supabase
      .channel('neighborhoods-status')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'neighborhoods' },
        () => loadBoundaries() // 🎯 Atualiza via hook
      )
      .subscribe();

    return () => {
      supabase.removeChannel(trucksChannel);
      supabase.removeChannel(neighborhoodsChannel);
    };
  }, []);

  useEffect(() => {
    if (preferences?.neighborhood_id && neighborhoods.length > 0) {
      const neighborhood = neighborhoods.find(n => n.id === preferences.neighborhood_id);
      if (neighborhood) {
        setSelectedNeighborhood(neighborhood);
        centerMapOnNeighborhood(neighborhood);
      }
    }
  }, [preferences?.neighborhood_id, neighborhoods]);

  // 🎯 REMOVIDA: loadNeighborhoods - Agora é feito pelo hook
  // 🎯 REMOVIDA: generateDefaultPolygon - Agora é feito pelo hook
  // 🎯 REMOVIDA: getNeighborhoodBaseCoords - Agora é feito pelo hook

  const loadTruckLocations = async () => {
    try {
      const { data, error } = await supabase
        .from('truck_locations')
        .select('latitude, longitude, heading, speed')
        .gte('updated_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());

      if (error) throw error;
      setTruckLocations(data || []);
    } catch (error) {
      console.error('Erro ao carregar localização dos caminhões:', error);
    }
  };

  const centerMapOnNeighborhood = (neighborhood: Neighborhood) => {
    if (!neighborhood.coordinates?.length) return;

    // Calcular centro do polígono
    const coords = neighborhood.coordinates;
    const centerLat = coords.reduce((sum, coord) => sum + coord[1], 0) / coords.length;
    const centerLng = coords.reduce((sum, coord) => sum + coord[0], 0) / coords.length;

    setMapRegion({
      latitude: centerLat,
      longitude: centerLng,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    });
  };

  const handleNeighborhoodSelect = async (neighborhood: Neighborhood) => {
    try {
      setSelectedNeighborhood(neighborhood);
      await updatePreferences({ neighborhood_id: neighborhood.id });
      
      // Ativar GPS e centralizar no bairro
      await startLocationTracking();
      centerMapOnNeighborhood(neighborhood);
      
      setShowNeighborhoodModal(false);
      
      Alert.alert(
        'Bairro Selecionado! 📍',
        `Você está visualizando o bairro ${neighborhood.name}. O GPS foi ativado para melhor experiência.`
      );
    } catch (error) {
      console.error('Erro ao selecionar bairro:', error);
      Alert.alert('Erro', 'Não foi possível selecionar o bairro');
    }
  };

  // 🎯 NOVA FUNÇÃO: Importar GeoJSON
  const handleImportGeoJSON = async () => {
    try {
      // Simulação - na prática você usaria DocumentPicker
      Alert.alert(
        'Importar GeoJSON',
        'Esta funcionalidade permite carregar limites precisos dos bairros a partir de um arquivo GeoJSON.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { 
            text: 'Usar Exemplo', 
            onPress: async () => {
              // Exemplo de GeoJSON mínimo
              const exampleGeoJSON = {
                type: "FeatureCollection",
                features: [
                  {
                    type: "Feature",
                    properties: { name: "Centro", slug: "centro" },
                    geometry: {
                      type: "Polygon",
                      coordinates: [[
                        [-45.7120, -22.2530],
                        [-45.7105, -22.2525],
                        [-45.7090, -22.2510],
                        [-45.7120, -22.2530]
                      ]]
                    }
                  }
                ]
              };
              
              await importGeoJSONToNeighborhoods(exampleGeoJSON);
              setShowImportModal(false);
            }
          }
        ]
      );
    } catch (error) {
      console.error('Erro ao importar GeoJSON:', error);
    }
  };

  const getPolygonColor = (neighborhood: Neighborhood) => {
    if (selectedNeighborhood?.id === neighborhood.id) {
      return 'rgba(59, 130, 246, 0.4)'; // Azul para selecionado
    }
    
    switch (neighborhood.status) {
      case 'pending':
        return 'rgba(148, 163, 184, 0.3)'; // Cinza
      case 'in_progress':
        return 'rgba(251, 191, 36, 0.4)'; // Amarelo
      case 'completed':
        return 'rgba(16, 185, 129, 0.4)'; // Verde
      default:
        return 'rgba(148, 163, 184, 0.3)';
    }
  };

  const getPolygonStrokeColor = (neighborhood: Neighborhood) => {
    if (selectedNeighborhood?.id === neighborhood.id) {
      return '#3b82f6';
    }
    
    switch (neighborhood.status) {
      case 'pending':
        return '#94a3b8';
      case 'in_progress':
        return '#f59e0b';
      case 'completed':
        return '#10b981';
      default:
        return '#94a3b8';
    }
  };

  // 🎯 Loading agora usa boundariesLoading
  if (boundariesLoading && neighborhoods.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando mapa...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Botão de Seleção de Bairro */}
      <View style={styles.topControls}>
        <TouchableOpacity
          style={styles.selectNeighborhoodButton}
          onPress={() => setShowNeighborhoodModal(true)}
        >
          <MapPin size={20} color="#ffffff" />
          <Text style={styles.selectNeighborhoodButtonText}>
            {selectedNeighborhood ? selectedNeighborhood.name : 'Selecionar Bairro'}
          </Text>
        </TouchableOpacity>

        {/* 🎯 NOVO: Botão de Importar (apenas para admin) */}
        <TouchableOpacity
          style={styles.importButton}
          onPress={() => setShowImportModal(true)}
        >
          <Upload size={16} color="#3b82f6" />
        </TouchableOpacity>
      </View>

      {/* Mapa em Tela Cheia */}
      <MapView
        style={styles.map}
        region={mapRegion}
        onRegionChangeComplete={setMapRegion}
        showsUserLocation={!!selectedNeighborhood}
        showsMyLocationButton={false}
        showsCompass={false}
        showsScale={false}
        showsBuildings={false}
        showsTraffic={false}
        showsIndoors={false}
      >
        {/* Polígonos dos Bairros - 🎯 AGORA USA neighborhoods DO HOOK */}
        {neighborhoods.map((neighborhood) => (
          <Polygon
            key={neighborhood.id}
            coordinates={neighborhood.coordinates.map(coord => ({
              latitude: coord[1],
              longitude: coord[0]
            }))}
            fillColor={getPolygonColor(neighborhood)}
            strokeColor={getPolygonStrokeColor(neighborhood)}
            strokeWidth={selectedNeighborhood?.id === neighborhood.id ? 3 : 2}
            tappable={true}
            onPress={() => handleNeighborhoodSelect(neighborhood)}
          />
        ))}

        {/* Localização dos Caminhões */}
        {truckLocations.map((truck, index) => (
          <Marker
            key={`truck-${index}`}
            coordinate={{
              latitude: truck.latitude,
              longitude: truck.longitude
            }}
            title="Caminhão de Coleta"
            description={`Velocidade: ${truck.speed.toFixed(0)} km/h`}
            rotation={truck.heading}
          >
            <View style={styles.truckMarker}>
              <Text style={styles.truckIcon}>🚛</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {/* Legenda */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#94a3b8' }]} />
          <Text style={styles.legendText}>Pendente</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#f59e0b' }]} />
          <Text style={styles.legendText}>Em Andamento</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#10b981' }]} />
          <Text style={styles.legendText}>Concluído</Text>
        </View>
      </View>

      {/* 🎯 NOVO: Info sobre bairros carregados */}
      <View style={styles.boundariesInfo}>
        <Text style={styles.boundariesInfoText}>
          {neighborhoods.length} bairros carregados
        </Text>
      </View>

      {/* Modal de Seleção de Bairro */}
      <Modal
        visible={showNeighborhoodModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowNeighborhoodModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Selecionar Bairro</Text>
            <TouchableOpacity
              onPress={() => setShowNeighborhoodModal(false)}
              style={styles.closeButton}
            >
              <X size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalSubtitle}>
              Escolha seu bairro para acompanhar a coleta de lixo:
            </Text>
            
            <View style={styles.neighborhoodsList}>
              {neighborhoods.map((neighborhood) => (
                <TouchableOpacity
                  key={neighborhood.id}
                  style={[
                    styles.neighborhoodItem,
                    selectedNeighborhood?.id === neighborhood.id && styles.neighborhoodItemSelected
                  ]}
                  onPress={() => handleNeighborhoodSelect(neighborhood)}
                >
                  <View style={styles.neighborhoodInfo}>
                    <Text style={styles.neighborhoodName}>
                      {neighborhood.name}
                    </Text>
                    <Text style={styles.neighborhoodStatus}>
                      Status: {
                        neighborhood.status === 'pending' ? 'Pendente' :
                        neighborhood.status === 'in_progress' ? 'Em Andamento' :
                        'Concluído'
                      }
                    </Text>
                    <Text style={styles.neighborhoodCoords}>
                      {neighborhood.coordinates?.length || 0} pontos
                    </Text>
                  </View>
                  
                  {selectedNeighborhood?.id === neighborhood.id && (
                    <Check size={20} color="#10b981" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* 🎯 NOVO: Modal de Importação */}
      <Modal
        visible={showImportModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowImportModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Importar Limites</Text>
            <TouchableOpacity
              onPress={() => setShowImportModal(false)}
              style={styles.closeButton}
            >
              <X size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.importCard}>
              <Download size={48} color="#3b82f6" />
              <Text style={styles.importTitle}>Importar GeoJSON</Text>
              <Text style={styles.importText}>
                Carregue um arquivo GeoJSON com os limites precisos dos bairros para melhorar a detecção automática.
              </Text>
              
              <TouchableOpacity
                style={styles.importActionButton}
                onPress={handleImportGeoJSON}
              >
                <Text style={styles.importActionText}>Selecionar Arquivo GeoJSON</Text>
              </TouchableOpacity>

              <Text style={styles.importNote}>
                📁 Formato suportado: GeoJSON com polígonos{'\n'}
                🎯 Use o arquivo "Rotas Nova Cidade.geojson"
              </Text>
            </View>

            <View style={styles.currentBoundaries}>
              <Text style={styles.currentBoundariesTitle}>
                Limites Atuais ({neighborhoods.length})
              </Text>
              {neighborhoods.slice(0, 5).map(neighborhood => (
                <View key={neighborhood.id} style={styles.boundaryPreview}>
                  <Text style={styles.boundaryPreviewName}>{neighborhood.name}</Text>
                  <Text style={styles.boundaryPreviewCoords}>
                    {neighborhood.coordinates?.length || 0} pontos
                  </Text>
                </View>
              ))}
              {neighborhoods.length > 5 && (
                <Text style={styles.moreText}>
                  + {neighborhoods.length - 5} outros bairros...
                </Text>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
  },
  topControls: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectNeighborhoodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  selectNeighborhoodButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  importButton: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  map: {
    flex: 1,
  },
  legend: {
    position: 'absolute',
    bottom: 80,
    left: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 2,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    color: '#4b5563',
  },
  boundariesInfo: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  boundariesInfoText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  truckMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  truckIcon: {
    fontSize: 24,
  },
  
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#6b7280',
    marginVertical: 16,
    lineHeight: 24,
  },
  neighborhoodsList: {
    gap: 12,
    paddingBottom: 20,
  },
  neighborhoodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  neighborhoodItemSelected: {
    borderColor: '#10b981',
    backgroundColor: '#f0fdf4',
  },
  neighborhoodInfo: {
    flex: 1,
  },
  neighborhoodName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  neighborhoodStatus: {
    fontSize: 14,
    color: '#6b7280',
  },
  neighborhoodCoords: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  
  // 🎯 NOVOS ESTILOS PARA IMPORT
  importCard: {
    backgroundColor: '#f8fafc',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginVertical: 16,
  },
  importTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  importText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  importActionButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  importActionText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  importNote: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 16,
  },
  currentBoundaries: {
    marginTop: 24,
    marginBottom: 40,
  },
  currentBoundariesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  boundaryPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  boundaryPreviewName: {
    fontSize: 14,
    color: '#374151',
  },
  boundaryPreviewCoords: {
    fontSize: 12,
    color: '#9ca3af',
  },
  moreText: {
    fontSize: 12,
    color: '#6b7280',
    fontStyle: 'italic',
    marginTop: 8,
  },
});