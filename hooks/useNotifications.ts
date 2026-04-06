import { useState, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useUserPreferences } from './useUserPreferences';

// Configuração global de notificação
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function useNotifications() {
  const [expoPushToken, setExpoPushToken] = useState<string>('');
  const [notification, setNotification] =
    useState<Notifications.Notification | null>(null);

  const { preferences, updatePreferences } = useUserPreferences();

  useEffect(() => {
    registerForPushNotificationsAsync().then((token) => {
      if (token) {
        setExpoPushToken(token);

        if (preferences && preferences.device_token !== token) {
          updatePreferences({ device_token: token });
        }
      }
    });

    // Listener: notificação recebida
    const notificationListener =
      Notifications.addNotificationReceivedListener((notification) => {
        setNotification(notification);
      });

    // Listener: usuário clica na notificação
    const responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("Interagiu com notificação:", response.notification.request.content.data);
      });

    // Cleanup correto (SDK 51+)
    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, [preferences]);

  const scheduleNotification = async (
    title: string,
    body: string,
    data?: any,
    trigger?: Notifications.NotificationTriggerInput
  ) => {
    if (!preferences?.notifications_enabled) {
      console.log('Notificações desabilitadas.');
      return null;
    }

    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: data || {},
          sound: 'default',
        },
        trigger: trigger || null,
      });

      return id;
    } catch (error) {
      console.error('Erro ao agendar notificação:', error);
      return null;
    }
  };

  return {
    expoPushToken,
    notification,
    scheduleNotification,
    sendImmediateNotification: scheduleNotification,
    cancelNotification: Notifications.cancelScheduledNotificationAsync,
    cancelAllNotifications: Notifications.cancelAllScheduledNotificationsAsync,
  };
}

async function registerForPushNotificationsAsync() {
  let token;

  // Necessário para Android
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (!Device.isDevice) {
    console.log('Push notifications só funcionam em dispositivo físico.');
    return;
  }

  // Permissão do usuário
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Permissão negada para notificações.');
    return;
  }

  // 🔥 Buscar projectId automaticamente do app.json / app.config.ts
  const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId || 'default-project-id';

  if (!projectId) {
    console.warn('⚠️ AVISO: projectId não configurado, usando valor padrão');
  }

  try {
    const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
    return pushToken.data;
  } catch (error) {
    console.error('Erro ao gerar token push:', error);
  }
}
