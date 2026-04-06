import React, { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useNotifications } from '@/hooks/useNotifications';
import { useUserPreferences } from '@/hooks/useUserPreferences';

export function NotificationManager() {
  const { sendImmediateNotification } = useNotifications();
  const { preferences } = useUserPreferences();

  useEffect(() => {
    if (!preferences?.neighborhood_id) return;

    // Subscription para notificações do bairro do usuário
    const channel = supabase
      .channel(`notifications-${preferences.neighborhood_id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `neighborhood_id=eq.${preferences.neighborhood_id}`,
        },
        (payload) => {
          handleNewNotification(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [preferences?.neighborhood_id]);

  const handleNewNotification = async (notification: any) => {
    if (!preferences?.notifications_enabled) return;

    // Verificar se o tipo de notificação está habilitado
    const notificationType = notification.type;
    if (!preferences?.notification_types?.[notificationType]) {
      return;
    }

    // Enviar notificação push
    await sendImmediateNotification(
      notification.title,
      notification.message,
      {
        type: notification.type,
        session_id: notification.session_id,
        neighborhood_id: notification.neighborhood_id,
        ...notification.data,
      }
    );

    // Marcar notificação como enviada
    try {
      await supabase
        .from('notifications')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
        })
        .eq('id', notification.id);
    } catch (error) {
      console.error('Erro ao marcar notificação como enviada:', error);
    }
  };

  // Este componente não renderiza nada visível
  return null;
}