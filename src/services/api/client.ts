import { API_CONFIG } from './config';

/**
 * Prepared HTTP client for Phase 2 (Python FastAPI + PostgreSQL + SQLAlchemy).
 * Currently unused for live network calls while NEXT_PUBLIC_APP_MODE === 'mock'.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_CONFIG.baseUrl}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    throw new Error(`API error (${response.status}): ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}
