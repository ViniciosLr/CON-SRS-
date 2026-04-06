import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
} from 'react-native';
import { authService } from '@/lib/auth';
import { router } from 'expo-router';

export default function CompleteProfile() {
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    vehicleType: 'moto' as 'moto' | 'bicicleta' | 'carro',
    licensePlate: '',
    cpf: '',
  });

  const submit = async () => {
    if (!form.fullName || !form.phone || !form.cpf) {
      Alert.alert('Erro', 'Preencha todos os campos');
      return;
    }

    try {
      await authService.completeMotoboyProfile(form);

      Alert.alert(
        'Cadastro concluído',
        'Seu cadastro foi enviado para aprovação.',
        [
          {
            text: 'OK',
            onPress: () => router.replace('/(auth)/login'),
          },
        ]
      );
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Complete seu cadastro</Text>

      <TextInput
        placeholder="Nome completo"
        style={styles.input}
        onChangeText={v => setForm({ ...form, fullName: v })}
      />

      <TextInput
        placeholder="Telefone"
        style={styles.input}
        keyboardType="phone-pad"
        onChangeText={v => setForm({ ...form, phone: v })}
      />

      <TextInput
        placeholder="Placa do veículo"
        style={styles.input}
        onChangeText={v => setForm({ ...form, licensePlate: v })}
      />

      <TextInput
        placeholder="CPF (somente números)"
        style={styles.input}
        keyboardType="numeric"
        onChangeText={v =>
          setForm({ ...form, cpf: v.replace(/\D/g, '') })
        }
      />

      <TouchableOpacity style={
