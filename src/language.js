// Pages with a translation name its address on <html>, and pair up the sections of both.
(() => {
  const key = 'forsakesoul-lang';
  const root = document.documentElement;
  const shared = /(^|\.)forsakesoul\.cc$/.test(location.hostname);
  const other = root.dataset.other;
  const sections = new Map(JSON.parse(root.dataset.sections ?? '[]'));
  const valid = value => value === 'zh' || value === 'en';
  function preferred() {
    let cookie, local;
    try { if (shared) cookie = document.cookie.split(/; */).find(pair => pair.startsWith(key + '='))?.slice(key.length + 1); } catch {}
    try { local = localStorage.getItem(key); } catch {}
    return valid(cookie) ? cookie : valid(local) ? local : undefined;
  }
  function save(value) {
    try { localStorage.setItem(key, value); } catch {}
    if (shared) {
      try { document.cookie = key + '=' + value + '; Domain=forsakesoul.cc; Path=/; Max-Age=31536000; Secure; SameSite=Lax'; } catch {}
    }
  }
  function hash() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; }
  }
  if (root.dataset.bilingual !== undefined) return both();
  // Product pages hold both languages and change in place. An address that names one wins, but only the button saves a choice.
  function both() {
    const suffix = /(?:^|-)(en|zh)$/;
    const named = pair => pair === 'lang=en' || pair === 'lang=zh';
    const pairs = () => location.search ? location.search.slice(1).split('&') : [];
    const shown = () => root.lang === 'en' ? 'en' : 'zh';
    const wanted = () => hash().match(suffix)?.[1] ?? pairs().find(named)?.slice(5) ?? preferred() ?? 'zh';
    // Old links end in #en or #film-en. The rest of the fragment still says which section to open.
    const section = () => suffix.test(hash()) ? hash().replace(suffix, '') : location.hash.slice(1);
    function address(language) {
      const rest = pairs().filter(pair => !named(pair));
      if (language) rest.push('lang=' + language);
      return location.pathname + (rest.length ? '?' + rest.join('&') : '') + (section() ? '#' + section() : '');
    }
    const move = to => history.replaceState(history.state, '', to);
    // Reloading must bring back what is on screen, also where nothing can be saved or a section link replaced #en.
    const pin = () => { if (wanted() !== shown()) move(address(shown())); };
    function dress() {
      for (const node of document.querySelectorAll('[data-both]')) {
        for (const [name, texts] of Object.entries(JSON.parse(node.dataset.both))) {
          const text = texts[shown() === 'en' ? 1 : 0];
          if (name === 'text') node.textContent = text; else node.setAttribute(name, text);
        }
      }
    }
    // The last block above the reading line that both languages share.
    function reading() {
      const line = Math.max(200, innerHeight * .3);
      return scrollY > 0 && [...document.querySelectorAll('main > :not([data-lang]), main > section > :not([data-lang])')].reverse()
        .find(block => block.getClientRects().length && block.getBoundingClientRect().top < line);
    }
    function show(language) {
      if (language === shown()) return;
      const block = reading(), top = block && block.getBoundingClientRect().top;
      root.lang = language === 'en' ? 'en' : 'zh-CN';
      dress();
      document.dispatchEvent(new Event('languageshown'));
      if (block) scrollBy({top:block.getBoundingClientRect().top - top, behavior:'instant'});
    }
    root.lang = wanted() === 'en' ? 'en' : 'zh-CN';
    addEventListener('hashchange', () => {
      const language = hash().match(suffix)?.[1];
      if (language) show(language);
      pin();
    });
    document.addEventListener('DOMContentLoaded', () => {
      dress();
      const links = [...document.querySelectorAll('a[data-language]')];
      for (const link of links) {
        const {language} = link.dataset;
        const prepare = () => { link.href = address(language); };
        link.addEventListener('pointerdown', prepare);
        link.addEventListener('contextmenu', prepare);
        const follow = event => {
          if (event.type === 'auxclick' && event.button !== 1) return;
          prepare();
          save(language);
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          move(address());
          show(language);
          pin();
          // The button that was pressed is gone now.
          links.find(item => item !== link)?.focus({preventScroll:true});
        };
        link.addEventListener('click', follow);
        link.addEventListener('auxclick', follow);
      }
    });
  }
  // In the query, because the fragment already says which section or panel to open. The rest of the query stays as it was.
  const asked = 'lang=zh';
  const query = location.search ? location.search.slice(1).split('&') : [];
  function address(id, chinese) {
    const target = id === 'discussion' || id === 'search' ? id : sections.get(id);
    const rest = query.filter(pair => pair !== asked);
    if (chinese) rest.push(asked);
    return other + (rest.length ? '?' + rest.join('&') : '') + (target ? '#' + encodeURIComponent(target) : '');
  }
  // Only this way round, and only while loading: an English address is a choice in itself, and open tabs stay as they are.
  if (other && root.lang !== 'en' && !query.includes(asked) && preferred() === 'en') return location.replace(address(hash()));

  function reading() {
    const id = hash();
    if (id === 'discussion' || id === 'search') return id;
    // Far enough down to clear the header on a short screen.
    const line = Math.max(200, innerHeight * .3);
    let current = '', top = -Infinity;
    for (const section of sections.keys()) {
      const place = document.getElementById(section)?.getBoundingClientRect().top;
      // The linked section counts while it is on screen, even if the page is too short to bring it to the top.
      if (section === id && place >= 0 && place < innerHeight) return id;
      if (place < line && place > top) { current = section; top = place; }
    }
    return current;
  }
  document.addEventListener('DOMContentLoaded', () => {
    const missing = document.querySelector('#untranslated');
    if (missing && preferred() === 'en') missing.hidden = false;
    // The comment form is on another origin, so an unsent draft can neither be read nor moved. Keep its page open instead.
    let drafting = false;
    addEventListener('blur', () => { drafting ||= document.activeElement?.tagName === 'IFRAME'; });
    for (const link of document.querySelectorAll('a[data-language]')) {
      const follow = event => {
        if (event.type === 'auxclick' && event.button !== 1) return;
        link.href = address(reading());
        save(link.dataset.language);
        if (drafting) link.target = '_blank';
        else if (!event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          // Replaced, or Back would return to a page that leads straight here again.
          location.replace(link.href);
        }
      };
      link.addEventListener('click', follow);
      link.addEventListener('auxclick', follow);
      // What a menu opens or copies never reaches the handlers above. Opening the menu is not a choice, so nothing is saved,
      // and the Chinese address has to say itself that it is meant. The menu of a touch screen may come without its event.
      const prepare = () => { link.href = address(reading(), link.dataset.language === 'zh'); };
      link.addEventListener('pointerdown', prepare);
      link.addEventListener('contextmenu', prepare);
    }
  });
})();
