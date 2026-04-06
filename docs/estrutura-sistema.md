# 📋 Estrutura Completa do Sistema - Coleta de Lixo Santa Rita do Sapucaí

## 🎯 Visão Geral do Sistema

O aplicativo centraliza a operação de coleta de lixo municipal em uma única plataforma, atendendo dois tipos de usuários:

- **Moradores**: Acompanham a coleta sem necessidade de cadastro
- **Motoristas**: Controlam e gerenciam as rotas de coleta

## 🏗️ Arquitetura do Aplicativo

### Tecnologias Utilizadas
- **Frontend**: React Native com Expo
- **Backend**: Supabase (PostgreSQL + Real-time + Auth)
- **Mapas**: Mapbox/OpenStreetMap (web-compatible)
- **Notificações**: Expo Notifications
- **Estado Global**: Context API + AsyncStorage

### Estrutura de Navegação
```
App
├── (tabs)
│   ├── index.tsx (Home - Seleção de Bairro)
│   ├── mapa.tsx (Mapa da Coleta)
│   ├── notificacoes.tsx (Histórico de Notificações)
│   └── configuracoes.tsx (Configurações + Login Motorista)
├── motorista/
│   ├── dashboard.tsx (Painel do Motorista)
│   ├── rotas.tsx (Gerenciar Rotas)
│   ├── criar-rota.tsx (Criar Nova Rota)
│   └── historico.tsx (Histórico de Coletas)
```

## 👤 Fluxo do Usuário Morador

### 1. Acesso Inicial
- Abertura do app sem necessidade de login
- Seleção direta do bairro na tela inicial
- Dados salvos localmente para próximos acessos

### 2. Acompanhamento da Coleta
- **Status em Tempo Real**: 
  - Agendada
  - Em andamento
  - Pausada
  - Concluída
- **Informações Disponíveis**:
  - Horário previsto de chegada
  - Localização atual do caminhão (quando ativo)
  - Próximos bairros da rota

### 3. Sistema de Notificações
- **Início da Rota**: "A coleta iniciou em sua região"
- **Proximidade**: "O caminhão está a 3 bairros de distância"
- **Chegada**: "Coleta chegando no seu bairro em ~15 min"
- **Conclusão**: "Coleta concluída no seu bairro"

## 🚛 Fluxo do Usuário Motorista

### 1. Autenticação
- Acesso via Configurações → Login Motorista
- Email e senha fornecidos pela prefeitura
- Sessão persistente

### 2. Gerenciamento de Rotas
- **Criar Rotas**:
  - Nome da rota
  - Seleção de bairros
  - Definição da ordem de visitação
  - Observações operacionais
- **Editar Rotas Existentes**
- **Visualizar Todas as Rotas**

### 3. Operação da Coleta
- **Iniciar Rota**:
  - GPS ativado automaticamente
  - Notificações enviadas aos moradores
  - Status atualizado para "Em andamento"
- **Pausar Rota**:
  - Para paradas técnicas/almoço
  - Moradores informados sobre a pausa
- **Finalizar Rota**:
  - Encerramento da coleta
  - Dados salvos no histórico
  - Notificação de conclusão

### 4. Histórico e Relatórios
- Registro de todas as coletas realizadas
- Métricas de tempo e eficiência
- Relatórios para a prefeitura

## 🗺️ Sistema de Mapas

### Funcionalidades
- **Visualização da Rota**: Trajeto completo destacado no mapa
- **Localização do Caminhão**: Atualização em tempo real (apenas quando ativo)
- **Bairros da Rota**: Identificação visual de todos os bairros
- **Status Visual**: Cores diferentes para cada status da coleta

### Estados do Mapa
- **Sem Coleta Ativa**: Apenas a rota é exibida
- **Coleta em Andamento**: Caminhão + rota + progresso
- **Coleta Pausada**: Caminhão parado + indicador de pausa
- **Coleta Finalizada**: Rota concluída (sem caminhão)

## 🔔 Sistema de Notificações

### Tipos de Notificação
1. **Push Notifications**: Para eventos em tempo real
2. **In-App Notifications**: Histórico dentro do aplicativo
3. **Notificações Programadas**: Lembretes baseados em horários estimados

### Gerenciamento de Permissões
- Solicitação automática na primeira execução
- Opção de ativar/desativar por tipo
- Configurações granulares por usuário

## 💾 Estratégia de Dados

### Cache Local (AsyncStorage)
- Bairro selecionado pelo morador
- Preferências de notificação
- Dados básicos das rotas (para offline)
- Histórico recente

### Sincronização Real-time (Supabase)
- Posição GPS do caminhão
- Status das rotas
- Criação/edição de rotas
- Envio de notificações

### Offline First
- Funcionalidades básicas disponíveis sem internet
- Sincronização automática quando conexão for restaurada
- Cache inteligente de dados críticos

## 🔐 Segurança e Permissões

### Níveis de Acesso
- **Público**: Visualização de rotas e status
- **Motorista**: Controle total das rotas atribuídas
- **Administrador**: Gestão de motoristas e rotas (futuro)

### Proteção de Dados
- Localização GPS criptografada
- Sessões seguras para motoristas
- Logs de auditoria para ações críticas

## 📱 Compatibilidade e Performance

### Plataformas Suportadas
- **Web**: Acesso via navegador
- **iOS**: Aplicativo nativo via App Store
- **Android**: Aplicativo nativo via Play Store

### Otimizações
- Lazy loading de componentes
- Compressão de dados GPS
- Cache inteligente de mapas
- Throttling de atualizações de localização

## 🚀 Roadmap Futuro

### Fase 2
- Dashboard administrativo web
- Relatórios avançados
- Integração com outros serviços municipais
- Coleta seletiva (diferentes tipos de lixo)

### Fase 3
- Gamificação para moradores
- Sistema de avaliação da coleta
- Integração com IoT (sensores nos caminhões)
- Previsão inteligente de horários