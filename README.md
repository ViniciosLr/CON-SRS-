🚛 Sistema de Coleta de Lixo - Santa Rita do Sapucaí

Aplicativo completo para acompanhamento da coleta de lixo municipal, desenvolvido com React Native e Expo.

📱 Funcionalidades
👤 Para Moradores (sem login)

✅ Seleção direta do bairro

✅ Acompanhamento em tempo real da coleta

✅ Notificações automáticas

✅ Visualização do status da rota

✅ Mapa com localização do caminhão

🚛 Para Motoristas (login necessário)

✅ Dashboard completo

✅ Criação e gerenciamento de rotas

✅ Controle da coleta (iniciar/pausar/finalizar)

✅ GPS tracking automático

✅ Histórico detalhado

📊 Banco de Dados

O sistema utiliza Supabase com as seguintes tabelas:

neighborhoods — Bairros da cidade

routes — Rotas de coleta

route_neighborhoods — Relação rotas-bairros

drivers — Motoristas

collection_sessions — Sessões de coleta

gps_tracking — Rastreamento GPS

notifications — Sistema de notificações

user_preferences — Preferências dos usuários


🔧 Tecnologias

React Native com Expo

TypeScript

Supabase

Expo Router

Expo Notifications

Expo Location

AsyncStorage

📱 Compatibilidade

✅ iOS (Expo Go ou build nativo)

✅ Android (Expo Go ou build nativo)

✅ Web (funcionalidades limitadas)

🏗️ Estrutura do Projeto
components/           # Componentes reutilizáveis
hooks/                # Hooks customizados
lib/                  # Configurações (Supabase)
types/                # Tipos TypeScript

🔐 Segurança

Row Level Security (RLS) habilitado

Políticas de acesso granulares

Dados sensíveis protegidos

Desenvolvido com ❤️ para Santa Rita do Sapucaí -MG 
by: SWT
