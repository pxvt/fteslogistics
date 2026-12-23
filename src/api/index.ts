import { HttpApiClient } from './http';
import { MockApiClient } from './mock/mockClient';
import type { ApiClient } from './types';

/** VITE_API_MODE=http (+ VITE_HOST_URL) talks to the real Host; default "mock" runs standalone. */
export const api: ApiClient = import.meta.env.VITE_API_MODE === 'http' ? new HttpApiClient() : new MockApiClient();
export * from './types';
export * from './posture';
