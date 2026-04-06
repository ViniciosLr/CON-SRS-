<<<<<<< HEAD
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
=======
# 🚛 Sistema de Coleta de Lixo - Santa Rita do Sapucaí

Aplicativo completo para acompanhamento da coleta de lixo municipal, desenvolvido com React Native e Expo.

## 📱 Funcionalidades

### 👤 Para Moradores (sem login)
- ✅ Seleção direta do bairro
- ✅ Acompanhamento em tempo real da coleta
- ✅ Notificações automáticas
- ✅ Visualização do status da rota
- ✅ Mapa com localização do caminhão

### 🚛 Para Motoristas (login necessário)
- ✅ Dashboard completo
- ✅ Criação e gerenciamento de rotas
- ✅ Controle da coleta (iniciar/pausar/finalizar)
- ✅ GPS tracking automático
- ✅ Histórico detalhado

## 🚀 Como Executar

### 1. Instalar Dependências
```bash
npm install
```

### 2. Configurar Variáveis de Ambiente
Copie o arquivo `.env.example` para `.env` e configure:
```bash
cp .env.example .env
```

Edite o arquivo `.env` com suas credenciais:

```env
# Supabase (obrigatório)
EXPO_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua_chave_anonima

# Google Maps API (obrigatório para mapas)
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=sua_chave_google_maps

# Expo Project ID (opcional)
EXPO_PUBLIC_PROJECT_ID=seu_projeto_expo
```

#### 🗺️ Configurar Google Maps API:
1. Acesse [Google Cloud Console](https://console.cloud.google.com/)
2. Crie um novo projeto ou selecione existente
3. Ative as APIs:
   - **Maps SDK for Android**
   - **Maps SDK for iOS** 
   - **Geocoding API**
4. Crie uma chave de API
5. Configure restrições de segurança
6. Adicione a chave no arquivo `.env`

### 3. Executar o App
```bash
npm run dev
```

### 4. Abrir no Dispositivo
- Instale o app **Expo Go** no seu celular
- Escaneie o QR code que aparece no terminal
- O app será carregado automaticamente

## 📊 Banco de Dados

O sistema utiliza Supabase com as seguintes tabelas:
- `neighborhoods` - Bairros da cidade
- `routes` - Rotas de coleta
- `route_neighborhoods` - Relação rotas-bairros
- `drivers` - Motoristas
- `collection_sessions` - Sessões de coleta
- `gps_tracking` - Rastreamento GPS
- `notifications` - Sistema de notificações
- `user_preferences` - Preferências dos usuários

## 🔧 Tecnologias

- **React Native** com Expo
- **TypeScript** para tipagem
- **Supabase** para backend
- **Expo Router** para navegação
- **Expo Notifications** para push notifications
- **Expo Location** para GPS
- **AsyncStorage** para dados locais

## 📱 Compatibilidade

- ✅ iOS (via Expo Go ou build nativo)
- ✅ Android (via Expo Go ou build nativo)
- ✅ Web (funcionalidades limitadas)

## 🏗️ Estrutura do Projeto

```
app/
├── (tabs)/           # Navegação principal (moradores)
│   ├── index.tsx     # Tela inicial
│   ├── mapa.tsx      # Mapa da coleta
│   ├── notificacoes.tsx
│   └── configuracoes.tsx
├── motorista/        # Área exclusiva motoristas
│   ├── dashboard.tsx
│   ├── rotas.tsx
│   ├── criar-rota.tsx
│   ├── historico.tsx
│   └── sessao/[id].tsx
└── _layout.tsx

components/           # Componentes reutilizáveis
hooks/               # Hooks customizados
lib/                 # Configurações (Supabase)
types/               # Tipos TypeScript
supabase/migrations/ # Migrações do banco
```

## 🔐 Segurança

- Row Level Security (RLS) habilitado
- Políticas de acesso granulares
- Dados sensíveis protegidos
- Autenticação segura para motoristas

## 📞 Suporte

Para dúvidas ou problemas:
- Email: suporte@santarita.gov.br
- Telefone: (35) 3471-9000
- Whatsapp: (35) 99999-9999

---

Desenvolvido com ❤️ para Santa Rita do Sapucaí
>>>>>>> 44324b7 (adicionando todos os arquivos e removendo app.json)
