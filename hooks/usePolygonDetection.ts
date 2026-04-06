// usePolygonDetection.ts - VERSÃO COMPLETAMENTE CORRIGIDA
import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point, polygon } from '@turf/turf';
import { supabase } from '@/lib/supabase';
import { NeighborhoodPolygon, TruckLocation } from '@/types/maps';

export function usePolygonDetection(isDriverMode: boolean = false) {
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);
  const [currentNeighborhood, setCurrentNeighborhood] = useState<string | null>(null);
  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodPolygon[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const lastNeighborhood = useRef<string | null>(null);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // Timers
  const insideTimer = useRef<NodeJS.Timeout | null>(null);
  const entryStartTime = useRef<number | null>(null);
  const stayStartTime = useRef<number | null>(null);
  const hasMarkedCompleted = useRef<boolean>(false);

  useEffect(() => {
    loadNeighborhoods();
    if (isDriverMode) startLocationTracking();
    return () => stopLocationTracking();
  }, [isDriverMode]);

  // ✅ FUNÇÃO: Garante que polígonos estejam fechados
  const ensurePolygonClosed = (coordinates: number[][]): number[][] => {
    if (!coordinates || coordinates.length < 3) {
      console.warn('⚠️ Coordenadas insuficientes para formar polígono');
      return coordinates;
    }

    const firstCoord = coordinates[0];
    const lastCoord = coordinates[coordinates.length - 1];
    
    // ✅ Verifica se primeira e última coordenada são iguais
    const isClosed = firstCoord[0] === lastCoord[0] && firstCoord[1] === lastCoord[1];
    
    if (!isClosed) {
      console.log('🔧 Polígono não fechado - adicionando coordenada de fechamento');
      // ✅ Adiciona a primeira coordenada no final para fechar o polígono
      return [...coordinates, firstCoord];
    }
    
    return coordinates;
  };

  // ✅ FUNÇÃO COMPLETAMENTE CORRIGIDA
  const loadNeighborhoods = async () => {
    try {
      console.log('🔄 Carregando polígonos dos bairros...');
      setIsLoading(true);
      
      const { data, error } = await supabase
        .from('neighborhoods')
        .select(`id, name, polygon_coordinates, status`);

      if (error) throw error;

      const polygons: NeighborhoodPolygon[] = (data || []).map(n => {
        console.log(`📊 Processando bairro: ${n.name}`);

        // ✅ EXTRAÇÃO SEGURA DAS COORDENADAS DO GEOJSON
        let coordinates: number[][] = [];

        if (n.polygon_coordinates && typeof n.polygon_coordinates === 'object') {
          // Caso 1: Formato GeoJSON completo {type: "Polygon", coordinates: [...]}
          if (n.polygon_coordinates.type === 'Polygon' && 
              Array.isArray(n.polygon_coordinates.coordinates) &&
              n.polygon_coordinates.coordinates.length > 0) {
            
            coordinates = n.polygon_coordinates.coordinates[0];
            console.log(`✅ ${n.name}: ${coordinates.length} coordenadas do GeoJSON`);
          }
          // Caso 2: Já é o array direto (formato antigo)
          else if (Array.isArray(n.polygon_coordinates)) {
            coordinates = n.polygon_coordinates;
            console.log(`✅ ${n.name}: ${coordinates.length} coordenadas diretas`);
          }
        }

        // ✅ FALLBACK ROBUSTO
        if (!coordinates || !Array.isArray(coordinates) || coordinates.length === 0) {
          console.warn(`⚠️ ${n.name}: Sem coordenadas válidas, usando fallback`);
          coordinates = generateDefaultPolygon(n.name);
        }

        // ✅ CORREÇÃO CRÍTICA: GARANTIR QUE POLÍGONO ESTEJA FECHADO
        coordinates = ensurePolygonClosed(coordinates);
        
        // ✅ VERIFICAÇÃO FINAL DE SEGURANÇA
        if (!coordinates || coordinates.length < 3) {
          console.error(`❌ ${n.name}: Coordenadas insuficientes após processamento`);
          coordinates = generateDefaultPolygon(n.name);
        }

        // ✅ DEBUG: Verificar se polígono está realmente fechado
        const first = coordinates[0];
        const last = coordinates[coordinates.length - 1];
        const isClosed = first[0] === last[0] && first[1] === last[1];
        console.log(`📍 ${n.name}: ${coordinates.length} pontos | Fechado: ${isClosed}`);

        return {
          id: n.id,
          name: n.name,
          coordinates: coordinates,
          status: n.status || 'pending',
          color: getStatusColor(n.status || 'pending')
        };
      });

      console.log(`🎉 ${polygons.length} bairros processados com sucesso!`);
      
      // ✅ DEBUG FINAL: Verificar todos os polígonos
      polygons.forEach(p => {
        const first = p.coordinates[0];
        const last = p.coordinates[p.coordinates.length - 1];
        const isClosed = first[0] === last[0] && first[1] === last[1];
        console.log(`🔍 ${p.name}: ${p.coordinates.length} pts | Fechado: ${isClosed}`);
      });
      
      setNeighborhoods(polygons);

    } catch (error) {
      console.error('💥 Erro crítico ao carregar polígonos:', error);
      setNeighborhoods(getFallbackNeighborhoods());
    } finally {
      setIsLoading(false);
    }
  };

  // ✅ FUNÇÃO checkPolygonEntry COM PROTEÇÃO TOTAL
  const checkPolygonEntry = (location: Location.LocationObject) => {
    // ✅ VERIFICAÇÃO DE SEGURANÇA MÁXIMA
    if (isLoading) {
      console.log('⏳ Aguardando carregamento dos bairros...');
      return;
    }

    if (!neighborhoods || !Array.isArray(neighborhoods) || neighborhoods.length === 0) {
      console.warn('⚠️ Nenhum bairro carregado para verificação');
      return;
    }

    if (!location?.coords) {
      console.warn('⚠️ Localização inválida para verificação');
      return;
    }

    const currentPoint = point([location.coords.longitude, location.coords.latitude]);
    let insideNeighborhood: NeighborhoodPolygon | null = null;

    console.log(`🔍 Verificando ${neighborhoods.length} bairros...`);

    for (const neighborhood of neighborhoods) {
      // ✅ VERIFICAÇÃO EXTREMA DE SEGURANÇA
      if (!neighborhood || !neighborhood.coordinates || !Array.isArray(neighborhood.coordinates)) {
        console.warn(`⚠️ Bairro inválido: ${neighborhood?.name || 'unknown'}`);
        continue;
      }

      if (neighborhood.coordinates.length < 3) {
        console.warn(`⚠️ Bairro ${neighborhood.name} com coordenadas insuficientes: ${neighborhood.coordinates.length}`);
        continue;
      }

      try {
        // ✅ VERIFICAÇÃO FINAL: Garantir que polígono está fechado
        const closedCoordinates = ensurePolygonClosed(neighborhood.coordinates);
        const poly = polygon([closedCoordinates]);
        const isInside = booleanPointInPolygon(currentPoint, poly);

        if (isInside) {
          console.log(`📍 Dentro do bairro: ${neighborhood.name}`);
          insideNeighborhood = neighborhood;
          break;
        }
      } catch (error) {
        console.error(`❌ Erro ao verificar polígono do bairro ${neighborhood.name}:`, error);
        
        // ✅ DEBUG DETALHADO DO POLÍGONO PROBLEMÁTICO
        console.log('🔍 Debug do polígono problemático:', {
          name: neighborhood.name,
          coordinates: neighborhood.coordinates,
          first: neighborhood.coordinates[0],
          last: neighborhood.coordinates[neighborhood.coordinates.length - 1],
          isClosed: neighborhood.coordinates[0][0] === neighborhood.coordinates[neighborhood.coordinates.length - 1][0] && 
                   neighborhood.coordinates[0][1] === neighborhood.coordinates[neighborhood.coordinates.length - 1][1]
        });
        
        continue;
      }
    }

    // ----------- SAIU DO POLÍGONO -----------
    if (!insideNeighborhood) {
      if (lastNeighborhood.current && stayStartTime.current) {
        const timeInside = Date.now() - stayStartTime.current;
        if (timeInside >= 300000 && !hasMarkedCompleted.current) {
          updateNeighborhoodStatus(lastNeighborhood.current, "completed");
          console.log("✅ Bairro completado após 5min");
          hasMarkedCompleted.current = true;
        }
      }
      stayStartTime.current = null;
      entryStartTime.current = null;
      if (insideTimer.current) clearTimeout(insideTimer.current);
      return;
    }

    // ----------- ENTROU NO POLÍGONO -----------
    if (!entryStartTime.current || lastNeighborhood.current !== insideNeighborhood.id) {
      entryStartTime.current = Date.now();
      stayStartTime.current = Date.now();
      hasMarkedCompleted.current = false;

      if (insideTimer.current) clearTimeout(insideTimer.current);
      insideTimer.current = setTimeout(() => {
        handleNeighborhoodEntry(insideNeighborhood!);
      }, 7000);
    }
  };

  const generateDefaultPolygon = (neighborhoodName: string): number[][] => {
    const baseCoords = getNeighborhoodBaseCoords(neighborhoodName);
    const radius = 0.005;
    const polygonCoords = [
      [baseCoords.lng - radius, baseCoords.lat - radius],
      [baseCoords.lng + radius, baseCoords.lat - radius],
      [baseCoords.lng + radius, baseCoords.lat + radius],
      [baseCoords.lng - radius, baseCoords.lat + radius],
      [baseCoords.lng - radius, baseCoords.lat - radius], // ✅ JÁ FECHADO
    ];
    
    console.log(`🔧 Gerado polígono fallback para ${neighborhoodName}`);
    return polygonCoords;
  };

  const getNeighborhoodBaseCoords = (name: string) => {
    const coords: any = {
      'Centro': { lat: -22.2506, lng: -45.7081 },
      'Jardim Santo Antônio': { lat: -22.2600, lng: -45.7000 },
      'Monte Verde': { lat: -22.2580, lng: -45.6970 },
      'Monte Líbano': { lat: -22.2620, lng: -45.6980 },
      'Jardim dos Estados': { lat: -22.2500, lng: -45.6910 },
      'Monte Belo': { lat: -22.2595, lng: -45.6945 },
      'Loteamento Jardim Santana II': { lat: -22.2575, lng: -45.6910 },
      'Lot. Vianna': { lat: -22.2530, lng: -45.6880 },
      'Santana I': { lat: -22.2560, lng: -45.6935 },
      'Lot. Jairo Grillo': { lat: -22.2650, lng: -45.6940 },
      'Lot. do Valle 1': { lat: -22.2350, lng: -45.6990 },
      'Lot. do Valle 2': { lat: -22.2395, lng: -45.7025 },
      'Res. Bela Vista': { lat: -22.2335, lng: -45.7085 },
      'Arco Íris': { lat: -22.2350, lng: -45.7060 },
      'Boa Vista 1': { lat: -22.2380, lng: -45.7075 },
      'Juquita': { lat: -22.2415, lng: -45.7070 },
      'Boa Vista 2': { lat: -22.2350, lng: -45.7090 },
      'Jardim das Palmeiras': { lat: -22.2385, lng: -45.7105 },
      'Maristela': { lat: -22.2405, lng: -45.7105 },
      'Fernandes': { lat: -22.2460, lng: -45.7135 },
      'Rua Nova': { lat: -22.2495, lng: -45.7015 },
      'Eletrônica': { lat: -22.2565, lng: -45.7040 },
      'Delcides Teles': { lat: -22.2545, lng: -45.6990 },
      'Vila das Fontes': { lat: -22.2490, lng: -45.7000 },
      'Vista Alegre': { lat: -22.2550, lng: -45.7020 },
      'Novo Horizonte': { lat: -22.2340, lng: -45.7095 },
      'Anchieta': { lat: -22.2330, lng: -45.7035 },
      'José Gonçalves Mendes': { lat: -22.2225, lng: -45.7260 },
      'Pedro Sancho Vilela': { lat: -22.2240, lng: -45.7220 },
      'Marcos Baracat': { lat: -22.2228, lng: -45.7215 },
      'Recanto das Margaridas': { lat: -22.2250, lng: -45.7180 },
      'São Benedito': { lat: -22.2218, lng: -45.7185 },
      'São Roque': { lat: -22.2245, lng: -45.7155 },
      'Santa Felicaide': { lat: -22.2265, lng: -45.7155 },
      'Ozório Machado': { lat: -22.2440, lng: -45.7100 },
      'Jardim Beira Rio': { lat: -22.2420, lng: -45.7185 },
      'Vila Operaria': { lat: -22.2355, lng: -45.7025 },
    };
    
    return coords[name] || { lat: -22.2506, lng: -45.7081 };
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'pending': return '#94a3b8';
      case 'in_progress': return '#3b82f6';
      case 'completed': return '#10b981';
      default: return '#94a3b8';
    }
  };

  const startLocationTracking = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.warn('❌ Permissão de localização negada');
        return;
      }

      console.log('📍 Iniciando rastreamento de localização...');
      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000,
          distanceInterval: 10,
        },
        handleLocationUpdate
      );
    } catch (error) {
      console.error('❌ Erro ao iniciar tracking:', error);
    }
  };

  const stopLocationTracking = () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (insideTimer.current) clearTimeout(insideTimer.current);
    entryStartTime.current = null;
    stayStartTime.current = null;
    hasMarkedCompleted.current = false;
    console.log('🛑 Rastreamento de localização parado');
  };

  const handleLocationUpdate = (location: Location.LocationObject) => {
    setCurrentLocation(location);
    if (isDriverMode) {
      updateTruckLocation(location);
      checkPolygonEntry(location);
    }
  };

  const updateTruckLocation = async (location: Location.LocationObject) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('❌ Usuário não autenticado');
        return;
      }

      const truckData = {
        driver_id: user.id,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        heading: location.coords.heading || 0,
        speed: location.coords.speed ? location.coords.speed * 3.6 : 0,
        timestamp: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      console.log('📍 Atualizando localização do caminhão:', truckData);

      const { error } = await supabase
        .from('truck_locations')
        .upsert(truckData, {
          onConflict: 'driver_id'
        });

      if (error) {
        console.error('❌ Erro no upsert:', error);
      } else {
        console.log('✅ Localização do caminhão salva com sucesso');
      }

    } catch (error) {
      console.error('❌ Erro ao atualizar localização:', error);
    }
  };

  const handleNeighborhoodEntry = async (neighborhood: NeighborhoodPolygon) => {
    try {
      lastNeighborhood.current = neighborhood.id;
      stayStartTime.current = Date.now();

      await updateNeighborhoodStatus(neighborhood.id, 'in_progress');
      await sendNeighborhoodNotifications(neighborhood.id);

      setCurrentNeighborhood(neighborhood.id);

      console.log(`🚛 Caminhão entrou no bairro: ${neighborhood.name}`);
    } catch (error) {
      console.error('❌ Erro ao processar entrada no bairro:', error);
    }
  };

  const updateNeighborhoodStatus = async (neighborhoodId: string, status: string) => {
    try {
      await supabase
        .from('neighborhoods')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', neighborhoodId);
      console.log(`✅ Status do bairro ${neighborhoodId} atualizado para: ${status}`);
    } catch (error) {
      console.error('❌ Erro ao atualizar status do bairro:', error);
    }
  };

  const sendNeighborhoodNotifications = async (neighborhoodId: string) => {
    try {
      const { data: users } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('neighborhood_id', neighborhoodId)
        .eq('notifications_enabled', true);

      if (!users?.length) return;

      const notifications = users.map(user => ({
        user_id: user.id,
        neighborhood_id: neighborhoodId,
        type: 'entered',
        title: 'Caminhão no seu bairro! 🚛',
        message: 'O caminhão de coleta entrou no seu bairro. Coloque o lixo para fora.',
        data: { neighborhood_id: neighborhoodId },
        status: 'pending'
      }));

      await supabase.from('notifications').insert(notifications);

      console.log(`📢 Enviadas ${notifications.length} notificações`);
    } catch (error) {
      console.error('❌ Erro ao enviar notificações:', error);
    }
  };

  const getFallbackNeighborhoods = (): NeighborhoodPolygon[] => {
    console.log('🔄 Usando fallback de bairros...');
    const fallbackNeighborhoods = ['Centro', 'Jardim Santo Antônio', 'Monte Verde'];
    
    return fallbackNeighborhoods.map(name => ({
      id: `fallback-${name}`,
      name,
      coordinates: generateDefaultPolygon(name),
      status: 'pending',
      color: '#94a3b8'
    }));
  };

  return {
    currentLocation,
    currentNeighborhood,
    neighborhoods,
    isLoading,
    startLocationTracking,
    stopLocationTracking,
    loadNeighborhoods
  };
}