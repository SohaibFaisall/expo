import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { supabase } from './supabase';

const DEVICE_ID_KEY = 'safezone.deviceId';

const getOrCreateDeviceId = async (): Promise<string> => {
  const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;

  const created = randomUUID();
  await AsyncStorage.setItem(DEVICE_ID_KEY, created);
  return created;
};

const currentPlatform = (): 'ios' | 'android' | 'web' => {
  if (Platform.OS === 'ios' || Platform.OS === 'android') return Platform.OS;
  return 'web';
};

/** Creates a stable device id on first launch and registers it with the backend. */
export const registerDevice = async (): Promise<string> => {
  const deviceId = await getOrCreateDeviceId();
  const { error } = await supabase.rpc('register_device', {
    p_id: deviceId,
    p_platform: currentPlatform(),
    p_label: Device.modelName ?? Device.deviceName ?? null,
  });
  if (error) throw new Error(`Device registration failed: ${error.message}`);
  return deviceId;
};
