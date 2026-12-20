import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';

import { SEVERITY_STYLES } from '../lib/severity';
import type { Alert, ResponseState } from '../lib/types';

// Repeats until the person responds (iOS ignores the durations but still repeats).
const VIBRATION_PATTERN = [0, 800, 400, 800];

type Props = {
  alert: Alert;
  onRespond: (state: ResponseState) => Promise<void>;
};

export const AlertScreen = ({ alert, onRespond }: Props) => {
  const [sending, setSending] = useState<ResponseState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const style = SEVERITY_STYLES[alert.severity];

  useEffect(() => {
    Vibration.vibrate(VIBRATION_PATTERN, true);
    return () => Vibration.cancel();
  }, [alert.id]);

  const respond = async (state: ResponseState) => {
    setSending(state);
    setError(null);
    try {
      await onRespond(state);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your response. Try again.');
      setSending(null);
    }
  };

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={() => {}}>
      <View style={[styles.container, { backgroundColor: style.background }]}>
        <Text style={styles.demoBanner}>DEMO – ORGANISATIONAL ALERT · NOT AN OFFICIAL GOVERNMENT ALERT</Text>

        <View style={styles.body} accessibilityRole="alert">
          <Text style={[styles.severity, { color: style.foreground }]}>
            {alert.is_drill ? `DRILL · ${style.label}` : style.label}
          </Text>
          <Text style={[styles.title, { color: style.foreground }]}>{alert.title}</Text>
          <Text style={[styles.message, { color: style.foreground }]}>{alert.message}</Text>
          <Text style={[styles.time, { color: style.foreground }]}>
            Sent {new Date(alert.created_at).toLocaleTimeString()}
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="I'm safe"
            style={[styles.button, styles.safeButton]}
            disabled={sending !== null}
            onPress={() => respond('safe')}
          >
            {sending === 'safe' ? <ActivityIndicator color="#065F46" /> : <Text style={styles.safeText}>{"I'm safe"}</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="I need help"
            style={[styles.button, styles.helpButton]}
            disabled={sending !== null}
            onPress={() => respond('help')}
          >
            {sending === 'help' ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.helpText}>I need help</Text>}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 64, paddingBottom: 40 },
  demoBanner: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    textAlign: 'center',
  },
  body: { flex: 1, justifyContent: 'center', gap: 16 },
  severity: { fontSize: 16, fontWeight: '800', letterSpacing: 2 },
  title: { fontSize: 34, fontWeight: '800', lineHeight: 40 },
  message: { fontSize: 20, lineHeight: 28 },
  time: { fontSize: 14, opacity: 0.85 },
  error: { color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.4)', padding: 10, borderRadius: 6, marginBottom: 12 },
  actions: { gap: 12 },
  button: { minHeight: 60, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  safeButton: { backgroundColor: '#FFFFFF' },
  helpButton: { backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 2, borderColor: '#FFFFFF' },
  safeText: { color: '#065F46', fontSize: 20, fontWeight: '800' },
  helpText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
});
