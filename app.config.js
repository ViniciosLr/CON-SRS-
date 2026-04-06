import 'dotenv/config';

export default ({ config }) => ({
  ...config,

  name: "Coleta Santa Rita",
  slug: "coletaon",
  version: "2.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "coleta-santa-rita",
  userInterfaceStyle: "automatic",

  splash: {
    image: "./assets/images/icon.png",
    resizeMode: "contain",
    backgroundColor: "#3b82f6",
  },

  updates: {
    enabled: false,
  },

  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.santarita.coleta",
    config: {
      googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY, // ✅ CORRIGIDO
    },
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        "Este app precisa acessar sua localização para rastrear o caminhão de coleta.",
      NSLocationAlwaysAndWhenInUseUsageDescription:
        "Este app precisa acessar sua localização para rastrear o caminhão de coleta.",
    },
  },

  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/images/icon.png",
      backgroundColor: "#3b82f6",
    },
    package: "com.santarita.coleta",
    config: {
      googleMaps: {
        apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY, // ✅ CORRIGIDO
      },
    },
    permissions: [
      "ACCESS_FINE_LOCATION",
      "ACCESS_COARSE_LOCATION",
      "RECEIVE_BOOT_COMPLETED",
      "VIBRATE",
    ],
  },

  web: {
    favicon: "./assets/images/favicon.png",
    bundler: "metro",
  },

  plugins: [
    "expo-router",
    "expo-web-browser",
    [
      "expo-location",
      {
        locationAlwaysAndWhenInUsePermission:
          "Este app precisa acessar sua localização para rastrear o caminhão de coleta.",
      },
    ],
    [
      "expo-notifications",
      {
        icon: "./assets/images/icon.png",
        color: "#3b82f6",
      },
    ],
  ],

  experiments: {
    typedRoutes: true,
    reactNativeArchitecture: "new",
  },

  extra: {
    router: {
      origin: false,
    },
    eas: {
      projectId: "a252c8c3-40a5-45cf-968c-68db2ee429cd",
    },

    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL, // ✅ CORRIGIDO
    supabaseAnon: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, // ✅ CORRIGIDO
    mapsKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY, // ✅ CORRIGIDO
  },

  owner: "pablo095",
});