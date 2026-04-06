# 🗄️ Estrutura do Banco de Dados - Sistema de Coleta de Lixo

## 📋 Visão Geral das Tabelas

O banco de dados foi projetado para ser eficiente, escalável e suportar operações em tempo real. Utiliza PostgreSQL via Supabase com Row Level Security (RLS) habilitado.

## 📊 Tabelas do Sistema

### 1. **neighborhoods** (Bairros)
Armazena todos os bairros de Santa Rita do Sapucaí.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `name` | text | Nome do bairro | NOT NULL |
| `slug` | text | Nome formatado para URLs | UNIQUE, NOT NULL |
| `estimated_duration` | interval | Tempo estimado de coleta | DEFAULT '30 minutes' |
| `population` | integer | População aproximada | DEFAULT 0 |
| `area_km2` | decimal | Área em km² | DEFAULT 0 |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |
| `updated_at` | timestamptz | Última atualização | DEFAULT now() |

```sql
-- Índices para otimização
CREATE INDEX idx_neighborhoods_slug ON neighborhoods(slug);
CREATE INDEX idx_neighborhoods_name ON neighborhoods(name);
```

### 2. **routes** (Rotas)
Define as rotas de coleta criadas pelos motoristas.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `name` | text | Nome da rota | NOT NULL |
| `description` | text | Descrição detalhada | DEFAULT '' |
| `driver_id` | uuid | ID do motorista responsável | REFERENCES auth.users(id) |
| `is_active` | boolean | Rota ativa no sistema | DEFAULT true |
| `estimated_duration` | interval | Duração estimada total | DEFAULT '4 hours' |
| `start_time` | time | Horário de início padrão | DEFAULT '07:00' |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |
| `updated_at` | timestamptz | Última atualização | DEFAULT now() |

```sql
-- Índices para otimização
CREATE INDEX idx_routes_driver ON routes(driver_id);
CREATE INDEX idx_routes_active ON routes(is_active) WHERE is_active = true;
```

### 3. **route_neighborhoods** (Relação Rota-Bairros)
Conecta rotas com seus bairros e define a ordem de visitação.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `route_id` | uuid | ID da rota | REFERENCES routes(id) ON DELETE CASCADE |
| `neighborhood_id` | uuid | ID do bairro | REFERENCES neighborhoods(id) ON DELETE CASCADE |
| `order_sequence` | integer | Ordem na rota | NOT NULL |
| `estimated_arrival` | time | Horário estimado de chegada | |
| `notes` | text | Observações específicas | DEFAULT '' |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |

```sql
-- Constraint para garantir ordem única por rota
ALTER TABLE route_neighborhoods 
ADD CONSTRAINT unique_route_order UNIQUE (route_id, order_sequence);

-- Índices para otimização
CREATE INDEX idx_route_neighborhoods_route ON route_neighborhoods(route_id);
CREATE INDEX idx_route_neighborhoods_order ON route_neighborhoods(route_id, order_sequence);
```

### 4. **drivers** (Motoristas)
Informações complementares dos motoristas (extends auth.users).

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | ID do usuário (auth.users) | PRIMARY KEY, REFERENCES auth.users(id) |
| `employee_id` | text | Matrícula do funcionário | UNIQUE, NOT NULL |
| `full_name` | text | Nome completo | NOT NULL |
| `phone` | text | Telefone de contato | |
| `license_number` | text | Número da CNH | NOT NULL |
| `license_category` | text | Categoria da CNH | NOT NULL |
| `hire_date` | date | Data de contratação | DEFAULT CURRENT_DATE |
| `is_active` | boolean | Motorista ativo | DEFAULT true |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |
| `updated_at` | timestamptz | Última atualização | DEFAULT now() |

### 5. **collection_sessions** (Sessões de Coleta)
Registra cada execução de uma rota pelo motorista.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `route_id` | uuid | ID da rota executada | REFERENCES routes(id) |
| `driver_id` | uuid | ID do motorista | REFERENCES drivers(id) |
| `session_date` | date | Data da coleta | DEFAULT CURRENT_DATE |
| `started_at` | timestamptz | Início da coleta | |
| `paused_at` | timestamptz | Última pausa | |
| `resumed_at` | timestamptz | Última retomada | |
| `completed_at` | timestamptz | Conclusão da coleta | |
| `status` | text | Status atual | CHECK (status IN ('pending', 'active', 'paused', 'completed', 'cancelled')) |
| `total_duration` | interval | Duração total efetiva | |
| `distance_km` | decimal | Distância percorrida | |
| `observations` | text | Observações da sessão | DEFAULT '' |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |

```sql
-- Índices para otimização
CREATE INDEX idx_sessions_route_date ON collection_sessions(route_id, session_date);
CREATE INDEX idx_sessions_driver ON collection_sessions(driver_id);
CREATE INDEX idx_sessions_status ON collection_sessions(status);
CREATE INDEX idx_sessions_active ON collection_sessions(status) WHERE status = 'active';
```

### 6. **gps_tracking** (Rastreamento GPS)
Armazena a localização em tempo real dos caminhões durante a coleta.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `session_id` | uuid | ID da sessão de coleta | REFERENCES collection_sessions(id) ON DELETE CASCADE |
| `latitude` | decimal | Latitude GPS | NOT NULL |
| `longitude` | decimal | Longitude GPS | NOT NULL |
| `accuracy` | decimal | Precisão em metros | DEFAULT 0 |
| `speed` | decimal | Velocidade em km/h | DEFAULT 0 |
| `heading` | decimal | Direção (0-360°) | DEFAULT 0 |
| `recorded_at` | timestamptz | Timestamp da localização | DEFAULT now() |

```sql
-- Índice geoespacial para consultas de proximidade
CREATE INDEX idx_gps_location ON gps_tracking USING GIST (
  ll_to_earth(latitude::float8, longitude::float8)
);

-- Índices para otimização temporal
CREATE INDEX idx_gps_session_time ON gps_tracking(session_id, recorded_at DESC);
CREATE INDEX idx_gps_recent ON gps_tracking(recorded_at DESC);
```

### 7. **notifications** (Notificações)
Sistema de notificações push para moradores e motoristas.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `session_id` | uuid | ID da sessão relacionada | REFERENCES collection_sessions(id) |
| `neighborhood_id` | uuid | Bairro de destino | REFERENCES neighborhoods(id) |
| `type` | text | Tipo da notificação | CHECK (type IN ('route_started', 'approaching', 'arriving', 'paused', 'resumed', 'completed')) |
| `title` | text | Título da notificação | NOT NULL |
| `message` | text | Conteúdo da mensagem | NOT NULL |
| `data` | jsonb | Dados extras (JSON) | DEFAULT '{}' |
| `sent_at` | timestamptz | Quando foi enviada | |
| `scheduled_for` | timestamptz | Agendamento | |
| `status` | text | Status do envio | DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')) |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |

### 8. **user_preferences** (Preferências do Usuário)
Configurações dos moradores (sem cadastro obrigatório).

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `device_token` | text | Token do dispositivo | UNIQUE, NOT NULL |
| `neighborhood_id` | uuid | Bairro selecionado | REFERENCES neighborhoods(id) |
| `notifications_enabled` | boolean | Notificações ativas | DEFAULT true |
| `notification_types` | jsonb | Tipos de notificação | DEFAULT '{"route_started": true, "approaching": true, "arriving": true, "completed": true}' |
| `language` | text | Idioma preferido | DEFAULT 'pt-BR' |
| `last_active` | timestamptz | Última atividade | DEFAULT now() |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |
| `updated_at` | timestamptz | Última atualização | DEFAULT now() |

### 9. **system_logs** (Logs do Sistema)
Auditoria e monitoramento das operações.

| Campo | Tipo | Descrição | Constraints |
|-------|------|-----------|-------------|
| `id` | uuid | Identificador único | PRIMARY KEY, DEFAULT gen_random_uuid() |
| `level` | text | Nível do log | CHECK (level IN ('info', 'warning', 'error', 'critical')) |
| `category` | text | Categoria | NOT NULL |
| `message` | text | Mensagem do log | NOT NULL |
| `data` | jsonb | Dados extras | DEFAULT '{}' |
| `user_id` | uuid | Usuário relacionado | |
| `session_id` | uuid | Sessão relacionada | |
| `ip_address` | inet | IP de origem | |
| `user_agent` | text | Navegador/App | |
| `created_at` | timestamptz | Data de criação | DEFAULT now() |

## 🔐 Políticas de Segurança (RLS)

### Configuração Geral
Todas as tabelas têm Row Level Security habilitado:

```sql
-- Aplicar RLS em todas as tabelas
ALTER TABLE neighborhoods ENABLE ROW LEVEL SECURITY;
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_neighborhoods ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_logs ENABLE ROW LEVEL SECURITY;
```

### Políticas de Acesso

#### Acesso Público (Moradores)
```sql
-- Moradores podem ver bairros, rotas ativas e sessões
CREATE POLICY "Public can view neighborhoods" ON neighborhoods FOR SELECT USING (true);
CREATE POLICY "Public can view active routes" ON routes FOR SELECT USING (is_active = true);
CREATE POLICY "Public can view route neighborhoods" ON route_neighborhoods FOR SELECT USING (true);
CREATE POLICY "Public can view active sessions" ON collection_sessions FOR SELECT USING (status = 'active');
CREATE POLICY "Public can view recent GPS data" ON gps_tracking FOR SELECT USING (
  recorded_at > now() - interval '2 hours'
);
```

#### Acesso Motoristas
```sql
-- Motoristas podem gerenciar suas próprias rotas
CREATE POLICY "Drivers can manage own routes" ON routes FOR ALL USING (
  driver_id = auth.uid() OR auth.uid() IN (SELECT id FROM drivers WHERE is_active = true)
);

-- Motoristas podem gerenciar sessões de suas rotas
CREATE POLICY "Drivers can manage own sessions" ON collection_sessions FOR ALL USING (
  driver_id = auth.uid()
);

-- Motoristas podem inserir dados GPS durante sessões ativas
CREATE POLICY "Drivers can insert GPS data" ON gps_tracking FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM collection_sessions 
    WHERE id = session_id 
    AND driver_id = auth.uid() 
    AND status = 'active'
  )
);
```

## 📊 Triggers e Funções

### Atualização Automática de Timestamps
```sql
-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Aplicar triggers
CREATE TRIGGER update_neighborhoods_updated_at BEFORE UPDATE ON neighborhoods FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_routes_updated_at BEFORE UPDATE ON routes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_drivers_updated_at BEFORE UPDATE ON drivers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Notificações Automáticas
```sql
-- Função para criar notificações automáticas
CREATE OR REPLACE FUNCTION create_collection_notifications()
RETURNS TRIGGER AS $$
DECLARE
  neighborhood_record RECORD;
BEGIN
  -- Para cada bairro da rota, criar notificação
  FOR neighborhood_record IN (
    SELECT n.* FROM neighborhoods n
    JOIN route_neighborhoods rn ON n.id = rn.neighborhood_id
    WHERE rn.route_id = NEW.route_id
  ) LOOP
    INSERT INTO notifications (session_id, neighborhood_id, type, title, message)
    VALUES (
      NEW.id,
      neighborhood_record.id,
      CASE 
        WHEN NEW.status = 'active' THEN 'route_started'
        WHEN NEW.status = 'paused' THEN 'paused'
        WHEN NEW.status = 'completed' THEN 'completed'
      END,
      CASE 
        WHEN NEW.status = 'active' THEN 'Coleta Iniciada!'
        WHEN NEW.status = 'paused' THEN 'Coleta Pausada'
        WHEN NEW.status = 'completed' THEN 'Coleta Concluída'
      END,
      CASE 
        WHEN NEW.status = 'active' THEN 'A coleta de lixo iniciou em sua região.'
        WHEN NEW.status = 'paused' THEN 'A coleta foi pausada temporariamente.'
        WHEN NEW.status = 'completed' THEN 'A coleta foi concluída no seu bairro.'
      END
    );
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para notificações automáticas
CREATE TRIGGER trigger_collection_notifications
AFTER UPDATE OF status ON collection_sessions
FOR EACH ROW EXECUTE FUNCTION create_collection_notifications();
```

## 🔍 Views Úteis

### Vista de Rotas Completas
```sql
CREATE VIEW routes_with_neighborhoods AS
SELECT 
  r.id,
  r.name,
  r.description,
  r.driver_id,
  d.full_name as driver_name,
  r.is_active,
  r.estimated_duration,
  r.start_time,
  ARRAY_AGG(
    json_build_object(
      'id', n.id,
      'name', n.name,
      'order_sequence', rn.order_sequence,
      'estimated_arrival', rn.estimated_arrival,
      'notes', rn.notes
    ) ORDER BY rn.order_sequence
  ) as neighborhoods,
  COUNT(rn.neighborhood_id) as total_neighborhoods
FROM routes r
LEFT JOIN drivers d ON r.driver_id = d.id
LEFT JOIN route_neighborhoods rn ON r.id = rn.route_id
LEFT JOIN neighborhoods n ON rn.neighborhood_id = n.id
WHERE r.is_active = true
GROUP BY r.id, d.full_name;
```

### Vista de Status Atual das Coletas
```sql
CREATE VIEW current_collection_status AS
SELECT 
  n.id as neighborhood_id,
  n.name as neighborhood_name,
  r.name as route_name,
  cs.status as collection_status,
  cs.started_at,
  cs.completed_at,
  gt.latitude as truck_latitude,
  gt.longitude as truck_longitude,
  gt.recorded_at as last_gps_update
FROM neighborhoods n
LEFT JOIN route_neighborhoods rn ON n.id = rn.neighborhood_id
LEFT JOIN routes r ON rn.route_id = r.id
LEFT JOIN collection_sessions cs ON r.id = cs.route_id 
  AND cs.session_date = CURRENT_DATE 
  AND cs.status IN ('active', 'paused')
LEFT JOIN LATERAL (
  SELECT latitude, longitude, recorded_at
  FROM gps_tracking 
  WHERE session_id = cs.id 
  ORDER BY recorded_at DESC 
  LIMIT 1
) gt ON true
WHERE r.is_active = true OR r.is_active IS NULL;
```

Este banco de dados fornece uma base sólida e escalável para o sistema de coleta de lixo, com foco em performance, segurança e facilidade de manutenção.