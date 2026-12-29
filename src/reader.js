(() => {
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
    addEventListener('scroll',update,{passive:true});
    addEventListener('resize',update);
    update();
  }
})();
