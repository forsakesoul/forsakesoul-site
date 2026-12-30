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
    const filters = document.querySelector('.shelf .filters');
    if (filters) {
      const buttons = filters.querySelectorAll('button');
      buttons.forEach((button,index) => button.onclick = () => {
        buttons.forEach(b => b.setAttribute('aria-pressed',String(b === button)));
        for (const card of document.querySelectorAll('.shelf article')) {
          card.hidden = index !== 0 && card.dataset.category !== button.textContent;
        }
      });
      filters.hidden = false;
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
