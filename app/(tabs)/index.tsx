import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  RefreshControl,
  Animated,
  Dimensions,
  Alert
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { 
  MapPin, 
  Clock, 
  Truck, 
  Info, 
  Bell, 
  Navigation, 
  AlertTriangle,
  Shield,
  Recycle,
  Battery,
  Wifi,
  Satellite
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useUserPreferences } from '@/hooks/useUserPreferences';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CollectionStatus {
  neighborhood_id: string;
  neighborhood_name: string;
  neighborhood_slug: string;
  route_name: string | null;
  collection_status: string;
  started_at: string | null;
  completed_at: string | null;
  truck_latitude: number | null;
  truck_longitude: number | null;
  last_gps_update: string | null;
  distance_to_truck?: number;
  estimated_arrival?: string;
}

interface TruckPosition {
  latitude: number;
  longitude: number;
  last_update: string;
}

export default function HomeScreen() {
  const router = useRouter();
  const [collectionStatus, setCollectionStatus] = useState<CollectionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [truckPosition, setTruckPosition] = useState<TruckPosition | null>(null);
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [slideAnim] = useState(new Animated.Value(50));
  const [lastUpdate, setLastUpdate] = useState<string>('');
  
  const { preferences, refreshPreferences } = useUserPreferences();

  // 🆕 EFFECT PRINCIPAL - AGORA REAGE A MUDANÇAS AUTOMÁTICAS
  useEffect(() => {
    console.log('🏠 Index - Preferences atualizadas:', preferences?.neighborhood_id);
    
    if (preferences?.neighborhood_id) {
      loadInitialData();
      
      // Real-time subscription para atualizações
      const channel = supabase
        .channel(`collection-${preferences.neighborhood_id}`)
        .on(
          'postgres_changes',
          { 
            event: '*', 
            schema: 'public', 
            table: 'collection_sessions'
          },
          () => {
            console.log('🏠 Index - Atualização da sessão de coleta recebida');
            loadCollectionStatus();
          }
        )
        .on(
          'postgres_changes',
          { 
            event: '*', 
            schema: 'public', 
            table: 'neighborhoods'
          },
          () => {
            console.log('🏠 Index - Atualização do bairro recebida');
            loadCollectionStatus();
          }
        )
        .on(
          'postgres_changes',
          { 
            event: '*', 
            schema: 'public', 
            table: 'truck_locations'
          },
          () => {
            console.log('🏠 Index - Atualização da posição do caminhão recebida');
            loadTruckPosition();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } else {
      setLoading(false);
      setCollectionStatus(null);
    }
  }, [preferences?.neighborhood_id]); // 🆕 AGORA REAGE AUTOMATICAMENTE!

  useEffect(() => {
    // Animação de entrada
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      })
    ]).start();
  }, []);

  // 🆕 EFFECT PARA ATUALIZAR TIMESTAMP
  useEffect(() => {
    const now = new Date();
    setLastUpdate(now.toLocaleTimeString('pt-BR'));
  }, [preferences, collectionStatus, truckPosition]);

  const loadInitialData = async () => {
    if (!preferences?.neighborhood_id) return;
    
    setLoading(true);
    try {
      await Promise.all([
        loadCollectionStatus(),
        loadTruckPosition(),
        requestUserLocation()
      ]);
    } catch (error) {
      console.error('🏠 Index - Erro ao carregar dados iniciais:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCollectionStatus = async () => {
    if (!preferences?.neighborhood_id) {
      console.log('🏠 Index - Nenhum bairro selecionado para carregar status');
      return;
    }

    try {
      console.log('🏠 Index - Carregando status da coleta para bairro:', preferences.neighborhood_id);
      
      const { data, error } = await supabase
        .from('route_neighborhoods')
        .select(`
          neighborhood_id,
          order_sequence,
          estimated_arrival,
          neighborhoods (
            id,
            name,
            slug,
            status
          ),
          routes (
            id,
            name,
            description,
            driver_id,
            collection_sessions (
              id,
              status,
              started_at,
              completed_at,
              paused_at,
              session_date
            )
          )
        `)
        .eq('neighborhood_id', preferences.neighborhood_id)
        .eq('routes.collection_sessions.session_date', new Date().toISOString().split('T')[0])
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          console.log('🏠 Index - Nenhuma coleta encontrada para hoje');
          const neighborhoodData = await supabase
            .from('neighborhoods')
            .select('id, name, slug')
            .eq('id', preferences.neighborhood_id)
            .single();

          if (neighborhoodData.data) {
            setCollectionStatus({
              neighborhood_id: neighborhoodData.data.id,
              neighborhood_name: neighborhoodData.data.name,
              neighborhood_slug: neighborhoodData.data.slug,
              route_name: null,
              collection_status: 'no_collection',
              started_at: null,
              completed_at: null,
              truck_latitude: null,
              truck_longitude: null,
              last_gps_update: null
            });
          }
        } else {
          throw error;
        }
      } else if (data) {
        console.log('🏠 Index - Dados da coleta carregados:', data);
        
        const session = data.routes?.collection_sessions?.[0];
        
        setCollectionStatus({
          neighborhood_id: data.neighborhood_id,
          neighborhood_name: data.neighborhoods?.name || 'Bairro não encontrado',
          neighborhood_slug: data.neighborhoods?.slug || '',
          route_name: data.routes?.name || null,
          collection_status: session?.status || 'no_collection',
          started_at: session?.started_at || null,
          completed_at: session?.completed_at || null,
          truck_latitude: null,
          truck_longitude: null,
          last_gps_update: null
        });
      }
    } catch (error) {
      console.error('🏠 Index - Erro ao carregar status da coleta:', error);
      try {
        const neighborhoodData = await supabase
          .from('neighborhoods')
          .select('id, name, slug')
          .eq('id', preferences.neighborhood_id)
          .single();

        if (neighborhoodData.data) {
          setCollectionStatus({
            neighborhood_id: neighborhoodData.data.id,
            neighborhood_name: neighborhoodData.data.name,
            neighborhood_slug: neighborhoodData.data.slug,
            route_name: null,
            collection_status: 'no_collection',
            started_at: null,
            completed_at: null,
            truck_latitude: null,
            truck_longitude: null,
            last_gps_update: null
          });
        }
      } catch (fallbackError) {
        console.error('🏠 Index - Erro no fallback:', fallbackError);
      }
    }
  };

  const loadTruckPosition = async () => {
    if (!preferences?.neighborhood_id) {
      console.log('🏠 Index - Nenhum bairro selecionado para carregar posição do caminhão');
      return;
    }

    try {
      console.log('🏠 Index - Carregando posição do caminhão para bairro:', preferences.neighborhood_id);
      
      const { data: routeData, error: routeError } = await supabase
        .from('route_neighborhoods')
        .select(`
          route_id,
          routes (
            id,
            driver_id,
            collection_sessions (
              id,
              driver_id,
              status
            )
          )
        `)
        .eq('neighborhood_id', preferences.neighborhood_id)
        .eq('routes.collection_sessions.session_date', new Date().toISOString().split('T')[0])
        .in('routes.collection_sessions.status', ['active', 'paused'])
        .single();

      let driverId = null;

      if (routeData?.routes?.collection_sessions?.[0]?.driver_id) {
        driverId = routeData.routes.collection_sessions[0].driver_id;
      }

      let query = supabase
        .from('truck_locations')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(1);

      if (driverId) {
        query = query.eq('driver_id', driverId);
      }

      const { data, error } = await query;

      if (error) {
        if (error.code === 'PGRST116') {
          console.log('🏠 Index - Nenhuma posição de caminhão encontrada');
          setTruckPosition(null);
        } else {
          console.log('🏠 Index - Erro ao carregar posição do caminhão:', error);
        }
      } else if (data && data.length > 0) {
        console.log('🏠 Index - Posição do caminhão carregada:', data[0]);
        setTruckPosition({
          latitude: data[0].latitude,
          longitude: data[0].longitude,
          last_update: data[0].timestamp
        });
      } else {
        setTruckPosition(null);
      }
    } catch (error) {
      console.error('🏠 Index - Erro ao carregar posição do caminhão:', error);
    }
  };

  const requestUserLocation = () => {
    console.log('🏠 Index - Solicitando localização do usuário');
    const mockUserLocation = {
      latitude: -22.2525,
      longitude: -45.7036
    };
    setUserLocation(mockUserLocation);
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c;
    return Math.round(distance * 100) / 100;
  };

  const getDistanceToTruck = (): string => {
    if (!truckPosition || !userLocation) return '--';
    
    const distance = calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      truckPosition.latitude,
      truckPosition.longitude
    );
    
    return `${distance} km`;
  };

  const getEstimatedArrival = (): string => {
    if (!truckPosition || !userLocation) return '--';
    
    const distance = calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      truckPosition.latitude,
      truckPosition.longitude
    );
    
    const estimatedMinutes = Math.round((distance / 20) * 60);
    
    if (estimatedMinutes < 5) return 'Chegando agora';
    if (estimatedMinutes < 30) return `~${estimatedMinutes} min`;
    
    const hours = Math.floor(estimatedMinutes / 60);
    const minutes = estimatedMinutes % 60;
    return `~${hours}h${minutes > 0 ? `${minutes}min` : ''}`;
  };

  const onRefresh = async () => {
    console.log('🏠 Index - Iniciando refresh manual...');
    setRefreshing(true);
    try {
      await Promise.all([
        refreshPreferences(), // 🆕 ATUALIZA AS PREFERENCES TAMBÉM
        loadCollectionStatus(), 
        loadTruckPosition()
      ]);
      console.log('🏠 Index - Refresh manual concluído');
    } catch (error) {
      console.error('🏠 Index - Erro durante refresh:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active':
        return 'Coleta em Andamento';
      case 'paused':
        return 'Coleta Pausada';
      case 'completed':
        return 'Coleta Concluída';
      case 'pending':
        return 'Coleta Agendada';
      case 'in_progress':
        return 'Caminhão no Bairro';
      default:
        return 'Sem Coleta Hoje';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'in_progress':
        return '#10b981';
      case 'paused':
        return '#f59e0b';
      case 'completed':
        return '#6b7280';
      case 'pending':
        return '#3b82f6';
      default:
        return '#9ca3af';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
      case 'in_progress':
        return <Truck size={24} color="#10b981" />;
      case 'paused':
        return <Clock size={24} color="#f59e0b" />;
      case 'completed':
        return <Bell size={24} color="#6b7280" />;
      case 'pending':
        return <Clock size={24} color="#3b82f6" />;
      default:
        return <Info size={24} color="#9ca3af" />;
    }
  };

  const formatTime = (dateString: string | null) => {
    if (!dateString) return '--:--';
    return new Date(dateString).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getLastUpdateTime = (): string => {
    if (!truckPosition?.last_update) return 'Atualizando...';
    
    const lastUpdate = new Date(truckPosition.last_update);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - lastUpdate.getTime()) / (1000 * 60));
    
    if (diffMinutes < 1) return 'Agora mesmo';
    if (diffMinutes === 1) return '1 min atrás';
    if (diffMinutes < 60) return `${diffMinutes} min atrás`;
    
    const diffHours = Math.floor(diffMinutes / 60);
    return `${diffHours} h atrás`;
  };

  const handleOpenMap = () => {
    router.push('/mapa');
  };

  // 🆕 FUNÇÃO MELHORADA PARA OBTER NOME DO BAIRRO
  const getCurrentNeighborhoodName = (): string => {
    if (collectionStatus?.neighborhood_name) {
      return collectionStatus.neighborhood_name;
    }
    
    if (preferences?.neighborhood_id) {
      return `Bairro ID: ${preferences.neighborhood_id}`;
    }
    
    return 'Nenhum bairro selecionado';
  };

  // 🆕 FUNÇÃO PARA OBTER STATUS DE SINCRONIZAÇÃO
  const getSyncStatus = (): string => {
    return lastUpdate ? `Sincronizado: ${lastUpdate}` : 'Sincronizando...';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <Truck size={48} color="#3b82f6" />
          <Text style={styles.loadingText}>Carregando informações da coleta...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!preferences?.neighborhood_id) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />

        <ScrollView 
          style={styles.scrollView}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              colors={['#3b82f6']}
              tintColor="#3b82f6"
            />
          }
        >
          <Animated.View 
            style={[
              styles.section,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <View style={styles.selectNeighborhoodCard}>
              <MapPin size={64} color="#3b82f6" />
              <Text style={styles.selectTitle}>Selecione seu Bairro</Text>
              <Text style={styles.selectText}>
                Vá para a aba "Mapa" e escolha seu bairro para acompanhar a coleta de lixo em tempo real.
              </Text>
              <View style={styles.instructionsList}>
                <View style={styles.instructionItem}>
                  <Navigation size={20} color="#10b981" />
                  <Text style={styles.instructionText}>Visualize todos os bairros no mapa</Text>
                </View>
                <View style={styles.instructionItem}>
                  <Truck size={20} color="#3b82f6" />
                  <Text style={styles.instructionText}>Acompanhe o caminhão em tempo real</Text>
                </View>
                <View style={styles.instructionItem}>
                  <Bell size={20} color="#f59e0b" />
                  <Text style={styles.instructionText}>Receba notificações automáticas</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.mapButton} onPress={handleOpenMap}>
                <Text style={styles.mapButtonText}>Abrir Mapa</Text>
                <Navigation size={20} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      <ScrollView 
        style={styles.scrollView}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            colors={['#3b82f6']}
            tintColor="#3b82f6"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* 🆕 HEADER COM STATUS DE SINCRONIZAÇÃO */}
        <View style={styles.syncStatus}>
          <Text style={styles.syncStatusText}>{getSyncStatus()}</Text>
        </View>

        {/* Bairro Selecionado - AGORA ATUALIZA AUTOMATICAMENTE */}
        <Animated.View 
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <View style={styles.selectedNeighborhoodCard}>
            <View style={styles.selectedNeighborhoodHeader}>
              <View style={styles.locationIconContainer}>
                <MapPin size={20} color="#ffffff" />
              </View>
              <View style={styles.locationInfo}>
                <Text style={styles.locationLabel}>Seu bairro</Text>
                <Text style={styles.selectedNeighborhoodName}>
                  {getCurrentNeighborhoodName()}
                </Text>
                <Text style={styles.syncInfo}>Atualizado automaticamente</Text>
              </View>
              <View style={styles.gpsStatus}>
                <Satellite size={14} color="#10b981" />
                <Text style={styles.gpsStatusText}>LIVE</Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Card de Distância do Caminhão */}
        {truckPosition && (
          <Animated.View 
            style={[
              styles.section,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <View style={styles.distanceCard}>
              <View style={styles.distanceHeader}>
                <View style={styles.distanceIconContainer}>
                  <Navigation size={24} color="#ffffff" />
                </View>
                <View style={styles.distanceInfo}>
                  <Text style={styles.distanceTitle}>Distância do Caminhão</Text>
                  <Text style={styles.distanceValue}>{getDistanceToTruck()}</Text>
                  <Text style={styles.estimatedArrival}>
                    Previsão de chegada: {getEstimatedArrival()}
                  </Text>
                </View>
              </View>
              <View style={styles.distanceFooter}>
                <Wifi size={14} color="#6b7280" />
                <Text style={styles.lastUpdate}>
                  Atualizado {getLastUpdateTime()}
                </Text>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Status da Coleta */}
        <Animated.View 
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <View style={[
            styles.statusCard,
            { borderLeftColor: getStatusColor(collectionStatus?.collection_status || 'no_collection') }
          ]}>
            <View style={styles.statusHeader}>
              <View style={styles.statusIconContainer}>
                {getStatusIcon(collectionStatus?.collection_status || 'no_collection')}
              </View>
              <View style={styles.statusInfo}>
                <Text style={styles.statusTitle}>
                  {getStatusText(collectionStatus?.collection_status || 'no_collection')}
                </Text>
                {collectionStatus?.route_name && (
                  <Text style={styles.routeName}>
                    Rota: {collectionStatus.route_name}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.statusTimeline}>
              {collectionStatus?.started_at && (
                <View style={styles.timelineItem}>
                  <View style={styles.timelineDot} />
                  <Text style={styles.timelineText}>
                    Iniciada às {formatTime(collectionStatus.started_at)}
                  </Text>
                </View>
              )}

              {collectionStatus?.completed_at && (
                <View style={styles.timelineItem}>
                  <View style={[styles.timelineDot, styles.completedDot]} />
                  <Text style={styles.timelineText}>
                    Concluída às {formatTime(collectionStatus.completed_at)}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </Animated.View>

        {/* Card de Alerta */}
        <Animated.View 
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <View style={styles.alertCard}>
            <View style={styles.alertHeader}>
              <AlertTriangle size={20} color="#dc2626" />
              <Text style={styles.alertTitle}>Atenção Importante!</Text>
            </View>
            <Text style={styles.alertText}>
              🚨 <Text style={styles.alertHighlight}>CUIDADO COM VIDRO NO LIXO</Text> 🚨{'\n'}
              • Embrulhe cacos de vidro em jornal{'\n'}
              • Identifique a embalagem{'\n'}
              • Use caixas de papelão{'\n'}
              • Não misture com recicláveis{'\n'}
              • Proteja nossos coletores!
            </Text>
            <View style={styles.alertFooter}>
              <Shield size={16} color="#dc2626" />
              <Text style={styles.alertFooterText}>Segurança em primeiro lugar</Text>
            </View>
          </View>
        </Animated.View>

        {/* Informações de Coleta */}
        <Animated.View 
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <View style={[styles.infoIconContainer, { backgroundColor: '#fef3c7' }]}>
                <Clock size={20} color="#d97706" />
              </View>
              <Text style={styles.infoItemTitle}>Horário</Text>
              <Text style={styles.infoItemText}>Até 07:00h</Text>
            </View>

            <View style={styles.infoItem}>
              <View style={[styles.infoIconContainer, { backgroundColor: '#dbeafe' }]}>
                <Recycle size={20} color="#3b82f6" />
              </View>
              <Text style={styles.infoItemTitle}>Separação</Text>
              <Text style={styles.infoItemText}>Comum ≠ Reciclável</Text>
            </View>

            <View style={styles.infoItem}>
              <View style={[styles.infoIconContainer, { backgroundColor: '#f3e8ff' }]}>
                <Battery size={20} color="#8b5cf6" />
              </View>
              <Text style={styles.infoItemTitle}>Emergência</Text>
              <Text style={styles.infoItemText}>Ligue 156</Text>
            </View>
          </View>
        </Animated.View>

        {/* Dica Interativa */}
        <Animated.View 
          style={[
            styles.section,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <View style={styles.tipCard}>
            <View style={styles.tipHeader}>
              <Text style={styles.tipEmoji}>💡</Text>
              <Text style={styles.tipTitle}>Dica do Dia</Text>
            </View>
            <Text style={styles.tipText}>
              Use o mapa em tempo real para acompanhar exatamente onde está o caminhão e saber o melhor momento para colocar o lixo para coleta!
            </Text>
            <TouchableOpacity style={styles.tipButton} onPress={handleOpenMap}>
              <Text style={styles.tipButtonText}>Abrir Mapa</Text>
              <Navigation size={16} color="#3b82f6" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
  // 🆕 ESTILOS DE SINCRONIZAÇÃO
  syncStatus: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 5,
  },
  syncStatusText: {
    fontSize: 11,
    color: '#6b7280',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  syncInfo: {
    fontSize: 10,
    color: '#10b981',
    fontWeight: '500',
    marginTop: 2,
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  selectNeighborhoodCard: {
    backgroundColor: '#ffffff',
    padding: 32,
    borderRadius: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
    marginTop: 20,
  },
  selectTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  selectText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  instructionsList: {
    alignSelf: 'stretch',
    gap: 12,
    marginBottom: 24,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  instructionText: {
    fontSize: 14,
    color: '#4b5563',
    fontWeight: '500',
  },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#3b82f6',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 8,
  },
  mapButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  selectedNeighborhoodCard: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
    marginTop: 10,
  },
  selectedNeighborhoodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationIconContainer: {
    backgroundColor: '#3b82f6',
    padding: 12,
    borderRadius: 12,
  },
  locationInfo: {
    flex: 1,
    marginLeft: 12,
  },
  locationLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    marginBottom: 2,
  },
  selectedNeighborhoodName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  gpsStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  gpsStatusText: {
    fontSize: 10,
    color: '#0369a1',
    fontWeight: '600',
  },
  distanceCard: {
    backgroundColor: '#667eea',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  distanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  distanceIconContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 12,
    borderRadius: 12,
    marginRight: 16,
  },
  distanceInfo: {
    flex: 1,
  },
  distanceTitle: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.9,
    marginBottom: 4,
  },
  distanceValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  estimatedArrival: {
    fontSize: 12,
    color: '#ffffff',
    opacity: 0.8,
  },
  distanceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lastUpdate: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  statusCard: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
    borderLeftWidth: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusIconContainer: {
    marginRight: 12,
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  routeName: {
    fontSize: 14,
    color: '#6b7280',
  },
  statusTimeline: {
    gap: 12,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  completedDot: {
    backgroundColor: '#6b7280',
  },
  timelineText: {
    fontSize: 14,
    color: '#4b5563',
  },
  alertCard: {
    backgroundColor: '#fef2f2',
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fecaca',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#dc2626',
  },
  alertText: {
    fontSize: 14,
    color: '#7f1d1d',
    lineHeight: 20,
    marginBottom: 12,
  },
  alertHighlight: {
    fontWeight: 'bold',
    fontSize: 15,
  },
  alertFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#fecaca',
  },
  alertFooterText: {
    fontSize: 12,
    color: '#dc2626',
    fontWeight: '500',
  },
  infoGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  infoItem: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  infoIconContainer: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  infoItemTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
    textAlign: 'center',
  },
  infoItemText: {
    fontSize: 11,
    color: '#6b7280',
    textAlign: 'center',
  },
  tipCard: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  tipEmoji: {
    fontSize: 20,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  tipText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 16,
  },
  tipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  tipButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
});