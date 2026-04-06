import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { 
  Settings, 
  Bell, 
  User, 
  Lock, 
  Info, 
  Trash2,
  X,
  LogIn
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { supabase } from '@/lib/supabase';

export default function ConfigurationsScreen() {
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  
  const router = useRouter();
  const { preferences, updatePreferences, clearPreferences } = useUserPreferences();

  React.useEffect(() => {
    // Verificar se há usuário logado
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    // Listener para mudanças de autenticação
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user || null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const handleDriverLogin = async () => {
    if (!email || !password) {
      Alert.alert('Erro', 'Por favor, preencha email e senha');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase().trim(),
        password,
      });

      if (error) throw error;

      // Verificar se é um motorista válido
      const { data: driverData, error: driverError } = await supabase
        .from('drivers')
        .select('*')
        .eq('id', data.user.id)
        .eq('is_active', true)
        .single();

      if (driverError || !driverData) {
        await supabase.auth.signOut();
        throw new Error('Usuário não é um motorista ativo');
      }

      setLoginModalVisible(false);
      setEmail('');
      setPassword('');
      Alert.alert('Sucesso', 'Login realizado com sucesso!');
      
      // Navegar para área do motorista
      router.push('/motorista/dashboard');
    } catch (error) {
      console.error('Erro no login:', error);
      Alert.alert('Erro', 'Email ou senha incorretos');
    } finally {
      setLoading(false);
    }
  };

  const handleDriverLogout = async () => {
    try {
      await supabase.auth.signOut();
      Alert.alert('Sucesso', 'Logout realizado com sucesso!');
    } catch (error) {
      console.error('Erro no logout:', error);
      Alert.alert('Erro', 'Erro ao fazer logout');
    }
  };

  const toggleNotifications = async (enabled: boolean) => {
    await updatePreferences({ notifications_enabled: enabled });
  };

  const toggleNotificationType = async (type: string, enabled: boolean) => {
    if (!preferences) return;
    
    const newTypes = {
      ...preferences.notification_types,
      [type]: enabled
    };
    
    await updatePreferences({ notification_types: newTypes });
  };

  const handleClearData = () => {
    Alert.alert(
      'Limpar Dados',
      'Tem certeza que deseja limpar todos os dados locais? Você precisará selecionar seu bairro novamente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Limpar', 
          style: 'destructive',
          onPress: async () => {
            await clearPreferences();
            Alert.alert('Sucesso', 'Dados limpos com sucesso!');
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Configurações</Text>
        <Text style={styles.subtitle}>Personalize sua experiência</Text>
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Seção Motorista */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🚛 Área do Motorista</Text>
          
          {user ? (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <User size={20} color="#10b981" />
                <Text style={styles.cardTitle}>Motorista Logado</Text>
              </View>
              <Text style={styles.cardSubtitle}>
                {user.email}
              </Text>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={() => router.push('/motorista/dashboard')}
                >
                  <Text style={styles.primaryButtonText}>Painel do Motorista</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleDriverLogout}
                >
                  <Text style={styles.secondaryButtonText}>Sair</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.card}
              onPress={() => setLoginModalVisible(true)}
            >
              <View style={styles.cardHeader}>
                <LogIn size={20} color="#3b82f6" />
                <Text style={styles.cardTitle}>Login Motorista</Text>
              </View>
              <Text style={styles.cardSubtitle}>
                Acesse o painel de controle das rotas
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Seção Notificações */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔔 Notificações</Text>
          
          <View style={styles.card}>
            <View style={styles.settingItem}>
              <View style={styles.settingItemLeft}>
                <Bell size={20} color="#3b82f6" />
                <Text style={styles.settingItemText}>Receber Notificações</Text>
              </View>
              <Switch
                value={preferences?.notifications_enabled ?? true}
                onValueChange={toggleNotifications}
                trackColor={{ false: '#e5e7eb', true: '#dbeafe' }}
                thumbColor={preferences?.notifications_enabled ? '#3b82f6' : '#9ca3af'}
              />
            </View>

            {preferences?.notifications_enabled && (
              <>
                <View style={styles.divider} />
                <Text style={styles.settingSubtitle}>Tipos de Notificação:</Text>
                
                <View style={styles.settingItem}>
                  <Text style={styles.settingItemTextSmall}>Início da coleta</Text>
                  <Switch
                    value={preferences?.notification_types?.route_started ?? true}
                    onValueChange={(value) => toggleNotificationType('route_started', value)}
                    trackColor={{ false: '#e5e7eb', true: '#dbeafe' }}
                    thumbColor={preferences?.notification_types?.route_started ? '#3b82f6' : '#9ca3af'}
                  />
                </View>

                <View style={styles.settingItem}>
                  <Text style={styles.settingItemTextSmall}>Caminhão se aproximando</Text>
                  <Switch
                    value={preferences?.notification_types?.approaching ?? true}
                    onValueChange={(value) => toggleNotificationType('approaching', value)}
                    trackColor={{ false: '#e5e7eb', true: '#dbeafe' }}
                    thumbColor={preferences?.notification_types?.approaching ? '#3b82f6' : '#9ca3af'}
                  />
                </View>

                <View style={styles.settingItem}>
                  <Text style={styles.settingItemTextSmall}>Chegada no bairro</Text>
                  <Switch
                    value={preferences?.notification_types?.arriving ?? true}
                    onValueChange={(value) => toggleNotificationType('arriving', value)}
                    trackColor={{ false: '#e5e7eb', true: '#dbeafe' }}
                    thumbColor={preferences?.notification_types?.arriving ? '#3b82f6' : '#9ca3af'}
                  />
                </View>

                <View style={styles.settingItem}>
                  <Text style={styles.settingItemTextSmall}>Coleta concluída</Text>
                  <Switch
                    value={preferences?.notification_types?.completed ?? true}
                    onValueChange={(value) => toggleNotificationType('completed', value)}
                    trackColor={{ false: '#e5e7eb', true: '#dbeafe' }}
                    thumbColor={preferences?.notification_types?.completed ? '#3b82f6' : '#9ca3af'}
                  />
                </View>
              </>
            )}
          </View>
        </View>

        {/* Seção Dados */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💾 Dados</Text>
          
          <TouchableOpacity style={styles.card} onPress={handleClearData}>
            <View style={styles.cardHeader}>
              <Trash2 size={20} color="#ef4444" />
              <Text style={[styles.cardTitle, { color: '#ef4444' }]}>
                Limpar Dados Locais
              </Text>
            </View>
            <Text style={styles.cardSubtitle}>
              Remove bairro selecionado e preferências salvas
            </Text>
          </TouchableOpacity>
        </View>

        {/* Seção Sobre */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ℹ️ Sobre</Text>
          
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Info size={20} color="#6b7280" />
              <Text style={styles.cardTitle}>Sistema de Coleta de Lixo</Text>
            </View>
            <Text style={styles.cardSubtitle}>
              Santa Rita do Sapucaí{'\n'}
              Versão 1.0.0{'\n\n'}
              Desenvolvido para facilitar o acompanhamento da coleta municipal
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Modal Login Motorista */}
      <Modal
        visible={loginModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setLoginModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Login Motorista</Text>
            <TouchableOpacity
              onPress={() => setLoginModalVisible(false)}
              style={styles.closeButton}
            >
              <X size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email:</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="seu.email@prefeitura.gov.br"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Senha:</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Digite sua senha"
                secureTextEntry
              />
            </View>

            <TouchableOpacity
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleDriverLogin}
              disabled={loading}
            >
              <Text style={styles.loginButtonText}>
                {loading ? 'Entrando...' : 'Entrar'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.helpText}>
              Entre em contato com a prefeitura para obter suas credenciais de acesso.
            </Text>
          </View>
        </View>
      </Modal>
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
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#3b82f6',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
  },
  secondaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  secondaryButtonText: {
    color: '#6b7280',
    fontSize: 14,
    fontWeight: '500',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  settingItemText: {
    fontSize: 16,
    color: '#1f2937',
  },
  settingItemTextSmall: {
    fontSize: 14,
    color: '#4b5563',
  },
  settingSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    marginTop: 8,
    marginBottom: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 12,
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
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: '#3b82f6',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1f2937',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#ffffff',
  },
  loginButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  loginButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  helpText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});