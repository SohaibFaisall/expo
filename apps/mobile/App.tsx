import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertScreen } from './src/components/AlertScreen';
import { useLiveAlerts } from './src/hooks/useLiveAlerts';
import { registerDevice } from './src/lib/device';
import { SEVERITY_STYLES } from './src/lib/severity';
import { supabase } from './src/lib/supabase';
import type { ConnectionStatus, ResponseState } from './src/lib/types';

const STATUS_TEXT: Record<ConnectionStatus, { label: string; color: string }> = {
  connecting: { label: 'Connecting…', color: '#92400E' },
  live: { label: 'Live — listening for alerts', color: '#065F46' },
  offline: { label: 'Offline — alerts may be missed', color: '#B91C1C' },
};

export default function App() {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [lastResponse, setLastResponse] = useState<ResponseState | null>(null);

  const { status, activeAlert, lastAlert, dismissActiveAlert } = useLiveAlerts(answered);

  useEffect(() => {
    registerDevice()
      .then(setDeviceId)
      .catch((e: Error) => setRegistrationError(e.message));
  }, []);

  const respond = useCallback(
    async (state: ResponseState) => {
      if (!activeAlert) return;
      if (!deviceId) throw new Error('This phone is not registered yet. Check your connection.');

      const { error } = await supabase.rpc('respond_to_alert', {
        p_alert_id: activeAlert.id,
        p_device_id: deviceId,
        p_state: state,
      });
      if (error) throw new Error(error.message);

      setAnswered((prev) => new Set(prev).add(activeAlert.id));
      setLastResponse(state);
      dismissActiveAlert();
    },
    [activeAlert, deviceId, dismissActiveAlert],
  );

  const statusText = STATUS_TEXT[status];

  return (
    <View style={styles.container}>
      <Text style={styles.demo}>DEMO – Organisational Alert System</Text>
      <Text style={styles.appName}>SafeZone Alerts</Text>

      <View style={styles.card}>
        <Text style={[styles.status, { color: statusText.color }]}>● {statusText.label}</Text>
        <Text style={styles.meta}>
          {registrationError
            ? `Registration error: ${registrationError}`
            : deviceId
              ? `Device ${deviceId.slice(0, 8)} registered`
              : 'Registering this phone…'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Last alert</Text>
        {lastAlert ? (
          <>
            <Text style={[styles.lastSeverity, { color: SEVERITY_STYLES[lastAlert.severity].background }]}>
              {SEVERITY_STYLES[lastAlert.severity].label}
              {lastAlert.is_drill ? ' · DRILL' : ''}
            </Text>
            <Text style={styles.lastTitle}>{lastAlert.title}</Text>
            <Text style={styles.meta}>{new Date(lastAlert.created_at).toLocaleString()}</Text>
            {lastResponse && answered.has(lastAlert.id) ? (
              <Text style={styles.meta}>You responded: {lastResponse === 'safe' ? "I'm safe" : 'I need help'}</Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.meta}>No alerts in the last 30 minutes.</Text>
        )}
      </View>

      {activeAlert ? <AlertScreen alert={activeAlert} onRespond={respond} /> : null}
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 20, paddingTop: 72, gap: 16 },
  demo: { alignSelf: 'flex-start', backgroundColor: '#E2E8F0', color: '#334155', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  appName: { fontSize: 30, fontWeight: '800', color: '#0F172A' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, gap: 6, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 1 },
  status: { fontSize: 17, fontWeight: '700' },
  meta: { fontSize: 14, color: '#475569' },
  lastSeverity: { fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  lastTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
});
