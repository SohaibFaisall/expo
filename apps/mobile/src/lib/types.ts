export type Severity = 'info' | 'warning' | 'critical';

export type Alert = {
  id: string;
  severity: Severity;
  title: string;
  message: string;
  is_drill: boolean;
  created_at: string;
};

export type ResponseState = 'safe' | 'help';

export type ConnectionStatus = 'connecting' | 'live' | 'offline';
