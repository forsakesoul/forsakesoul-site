(async () => {
  const en = document.documentElement.lang === 'en';
  const pick = document.querySelector('.pick');
  const radios = [...document.querySelectorAll('.pick input[name="pc"]')];
  const sections = [...document.querySelectorAll('.download')];
  const linked = () => sections.find(section => '#' + section.id === location.hash);
  let current, byHand = false;
  // The file for the chosen computer leads, and the others fold away. Every link stays in the page.
  // A product without one is hidden. A link to it still shows it, until a computer is picked by hand.
  function choose(platform) {
    current = platform;
    const label = radios.find(radio => radio.value === platform)?.nextElementSibling.textContent;
    for (const list of document.querySelectorAll('.installers')) {
      let more = list.querySelector('.more');
      if (!more) {
        more = document.createElement('details');
        more.className = 'more';
        more.append(document.createElement('summary'));
        list.append(more);
      }
      const files = [...list.querySelectorAll('[data-platform]')];
      const mine = files.filter(file => file.dataset.platform === platform);
      const rest = files.filter(file => file.dataset.platform !== platform);
      list.prepend(...mine);
      more.append(...rest);
      more.hidden = !rest.length;
      more.querySelector('summary').textContent = (en ? 'Files for other computers, ' : '其他电脑的安装包，') + rest.length;
      const none = list.previousElementSibling;
      none.hidden = !!mine.length;
      none.textContent = en ? 'No version for ' + label : '没有 ' + label + ' 版';
      const section = list.closest('.download');
      section.hidden = !mine.length && (byHand || section !== linked());
    }
  }
  if (pick) {
    pick.hidden = false;
    for (const radio of radios) radio.addEventListener('change', () => { byHand = true; choose(radio.value); });
    // The browser may put an earlier pick back into the form.
    addEventListener('pageshow', () => {
      const picked = radios.find(radio => radio.checked);
      if (picked && picked.value !== current) { byHand = true; choose(picked.value); }
    });
    addEventListener('hashchange', () => {
      if (!current) return;
      choose(current);
      linked()?.scrollIntoView();
    });
  }
  const hints = navigator.userAgentData;
  const os = hints?.platform || navigator.platform;
  let platform;
  if (/^Win/.test(os)) platform = 'windows';
  if (/^Mac/i.test(os) && navigator.maxTouchPoints < 2) {
    const info = await hints?.getHighEntropyValues?.(['architecture']).catch(() => null);
    platform = {arm: 'arm', x86: 'intel'}[info?.architecture] || 'mac';
  }
  // A choice made while the browser was still answering wins.
  if (!platform || radios.some(radio => radio.checked)) return;
  // A Mac that does not say which chip it has gets the Apple silicon file.
  const chosen = platform === 'mac' ? 'arm' : platform;
  const radio = radios.find(item => item.value === chosen);
  if (radio) radio.checked = true;
  choose(chosen);
  for (const list of document.querySelectorAll('.installers')) {
    const match = list.querySelector('[data-platform="' + chosen + '"]');
    if (match) match.querySelector('small').textContent = en ? 'For this computer' : '适合本机';
  }
  // Hiding what stands above a linked product moves it.
  linked()?.scrollIntoView();
})();
