(() => {
  const link = document.querySelector('.account');
  if (location.origin !== 'https://forsakesoul.cc') return;
  let request, timer;
  // Anything but a clear answer shows the neutral label, so the link never claims a state it cannot confirm.
  function show(signedIn) {
    link.textContent = signedIn === undefined ? '账号' : signedIn ? '我的' : '登录';
    link.toggleAttribute('data-signed-in', signedIn === true);
    if (signedIn) link.setAttribute('aria-label', '我的（已登录）');
    else link.removeAttribute('aria-label');
  }
  function stop() {
    request?.abort();
    request = undefined;
    clearTimeout(timer);
  }
  // One return fires several events, so ask once they settle. An older request may predate a logout in another window.
  function recheck() {
    stop();
    timer = setTimeout(check, 100);
  }
  async function check() {
    if (document.visibilityState !== 'visible') return;
    if (!navigator.onLine) return show();
    const current = request = new AbortController();
    const limit = setTimeout(() => current.abort(), 5000);
    let signedIn;
    try {
      const response = await fetch('https://comments.forsakesoul.cc/me/status', {
        credentials: 'include', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', signal: current.signal
      });
      const answer = response.status === 200 ? await response.json() : null;
      if (typeof answer?.signedIn === 'boolean') signedIn = answer.signedIn;
    } catch {}
    clearTimeout(limit);
    if (request !== current) return;
    request = undefined;
    show(signedIn);
    if (signedIn) timer = setTimeout(check, 600000);
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' ? recheck() : stop());
  addEventListener('pagehide', stop);
  addEventListener('pageshow', event => { if (event.persisted) recheck(); });
  addEventListener('focus', recheck);
  addEventListener('online', recheck);
  addEventListener('offline', () => { stop(); show(); });
  check();
})();
