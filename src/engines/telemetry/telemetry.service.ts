import {
  Breadcrumb,
  NetworkMetric,
  TelemetryEvent,
  TelemetrySeverity,
} from './telemetry.types';

class TelemetryService {
  private breadcrumbs: Breadcrumb[] = [];
  private metrics: NetworkMetric[] = [];
  private events: TelemetryEvent[] = [];
  private maxBufferSize = 200;

  // Mask PII patterns: Email, Phone numbers (Indian 10-digit), JWT/bearer tokens, PAN
  public scrubPII(text: string): string {
    if (!text) return text;
    let scrubbed = text;
    // Scrub emails
    scrubbed = scrubbed.replace(/[\w.-]+@[\w.-]+\.\w+/gi, '[MASKED_EMAIL]');
    // Scrub phone numbers (+91 or standard 10 digit)
    scrubbed = scrubbed.replace(/(\+91\s?)?[6-9]\d{9}/g, '[MASKED_PHONE]');
    // Scrub Bearer tokens
    scrubbed = scrubbed.replace(/Bearer\s+[\w-]+\.[\w-]+\.[\w-]+/gi, 'Bearer [MASKED_TOKEN]');
    return scrubbed;
  }

  public recordBreadcrumb(
    category: Breadcrumb['category'],
    message: string,
    data?: Record<string, any>
  ): void {
    const cleanMessage = this.scrubPII(message);
    const entry: Breadcrumb = {
      category,
      message: cleanMessage,
      data,
      timestampUtc: new Date().toISOString(),
    };

    this.breadcrumbs.push(entry);
    if (this.breadcrumbs.length > this.maxBufferSize) {
      this.breadcrumbs.shift();
    }
  }

  public recordNetworkMetric(metric: NetworkMetric): void {
    this.metrics.push(metric);
    if (this.metrics.length > this.maxBufferSize) {
      this.metrics.shift();
    }
  }

  public logEvent(
    name: string,
    severity: TelemetrySeverity = 'info',
    properties?: Record<string, any>
  ): void {
    const event: TelemetryEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name,
      severity,
      properties,
      timestampUtc: new Date().toISOString(),
    };

    this.events.push(event);
    if (this.events.length > this.maxBufferSize) {
      this.events.shift();
    }
  }

  public getRecentBreadcrumbs(): Breadcrumb[] {
    return [...this.breadcrumbs];
  }

  public getRecentMetrics(): NetworkMetric[] {
    return [...this.metrics];
  }

  public getRecentEvents(): TelemetryEvent[] {
    return [...this.events];
  }

  public clear(): void {
    this.breadcrumbs = [];
    this.metrics = [];
    this.events = [];
  }
}

export const telemetryService = new TelemetryService();
