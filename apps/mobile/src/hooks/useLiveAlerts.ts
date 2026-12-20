import { useCallback, useEffect, useRef, useState } from 'react';

import { supabase } from '../lib/supabase';
import type { Alert, ConnectionStatus } from '../lib/types';

/** Alerts older than this are not shown when the app opens. */
const RECENT_ALERT_WINDOW_MS = 30 * 60 * 1000;

type LiveAlerts = {
  status: ConnectionStatus;
  activeAlert: Alert | null;
  lastAlert: Alert | null;
  dismissActiveAlert: () => void;
};

/**
 * Listens for new rows in `alerts` over Supabase Realtime.
 * On start it also loads the most recent alert from the last 30 minutes,
 * so an alert sent just before the app opened is not missed.
 */
export const useLiveAlerts = (answeredAlertIds: ReadonlySet<string>): LiveAlerts => {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [lastAlert, setLastAlert] = useState<Alert | null>(null);
  const [activeAlert, setActiveAlert] = useState<Alert | null>(null);

  // Read through a ref so answering an alert doesn't tear down the Realtime channel.
  const answeredRef = useRef(answeredAlertIds);
  useEffect(() => {
    answeredRef.current = answeredAlertIds;
  }, [answeredAlertIds]);

  useEffect(() => {
    const showAlert = (alert: Alert) => {
      setLastAlert(alert);
      if (!answeredRef.current.has(alert.id)) setActiveAlert(alert);
    };

    let cancelled = false;

    const loadRecentAlert = async () => {
      const since = new Date(Date.now() - RECENT_ALERT_WINDOW_MS).toISOString();
      const { data, error } = await supabase
        .from('alerts')
        .select('id, severity, title, message, is_drill, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1);
      if (cancelled || error || !data?.length) return;
      showAlert(data[0] as Alert);
    };

    loadRecentAlert();

    const channel = supabase
      .channel('alerts-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, (payload) => {
        showAlert(payload.new as Alert);
      })
      .subscribe((channelStatus) => {
        if (channelStatus === 'SUBSCRIBED') setStatus('live');
        else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT' || channelStatus === 'CLOSED') {
          setStatus('offline');
        }
      });

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  const dismissActiveAlert = useCallback(() => setActiveAlert(null), []);

  return { status, activeAlert, lastAlert, dismissActiveAlert };
};
