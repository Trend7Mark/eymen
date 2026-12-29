(() => {
  const send = message => window.webkit.messageHandlers.eymen.postMessage(message);
  window.print = () => send({type:'print'});
  document.addEventListener('click', async event => {
    const link = event.target.closest?.('a[download]');
    if (!link || !link.href.startsWith('blob:')) return;
    const ext = link.download.split('.').pop().toLowerCase();
    if (!['pdf','ics'].includes(ext)) return;
    event.preventDefault();
    try {
      const blob = await (await fetch(link.href)).blob();
      if (blob.size > 16 * 1024 * 1024) throw Error();
      const reader = new FileReader();
      reader.onload = () => send({type:ext, data:reader.result.split(',')[1]});
      reader.onerror = () => send({type:'error'});
      reader.readAsDataURL(blob);
    } catch { send({type:'error'}); }
  }, true);
})();
