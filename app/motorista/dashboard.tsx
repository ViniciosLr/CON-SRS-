import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Truck,
  MapPin,
  Clock,
  Play,
  Pause,
  Square,
  Route,
  Plus,
  History,
  ArrowLeft
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { usePolygonDetection } from '@/hooks/usePolygonDetection';

// --- Interfaces de Tipagem ---
interface ActiveSession {
  id: string;
  route_id: string;
  route_name: string;
  status: string;
  started_at: string;
  session_date: string;
  neighborhoods: string[];
}

interface RouteInfo {
  id: string;
  name: string;
  total_neighborhoods: number;
  estimated_duration: string;
}

// --- Componente Principal ---
export default function DriverDashboard() {
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [availableRoutes, setAvailableRoutes] = useState<RouteInfo[]>([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const router = useRouter();
  const { startLocationTracking, stopLocationTracking } = usePolygonDetection(true);

  useEffect(() => {
    loadDashboardData();
    
    // Real-time subscription para atualizações de sessão
    const channel = supabase
      .channel('driver-dashboard')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'collection_sessions' },
        () => {
          loadActiveSession();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadDashboardData = async () => {
    try {
      // Verificar usuário logado
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        router.replace('/configuracoes');
        return;
      }
      setUser(user);

      // Verificar se é motorista
      const { data: driverData, error: driverError } = await supabase
        .from('drivers')
        .select('*')
        .eq('id', user.id)
        .eq('is_active', true)
        .single();

      if (driverError || !driverData) {
        Alert.alert('Erro', 'Usuário não é um motorista ativo');
        router.replace('/configuracoes');
        return;
      }

      await Promise.all([
        loadActiveSession(),
        loadAvailableRoutes()
      ]);
    } catch (error) {
      console.error('Erro ao carregar dashboard:', error);
      Alert.alert('Erro', 'Erro ao carregar dados do painel');
    } finally {
      setLoading(false);
    }
  };

  // 🛠️ FUNÇÃO CORRIGIDA - SINTAXE LIMPA 🛠️
  const loadActiveSession = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // CORREÇÃO: Removidos os comentários da string de select, que causavam PGRST100
      const { data, error } = await supabase
        .from('collection_sessions')
        .select(`
          id,
          route_id,
          status,
          started_at,
          session_date,
          routes:route_id(
            name,
            route_neighborhoods(
              neighborhoods(
                name
              )
            )
          )
        `)
        .eq('driver_id', user.id)
        .eq('session_date', new Date().toISOString().split('T')[0])
        .in('status', ['active', 'paused'])
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        // Acessando os dados aninhados corretamente
        const neighborhoods = data.routes.route_neighborhoods?.map(
          (rn: any) => rn.neighborhoods.name
        ) || [];

        setActiveSession({
          id: data.id,
          route_id: data.route_id,
          route_name: data.routes.name, 
          status: data.status,
          started_at: data.started_at,
          session_date: data.session_date,
          neighborhoods
        });
      } else {
        setActiveSession(null);
      }
    } catch (error) {
      console.error('Erro ao carregar sessão ativa:', error);
    }
  };
  // ------------------------------------------

  const loadAvailableRoutes = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('routes_with_neighborhoods')
        .select('id, name, total_neighborhoods, estimated_duration')
        .eq('driver_id', user.id)
        .eq('is_active', true);

      if (error) throw error;
      setAvailableRoutes(data || []);
    } catch (error) {
      console.error('Erro ao carregar rotas:', error);
    }
  };

  const handleStartRoute = (routeId: string) => {
    Alert.alert(
      'Iniciar Coleta',
      'Tem certeza que deseja iniciar a coleta? Isso ativará o GPS e enviará notificações aos moradores.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Iniciar', 
          onPress: () => startRoute(routeId)
        }
      ]
    );
  };

  const startRoute = async (routeId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('collection_sessions')
        .insert({
          route_id: routeId,
          driver_id: user.id,
          started_at: new Date().toISOString(),
          status: 'active'
        })
        .select()
        .single();

      if (error) throw error;

      Alert.alert('Sucesso', 'Coleta iniciada! GPS ativado.');
      startLocationTracking();
      router.push(`/motorista/sessao/${data.id}`);
    } catch (error) {
      console.error('Erro ao iniciar rota:', error);
      Alert.alert('Erro', 'Não foi possível iniciar a coleta');
    }
  };

  const handlePauseResume = async () => {
    if (!activeSession) return;

    try {
      const newStatus = activeSession.status === 'active' ? 'paused' : 'active';
      const updateData: any = { status: newStatus };
      
      if (newStatus === 'paused') {
        updateData.paused_at = new Date().toISOString();
      } else {
        updateData.resumed_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('collection_sessions')
        .update(updateData)
        .eq('id', activeSession.id);

      if (error) throw error;

      const action = newStatus === 'paused' ? 'pausada' : 'retomada';
      Alert.alert('Sucesso', `Coleta ${action}!`);
      
      await loadActiveSession();
    } catch (error) {
      console.error('Erro ao pausar/retomar:', error);
      Alert.alert('Erro', 'Não foi possível atualizar o status');
    }
  };

  const handleFinishRoute = () => {
    Alert.alert(
      'Finalizar Coleta',
      'Tem certeza que deseja finalizar a coleta? Esta ação não pode ser desfeita.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Finalizar', 
          style: 'destructive',
          onPress: finishRoute
        }
      ]
    );
  };

  const finishRoute = async () => {
    if (!activeSession) return;

    try {
      const { error } = await supabase
        .from('collection_sessions')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString()
        })
        .eq('id', activeSession.id);

      if (error) throw error;

      Alert.alert('Sucesso', 'Coleta finalizada com sucesso!');
      stopLocationTracking();
      await loadActiveSession();
    } catch (error) {
      console.error('Erro ao finalizar rota:', error);
      Alert.alert('Erro', 'Não foi possível finalizar a coleta');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diff = Math.floor((now.getTime() - start.getTime()) / 1000 / 60);
    
    if (diff < 60) {
      return `${diff}min`;
    } else {
      const hours = Math.floor(diff / 60);
      const minutes = diff % 60;
      return `${hours}h${minutes > 0 ? ` ${minutes}min` : ''}`;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.title}>Painel do Motorista</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Sessão Ativa */}
        {activeSession ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🚛 Coleta em Andamento</Text>
            <View style={[
              styles.activeSessionCard,
              { borderColor: activeSession.status === 'active' ? '#10b981' : '#f59e0b' }
            ]}>
              <View style={styles.sessionHeader}>
                <Text style={styles.sessionRoute}>{activeSession.route_name}</Text>
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: activeSession.status === 'active' ? '#10b981' : '#f59e0b' }
                ]}>
                  <Text style={styles.statusBadgeText}>
                    {activeSession.status === 'active' ? 'Ativo' : 'Pausado'}
                  </Text>
                </View>
              </View>
              
              <View style={styles.sessionInfo}>
                <View style={styles.sessionDetail}>
                  <Clock size={16} color="#6b7280" />
                  <Text style={styles.sessionDetailText}>
                    {formatDuration(activeSession.started_at)}
                  </Text>
                </View>
                <View style={styles.sessionDetail}>
                  <MapPin size={16} color="#6b7280" />
                  <Text style={styles.sessionDetailText}>
                    {activeSession.neighborhoods.length} bairros
                  </Text>
                </View>
              </View>

              <View style={styles.sessionActions}>
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    { backgroundColor: activeSession.status === 'active' ? '#f59e0b' : '#10b981' }
                  ]}
                  onPress={handlePauseResume}
                >
                  {activeSession.status === 'active' ? (
                    <Pause size={20} color="#ffffff" />
                  ) : (
                    <Play size={20} color="#ffffff" />
                  )}
                  <Text style={styles.actionButtonText}>
                    {activeSession.status === 'active' ? 'Pausar' : 'Retomar'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: '#ef4444' }]}
                  onPress={handleFinishRoute}
                >
                  <Square size={20} color="#ffffff" />
                  <Text style={styles.actionButtonText}>Finalizar</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.detailsButton}
                onPress={() => router.push(`/motorista/sessao/${activeSession.id}`)}
              >
                <Text style={styles.detailsButtonText}>Ver Detalhes</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* Iniciar Nova Coleta */
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🚀 Iniciar Nova Coleta</Text>
            {availableRoutes.length === 0 ? (
              <View style={styles.emptyCard}>
                <Route size={48} color="#9ca3af" />
                <Text style={styles.emptyTitle}>Nenhuma rota disponível</Text>
                <Text style={styles.emptyText}>
                  Você precisa criar rotas antes de iniciar a coleta
                </Text>
                <TouchableOpacity
                  style={styles.createRouteButton}
                  onPress={() => router.push('/motorista/criar-rota')}
                >
                  <Plus size={20} color="#ffffff" />
                  <Text style={styles.createRouteButtonText}>Criar Rota</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.routesList}>
                {availableRoutes.map((route) => (
                  <View key={route.id} style={styles.routeCard}>
                    <Text style={styles.routeName}>{route.name}</Text>
                    <View style={styles.routeInfo}>
                      <Text style={styles.routeDetail}>
                        {route.total_neighborhoods} bairros
                      </Text>
                      <Text style={styles.routeDetail}>
                        ~{route.estimated_duration}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.startButton}
                      onPress={() => handleStartRoute(route.id)}
                    >
                      <Play size={16} color="#ffffff" />
                      <Text style={styles.startButtonText}>Iniciar Coleta</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Menu de Ações */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚙️ Gerenciar</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/motorista/rotas')}
            >
              <Route size={32} color="#3b82f6" />
              <Text style={styles.actionCardTitle}>Minhas Rotas</Text>
              <Text style={styles.actionCardText}>
                Visualizar e editar rotas
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/motorista/criar-rota')}
            >
              <Plus size={32} color="#10b981" />
              <Text style={styles.actionCardTitle}>Nova Rota</Text>
              <Text style={styles.actionCardText}>
                Criar uma nova rota
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => router.push('/motorista/historico')}
            >
              <History size={32} color="#6b7280" />
              <Text style={styles.actionCardTitle}>Histórico</Text>
              <Text style={styles.actionCardText}>
                Ver coletas realizadas
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// --- Estilos ---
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
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  activeSessionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sessionRoute: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '500',
  },
  sessionInfo: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 20,
  },
  sessionDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionDetailText: {
    fontSize: 14,
    color: '#4b5563',
  },
  sessionActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  detailsButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailsButtonText: {
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  createRouteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3b82f6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createRouteButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  routesList: {
    gap: 12,
  },
  routeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  routeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  routeInfo: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  routeDetail: {
    fontSize: 14,
    color: '#6b7280',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10b981',
    paddingVertical: 10,
    borderRadius: 8,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    width: '47%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  actionCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 12,
    marginBottom: 4,
  },
  actionCardText: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 16,
  },
});