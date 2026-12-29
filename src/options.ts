export interface IdentityClientOptions {
  apiKey: string;
  baseUrl: string;
  timeoutMs?: number;
  maxRetries?: number;
  apiKeyHeader?: string;
  fetch?: typeof globalThis.fetch;
}
