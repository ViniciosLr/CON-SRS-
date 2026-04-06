const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Configurações para melhor compatibilidade
config.resolver.assetExts.push(
  'db',
  'mp3', 
  'ttf', 
  'obj', 
  'png', 
  'jpg',
  'geojson',  // ← Adicionar suporte para GeoJSON
  'json'      // ← Garantir que .json também está incluído
);

module.exports = config;