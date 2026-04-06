import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ArrowLeft, Calendar, Clock, MapPin, Truck, CircleCheck as CheckCircle, Circle as XCircle } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface HistorySession {
  id: string;
  session_date: string;
  started_at: string;
  completed_at: string | null;
  status: string;
  total_duration: string | null;
  distance_km: number | null;
  route_name: string;
  neighborhoods_count: number;
  observations: string;
}

export default function DriverHistory() {
  const [sessions, setSessions] = useState<HistorySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const router = useRouter();

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/configuracoes');
        return;
      }

      const { data, error } = await supabase
        .from('collection_sessions')
        .select(`
          id,
          session_date,
          started_at,
          completed_at,
          status,
          total_duration,
          distance_km,
          observations,
          routes!inner(name),
          route_neighborhoods(id)
        `)
        .eq('driver_id', user.id)
        .order('session_date', { ascending: false })
        .order('started_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      const formattedSessions: HistorySession[] = data?.map(session => ({
        id: session.id,
        session_date: session.session_date,
        started_at: session.started_at,
        completed_at: session.completed_at,
        status: session.status,
        total_duration: session.total_duration,
        distance_km: session.distance_km,
        route_name: session.routes.name,
        neighborhoods_count: session.route_neighborhoods?.length || 0,
        observations: session.observations || ''
      })) || [];

      setSessions(formattedSessions);
    } catch (error) {
      console.error('Erro ao carregar histórico:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDuration = (durationString: string | null) => {
    if (!durationString) return '--';
    
    // Parse PostgreSQL interval format (e.g., "02:30:00")
    const match = durationString.match(/(\d{2}):(\d{2}):(\d{2})/);
    if (match) {
      const hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);
      if (hours > 0) {
        return `${hours}h${minutes > 0 ? ` ${minutes}min` : ''}`;
      } else {
        return `${minutes}min`;
      }
    }
    
    return durationString;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle size={20} color="#10b981" />;
      case 'cancelled':
        return <XCircle size={20} color="#ef4444" />;
      default:
        return <Clock size={20} color="#f59e0b" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Concluída';
      case 'cancelled':
        return 'Cancelada';
      case 'active':
        return 'Em andamento';
      case 'paused':
        return 'Pausada';
      default:
        return 'Pendente';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return '#dcfce7';
      case 'cancelled':
        return '#fecaca';
      case 'active':
        return '#dbeafe';
      case 'paused':
        return '#fef3c7';
      default:
        return '#f3f4f6';
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando histórico...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.title}>Histórico de Coletas</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {sessions.length === 0 ? (
          <View style={styles.emptyState}>
            <Truck size={48} color="#9ca3af" />
            <Text style={styles.emptyTitle}>Nenhuma coleta realizada</Text>
            <Text style={styles.emptyText}>
              O histórico das suas coletas aparecerá aqui
            </Text>
          </View>
        ) : (
          <View style={styles.sessionsList}>
            {sessions.map((session) => (
              <View 
                key={session.id} 
                style={[
                  styles.sessionCard,
                  { backgroundColor: getStatusColor(session.status) }
                ]}
              >
                <View style={styles.sessionHeader}>
                  <View style={styles.sessionDate}>
                    <Calendar size={16} color="#6b7280" />
                    <Text style={styles.sessionDateText}>
                      {formatDate(session.session_date)}
                    </Text>
                  </View>
                  <View style={styles.sessionStatus}>
                    {getStatusIcon(session.status)}
                    <Text style={styles.sessionStatusText}>
                      {getStatusText(session.status)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.routeName}>{session.route_name}</Text>

                <View style={styles.sessionDetails}>
                  <View style={styles.sessionDetail}>
                    <Clock size={16} color="#6b7280" />
                    <Text style={styles.sessionDetailText}>
                      {formatTime(session.started_at)}
                      {session.completed_at && ` - ${formatTime(session.completed_at)}`}
                    </Text>
                  </View>

                  <View style={styles.sessionDetail}>
                    <MapPin size={16} color="#6b7280" />
                    <Text style={styles.sessionDetailText}>
                      {session.neighborhoods_count} bairros
                    </Text>
                  </View>

                  {session.total_duration && (
                    <View style={styles.sessionDetail}>
                      <Truck size={16} color="#6b7280" />
                      <Text style={styles.sessionDetailText}>
                        {formatDuration(session.total_duration)}
                        {session.distance_km && ` • ${session.distance_km.toFixed(1)}km`}
                      </Text>
                    </View>
                  )}
                </View>

                {session.observations && (
                  <View style={styles.observations}>
                    <Text style={styles.observationsTitle}>Observações:</Text>
                    <Text style={styles.observationsText}>
                      {session.observations}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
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
  placeholder: {
    width: 40,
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
  },
  sessionsList: {
    padding: 20,
    gap: 12,
  },
  sessionCard: {
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sessionDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionDateText: {
    fontSize: 14,
    color: '#4b5563',
    fontWeight: '500',
  },
  sessionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionStatusText: {
    fontSize: 14,
    color: '#4b5563',
    fontWeight: '500',
  },
  routeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  sessionDetails: {
    gap: 8,
  },
  sessionDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionDetailText: {
    fontSize: 14,
    color: '#4b5563',
  },
  observations: {
    marginTop: 12,
    padding: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 8,
  },
  observationsTitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6b7280',
    marginBottom: 4,
  },
  observationsText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
  },
});