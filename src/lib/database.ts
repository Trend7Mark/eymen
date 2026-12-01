// Verilerin sitedeki PHP sunucusunda (api/index.php) saklanması.
// Uygulamanın geri kalanı değişmesin diye önceki Firebase fonksiyonlarıyla aynı şekilde kullanılır:
// doc(), collection(), onSnapshot() ve safeSetDoc().

const API_URL = './api/index.php';
const POLL_MS = 30000;

type CollectionName = 'config' | 'overrides' | 'monthlyPayments';

export const db = { kind: 'site-database' } as const;

export interface DocRef {
  type: 'doc';
  collection: CollectionName;
  id: string;
}

export interface CollectionRef {
  type: 'collection';
  collection: CollectionName;
}

export function doc(_db: typeof db, collection: CollectionName, id: string): DocRef {
  return { type: 'doc', collection, id };
}

export function collection(_db: typeof db, collection: CollectionName): CollectionRef {
  return { type: 'collection', collection };
}

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Önizleme sürümü (GitHub Pages): sunucu yok, veriler sadece ziyaretçinin tarayıcısında tutulur.
// Gerçek veriler hiçbir zaman önizlemeye gelmez.

const IS_PREVIEW = (import.meta as any).env?.VITE_PREVIEW === '1';
const PREVIEW_KEY = 'reha_onizleme_veritabani';

function previewCall(action: string, body: any): any {
  let store: Record<CollectionName, any> = { config: {}, overrides: {}, monthlyPayments: {} };
  try {
    store = { ...store, ...JSON.parse(localStorage.getItem(PREVIEW_KEY) || '{}') };
  } catch {
    // boş başla
  }
  if (action === 'save') {
    if (body.collection === 'config') store.config = body.value;
    else store[body.collection as CollectionName] = { ...store[body.collection as CollectionName], [body.id]: body.value };
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(store));
    } catch {
      // tarayıcı hafızası kapalıysa değişiklik sadece sayfa açıkken durur
    }
  }
  return { ok: true, authenticated: true, data: store };
}

if (IS_PREVIEW && typeof document !== 'undefined') {
  const show = () => {
    const bar = document.createElement('div');
    bar.textContent =
      'ÖNİZLEME SÜRÜMÜ — örnek verilerle çalışır. Girdikleriniz sadece bu tarayıcıda kalır, gerçek siteye gitmez. Ebeveyn girişinde herhangi bir kullanıcı adı ve şifre kabul edilir.';
    bar.setAttribute(
      'style',
      'position:sticky;top:0;z-index:9999;background:#fef3c7;color:#78350f;border-bottom:1px solid #f59e0b;' +
        'font:600 12px/1.4 system-ui,sans-serif;padding:8px 12px;text-align:center'
    );
    document.body.prepend(bar);
  };
  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
}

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
    throw new ApiError('offline', 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol ediniz.');
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // PHP çalışmıyorsa sunucu JSON yerine hata sayfası döndürür
  }
  if (!json) {
    throw new ApiError('server', `Sunucu beklenen yanıtı vermedi (HTTP ${res.status}). api klasörünün yüklendiğinden emin olun.`);
  }
  if (!res.ok || json.ok === false) {
    throw new ApiError(json.error || 'server', json.message || `Sunucu hatası (HTTP ${res.status})`);
  }
  return json as T;
}

// ---------------------------------------------------------------------------
// Okuma: tüm veriler tek istekle alınır, dinleyicilere dağıtılır.

type AllData = Record<CollectionName, any>;
type Listener = (data: AllData) => void;

const listeners = new Set<Listener>();
let lastData: AllData | null = null;
let pendingSaves = 0;
let timer: number | undefined;

async function load() {
  try {
    const { data } = await call<{ data: AllData }>('data');
    if (pendingSaves > 0) return; // kaydedilmekte olan değişikliğin üzerine eski veriyi yazma
    lastData = data;
    listeners.forEach((l) => l(data));
  } catch (err: any) {
    console.warn('Veriler sunucudan alınamadı:', err?.message);
  }
}

/** Giriş yapıldıktan hemen sonra ödemeler gibi veliye özel kayıtların da gelmesi için. */
export function refreshNow() {
  load();
}

function startPolling() {
  if (timer !== undefined) return;
  load();
  timer = window.setInterval(load, POLL_MS);
  document.addEventListener('visibilitychange', onVisible);
}

function stopPolling() {
  if (listeners.size > 0 || timer === undefined) return;
  window.clearInterval(timer);
  timer = undefined;
  document.removeEventListener('visibilitychange', onVisible);
}

function onVisible() {
  if (document.visibilityState === 'visible') load();
}

interface DocSnapshotLike {
  id: string;
  exists: () => boolean;
  data: () => any;
}

function makeDocSnap(id: string, value: any): DocSnapshotLike {
  return { id, exists: () => value !== undefined && value !== null && Object.keys(value).length > 0, data: () => value };
}

export function onSnapshot(
  ref: DocRef | CollectionRef,
  next: (snapshot: any) => void,
  _error?: (err: Error) => void
): () => void {
  const listener: Listener = (data) => {
    const col = data?.[ref.collection] ?? {};
    if (ref.type === 'doc') {
      const value = ref.collection === 'config' ? col : col[ref.id];
      next(makeDocSnap(ref.id, value));
    } else {
      const docs = Object.entries(col).map(([id, v]) => makeDocSnap(id, v));
      next({ forEach: (fn: (d: DocSnapshotLike) => void) => docs.forEach(fn), size: docs.length });
    }
  };
  listeners.add(listener);
  if (lastData) listener(lastData);
  startPolling();
  return () => {
    listeners.delete(listener);
    stopPolling();
  };
}

// ---------------------------------------------------------------------------
// Yazma

export function cleanUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(cleanUndefined) as unknown as T;
  if (typeof obj === 'object') {
    if (obj instanceof Date) return obj;
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) cleaned[key] = cleanUndefined(value);
    }
    return cleaned as T;
  }
  return obj;
}

export async function safeSetDoc(ref: DocRef, data: any, _options?: any) {
  pendingSaves += 1;
  try {
    await call('save', { collection: ref.collection, id: ref.id, value: cleanUndefined(data) });
  } catch (err: any) {
    if (err instanceof ApiError && err.code === 'unauthenticated') {
      window.alert('Oturum süreniz dolmuş, değişiklik kaydedilmedi. Lütfen tekrar ebeveyn girişi yapınız.');
      try {
        sessionStorage.removeItem('rehab_parent_auth_v1');
      } catch {
        // yok say
      }
      window.location.reload();
    } else {
      window.alert(`Değişiklik sunucuya kaydedilemedi: ${err?.message || err}`);
    }
    throw err;
  } finally {
    pendingSaves -= 1;
  }
}

// ---------------------------------------------------------------------------
// Ebeveyn girişi (kullanıcı adı ve şifre sunucuda doğrulanır)

export async function parentLogin(username: string, password: string) {
  await call('login', { username, password });
  refreshNow();
}

export function parentLogout() {
  return call('logout', {}).catch(() => {});
}
