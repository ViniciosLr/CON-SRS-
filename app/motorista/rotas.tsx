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
import { Route, MapPin, Clock, CreditCard as Edit3, Trash2, Plus, ArrowLeft, ToggleLeft, ToggleRight } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

// Interfaces
interface RouteWithNeighborhoods {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  estimated_duration: string;
  start_time: string;
  total_neighborhoods: number;
  neighborhoods: Array<{
    id: string;
    name: string;
    order_sequence: number;
  }>;
}

export default function DriverRoutes() {
  const [routes, setRoutes] = useState<RouteWithNeighborhoods[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const router = useRouter();

  useEffect(() => {
    checkActiveSessionAndLoadRoutes();
  }, []);

  // FUNÇÃO AUXILIAR: CHECAR SESSÃO ATIVA
  const checkForActiveSession = async (driverId: string) => {
    const { data, error } = await supabase
      .from('collection_sessions')
      .select('id')
      .eq('driver_id', driverId)
      .in('status', ['active', 'paused'])
      .maybeSingle();

    if (error) throw error;
    return data;
  };
  
  // FUNÇÃO PRINCIPAL: CHECAGEM E CARREGAMENTO
  const checkActiveSessionAndLoadRoutes = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/configuracoes');
        return;
      }

      // 1. CHECAGEM DE SESSÃO ATIVA
      const activeSession = await checkForActiveSession(user.id);

      if (activeSession) {
        // 2. REDIRECIONAR PARA A SESSÃO ATIVA/PAUSADA
        Alert.alert(
          "Rota em Andamento", 
          "Você tem uma coleta em andamento ou pausada. Você será redirecionado para continuá-la.",
          [{ text: "OK" }]
        );
        router.replace(`/motorista/sessao/${activeSession.id}`);
        return;
      }

      // 3. SE NÃO HOUVER SESSÃO ATIVA, CARREGA AS ROTAS
      await loadRoutes(user.id); 

    } catch (error) {
      console.error('Erro no fluxo principal (checar/carregar):', error);
      Alert.alert('Erro Crítico', 'Não foi possível verificar ou carregar dados.');
    } finally {
      setLoading(false);
    }
  };

  // FUNÇÃO loadRoutes ATUALIZADA (recebe o driverId)
  const loadRoutes = async (driverId: string) => {
    try {     
      const { data, error } = await supabase
        .from('routes_with_neighborhoods')
        .select('*')
        .eq('driver_id', driverId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRoutes(data || []);
    } catch (error) {
      console.error('Erro ao carregar rotas:', error);
      Alert.alert('Erro', 'Não foi possível carregar as rotas');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await checkActiveSessionAndLoadRoutes(); 
    setRefreshing(false);
  };

  const toggleRouteStatus = async (routeId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('routes')
        .update({ is_active: !currentStatus })
        .eq('id', routeId);

      if (error) throw error;

      const action = !currentStatus ? 'ativada' : 'desativada';
      Alert.alert('Sucesso', `Rota ${action} com sucesso!`);
      
      const { data: { user } } = await supabase.auth.getUser();
      if (user) await loadRoutes(user.id);
      
    } catch (error) {
      console.error('Erro ao alterar status da rota:', error);
      Alert.alert('Erro', 'Não foi possível alterar o status da rota');
    }
  };
  
  const handleDeleteRoute = (routeId: string, routeName: string) => {
    Alert.alert(
      'Excluir Rota',
      `Tem certeza que deseja excluir a rota "${routeName}"? Esta ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Excluir', 
          style: 'destructive',
          onPress: () => deleteRoute(routeId)
        }
      ]
    );
  };

  const deleteRoute = async (routeId: string) => {
    try {
      const { data: activeSessions } = await supabase
        .from('collection_sessions')
        .select('id')
        .eq('route_id', routeId)
        .in('status', ['active', 'paused']);

      if (activeSessions && activeSessions.length > 0) {
        Alert.alert(
          'Erro', 
          'Não é possível excluir uma rota com coleta em andamento'
        );
        return;
      }

      const { error } = await supabase
        .from('routes')
        .delete()
        .eq('id', routeId);

      if (error) throw error;

      Alert.alert('Sucesso', 'Rota excluída com sucesso!');
      
      const { data: { user } } = await supabase.auth.getUser();
      if (user) await loadRoutes(user.id);
      
    } catch (error) {
      console.error('Erro ao excluir rota:', error);
      Alert.alert('Erro', 'Não foi possível excluir a rota');
    }
  };

  const formatTime = (timeString: string) => {
    return timeString.substring(0, 5);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando rotas...</Text>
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
        <Text style={styles.title}>Minhas Rotas</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/motorista/criar-rota')}
        >
          <Plus size={24} color="#ffffff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {routes.length === 0 ? (
          <View style={styles.emptyState}>
            <Route size={48} color="#9ca3af" />
            <Text style={styles.emptyTitle}>Nenhuma rota criada</Text>
            <Text style={styles.emptyText}>
              Comece criando sua primeira rota de coleta
            </Text>
            <TouchableOpacity
              style={styles.createFirstRouteButton}
              onPress={() => router.push('/motorista/criar-rota')}
            >
              <Plus size={20} color="#ffffff" />
              <Text style={styles.createFirstRouteButtonText}>
                Criar Primeira Rota
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.routesList}>
            {routes.map((route) => (
              <View key={route.id} style={styles.routeCard}>
                <View style={styles.routeHeader}>
                  <View style={styles.routeInfo}>
                    <Text style={styles.routeName}>{route.name}</Text>
                    <Text style={styles.routeDescription}>
                      {route.description || 'Sem descrição'}
                    </Text>
                  </View>
                  
                  <TouchableOpacity
                    onPress={() => toggleRouteStatus(route.id, route.is_active)}
                  >
                    {route.is_active ? (
                      <ToggleRight size={32} color="#10b981" />
                    ) : (
                      <ToggleLeft size={32} color="#9ca3af" />
                    )}
                  </TouchableOpacity>
                </View>

                <View style={styles.routeDetails}>
                  <View style={styles.routeDetail}>
                    <MapPin size={16} color="#6b7280" />
                    <Text style={styles.routeDetailText}>
                      {route.total_neighborhoods} bairros
                    </Text>
                  </View>
                  <View style={styles.routeDetail}>
                    <Clock size={16} color="#6b7280" />
                    <Text style={styles.routeDetailText}>
                      {formatTime(route.start_time)} • ~{route.estimated_duration}
                    </Text>
                  </View>
                </View>

                {route.neighborhoods.length > 0 && (
                  <View style={styles.neighborhoodsList}>
                    <Text style={styles.neighborhoodsTitle}>Sequência:</Text>
                    <Text style={styles.neighborhoodsText}>
                      {route.neighborhoods
                        .sort((a, b) => a.order_sequence - b.order_sequence)
                        .map(n => n.name)
                        .join(' → ')
                      }
                    </Text>
                  </View>
                )}

                <View style={styles.routeActions}>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => router.push(`/motorista/editar-rota/${route.id}`)}
                  >
                    <Edit3 size={16} color="#3b82f6" />
                    <Text style={styles.editButtonText}>Editar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDeleteRoute(route.id, route.name)}
                  >
                    <Trash2 size={16} color="#ef4444" />
                    <Text style={styles.deleteButtonText}>Excluir</Text>
                  </TouchableOpacity>
                </View>

                {!route.is_active && (
                  <View style={styles.inactiveBadge}>
                    <Text style={styles.inactiveBadgeText}>Inativa</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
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
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 60,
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
  addButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    marginTop: 100,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  createFirstRouteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createFirstRouteButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  routesList: {
    padding: 20,
    gap: 16,
  },
  routeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  routeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  routeInfo: {
    flex: 1,
    marginRight: 16,
  },
  routeName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  routeDescription: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  routeDetails: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 12,
  },
  routeDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routeDetailText: {
    fontSize: 14,
    color: '#4b5563',
  },
  neighborhoodsList: {
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
  },
  neighborhoodsTitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6b7280',
    marginBottom: 4,
  },
  neighborhoodsText: {
    fontSize: 14,
    color: '#1f2937',
    lineHeight: 20,
  },
  routeActions: {
    flexDirection: 'row',
    gap: 12,
  },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  editButtonText: {
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '500',
  },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  deleteButtonText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '500',
  },
  inactiveBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  inactiveBadgeText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '500',
  },
});