/*
  # Tabelas para sistema de mapas

  1. Novas Tabelas
    - `truck_locations` para localização em tempo real dos caminhões
    - `service_requests` para solicitações de coleta
    - Adicionar campos de polígono aos bairros existentes
  
  2. Segurança
    - RLS habilitado
    - Políticas apropriadas para cada perfil
*/

-- Adicionar campos de polígono à tabela neighborhoods existente
ALTER TABLE neighborhoods 
ADD COLUMN IF NOT EXISTS polygon_coordinates jsonb,
ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed'));

-- Tabela de localização dos caminhões
CREATE TABLE IF NOT EXISTS truck_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES drivers(id),
  latitude decimal NOT NULL,
  longitude decimal NOT NULL,
  heading decimal DEFAULT 0,
  speed decimal DEFAULT 0,
  timestamp timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabela de solicitações de serviço
CREATE TABLE IF NOT EXISTS service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  neighborhood_id uuid REFERENCES neighborhoods(id),
  latitude decimal NOT NULL,
  longitude decimal NOT NULL,
  address text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'notified', 'collected')),
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Índices para otimização
CREATE INDEX IF NOT EXISTS idx_truck_locations_driver ON truck_locations(driver_id);
CREATE INDEX IF NOT EXISTS idx_truck_locations_timestamp ON truck_locations(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_service_requests_status ON service_requests(status);
CREATE INDEX IF NOT EXISTS idx_service_requests_neighborhood ON service_requests(neighborhood_id);
CREATE INDEX IF NOT EXISTS idx_neighborhoods_status ON neighborhoods(status);

-- Habilitar RLS
ALTER TABLE truck_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_requests ENABLE ROW LEVEL SECURITY;

-- Políticas para truck_locations
CREATE POLICY "Anyone can view truck locations"
  ON truck_locations FOR SELECT
  USING (true);

CREATE POLICY "Drivers can update own location"
  ON truck_locations FOR ALL
  USING (driver_id = auth.uid());

-- Políticas para service_requests
CREATE POLICY "Anyone can view service requests"
  ON service_requests FOR SELECT
  USING (true);

CREATE POLICY "Users can create service requests"
  ON service_requests FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Drivers can update service requests"
  ON service_requests FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM drivers 
      WHERE id = auth.uid() 
      AND is_active = true
    )
  );

-- Função para atualizar updated_at automaticamente
CREATE TRIGGER update_truck_locations_updated_at 
  BEFORE UPDATE ON truck_locations 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_service_requests_updated_at 
  BEFORE UPDATE ON service_requests 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Inserir polígonos padrão para os bairros existentes
UPDATE neighborhoods SET polygon_coordinates = 
  CASE name
    WHEN 'Centro' THEN '[
      [-45.7131, -22.2456], [-45.7031, -22.2456], 
      [-45.7031, -22.2556], [-45.7131, -22.2556], 
      [-45.7131, -22.2456]
    ]'::jsonb
    WHEN 'São João' THEN '[
      [-45.7081, -22.2406], [-45.6981, -22.2406], 
      [-45.6981, -22.2506], [-45.7081, -22.2506], 
      [-45.7081, -22.2406]
    ]'::jsonb
    WHEN 'Santa Rita' THEN '[
      [-45.7181, -22.2506], [-45.7081, -22.2506], 
      [-45.7081, -22.2606], [-45.7181, -22.2606], 
      [-45.7181, -22.2506]
    ]'::jsonb
    ELSE '[
      [-45.7131, -22.2456], [-45.7031, -22.2456], 
      [-45.7031, -22.2556], [-45.7131, -22.2556], 
      [-45.7131, -22.2456]
    ]'::jsonb
  END
WHERE polygon_coordinates IS NULL;