// Sitedeki sunucuyla (api/index.php) konuşan veri katmanı.
// Önizleme sürümünde (GitHub Pages) sunucu yoktur: veriler sadece tarayıcının hafızasında tutulur.

import type { DayOverride, MonthlyPaymentRecord, ProgramConfig } from '../types';

export type Collection = 'config' | 'overrides' | 'monthlyPayments';

export interface AppData {
  config: Partial<ProgramConfig>;
  overrides: Record<string, DayOverride>;
  monthlyPayments: Record<string, MonthlyPaymentRecord>;
}

export const IS_PREVIEW = (import.meta as any).env?.VITE_PREVIEW === '1';

const API_URL = './api/index.php';
const PREVIEW_KEY = 'reha_onizleme_veritabani';
const PREVIEW_AUTH_KEY = 'reha_onizleme_giris';

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// ---------------------------------------------------------------- önizleme

function previewLoad(): AppData {
  try {
    return { config: {}, overrides: {}, monthlyPayments: {}, ...JSON.parse(localStorage.getItem(PREVIEW_KEY) || '{}') };
  } catch {
    return { config: {}, overrides: {}, monthlyPayments: {} };
  }
}

function previewCall(action: string, body: any): any {
  const store = previewLoad();
  let auth = false;
  try {
    auth = localStorage.getItem(PREVIEW_AUTH_KEY) === '1';
  } catch {
    // yok say
  }
  if (action === 'login') {
    try {
      localStorage.setItem(PREVIEW_AUTH_KEY, '1');
    } catch {
      // yok say
    }
    return { ok: true };
  }
  if (action === 'logout') {
    try {
      localStorage.removeItem(PREVIEW_AUTH_KEY);
    } catch {
      // yok say
    }
    return { ok: true };
  }
  if (action === 'save') {
    if (body.collection === 'config') store.config = body.value;
    else (store as any)[body.collection] = { ...(store as any)[body.collection], [body.id]: body.value };
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(store));
    } catch {
      // yok say
    }
    return { ok: true };
  }
  return { ok: true, authenticated: auth, data: store };
}

// ---------------------------------------------------------------- sunucu

async function call<T = any>(action: string, body?: unknown): Promise<T> {
  if (IS_PREVIEW) return previewCall(action, body) as T;
  let res: Response;
  try {
    res = await fetch(`${API_URL}?action=${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Reha-Request': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('offline', 'İnternet bağlantısı yok. Değişiklik kaydedilemedi.');
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // sunucu JSON yerine hata sayfası döndürdü
  }
  if (!json) throw new ApiError('server', `Sunucu yanıt vermedi (HTTP ${res.status}).`);
  if (!res.ok || json.ok === false) {
    throw new ApiError(json.error || 'server', json.message || `Sunucu hatası (HTTP ${res.status})`);
  }
  return json as T;
}

function clean<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(clean) as unknown as T;
  if (typeof obj === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj as any)) if (v !== undefined) out[k] = clean(v);
    return out as T;
  }
  return obj;
}

export async function fetchAll(): Promise<{ authenticated: boolean; data: AppData }> {
  const res = await call<{ authenticated?: boolean; data: AppData }>('data');
  return { authenticated: !!res.authenticated, data: res.data };
}

export async function save(collection: Collection, id: string, value: unknown) {
  await call('save', { collection, id, value: clean({ ...(value as object), updatedAt: new Date().toISOString() }) });
}

export async function login(username: string, password: string) {
  await call('login', { username, password });
}

export async function logout() {
  await call('logout', {}).catch(() => {});
}
