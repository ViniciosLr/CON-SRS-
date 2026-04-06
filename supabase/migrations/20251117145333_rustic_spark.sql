/*
  # Views úteis para consultas otimizadas

  1. Views
    - `routes_with_neighborhoods` - Rotas completas com bairros
    - `current_collection_status` - Status atual das coletas
    - `active_trucks_location` - Localização atual dos caminhões ativos
*/

-- View de rotas completas com bairros
CREATE OR REPLACE VIEW routes_with_neighborhoods AS
SELECT 
  r.id,
  r.name,
  r.description,
  r.driver_id,
  d.full_name as driver_name,
  r.is_active,
  r.estimated_duration,
  r.start_time,
  COALESCE(
    json_agg(
      json_build_object(
        'id', n.id,
        'name', n.name,
        'slug', n.slug,
        'order_sequence', rn.order_sequence,
        'estimated_arrival', rn.estimated_arrival,
        'notes', rn.notes
      ) ORDER BY rn.order_sequence
    ) FILTER (WHERE n.id IS NOT NULL), 
    '[]'::json
  ) as neighborhoods,
  COUNT(rn.neighborhood_id) as total_neighborhoods,
  r.created_at,
  r.updated_at
FROM routes r
LEFT JOIN drivers d ON r.driver_id = d.id
LEFT JOIN route_neighborhoods rn ON r.id = rn.route_id
LEFT JOIN neighborhoods n ON rn.neighborhood_id = n.id
GROUP BY r.id, d.full_name;

-- View do status atual das coletas por bairro
CREATE OR REPLACE VIEW current_collection_status AS
SELECT 
  n.id as neighborhood_id,
  n.name as neighborhood_name,
  n.slug as neighborhood_slug,
  r.id as route_id,
  r.name as route_name,
  COALESCE(cs.status, 'no_collection') as collection_status,
  cs.started_at,
  cs.paused_at,
  cs.completed_at,
  cs.session_date,
  gt.latitude as truck_latitude,
  gt.longitude as truck_longitude,
  gt.recorded_at as last_gps_update,
  gt.speed as truck_speed,
  gt.heading as truck_heading
FROM neighborhoods n
LEFT JOIN route_neighborhoods rn ON n.id = rn.neighborhood_id
LEFT JOIN routes r ON rn.route_id = r.id AND r.is_active = true
LEFT JOIN collection_sessions cs ON r.id = cs.route_id 
  AND cs.session_date = CURRENT_DATE 
  AND cs.status IN ('active', 'paused')
LEFT JOIN LATERAL (
  SELECT latitude, longitude, recorded_at, speed, heading
  FROM gps_tracking 
  WHERE session_id = cs.id 
  ORDER BY recorded_at DESC 
  LIMIT 1
) gt ON true
ORDER BY n.name;

-- View de caminhões ativos com localização atual
CREATE OR REPLACE VIEW active_trucks_location AS
SELECT 
  cs.id as session_id,
  cs.route_id,
  r.name as route_name,
  cs.driver_id,
  d.full_name as driver_name,
  cs.status,
  cs.started_at,
  gt.latitude,
  gt.longitude,
  gt.accuracy,
  gt.speed,
  gt.heading,
  gt.recorded_at as last_update,
  EXTRACT(EPOCH FROM (now() - gt.recorded_at)) as seconds_since_update
FROM collection_sessions cs
JOIN routes r ON cs.route_id = r.id
JOIN drivers d ON cs.driver_id = d.id
JOIN LATERAL (
  SELECT latitude, longitude, accuracy, speed, heading, recorded_at
  FROM gps_tracking 
  WHERE session_id = cs.id 
  ORDER BY recorded_at DESC 
  LIMIT 1
) gt ON true
WHERE cs.status IN ('active', 'paused')
  AND cs.session_date = CURRENT_DATE
  AND gt.recorded_at > now() - interval '10 minutes'; -- Apenas dados recentes