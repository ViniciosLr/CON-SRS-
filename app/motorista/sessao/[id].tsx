import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Alert, 
  ActivityIndicator,
  Animated
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { 
  MapPin, 
  Navigation, 
  Clock, 
  CheckCircle2, 
  Play, 
  Pause, 
  Square, 
  Satellite,
  ArrowLeft,
  Truck,
  Users
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { usePolygonDetection } from '@/hooks/usePolygonDetection';

// Interfaces
interface SessionDetails {
  id: string;
  status: 'pending' | 'active' | 'paused' | 'completed' | 'cancelled';
  route_id: string;
  routes: {
    name: string;
    description: string;
  };
  driver_id: string;
}

interface RouteStop {
  id: string;
  neighborhood_id: string;
  order_sequence: number;
  estimated_arrival: string | null;
  neighborhoods: {
    id: string;
    name: string;
    status: 'pending' | 'in_progress' | 'completed';
  };
}

export default function DriverSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [session, setSession] = useState<SessionDetails | null>(null);
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [locationUpdates, setLocationUpdates] = useState(0);

  // Hook de detecção para motorista
  const { 
    startLocationTracking, 
    stopLocationTracking,
    currentLocation 
  } = usePolygonDetection(true);

  useEffect(() => {
    if (id) loadSessionData();
  }, [id]);

  // Effect para controlar o GPS baseado no status da sessão
  useEffect(() => {
    if (session?.status === 'active') {
      console.log('🚛 Sessão ativa - Iniciando GPS para usuários verem');
      startLocationTracking();
    } else if (session?.status === 'completed' || session?.status === 'cancelled' || session?.status === 'paused') {
      console.log('🛑 Sessão não ativa - Parando GPS');
      stopLocationTracking();
    }

    return () => {
      stopLocationTracking();
    };
  }, [session?.status]);

  // Effect para monitorar atualizações de localização
  useEffect(() => {
    if (currentLocation && session?.status === 'active') {
      setLocationUpdates(prev => prev + 1);
      console.log('📍 Localização atualizada:', {
        lat: currentLocation.coords.latitude,
        lng: currentLocation.coords.longitude,
        speed: currentLocation.coords.speed
      });
    }
  }, [currentLocation]);

  const loadSessionData = async () => {
    try {
      setLoading(true);

      const { data: sessionData, error: sessionError } = await supabase
        .from('collection_sessions')
        .select(`
          id,
          status,
          route_id,
          driver_id,
          routes (
            name,
            description
          )
        `)
        .eq('id', id)
        .single();

      if (sessionError) throw sessionError;
      if (!sessionData) throw new Error('Sessão não encontrada');

      setSession(sessionData as SessionDetails);

      const { data: stopsData, error: stopsError } = await supabase
        .from('route_neighborhoods')
        .select(`
          id,
          neighborhood_id,
          order_sequence,
          estimated_arrival,
          neighborhoods (
            id,
            name,
            status
          )
        `)
        .eq('route_id', sessionData.route_id)
        .order('order_sequence', { ascending: true });

      if (stopsError) throw stopsError;

      setStops(stopsData as RouteStop[] || []);

    } catch (error) {
      console.error('Erro ao carregar sessão:', error);
      Alert.alert('Erro', 'Falha ao carregar detalhes da rota.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartRoute = async () => {
    if (!session || session.status !== 'pending') return;
    try {
      setActionLoading(true);

      // 1. Atualizar status da sessão
      await supabase
        .from('collection_sessions')
        .update({ 
          status: 'active', 
          started_at: new Date().toISOString() 
        })
        .eq('id', session.id);

      // 2. Atualizar primeiro bairro para "in_progress"
      if (stops.length > 0) {
        const firstStop = stops[0];
        await supabase
          .from('neighborhoods')
          .update({ status: 'in_progress' })
          .eq('id', firstStop.neighborhoods.id);
      }

      // 3. INICIAR RASTREAMENTO GPS
      await startLocationTracking();

      Alert.alert(
        'Rota Iniciada! 🚛', 
        'Sua localização agora está visível para os usuários em tempo real.'
      );
      loadSessionData();
      
    } catch (error) {
      console.error('Erro ao iniciar:', error);
      Alert.alert('Erro', 'Não foi possível iniciar a rota.');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePauseRoute = async () => {
    if (!session || session.status !== 'active') return;
    try {
      setActionLoading(true);
      
      await stopLocationTracking();
      
      await supabase
        .from('collection_sessions')
        .update({ 
          status: 'paused', 
          paused_at: new Date().toISOString() 
        })
        .eq('id', session.id);
        
      Alert.alert('Rota Pausada', 'Sua localização não está mais visível para os usuários.');
      loadSessionData();
    } catch (error) {
      console.error('Erro ao pausar:', error);
      Alert.alert('Erro', 'Não foi possível pausar a rota.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResumeRoute = async () => {
    if (!session || session.status !== 'paused') return;
    try {
      setActionLoading(true);
      
      await startLocationTracking();
      
      await supabase
        .from('collection_sessions')
        .update({ 
          status: 'active', 
          resumed_at: new Date().toISOString() 
        })
        .eq('id', session.id);
        
      Alert.alert('Rota Retomada', 'Sua localização está visível novamente!');
      loadSessionData();
    } catch (error) {
      console.error('Erro ao retomar:', error);
      Alert.alert('Erro', 'Não foi possível retomar a rota.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleFinishRoute = async () => {
    if (!session || session.status === 'completed') return;

    Alert.alert(
      'Finalizar Rota',
      'Tem certeza que deseja finalizar esta coleta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Finalizar', 
          style: 'destructive', 
          onPress: async () => {
            try {
              setActionLoading(true);
              
              await stopLocationTracking();

              await supabase
                .from('collection_sessions')
                .update({ 
                  status: 'completed', 
                  completed_at: new Date().toISOString() 
                })
                .eq('id', session.id);

              const pendingNeighborhoodIds = stops
                .filter(stop => stop.neighborhoods.status !== 'completed')
                .map(stop => stop.neighborhoods.id);

              if (pendingNeighborhoodIds.length > 0) {
                await supabase
                  .from('neighborhoods')
                  .update({ status: 'completed' })
                  .in('id', pendingNeighborhoodIds);
              }

              Alert.alert('Rota Concluída! ✅', 'Coleta finalizada com sucesso.');
              router.replace('/motorista/rotas'); 
            } catch (error) {
              console.error('Erro ao finalizar:', error);
              Alert.alert('Erro', 'Não foi possível finalizar a rota.');
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const renderGPSStatus = () => {
    if (session?.status !== 'active' || !currentLocation) return null;

    return (
      <View style={styles.gpsCard}>
        <View style={styles.gpsHeader}>
          <View style={styles.gpsTitleRow}>
            <Satellite size={22} color="#3b82f6" />
            <Text style={styles.gpsTitle}>Localização Ativa</Text>
            <View style={styles.liveBadge}>
              <View style={styles.livePulse} />
              <Text style={styles.liveText}>AO VIVO</Text>
            </View>
          </View>
          <Text style={styles.gpsSubtitle}>
            Usuários acompanhando em tempo real • {locationUpdates} atualizações
          </Text>
        </View>
        
        <View style={styles.locationInfo}>
          <View style={styles.coordRow}>
            <Text style={styles.coordLabel}>Lat:</Text>
            <Text style={styles.coordValue}>{currentLocation.coords.latitude.toFixed(6)}</Text>
          </View>
          <View style={styles.coordRow}>
            <Text style={styles.coordLabel}>Lng:</Text>
            <Text style={styles.coordValue}>{currentLocation.coords.longitude.toFixed(6)}</Text>
          </View>
          {currentLocation.coords.speed && (
            <View style={styles.speedRow}>
              <Navigation size={14} color="#6b7280" />
              <Text style={styles.speedText}>
                {currentLocation.coords.speed > 0 ? 
                 `${(currentLocation.coords.speed * 3.6).toFixed(1)} km/h` : 
                 'Parado'}
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const getStatusConfig = (status: string) => {
    const configs = {
      pending: { color: '#6b7280', bg: '#f3f4f6', label: 'AGUARDANDO' },
      active: { color: '#059669', bg: '#d1fae5', label: 'EM ANDAMENTO' },
      paused: { color: '#d97706', bg: '#fef3c7', label: 'PAUSADA' },
      completed: { color: '#dc2626', bg: '#fee2e2', label: 'FINALIZADA' }
    };
    return configs[status as keyof typeof configs] || configs.pending;
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Carregando rota...</Text>
        </View>
      </View>
    );
  }

  const statusConfig = session ? getStatusConfig(session.status) : getStatusConfig('pending');

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header Modernizado */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <TouchableOpacity 
            onPress={() => router.back()} 
            style={styles.backButton}
          >
            <ArrowLeft size={24} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Controle de Rota</Text>
            <Text style={styles.headerSubtitle}>Motorista</Text>
          </View>
          
          <View style={styles.headerIcon}>
            <Truck size={24} color="#fff" />
          </View>
        </View>

        {session && (
          <View style={styles.routeCard}>
            <View style={styles.routeHeader}>
              <Text style={styles.routeName}>{session.routes?.name}</Text>
              <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
                <Text style={[styles.statusText, { color: statusConfig.color }]}>
                  {statusConfig.label}
                </Text>
              </View>
            </View>
            {session.routes?.description && (
              <Text style={styles.routeDescription}>{session.routes.description}</Text>
            )}
          </View>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Cards de Ação */}
        <View style={styles.actionSection}>
          {session?.status === 'pending' && (
            <TouchableOpacity 
              style={[styles.actionButton, styles.startButton]} 
              onPress={handleStartRoute}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Play size={24} color="#fff" />
                  <Text style={styles.actionButtonText}>INICIAR COLETA</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {session?.status === 'paused' && (
            <TouchableOpacity 
              style={[styles.actionButton, styles.resumeButton]} 
              onPress={handleResumeRoute}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Play size={24} color="#fff" />
                  <Text style={styles.actionButtonText}>RETOMAR COLETA</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {session?.status === 'active' && (
            <View style={styles.activeControls}>
              <TouchableOpacity 
                style={[styles.controlButton, styles.pauseButton]}
                onPress={handlePauseRoute} 
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Pause size={20} color="#fff" />
                    <Text style={styles.controlText}>Pausar</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.controlButton, styles.finishButton]}
                onPress={handleFinishRoute} 
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <CheckCircle2 size={20} color="#fff" />
                    <Text style={styles.controlText}>Finalizar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {session?.status === 'completed' && (
            <View style={[styles.actionButton, styles.completedButton]}>
              <CheckCircle2 size={24} color="#fff" />
              <Text style={styles.actionButtonText}>COLETA CONCLUÍDA</Text>
            </View>
          )}
        </View>

        {/* Status do GPS */}
        {renderGPSStatus()}

        {/* Progresso da Rota */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Users size={20} color="#374151" />
            <Text style={styles.sectionTitle}>Bairros da Rota</Text>
            <Text style={styles.stopsCount}>{stops.length} bairros</Text>
          </View>
          
          <View style={styles.stopsList}>
            {stops.map((stop, index) => {
              const isLast = index === stops.length - 1;
              const status = stop.neighborhoods.status;

              return (
                <View key={stop.id} style={styles.stopCard}>
                  <View style={styles.stopLeft}>
                    <View style={[
                      styles.stopIndicator,
                      status === 'completed' && styles.stopIndicatorCompleted,
                      status === 'in_progress' && styles.stopIndicatorActive
                    ]}>
                      {status === 'completed' && <CheckCircle2 size={16} color="#fff" />}
                      {status === 'in_progress' && (
                        <View style={styles.pulseContainer}>
                          <View style={styles.pulse} />
                          <Navigation size={12} color="#fff" />
                        </View>
                      )}
                      {status === 'pending' && <Text style={styles.stopNumber}>{index + 1}</Text>}
                    </View>
                    {!isLast && <View style={[
                      styles.connectorLine,
                      status === 'completed' ? styles.connectorCompleted : 
                      status === 'in_progress' ? styles.connectorActive : 
                      styles.connectorPending
                    ]} />}
                  </View>

                  <View style={styles.stopContent}>
                    <Text style={[
                      styles.stopName,
                      status === 'in_progress' && styles.stopNameActive,
                      status === 'completed' && styles.stopNameCompleted
                    ]}>
                      {stop.neighborhoods.name}
                    </Text>

                    <View style={styles.stopMeta}>
                      {status === 'in_progress' && (
                        <View style={styles.statusTag}>
                          <Text style={styles.statusTagText}>Coletando agora</Text>
                        </View>
                      )}
                      {status === 'pending' && stop.estimated_arrival && (
                        <View style={styles.timeInfo}>
                          <Clock size={14} color="#94a3b8" />
                          <Text style={styles.timeText}>Previsto: {stop.estimated_arrival.substring(0,5)}</Text>
                        </View>
                      )}
                      {status === 'completed' && (
                        <View style={styles.statusTagCompleted}>
                          <Text style={styles.statusTagTextCompleted}>Concluído</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingCenter: {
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
  header: {
    backgroundColor: '#1e40af',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  headerIcon: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  routeCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 16,
    borderRadius: 16,
    backdropFilter: 'blur(10px)',
  },
  routeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  routeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  routeDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 20,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  actionSection: {
    marginBottom: 24,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  startButton: {
    backgroundColor: '#059669',
  },
  resumeButton: {
    backgroundColor: '#d97706',
  },
  completedButton: {
    backgroundColor: '#dc2626',
    opacity: 0.8,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  activeControls: {
    flexDirection: 'row',
    gap: 12,
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  pauseButton: {
    backgroundColor: '#d97706',
  },
  finishButton: {
    backgroundColor: '#dc2626',
  },
  controlText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  gpsCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: '#3b82f6',
  },
  gpsHeader: {
    marginBottom: 16,
  },
  gpsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  gpsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    flex: 1,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  livePulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16a34a',
  },
  liveText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#16a34a',
  },
  gpsSubtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  locationInfo: {
    gap: 8,
  },
  coordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  coordLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
    width: 40,
  },
  coordValue: {
    fontSize: 14,
    color: '#1e293b',
    fontFamily: 'monospace',
    flex: 1,
  },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  speedText: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    flex: 1,
  },
  stopsCount: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  stopsList: {
    gap: 4,
  },
  stopCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 12,
  },
  stopLeft: {
    alignItems: 'center',
    width: 32,
  },
  stopIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stopIndicatorCompleted: {
    backgroundColor: '#059669',
  },
  stopIndicatorActive: {
    backgroundColor: '#3b82f6',
  },
  pulseContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3b82f6',
    opacity: 0.6,
  },
  stopNumber: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748b',
  },
  connectorLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
    marginBottom: -4,
  },
  connectorPending: {
    backgroundColor: '#e2e8f0',
  },
  connectorActive: {
    backgroundColor: '#3b82f6',
  },
  connectorCompleted: {
    backgroundColor: '#059669',
  },
  stopContent: {
    flex: 1,
    paddingTop: 4,
  },
  stopName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  stopNameActive: {
    color: '#1e40af',
  },
  stopNameCompleted: {
    color: '#059669',
    textDecorationLine: 'line-through',
  },
  stopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusTag: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusTagText: {
    fontSize: 12,
    color: '#1e40af',
    fontWeight: '500',
  },
  statusTagCompleted: {
    backgroundColor: '#d1fae5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusTagTextCompleted: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '500',
  },
  timeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 13,
    color: '#94a3b8',
  },
});