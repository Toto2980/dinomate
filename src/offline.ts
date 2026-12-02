function waitForControl(registration: ServiceWorkerRegistration, workerUrl: string): Promise<boolean> {
  const workers = navigator.serviceWorker;
  if (workers.controller?.scriptURL === workerUrl) return Promise.resolve(true);

  return new Promise((resolve) => {
    const installing = registration.installing;
    function finish(ready: boolean): void {
      workers.removeEventListener('controllerchange', check);
      installing?.removeEventListener('statechange', check);
      resolve(ready);
    }
    const check = () => {
      if (workers.controller?.scriptURL === workerUrl) finish(true);
      else if (installing?.state === 'redundant' && !registration.active) finish(false);
    };
    workers.addEventListener('controllerchange', check);
    installing?.addEventListener('statechange', check);
    check();
  });
}

export async function prepareOffline(): Promise<boolean> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return false;

  try {
    const workerUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, document.baseURI).href;
    const registration = await navigator.serviceWorker.register(workerUrl);
    if (!await waitForControl(registration, workerUrl)) return false;
    const probe = new URL('__pwa_ready__', registration.scope);
    const response = await fetch(probe, { cache: 'no-store' });
    return response.headers.get('X-DinoMate-Precache') === 'ready';
  } catch {
    return false;
  }
}
