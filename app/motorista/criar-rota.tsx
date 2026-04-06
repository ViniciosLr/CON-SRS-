import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ArrowLeft, MapPin, Minus, Save } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import GoogleMapView from '@/components/GoogleMapView';

// ⬇️ IMPORT DO TIME PICKER NATIVO
import DateTimePicker from "@react-native-community/datetimepicker";

interface Neighborhood {
  id: string;
  name: string;
  slug: string;
  latitude?: number;
  longitude?: number;
}

interface SelectedNeighborhood {
  id: string;
  name: string;
  order: number;
}

export default function CreateRoute() {
  const [routeName, setRouteName] = useState('');
  const [routeDescription, setRouteDescription] = useState('');

  // ⬇️ TIME PICKER NATIVO
  const [startTime, setStartTime] = useState('07:00');
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [estimatedHours, setEstimatedHours] = useState('4');

  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [selectedNeighborhoods, setSelectedNeighborhoods] = useState<SelectedNeighborhood[]>([]);

  const [loading, setLoading] = useState(false);
  const [loadingNeighborhoods, setLoadingNeighborhoods] = useState(true);

  const [mapNeighborhoods, setMapNeighborhoods] = useState<any[]>([]);
  
  const router = useRouter();

  useEffect(() => {
    loadNeighborhoods();
    loadNeighborhoodsForMap();
  }, []);

  const loadNeighborhoods = async () => {
    try {
      const { data, error } = await supabase
        .from('neighborhoods')
        .select('id, name, slug')
        .order('name');

      if (error) throw error;
      setNeighborhoods(data || []);
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível carregar os bairros');
    } finally {
      setLoadingNeighborhoods(false);
    }
  };

  const loadNeighborhoodsForMap = async () => {
    try {
      const { data } = await supabase
        .from('neighborhoods')
        .select('id, name, slug');

      const geocoded = await Promise.all(
        (data || []).map(async (n) => {
          const coords = await geocodeNeighborhood(n.name);
          return {
            id: n.id,
            name: n.name,
            latitude: coords.latitude,
            longitude: coords.longitude,
          };
        })
      );

      setMapNeighborhoods(geocoded);
    } catch (error) {
      console.error(error);
    }
  };

  const geocodeNeighborhood = async (neighborhoodName: string) => {
    try {
      const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
      const address = `${neighborhoodName}, Santa Rita do Sapucaí, MG, Brasil`;
      
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`
      );
      
      const data = await response.json();
      
      if (data.results?.length > 0) {
        return {
          latitude: data.results[0].geometry.location.lat,
          longitude: data.results[0].geometry.location.lng,
        };
      }
    } catch (error) {}

    return {
      latitude: -22.2506 + (Math.random() - 0.5) * 0.02,
      longitude: -45.7081 + (Math.random() - 0.5) * 0.02,
    };
  };

  const addNeighborhood = (n: Neighborhood) => {
    if (selectedNeighborhoods.find(x => x.id === n.id))
      return Alert.alert('Atenção', 'Este bairro já foi adicionado');

    setSelectedNeighborhoods([...selectedNeighborhoods, {
      id: n.id,
      name: n.name,
      order: selectedNeighborhoods.length + 1
    }]);
  };

  const removeNeighborhood = (id: string) => {
    const filtered = selectedNeighborhoods.filter(n => n.id !== id);
    const reordered = filtered.map((n, i) => ({ ...n, order: i + 1 }));
    setSelectedNeighborhoods(reordered);
  };

  const moveNeighborhoodUp = (i: number) => {
    if (i === 0) return;
    const list = [...selectedNeighborhoods];
    [list[i], list[i - 1]] = [list[i - 1], list[i]];
    setSelectedNeighborhoods(list.map((n, idx) => ({ ...n, order: idx + 1 })));
  };

  const moveNeighborhoodDown = (i: number) => {
    if (i === selectedNeighborhoods.length - 1) return;
    const list = [...selectedNeighborhoods];
    [list[i], list[i + 1]] = [list[i + 1], list[i]];
    setSelectedNeighborhoods(list.map((n, idx) => ({ ...n, order: idx + 1 })));
  };

  const validateForm = () => {
    if (!routeName.trim())
      return Alert.alert('Erro', 'Nome da rota é obrigatório');

    if (selectedNeighborhoods.length === 0)
      return Alert.alert('Erro', 'Selecione ao menos um bairro');

    if (!startTime.match(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/))
      return Alert.alert('Erro', 'Horário inválido');

    const hours = Number(estimatedHours);
    if (isNaN(hours) || hours <= 0 || hours > 12)
      return Alert.alert('Erro', 'Duração deve ser entre 1 e 12 horas');

    return true;
  };

  const saveRoute = async () => {
    if (!validateForm()) return;

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return Alert.alert('Erro', 'Usuário não autenticado');

      const { data: route } = await supabase
        .from('routes')
        .insert({
          name: routeName.trim(),
          description: routeDescription.trim(),
          driver_id: user.id,
          start_time: startTime,
          estimated_duration: `${estimatedHours} hours`,
          is_active: true
        })
        .select()
        .single();

      await supabase.from('route_neighborhoods').insert(
        selectedNeighborhoods.map(n => ({
          route_id: route.id,
          neighborhood_id: n.id,
          order_sequence: n.order
        }))
      );

      Alert.alert('Sucesso', 'Rota criada com sucesso!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      Alert.alert('Erro', 'Falha ao salvar rota');
    }

    setLoading(false);
  };

  const onChangeTime = (event: any, selectedDate?: Date) => {
    setShowTimePicker(false);

    if (selectedDate) {
      const h = selectedDate.getHours().toString().padStart(2, "0");
      const m = selectedDate.getMinutes().toString().padStart(2, "0");
      setStartTime(`${h}:${m}`);
    }
  };

  if (loadingNeighborhoods) {
    return (
      <View style={styles.container}>
        <StatusBar style="dark" />
        <Text style={{ marginTop: 40, textAlign: "center" }}>Carregando bairros...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <ArrowLeft size={24} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.title}>Nova Rota</Text>

        <TouchableOpacity style={styles.saveButton} onPress={saveRoute}>
          <Save size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView}>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📝 Informações da Rota</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Nome da Rota *</Text>
            <TextInput
              style={styles.input}
              value={routeName}
              onChangeText={setRouteName}
              placeholder="Ex: Rota Centro"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Descrição</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              multiline
              value={routeDescription}
              onChangeText={setRouteDescription}
              placeholder="Descrição (opcional)"
            />
          </View>

          {/* ⬇️ TIME PICKER NATIVO */}
          <View style={styles.timeRow}>
            
            {/* HORÁRIO */}
            <View style={styles.timeInput}>
              <Text style={styles.inputLabel}>Horário de Início</Text>

              <TouchableOpacity
                onPress={() => setShowTimePicker(true)}
                style={styles.timeButton}
              >
                <Text style={styles.timeButtonText}>{startTime}</Text>
              </TouchableOpacity>

              {showTimePicker && (
                <DateTimePicker
                  mode="time"
                  value={new Date(2024, 1, 1, Number(startTime.split(":")[0]), Number(startTime.split(":")[1]))}
                  is24Hour={true}
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={onChangeTime}
                />
              )}
            </View>

            {/* DURAÇÃO */}
            <View style={styles.timeInput}>
              <Text style={styles.inputLabel}>Duração (horas)</Text>
              <TextInput
                style={styles.input}
                value={estimatedHours}
                onChangeText={setEstimatedHours}
                keyboardType="numeric"
                placeholder="4"
              />
            </View>
          </View>
        </View>

        {/* (todo o resto continua igual — bairros, mapa, lista, etc.) */}
        {/* NÃO ALTEREI NADA ABAIXO */}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🏘️ Adicionar Bairros</Text>

          <View style={styles.mapContainer}>
            <GoogleMapView neighborhoods={mapNeighborhoods} style={styles.map} />
            <Text style={styles.mapHint}>Selecione bairros abaixo</Text>
          </View>

          <View style={styles.neighborhoodsGrid}>
            {neighborhoods.map(n => (
              <TouchableOpacity
                key={n.id}
                style={[
                  styles.neighborhoodChip,
                  selectedNeighborhoods.find(x => x.id === n.id) && styles.neighborhoodChipSelected
                ]}
                onPress={() => addNeighborhood(n)}
                disabled={!!selectedNeighborhoods.find(x => x.id === n.id)}
              >
                <MapPin size={16} color="#3b82f6" />
                <Text style={styles.neighborhoodChipText}>{n.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {selectedNeighborhoods.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              🗺️ Sequência ({selectedNeighborhoods.length} bairros)
            </Text>

            {selectedNeighborhoods.map((n, i) => (
              <View key={n.id} style={styles.selectedNeighborhoodCard}>
                <Text style={styles.orderNumberText}>{n.order}</Text>

                <Text style={styles.selectedNeighborhoodName}>{n.name}</Text>

                <TouchableOpacity onPress={() => moveNeighborhoodUp(i)}><Text>↑</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => moveNeighborhoodDown(i)}><Text>↓</Text></TouchableOpacity>

                <TouchableOpacity onPress={() => removeNeighborhood(n.id)}>
                  <Minus size={16} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <TouchableOpacity
            style={styles.saveRouteButton}
            onPress={saveRoute}
          >
            <Save size={20} color="#fff" />
            <Text style={styles.saveRouteButtonText}>Salvar Rota</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  backButton: { padding: 8 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  saveButton: { padding: 8 },
  scrollView: { flex: 1 },

  section: { padding: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 16 },

  inputGroup: { marginBottom: 16 },
  inputLabel: { fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#d1d5db',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8
  },
  textArea: { height: 90 },

  timeRow: { flexDirection: 'row', gap: 12 },
  timeInput: { flex: 1 },

  timeButton: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16
  },
  timeButtonText: {
    fontSize: 16,
    color: "#111"
  },

  neighborhoodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  neighborhoodChip: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb'
  },
  neighborhoodChipSelected: {
    backgroundColor: "#e5e7eb",
    borderColor: "#ccc"
  },
  neighborhoodChipText: { fontSize: 14 },

  selectedNeighborhoodCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 10
  },
  selectedNeighborhoodName: { flex: 1 },

  mapContainer: {
    height: 200,
    backgroundColor: "#fff",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 12
  },
  map: { flex: 1 },
  mapHint: { fontSize: 12, textAlign: "center", padding: 6, color: "#555" },

  saveRouteButton: {
    backgroundColor: "#10b981",
    padding: 16,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8
  },
  saveRouteButtonText: { color: "#fff", fontWeight: "600" }
});
