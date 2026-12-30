(() => {
  const sizes = [...document.querySelectorAll('.reading-size input[name="reading-size"]')];
  if (sizes.length) {
    const key = 'forsakesoul-reading-size';
    const restore = () => {
      try {
        const value = localStorage.getItem(key);
        const selected = sizes.find(input => input.value === value);
        if (selected) selected.checked = true;
      } catch {}
    };
    restore();
    addEventListener('pageshow', restore);
    for (const input of sizes) input.addEventListener('change', () => {
      if (!input.checked) return;
      try { localStorage.setItem(key, input.value); } catch {}
    });
  }
  const field = document.querySelector('#query');
  if (field) {
    const rows = [...document.querySelectorAll('[data-search]')];
    const search = () => {
      const words = field.value.trim().toLowerCase().split(/\s+/);
      let count = 0;
      for (const row of rows) {
        const text = row.dataset.search.toLowerCase();
        row.hidden = !words.every(word => text.includes(word));
        if (!row.hidden) count++;
      }
      document.querySelector('#matches').textContent = count ? '共 ' + count + ' 篇' : '没有匹配的文章，试试其他关键词。';
    };
    field.addEventListener('input',search);
    field.closest('section').hidden = false;
    search();
  }
  const bar = document.querySelector('#reading');
  if (bar) {
    const article = document.querySelector('.prose');
    const update = () => {
      const box = article.getBoundingClientRect();
      bar.value = Math.min(1,Math.max(0,(innerHeight-box.top)/box.height));
    };
    bar.hidden = false;
    new ResizeObserver(update).observe(article);
    addEventListener('scroll',update,{passive:true});
    addEventListener('resize',update);
    update();
  }
})();

(() => {
  const panel = document.querySelector('#discussion dialog');
  if (!panel?.showModal) return;
  panel.closest('.conversation').classList.add('enhanced');
  const links = document.querySelectorAll('a[href="#discussion"]');
  const sync = () => {
    if (location.hash === '#discussion') {
      if (!panel.open) panel.showModal();
    } else if (panel.open) panel.close();
  };
  for (const link of links) {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      // Avoid fragment navigation scrolling the article under the dialog.
      history.pushState({discussion:true},'','#discussion');
      sync();
    });
  }
  panel.querySelector('button').addEventListener('click',()=>panel.close());
  panel.addEventListener('click',event=>{
    if (event.target!==panel) return;
    const rect=panel.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientY<rect.top) panel.close();
  });
  panel.addEventListener('close',()=>{
    if (location.hash!=='#discussion') return;
    if (history.state?.discussion) history.back();
    else history.replaceState(history.state,'',location.pathname+location.search);
  });
  addEventListener('popstate',sync);
  addEventListener('hashchange',sync);
  addEventListener('pageshow',sync);
  sync();
})();
