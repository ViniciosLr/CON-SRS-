/*
  # Criação da tabela de bairros

  1. Nova Tabela
    - `neighborhoods` para armazenar todos os bairros de Santa Rita do Sapucaí
    - Campos: id, name, slug, estimated_duration, population, area_km2, created_at, updated_at
  
  2. Segurança
    - Habilitar RLS na tabela neighborhoods
    - Permitir leitura pública (moradores podem ver todos os bairros)
    - Apenas usuários autenticados (motoristas) podem modificar
*/

CREATE TABLE IF NOT EXISTS neighborhoods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  estimated_duration interval DEFAULT '30 minutes',
  population integer DEFAULT 0,
  area_km2 decimal DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Índices para otimização
CREATE INDEX IF NOT EXISTS idx_neighborhoods_slug ON neighborhoods(slug);
CREATE INDEX IF NOT EXISTS idx_neighborhoods_name ON neighborhoods(name);

-- Habilitar RLS
ALTER TABLE neighborhoods ENABLE ROW LEVEL SECURITY;

-- Política para leitura pública
CREATE POLICY "Anyone can view neighborhoods" 
  ON neighborhoods FOR SELECT 
  USING (true);

-- Política para motoristas modificarem
CREATE POLICY "Authenticated users can modify neighborhoods" 
  ON neighborhoods FOR ALL 
  USING (auth.role() = 'authenticated');

-- Inserir bairros de Santa Rita do Sapucaí
INSERT INTO neighborhoods (name, slug, estimated_duration, population) VALUES
  ('Centro', 'centro', '45 minutes', 8500),
  ('São João', 'sao-joao', '30 minutes', 3200),
  ('Santa Rita', 'santa-rita', '25 minutes', 2800),
  ('Vila Esperança', 'vila-esperanca', '35 minutes', 4100),
  ('Jardim Panorama', 'jardim-panorama', '20 minutes', 1900),
  ('São Benedito', 'sao-benedito', '40 minutes', 5600),
  ('Liberdade', 'liberdade', '30 minutes', 3800),
  ('São José', 'sao-jose', '25 minutes', 2400),
  ('Industrial', 'industrial', '50 minutes', 6200),
  ('Aparecida', 'aparecida', '35 minutes', 4500)
ON CONFLICT (slug) DO NOTHING;