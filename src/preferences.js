(() => {
  const key = 'forsakesoul-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const shared = /(^|\.)forsakesoul\.cc$/.test(location.hostname);
  const valid = value => ['auto', 'dark', 'light'].includes(value);
  let mode = 'auto';
  function apply() {
    document.documentElement.dataset.theme = mode === 'auto' ? (system.matches ? 'dark' : 'light') : mode;
    for (const button of document.querySelectorAll('[data-theme-set]')) button.setAttribute('aria-pressed', String(button.dataset.themeSet === mode));
    document.querySelector('[data-lamp]')?.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
  }
  function save(value) {
    if (!valid(value)) return;
    mode = value;
    apply();
    try { localStorage.setItem(key, mode); } catch {}
    if (shared) {
      try { document.cookie = key + '=' + mode + '; Domain=forsakesoul.cc; Path=/; Max-Age=31536000; Secure; SameSite=Lax'; } catch {}
    }
  }
  function restore() {
    let cookie, local;
    try { if (shared) cookie = document.cookie.split(/; */).find(pair => pair.startsWith(key + '='))?.slice(key.length + 1); } catch {}
    try { local = localStorage.getItem(key); } catch {}
    // Migrate an explicit legacy choice, but never overwrite another site's choice with a default.
    if (valid(cookie)) {
      mode = cookie;
      if (local !== mode) try { localStorage.setItem(key, mode); } catch {}
    } else if (valid(local)) return save(local);
    apply();
  }
  restore();
  addEventListener('pageshow', restore);
  addEventListener('focus', restore);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) restore(); });
  addEventListener('storage', event => { if (event.key === key) restore(); });
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const english = () => document.documentElement.lang === 'en';
    for (const button of document.querySelectorAll('[data-theme-set]')) {
      button.parentElement.hidden = false;
      button.onclick = () => save(button.dataset.themeSet);
    }
    const lamp = document.querySelector('[data-lamp]');
    if (lamp) {
      lamp.hidden = false;
      lamp.onclick = () => save(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    }
    apply();
    // The header holds one language switch per view. The footer and the menu press that one.
    const shown = selector => document.querySelector('header ' + selector + '[data-lang="' + (english() ? 'en' : 'zh') + '"]') || document.querySelector('header ' + selector);
    for (const button of document.querySelectorAll('[data-lang-proxy]')) {
      const target = shown('.language');
      button.hidden = !target?.href;
      button.onclick = () => shown('.language').click();
    }
    const menu = document.querySelector('#menu'), opener = document.querySelector('[data-menu]');
    if (menu?.showModal && opener) {
      opener.hidden = false;
      // Built when opened, from what the header shows now, so each link exists once in the page.
      opener.onclick = () => {
        const link = (from, label) => { const a = document.createElement('a'); a.href = from.getAttribute('href'); a.textContent = label; return a; };
        const nav = document.createElement('nav');
        const main = shown('nav');
        nav.setAttribute('aria-label', main.getAttribute('aria-label'));
        const home = link(shown('.brand'), english() ? 'Home' : '首页');
        if (location.pathname === home.getAttribute('href')) home.setAttribute('aria-current', 'page');
        nav.append(home, ...[...main.children].map(a => a.cloneNode(true)));
        const row = document.createElement('p');
        const account = document.querySelector('header .account'), language = shown('.language');
        if (account) row.append(account.cloneNode(true));
        if (language?.href) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'txt';
          button.textContent = language.textContent;
          button.onclick = () => { menu.close(); language.click(); };
          row.append(button);
        }
        row.append(link(document.querySelector('footer .privacy'), english() ? 'Privacy (中文)' : '隐私说明'));
        menu.querySelector('.menu-body').replaceChildren(nav, row);
        menu.showModal();
      };
      menu.querySelector('[data-close]').onclick = () => menu.close();
      menu.onclose = () => opener.focus({preventScroll: true});
    }
    for (const button of document.querySelectorAll('.copy-hash')) {
      button.hidden = false;
      button.onclick = async () => {
        try {
          await navigator.clipboard.writeText(button.previousElementSibling.textContent);
          button.textContent = english() ? 'Copied' : '已复制';
        } catch {
          button.textContent = english() ? 'Select the checksum above and copy it' : '请手动复制上方校验值';
        }
        setTimeout(() => { button.textContent = english() ? 'Copy checksum' : '复制校验值'; }, 3000);
      };
    }
    for (const link of document.querySelectorAll('.installers a[download]')) {
      link.addEventListener('click', () => {
        const note = link.closest('section').querySelector('[role=status]');
        note.textContent = english() ? 'Download requested. Check the progress in your browser, or use the link below if nothing happens.' : '已请求下载，请在浏览器中查看进度。没有反应时可用下方备用链接。';
      });
    }
  });
})();
