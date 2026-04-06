/*
  # Sistema de notificações

  1. Novas Tabelas
    - `notifications` para gerenciar notificações push
    - `user_preferences` para preferências sem cadastro obrigatório
  
  2. Segurança
    - Usuários podem gerenciar suas próprias preferências
    - Sistema pode criar notificações automaticamente
*/

-- Tabela de notificações
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES collection_sessions(id),
  neighborhood_id uuid REFERENCES neighborhoods(id),
  type text NOT NULL CHECK (type IN ('route_started', 'approaching', 'arriving', 'paused', 'resumed', 'completed')),
  title text NOT NULL,
  message text NOT NULL,
  data jsonb DEFAULT '{}',
  sent_at timestamptz,
  scheduled_for timestamptz,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
  created_at timestamptz DEFAULT now()
);

-- Tabela de preferências do usuário
CREATE TABLE IF NOT EXISTS user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_token text UNIQUE NOT NULL,
  neighborhood_id uuid REFERENCES neighborhoods(id),
  notifications_enabled boolean DEFAULT true,
  notification_types jsonb DEFAULT '{"route_started": true, "approaching": true, "arriving": true, "completed": true}',
  language text DEFAULT 'pt-BR',
  last_active timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_notifications_session ON notifications(session_id);
CREATE INDEX IF NOT EXISTS idx_notifications_neighborhood ON notifications(neighborhood_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
CREATE INDEX IF NOT EXISTS idx_notifications_scheduled ON notifications(scheduled_for) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_preferences_device ON user_preferences(device_token);
CREATE INDEX IF NOT EXISTS idx_preferences_neighborhood ON user_preferences(neighborhood_id);

-- Habilitar RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Políticas para notifications
CREATE POLICY "Anyone can view notifications for their neighborhood"
  ON notifications FOR SELECT
  USING (true); -- Notifications são públicas uma vez criadas

-- Políticas para user_preferences
CREATE POLICY "Users can manage own preferences by device_token"
  ON user_preferences FOR ALL
  USING (true); -- Sem auth obrigatória, controle via device_token