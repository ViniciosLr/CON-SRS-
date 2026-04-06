/*
  # Criação da tabela de rastreamento GPS

  1. Nova Tabela
    - `gps_tracking` para armazenar localização em tempo real
    - Otimizada para inserções frequentes e consultas geoespaciais
  
  2. Segurança
    - Motoristas podem inserir dados GPS apenas durante sessões ativas
    - Leitura pública para dados recentes
*/

CREATE TABLE IF NOT EXISTS gps_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES collection_sessions(id) ON DELETE CASCADE,
  latitude decimal NOT NULL,
  longitude decimal NOT NULL,
  accuracy decimal DEFAULT 0,
  speed decimal DEFAULT 0,
  heading decimal DEFAULT 0,
  recorded_at timestamptz DEFAULT now()
);

-- Índices para otimização geoespacial e temporal
CREATE INDEX IF NOT EXISTS idx_gps_session_time ON gps_tracking(session_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_gps_recent ON gps_tracking(recorded_at DESC);

-- Habilitar RLS
ALTER TABLE gps_tracking ENABLE ROW LEVEL SECURITY;

-- Políticas de segurança
CREATE POLICY "Anyone can view recent GPS data"
  ON gps_tracking FOR SELECT
  USING (recorded_at > now() - interval '2 hours');

CREATE POLICY "Drivers can insert GPS data during active sessions"
  ON gps_tracking FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM collection_sessions 
      WHERE id = session_id 
      AND driver_id = auth.uid() 
      AND status IN ('active', 'paused')
    )
  );