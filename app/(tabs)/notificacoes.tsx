import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView,
  RefreshControl,
  TouchableOpacity
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Truck, Clock, CircleCheck as CheckCircle, Pause, Play, Trash2 } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useUserPreferences } from '@/hooks/useUserPreferences';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: any;
  created_at: string;
  sent_at: string | null;
  status: string;
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const { preferences } = useUserPreferences();

  useEffect(() => {
    if (preferences?.neighborhood_id) {
      loadNotifications();
      
      // Real-time subscription para novas notificações
      const channel = supabase
        .channel(`notifications-${preferences.neighborhood_id}`)
        .on(
          'postgres_changes',
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'notifications',
            filter: `neighborhood_id=eq.${preferences.neighborhood_id}`
          },
          () => {
            loadNotifications();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [preferences?.neighborhood_id]);

  const loadNotifications = async () => {
    if (!preferences?.neighborhood_id) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('neighborhood_id', preferences.neighborhood_id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      console.error('Erro ao carregar notificações:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'route_started':
        return <Play size={20} color="#10b981" />;
      case 'approaching':
        return <Truck size={20} color="#f59e0b" />;
      case 'arriving':
        return <Bell size={20} color="#ef4444" />;
      case 'paused':
        return <Pause size={20} color="#6b7280" />;
      case 'resumed':
        return <Play size={20} color="#10b981" />;
      case 'completed':
        return <CheckCircle size={20} color="#10b981" />;
      default:
        return <Bell size={20} color="#3b82f6" />;
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'route_started':
      case 'resumed':
      case 'completed':
        return '#dcfce7';
      case 'approaching':
        return '#fef3c7';
      case 'arriving':
        return '#fecaca';
      case 'paused':
        return '#f3f4f6';
      default:
        return '#dbeafe';
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor(diffInHours * 60);
      return `${diffInMinutes}min atrás`;
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h atrás`;
    } else {
      return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  };

  const clearAllNotifications = async () => {
    // Esta função poderia marcar as notificações como lidas
    // Por enquanto, apenas recarregar a lista
    await loadNotifications();
  };

  if (!preferences?.neighborhood_id) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.emptyState}>
          <Bell size={48} color="#9ca3af" />
          <Text style={styles.emptyStateTitle}>Selecione um bairro</Text>
          <Text style={styles.emptyStateText}>
            Vá para a tela inicial e selecione seu bairro para receber notificações da coleta
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Notificações</Text>
        <Text style={styles.subtitle}>Acompanhe os avisos da coleta</Text>
        {notifications.length > 0 && (
          <TouchableOpacity 
            style={styles.clearButton}
            onPress={clearAllNotifications}
          >
            <Trash2 size={16} color="#ffffff" />
            <Text style={styles.clearButtonText}>Limpar</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Carregando notificações...</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyNotifications}>
            <Bell size={48} color="#9ca3af" />
            <Text style={styles.emptyNotificationsTitle}>Nenhuma notificação</Text>
            <Text style={styles.emptyNotificationsText}>
              Você receberá notificações quando houver movimentação na coleta do seu bairro
            </Text>
          </View>
        ) : (
          <View style={styles.notificationsList}>
            {notifications.map((notification) => (
              <View 
                key={notification.id} 
                style={[
                  styles.notificationCard,
                  { backgroundColor: getNotificationColor(notification.type) }
                ]}
              >
                <View style={styles.notificationHeader}>
                  <View style={styles.notificationIcon}>
                    {getNotificationIcon(notification.type)}
                  </View>
                  <View style={styles.notificationContent}>
                    <Text style={styles.notificationTitle}>
                      {notification.title}
                    </Text>
                    <Text style={styles.notificationMessage}>
                      {notification.message}
                    </Text>
                  </View>
                  <View style={styles.notificationTime}>
                    <Clock size={12} color="#6b7280" />
                    <Text style={styles.notificationTimeText}>
                      {formatTime(notification.created_at)}
                    </Text>
                  </View>
                </View>
                
                {notification.data?.route_id && (
                  <View style={styles.notificationMeta}>
                    <Text style={styles.notificationMetaText}>
                      {notification.data.neighborhood_name && 
                        `Bairro: ${notification.data.neighborhood_name}`
                      }
                    </Text>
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
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 20,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#bfdbfe',
    marginBottom: 16,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  clearButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  emptyNotifications: {
    padding: 40,
    alignItems: 'center',
  },
  emptyNotificationsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyNotificationsText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  notificationsList: {
    padding: 20,
    gap: 12,
  },
  notificationCard: {
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  notificationIcon: {
    marginTop: 2,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  notificationMessage: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
  },
  notificationTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notificationTimeText: {
    fontSize: 12,
    color: '#6b7280',
  },
  notificationMeta: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  notificationMetaText: {
    fontSize: 12,
    color: '#6b7280',
  },
});