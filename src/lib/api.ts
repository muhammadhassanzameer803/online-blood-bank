import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';
/** The website calls its own address; the phone app calls the live site, or EXPO_PUBLIC_API_URL while developing. */
export const SITE: string = web ? '' : process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl;

let token: string | null = null;
/** A browser keeps its session in a cookie that scripts cannot read; the phone keeps it in the system's secure storage. */
export async function loadToken() { if (!web) token = await SecureStore.getItemAsync('session').catch(() => null); }
export async function setToken(value: string | null) {
  if (web) return;
  token = value;
  if (value) await SecureStore.setItemAsync('session', value); else await SecureStore.deleteItemAsync('session').catch(() => {});
}

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
let onSignedOut = () => {};
export const setSignedOutHandler = (handler: () => void) => { onSignedOut = handler; };

export async function api<T = { ok: true }>(method: string, path: string, body?: object): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 25_000);
  let res: Response; let data: any;
  try {
    res = await fetch(`${SITE}/api${path}`, {
      method, signal: abort.signal, credentials: web ? 'same-origin' : 'omit', body: body && JSON.stringify(body),
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(!web && { 'X-Client': 'app' }), ...(token && { Authorization: `Bearer ${token}` }) },
    });
    data = await res.json().catch(() => null);
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  } finally { clearTimeout(timer); }
  if (!res.ok) {
    if (res.status === 401 && path !== '/me' && !['/login', '/recover'].includes(path)) onSignedOut();
    throw new ApiError(res.status, data?.error || 'Something went wrong. Please try again.');
  }
  return data as T;
}
