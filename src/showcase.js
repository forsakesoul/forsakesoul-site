const product = document.querySelector('[data-product]').dataset.product;
const directory = document.querySelector('#directory');
const query = document.querySelector('#skill-query');
let language;

function switchLanguage() {
  if (!language || location.hash === '#en' || location.hash === '#zh') {
    language = /(?:#|-)en$/.test(location.hash) ? 'en' : 'zh';
  }
  for (const node of document.querySelectorAll('[data-lang]')) {
    node.hidden = node.dataset.lang !== language;
    if (node.hidden) node.querySelectorAll('video').forEach(video => video.pause());
  }
  if (directory) filter();
}

function filter() {
  const keyword = query.value.trim().toLowerCase();
  let count = 0;
  for (const item of directory.children) {
    const text = item.querySelector('[data-lang="'+language+'"]').textContent;
    item.hidden = !(item.dataset.skill+' '+text).toLowerCase().includes(keyword);
    if (!item.hidden) count++;
  }
  document.querySelector('#count').textContent = count + ' / ' + directory.children.length;
  query.placeholder = language === 'en' ? 'Search by name, task or category' : '输入名称、任务或分类，例如「媒体」';
}

if (directory) {
  query.addEventListener('input', filter);
  directory.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const code = button.parentElement.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = language === 'zh' ? '已复制' : 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = language === 'zh' ? '请手动复制' : 'Copy manually';
    }
  });
}

function populate(data) {
  if (directory) {
    const cards = data.skills.map(skill => {
      if (!/^[a-z0-9-]+$/.test(skill.name)) throw Error('Unknown skill');
      const card = directory.firstElementChild.cloneNode(true);
      card.dataset.skill = skill.name;
      card.querySelector('h3').textContent = skill.name;
      for (const lang of ['zh','en']) {
        const copy = card.querySelector('[data-lang="'+lang+'"]');
        copy.querySelector('small').textContent = skill[lang].category;
        copy.querySelector('p').textContent = skill[lang].description;
      }
      card.querySelector('code').textContent = 'npx skills add forsakesoul/awesome-skills --skill '+skill.name;
      return card;
    });
    if (!cards.length) return;
    directory.replaceChildren(...cards);
    document.querySelector('#revision').textContent = data.updated;
    switchLanguage();
  } else {
    document.querySelector('#revision').textContent = data.version+' · '+data.published;
    const latest = data.updates.find(item => item.version === data.version);
    if (latest?.notes) document.querySelector('#notes').textContent = latest.notes;
  }
}

window.addEventListener('hashchange', () => {
  if (['#en','#zh'].includes(location.hash)) switchLanguage();
});
switchLanguage();
const legacy = location.hash.slice(1).replace(/-(zh|en)$/, '');
const target = {demo:'film','whats-new':'film',crew:'features',restart:'features',change:'features',compare:'demo',install:directory?'skills':'guide',download:'guide',skills:'skills'}[legacy];
if (target || legacy.startsWith('cat-')) document.getElementById(target || 'skills')?.scrollIntoView();
// The exported document is also a usable offline snapshot.
fetch('https://forsakesoul.cc/product-data.json', {credentials:'omit',redirect:'error'})
  .then(response => response.ok ? response.json() : null)
  .then(data => { if (data?.[product]) populate(data[product]); })
  .catch(() => {});
