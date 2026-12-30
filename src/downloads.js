(async () => {
  const hints = navigator.userAgentData;
  const os = hints?.platform || navigator.platform;
  let platform;
  if (/^Win/.test(os)) platform = 'windows';
  if (/^Mac/i.test(os) && navigator.maxTouchPoints < 2) {
    const info = await hints?.getHighEntropyValues?.(['architecture']).catch(() => null);
    platform = {arm: 'arm', x86: 'intel'}[info?.architecture] || 'mac';
  }
  if (!platform) return;
  for (const list of document.querySelectorAll('.installers')) {
    const match = list.querySelector('[data-platform="' + platform + '"]') ||
      (platform !== 'windows' && list.querySelector('[data-platform="mac"]'));
    if (match) {
      match.querySelector('small').textContent = '适合本机';
      list.prepend(match);
    }
  }
})();
