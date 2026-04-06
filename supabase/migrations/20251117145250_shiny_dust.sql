/*
  # Criação das tabelas de motoristas e rotas

  1. Novas Tabelas
    - `drivers` para informações complementares dos motoristas
    - `routes` para as rotas de coleta
    - `route_neighborhoods` para relacionar rotas com bairros
  
  2. Segurança
    - Habilitar RLS em todas as tabelas
    - Motoristas podem gerenciar suas próprias rotas
    - Leitura pública para rotas ativas
*/

-- Tabela de motoristas (extensão de auth.users)
CREATE TABLE IF NOT EXISTS drivers (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  employee_id text UNIQUE NOT NULL,
  full_name text NOT NULL,
  phone text,
  license_number text NOT NULL,
  license_category text NOT NULL DEFAULT 'D',
  hire_date date DEFAULT CURRENT_DATE,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabela de rotas
CREATE TABLE IF NOT EXISTS routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  driver_id uuid REFERENCES drivers(id),
  is_active boolean DEFAULT true,
  estimated_duration interval DEFAULT '4 hours',
  start_time time DEFAULT '07:00',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabela de relacionamento rotas-bairros
CREATE TABLE IF NOT EXISTS route_neighborhoods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  neighborhood_id uuid NOT NULL REFERENCES neighborhoods(id) ON DELETE CASCADE,
  order_sequence integer NOT NULL,
  estimated_arrival time,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  
  CONSTRAINT unique_route_order UNIQUE (route_id, order_sequence)
);

-- Índices para otimização
CREATE INDEX IF NOT EXISTS idx_routes_driver ON routes(driver_id);
CREATE INDEX IF NOT EXISTS idx_routes_active ON routes(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_route_neighborhoods_route ON route_neighborhoods(route_id);
CREATE INDEX IF NOT EXISTS idx_route_neighborhoods_order ON route_neighborhoods(route_id, order_sequence);

-- Habilitar RLS
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_neighborhoods ENABLE ROW LEVEL SECURITY;

-- Políticas de segurança para drivers
CREATE POLICY "Drivers can view own profile"
  ON drivers FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Drivers can update own profile"
  ON drivers FOR UPDATE
  USING (id = auth.uid());

-- Políticas de segurança para routes
CREATE POLICY "Anyone can view active routes"
  ON routes FOR SELECT
  USING (is_active = true);

CREATE POLICY "Drivers can manage own routes"
  ON routes FOR ALL
  USING (driver_id = auth.uid());

-- Políticas de segurança para route_neighborhoods
CREATE POLICY "Anyone can view route neighborhoods"
  ON route_neighborhoods FOR SELECT
  USING (true);

CREATE POLICY "Drivers can manage route neighborhoods"
  ON route_neighborhoods FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM routes 
      WHERE id = route_id 
      AND driver_id = auth.uid()
    )
  );

-- Inserir dados de exemplo
INSERT INTO routes (name, description, estimated_duration, start_time) VALUES
  ('Rota Centro-Norte', 'Coleta nos bairros centrais e zona norte', '3 hours 30 minutes', '07:00'),
  ('Rota Sul-Leste', 'Coleta na zona sul e leste da cidade', '4 hours', '07:30'),
  ('Rota Industrial', 'Coleta na zona industrial e bairros adjacentes', '4 hours 30 minutes', '06:30')
ON CONFLICT DO NOTHING;