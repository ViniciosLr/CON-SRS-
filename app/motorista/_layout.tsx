import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function MotoristaLayout() {
  return (
    <>
      <StatusBar style="auto" />
      
      {/* CORREÇÃO: O Stack é auto-fechado (self-closing). 
        Ele *automaticamente* carrega as rotas da sua pasta (como o dashboard.tsx) 
        sem precisar do <Slot /> dentro dele.
      */}
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}