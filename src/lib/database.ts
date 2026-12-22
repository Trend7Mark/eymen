// Verilerin sitedeki PHP sunucusunda (api/index.php) saklanması.
// Uygulamanın geri kalanı değişmesin diye önceki Firebase fonksiyonlarıyla aynı şekilde kullanılır:
// doc(), collection(), onSnapshot() ve safeSetDoc().

const API_URL = './api/index.php';
const POLL_MS = 30000;

type CollectionName = 'config' | 'overrides' | 'monthlyPayments' | 'documents';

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
const PREVIEW_AUTH_KEY = 'reha_onizleme_giris';

function previewAuth(v?: boolean): boolean {
  try {
    if (v === true) localStorage.setItem(PREVIEW_AUTH_KEY, '1');
    if (v === false) localStorage.removeItem(PREVIEW_AUTH_KEY);
    return localStorage.getItem(PREVIEW_AUTH_KEY) === '1';
  } catch {
    return v === true;
  }
}

function previewCall(action: string, body: any): any {
  if (action === 'login') return { ok: true, authenticated: previewAuth(true) };
  if (action === 'logout') return { ok: true, authenticated: previewAuth(false) };
  if (action === 'status') return { ok: true, authenticated: previewAuth() };
  if (!previewAuth()) return { ok: false, error: 'unauthenticated', message: 'Giriş gerekli.' };
  let store: Record<CollectionName, any> = { config: {}, overrides: {}, monthlyPayments: {}, documents: {} };
  try {
    store = { ...store, ...JSON.parse(localStorage.getItem(PREVIEW_KEY) || '{}') };
  } catch {
    // boş başla
  }
  if (action === 'backups') return { ok: true, backups: [] };
  if (action === 'save_many') {
    for (const it of body.items) {
      const col = it.collection as CollectionName;
      store[col] = { ...store[col], [it.id]: it.value };
    }
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(store));
    } catch {
      // tarayıcı hafızası kapalı
    }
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
      'ÖNİZLEME SÜRÜMÜ — örnek verilerle çalışır. Girdikleriniz sadece bu tarayıcıda kalır, gerçek siteye gitmez. Girişte herhangi bir kullanıcı adı ve şifre kabul edilir.';
    bar.setAttribute(
      'style',
      'position:relative;z-index:30;background:#fef3c7;color:#78350f;border-bottom:1px solid #f59e0b;' +
        'font:600 12px/1.4 system-ui,sans-serif;padding:8px 12px;text-align:center'
    );
    document.body.prepend(bar);
  };
  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
}

async function call<T = any>(action: string, body?: unknown, query = ''): Promise<T> {
  if (IS_PREVIEW) {
    const r = previewCall(action, body);
    if (r.ok === false) throw new ApiError(r.error, r.message);
    return r as T;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}?action=${action}${query}`, {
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
const authLostListeners = new Set<() => void>();

/** Sunucu "giriş gerekli" dediğinde (oturum bitti / başka cihazda kilitlendi) haber verir. */
export function onAuthLost(cb: () => void): () => void {
  authLostListeners.add(cb);
  return () => authLostListeners.delete(cb);
}
// Her girişte artar: girişten ÖNCE başlamış bir isteğin "giriş yok" cevabı yeni girişi geri almasın
let authEpoch = 0;

function emitAuthLost() {
  lastData = null;
  authLostListeners.forEach((cb) => cb());
}
let lastData: AllData | null = null;
let pendingSaves = 0;
let saveEpoch = 0; // her kayıtta artar: kayıttan önce başlamış okuma yeni kaydın üzerine yazmasın
let timer: number | undefined;

async function load() {
  const epoch = authEpoch;
  const saves = saveEpoch;
  try {
    const { data } = await call<{ data: AllData }>('data');
    if (pendingSaves > 0 || saves !== saveEpoch) return; // kaydedilmekte olan değişikliğin üzerine eski veriyi yazma
    lastData = data;
    listeners.forEach((l) => l(data));
  } catch (err: any) {
    if (err instanceof ApiError && err.code === 'unauthenticated') {
      if (epoch === authEpoch) emitAuthLost();
    }
    else console.warn('Veriler sunucudan alınamadı:', err?.message);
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

/** Sunucuya gönderilmekte olan bir kayıt var mı? */
export const isSaving = () => pendingSaves > 0;

async function write(action: string, body: unknown) {
  pendingSaves += 1;
  saveEpoch += 1;
  try {
    await call(action, body);
  } catch (err: any) {
    if (err instanceof ApiError && err.code === 'unauthenticated') {
      window.alert('Oturum süreniz dolmuş, değişiklik kaydedilmedi. Lütfen tekrar giriş yapınız.');
      emitAuthLost();
    } else {
      window.alert(`Değişiklik sunucuya kaydedilemedi: ${err?.message || err}`);
    }
    throw err;
  } finally {
    pendingSaves -= 1;
  }
}

export async function safeSetDoc(ref: DocRef, data: any, _options?: any) {
  await write('save', { collection: ref.collection, id: ref.id, value: cleanUndefined(data) });
}

/** Birden çok kaydı tek istekte kaydeder. */
export async function safeSetMany(items: { ref: DocRef; data: any }[]) {
  await write('save_many', {
    items: items.map(({ ref, data }) => ({ collection: ref.collection, id: ref.id, value: cleanUndefined(data) })),
  });
}

// ---------------------------------------------------------------------------
// Günlük yedekler

export interface BackupInfo {
  name: string;
  modified: string;
}

export interface RestoreItem {
  collection: CollectionName;
  id: string;
}

export async function listBackups(): Promise<BackupInfo[]> {
  return (await call<{ backups: BackupInfo[] }>('backups')).backups;
}

export async function readBackup(name: string): Promise<Partial<AllData>> {
  return (await call<{ data: Partial<AllData> }>('backup', undefined, `&name=${encodeURIComponent(name)}`)).data;
}

export async function restoreBackup(name: string, items: RestoreItem[]) {
  await write('restore', { name, items });
  await load();
}

// ---------------------------------------------------------------------------
// Ebeveyn girişi (kullanıcı adı ve şifre sunucuda doğrulanır)

export async function parentLogin(username: string, password: string) {
  await call('login', { username, password });
  authEpoch += 1;
  refreshNow();
}

export function parentLogout() {
  lastData = null;
  return call('logout', {}).catch(() => {});
}

/** Bu cihazda geçerli bir oturum var mı? (Giriş 6 ay hatırlanır.) */
export async function checkAuth(): Promise<boolean | null> {
  try {
    const r = await call<{ authenticated?: boolean }>('status');
    return !!r.authenticated;
  } catch (err: any) {
    // İnternet yoksa kilitli ekran göstermek yerine son bilinen durumu kullan
    return err instanceof ApiError && err.code === 'offline' ? null : false;
  }
}
