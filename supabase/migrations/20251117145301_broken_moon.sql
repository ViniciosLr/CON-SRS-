/*
  # Criação da tabela de sessões de coleta

  1. Nova Tabela
    - `collection_sessions` para registrar cada execução de rota
    - Campos para controle de status e timing da coleta
  
  2. Segurança
    - Motoristas podem gerenciar suas próprias sessões
    - Leitura pública para sessões ativas
*/

CREATE TABLE IF NOT EXISTS collection_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES routes(id),
  driver_id uuid NOT NULL REFERENCES drivers(id),
  session_date date DEFAULT CURRENT_DATE,
  started_at timestamptz,
  paused_at timestamptz,
  resumed_at timestamptz,
  completed_at timestamptz,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'completed', 'cancelled')),
  total_duration interval,
  distance_km decimal,
  observations text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- Índices para otimização
CREATE INDEX IF NOT EXISTS idx_sessions_route_date ON collection_sessions(route_id, session_date);
CREATE INDEX IF NOT EXISTS idx_sessions_driver ON collection_sessions(driver_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON collection_sessions(status);
CREATE INDEX IF NOT EXISTS idx_sessions_active ON collection_sessions(status) WHERE status = 'active';

-- Habilitar RLS
ALTER TABLE collection_sessions ENABLE ROW LEVEL SECURITY;

-- Políticas de segurança
CREATE POLICY "Anyone can view active sessions"
  ON collection_sessions FOR SELECT
  USING (status IN ('active', 'paused'));

CREATE POLICY "Drivers can manage own sessions"
  ON collection_sessions FOR ALL
  USING (driver_id = auth.uid());