export type TelemetrySeverity = 'debug' | 'info' | 'warn' | 'error';

export interface Breadcrumb {
  category: 'navigation' | 'user_action' | 'network' | 'lifecycle' | 'error';
  message: string;
  data?: Record<string, any>;
  timestampUtc: string;
}

export interface NetworkMetric {
  endpoint: string;
  method: string;
  durationMs: number;
  statusCode: number;
  requestBytes?: number;
  responseBytes?: number;
  timestampUtc: string;
}

export interface TelemetryEvent {
  id: string;
  name: string;
  severity: TelemetrySeverity;
  properties?: Record<string, any>;
  timestampUtc: string;
}
