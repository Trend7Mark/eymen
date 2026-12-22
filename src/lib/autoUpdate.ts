import { isSaving } from './database';

// Sitede yeni sürüm varsa sayfayı kendiliğinden yeniler. Telefonda arka planda açık kalan
// uygulama böylece eski sürümde kalmaz. Açık pencere, yazı girişi veya süren kayıt varken yenilenmez.

const CHECK_MS = 5 * 60 * 1000;
const MIN_GAP_MS = 20 * 1000;
const RELOADED_KEY = 'reha_yenilenen_surum';

const assetOf = (src: string | null | undefined) => src?.match(/assets\/index-[\w-]+\.js/)?.[0] ?? null;

function isBusy(): boolean {
  const el = document.activeElement;
  return isSaving() || !!document.querySelector('.fixed.inset-0') || !!el?.matches('input, textarea, select');
}

export function startAutoUpdate() {
  const current = assetOf(document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src);
  if (!current) return;
  let newAsset: string | null = null;
  let lastCheck = Date.now();

  const applyIfIdle = () => {
    if (!newAsset || isBusy()) return;
    try {
      // Aynı sürüm için yalnızca bir kez yenile (sonsuz yenileme olmasın)
      if (sessionStorage.getItem(RELOADED_KEY) === newAsset) return;
      sessionStorage.setItem(RELOADED_KEY, newAsset);
    } catch {
      return;
    }
    window.location.reload();
  };

  const check = async () => {
    if (document.visibilityState !== 'visible') return;
    if (newAsset) return applyIfIdle();
    if (Date.now() - lastCheck < MIN_GAP_MS) return;
    lastCheck = Date.now();
    try {
      // Soru işaretli adres: çevrimdışı önbellekteki eski sayfa yerine sunucudaki okunur
      const page = await fetch(`./?surum=${Date.now()}`, { cache: 'no-store' });
      const found = page.ok ? assetOf(await page.text()) : null;
      if (!found || found === current) return;
      // Kurulum hâlâ sürüyor olabilir: yeni dosya gerçekten yerindeyse yenile
      const file = await fetch(`./${found}`, { method: 'HEAD', cache: 'no-store' });
      if (!file.ok) return;
      newAsset = found;
      applyIfIdle();
    } catch {
      // internet yok: sonra tekrar denenir
    }
  };

  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  window.setInterval(check, CHECK_MS);
  // Yeni sürüm bulundu ama kullanıcı meşguldü: işi bitince yenile
  window.setInterval(applyIfIdle, 5000);
}
