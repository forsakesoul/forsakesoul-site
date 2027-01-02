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
    addEventListener('storage', event => { if (event.key === key) restore(); });
    for (const input of sizes) input.addEventListener('change', () => {
      if (!input.checked) return;
      try { localStorage.setItem(key, input.value); } catch {}
    });
  }
  const field = document.querySelector('#query');
  if (field) {
    const rows = [...document.querySelectorAll('[data-search]')];
    const year=document.querySelector('#year');
    const topics=[...document.querySelectorAll('[data-topic]')];
    let category='';
    const search = () => {
      const words = field.value.trim().toLowerCase().split(/\s+/);
      let count = 0;
      for (const row of rows) {
        const text = row.dataset.search.toLowerCase();
        row.hidden = !!((year?.value&&row.dataset.year!==year.value)||(category&&row.dataset.category!==category)) || !words.every(word => text.includes(word));
        if (!row.hidden) count++;
      }
      document.querySelector('#matches').textContent = count ? '共 ' + count + ' 篇' : '没有匹配的文章，试试其他关键词。';
    };
    field.addEventListener('input',search);
    year?.addEventListener('change',search);
    for(const topic of topics)topic.addEventListener('click',()=>{
      category=topic.dataset.topic;
      for(const item of topics)item.setAttribute('aria-pressed',String(item===topic));
      search();
    });
    field.closest('section').hidden = false;
    search();
  }
  // The pencil runs down the sheet as it is read, and the note beside it marks the current section.
  const sheet = document.querySelector('[data-read]');
  if (sheet) {
    const root = document.documentElement;
    const bar = document.querySelector('#reading');
    const button = document.querySelector('.tocb');
    const links = [...document.querySelectorAll('.card.toc a')];
    const heads = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
    const update = () => {
      const box = sheet.getBoundingClientRect();
      const tie = sheet.querySelector('.tie');
      const run = (tie ? tie.getBoundingClientRect().top : box.bottom) - box.top - innerHeight * .75;
      const done = run > 0 ? Math.min(1, Math.max(0, (90 - box.top) / run)) : 1;
      const percent = Math.round(done * 100) + '%';
      root.style.setProperty('--p', done.toFixed(4));
      if (bar) bar.value = done;
      for (const label of document.querySelectorAll('.pen b, .tocb b')) label.textContent = percent;
      if (button) button.hidden = box.top > innerHeight * -.15 || box.bottom < innerHeight * .6;
      let active = 0;
      heads.forEach((head, i) => { if (head && head.getBoundingClientRect().top < innerHeight * .35) active = i; });
      if (done === 1 && !tie && scrollY > 50) active = heads.length - 1;
      links.forEach((a, i) => { if (i === active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', update, {passive:true});
    addEventListener('resize', update);
    new ResizeObserver(update).observe(sheet);
    update();
    if (button && links.length) button.addEventListener('click', () => {
      const dialog = document.createElement('dialog'), head = document.createElement('div'), title = document.createElement('h2');
      const close = document.createElement('button'), list = document.createElement('nav'), inner = document.createElement('div');
      const name = button.previousElementSibling.getAttribute('aria-label');
      inner.className = 'in'; head.className = 'hd'; list.className = 'toc';
      title.textContent = name; list.setAttribute('aria-label', name);
      close.type = 'button'; close.className = 'txt'; close.textContent = document.documentElement.lang === 'en' ? 'Close' : '关闭';
      list.append(...links.map(a => a.cloneNode(true)));
      head.append(title, close); inner.append(head, list); dialog.append(inner); document.body.append(dialog);
      let followed = false;
      close.onclick = () => dialog.close();
      list.onclick = event => { if (event.target.closest('a')) { followed = true; dialog.close(); } };
      dialog.onclose = () => { dialog.remove(); if (!followed) button.focus({preventScroll:true}); };
      dialog.showModal();
      list.querySelector('[aria-current]')?.focus();
    });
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

(() => {
  const prose=document.querySelector('article.prose');
  if(!prose)return;
  const en=document.documentElement.lang==='en';
  function copier(element,text){
    element.addEventListener('click',async()=>{
      const old=element.textContent;
      try{await navigator.clipboard.writeText(text());element.textContent=en?'Copied':'已复制'}
      catch{element.textContent=en?'Could not copy, please copy it by hand':'复制失败，请手动复制'}
      setTimeout(()=>element.textContent=old,1800);
    });
  }
  for(const button of document.querySelectorAll('[data-copy-url]'))copier(button,()=>location.origin+location.pathname);
  for(const heading of prose.querySelectorAll('h2[id],h3[id]')){
    const button=document.createElement('button');
    button.className='copy-section';button.textContent='#';
    button.setAttribute('aria-label',(en?'Copy link to section: ':'复制章节链接 ')+heading.textContent);
    copier(button,()=>location.origin+location.pathname+'#'+encodeURIComponent(heading.id));
    heading.append(button);
  }
  for(const image of prose.querySelectorAll('img')){
    if(image.closest('a,button'))continue;
    const opener=document.createElement('button');opener.className='enlarge';opener.setAttribute('aria-label',(en?'Enlarge image: ':'放大图片 ')+image.alt);
    image.before(opener);opener.append(image);
    opener.onclick=()=>{
      const dialog=document.createElement('dialog'), close=document.createElement('button');
      dialog.className='photo';close.textContent=en?'Close':'关闭';dialog.append(close,image.cloneNode());document.body.append(dialog);
      dialog.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();
    };
  }
})();
