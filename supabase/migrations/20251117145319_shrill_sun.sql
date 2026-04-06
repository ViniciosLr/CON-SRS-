/*
  # Triggers e funções auxiliares

  1. Funções
    - Atualização automática de updated_at
    - Criação automática de notificações
    - Cálculo de duração de sessões
  
  2. Triggers
    - Auto-update timestamps
    - Notificações automáticas
    - Validações de dados
*/

-- Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Aplicar triggers de updated_at
CREATE TRIGGER update_neighborhoods_updated_at 
  BEFORE UPDATE ON neighborhoods 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_routes_updated_at 
  BEFORE UPDATE ON routes 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_drivers_updated_at 
  BEFORE UPDATE ON drivers 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at 
  BEFORE UPDATE ON user_preferences 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Função para criar notificações automáticas quando status da sessão muda
CREATE OR REPLACE FUNCTION create_collection_notifications()
RETURNS TRIGGER AS $$
DECLARE
  neighborhood_record RECORD;
  notification_type text;
  notification_title text;
  notification_message text;
BEGIN
  -- Determinar tipo de notificação baseado no status
  CASE NEW.status
    WHEN 'active' THEN
      notification_type := 'route_started';
      notification_title := 'Coleta Iniciada! 🚛';
      notification_message := 'A coleta de lixo iniciou em sua região.';
    WHEN 'paused' THEN
      notification_type := 'paused';
      notification_title := 'Coleta Pausada ⏸️';
      notification_message := 'A coleta foi pausada temporariamente.';
    WHEN 'completed' THEN
      notification_type := 'completed';
      notification_title := 'Coleta Concluída ✅';
      notification_message := 'A coleta foi concluída no seu bairro.';
    ELSE
      RETURN NEW; -- Não criar notificação para outros status
  END CASE;

  -- Para cada bairro da rota, criar notificação
  FOR neighborhood_record IN (
    SELECT n.* FROM neighborhoods n
    JOIN route_neighborhoods rn ON n.id = rn.neighborhood_id
    WHERE rn.route_id = NEW.route_id
    ORDER BY rn.order_sequence
  ) LOOP
    INSERT INTO notifications (session_id, neighborhood_id, type, title, message, data)
    VALUES (
      NEW.id,
      neighborhood_record.id,
      notification_type,
      notification_title,
      notification_message,
      json_build_object(
        'route_id', NEW.route_id,
        'session_date', NEW.session_date,
        'neighborhood_name', neighborhood_record.name
      )
    );
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para notificações automáticas
CREATE TRIGGER trigger_collection_notifications
  AFTER UPDATE OF status ON collection_sessions
  FOR EACH ROW 
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION create_collection_notifications();

-- Função para calcular duração total da sessão
CREATE OR REPLACE FUNCTION calculate_session_duration()
RETURNS TRIGGER AS $$
BEGIN
  -- Calcular duração quando a sessão for completada
  IF NEW.status = 'completed' AND NEW.completed_at IS NOT NULL AND NEW.started_at IS NOT NULL THEN
    NEW.total_duration := NEW.completed_at - NEW.started_at;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para calcular duração
CREATE TRIGGER trigger_calculate_duration
  BEFORE UPDATE OF status ON collection_sessions
  FOR EACH ROW EXECUTE FUNCTION calculate_session_duration();