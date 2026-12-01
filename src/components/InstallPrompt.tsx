import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

// Telefonda uygulamayı ana ekrana eklemeye yönlendiren kart.
// Android/Chrome: tarayıcının kurulum penceresini açar. iPhone/Safari: adımları anlatır.
// Uygulama zaten ana ekrandan açıldıysa ya da kullanıcı kapattıysa görünmez.

const DISMISS_KEY = 'reha_install_prompt_dismissed';

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true
  );
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
}

export const InstallPrompt: React.FC = () => {
  const [deferred, setDeferred] = useState<any>(null);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      // yok say
    }
    if (dismissed || isStandalone()) return;

    if (isIos()) {
      setIos(true);
      setVisible(true);
      return;
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e);
      setVisible(true);
    };
    const onInstalled = () => setVisible(false);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // yok say
    }
  };

  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    setDeferred(null);
    if (choice?.outcome === 'accepted') setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="md:hidden mb-3 rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 p-3.5 flex items-start gap-3">
      <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-600 text-white flex items-center justify-center">
        {ios ? <Share className="w-5 h-5" /> : <Download className="w-5 h-5" />}
      </div>
      <div className="min-w-0 flex-1 text-xs text-blue-950 dark:text-blue-100">
        <strong className="block text-sm">Uygulama olarak kullanın</strong>
        {ios ? (
          <span>
            Safari'de alttaki <b>Paylaş</b> düğmesine, sonra <b>Ana Ekrana Ekle</b>'ye dokunun. ReHa Takip ana ekranınızda
            uygulama gibi açılır.
          </span>
        ) : (
          <span>ReHa Takip'i ana ekranınıza ekleyin; tam ekran, uygulama gibi açılsın.</span>
        )}
        {!ios && deferred && (
          <button
            type="button"
            onClick={install}
            className="mt-2.5 h-9 px-4 rounded-full bg-blue-600 text-white text-xs font-bold active:scale-95 transition"
          >
            Ana Ekrana Ekle
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-blue-900/60 dark:text-blue-100/60 active:bg-blue-100 dark:active:bg-blue-900"
        aria-label="Kapat"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
