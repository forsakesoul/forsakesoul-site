(() => {
  const key = 'forsakesoul-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  let mode = 'auto';
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'dark' || saved === 'light') mode = saved;
  } catch {}
  function apply() {
    document.documentElement.dataset.theme = mode === 'auto' ? (system.matches ? 'dark' : 'light') : mode;
  }
  apply();
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('body > header');
    if (header) {
      let height = header.offsetHeight;
      let edge = Math.max(0, scrollY);
      const setHidden = hidden => header.classList.toggle('nav-hidden', hidden);
      const measure = () => {
        height = header.offsetHeight;
        document.documentElement.style.setProperty('--nav-height', height + 'px');
      };
      measure();
      new ResizeObserver(measure).observe(header);
      header.addEventListener('focusin', () => setHidden(false));
      addEventListener('scroll', () => {
        // Clamp elastic scrolling on touch devices and ignore small direction changes.
        const bottom = Math.max(0, document.documentElement.scrollHeight - innerHeight);
        const y = Math.min(bottom, Math.max(0, scrollY));
        if (y <= height || header.querySelector(':focus-visible')) {
          setHidden(false);
          edge = y;
        } else if (header.classList.contains('nav-hidden')) {
          edge = Math.max(edge, y);
          if (edge - y >= 8) { setHidden(false); edge = y; }
        } else {
          edge = Math.min(edge, y);
          if (y - edge >= 18) { setHidden(true); edge = y; }
        }
      }, {passive:true});
    }
    const select = document.querySelector('#theme');
    select.value = mode;
    select.parentElement.hidden = false;
    select.onchange = () => {
      mode = select.value;
      apply();
      try { localStorage.setItem(key, mode); } catch {}
    };
    for (const button of document.querySelectorAll('.copy-hash')) {
      button.hidden = false;
      button.onclick = async () => {
        try {
          await navigator.clipboard.writeText(button.previousElementSibling.textContent);
          button.textContent = '已复制';
        } catch {
          button.textContent = '请手动复制上方校验值';
        }
        setTimeout(() => { button.textContent = '复制校验值'; }, 3000);
      };
    }
    for (const link of document.querySelectorAll('.installers a[download]')) {
      link.addEventListener('click', () => {
        const note = link.closest('section').querySelector('[role=status]');
        note.textContent = '已请求下载，请在浏览器中查看进度。没有反应时可用下方备用链接。';
      });
    }
  });
})();
