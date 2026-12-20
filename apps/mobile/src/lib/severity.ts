import type { Severity } from './types';

type SeverityStyle = { label: string; background: string; foreground: string };

// Dark enough backgrounds that white text passes WCAG AA (≥ 4.5:1).
export const SEVERITY_STYLES: Record<Severity, SeverityStyle> = {
  info: { label: 'INFORMATION', background: '#1D4ED8', foreground: '#FFFFFF' },
  warning: { label: 'WARNING', background: '#B45309', foreground: '#FFFFFF' },
  critical: { label: 'CRITICAL ALERT', background: '#B91C1C', foreground: '#FFFFFF' },
};
