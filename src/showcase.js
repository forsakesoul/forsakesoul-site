const product = document.querySelector('[data-product]').dataset.product;
const directory = document.querySelector('#directory');
const query = document.querySelector('#skill-query');
const language = () => document.documentElement.lang === 'en' ? 'en' : 'zh';

function filter() {
  const keyword = query.value.trim().toLowerCase();
  let count = 0;
  for (const item of directory.children) {
    const text = item.querySelector('[data-lang="'+language()+'"]').textContent;
    item.hidden = !(item.dataset.skill+' '+text).toLowerCase().includes(keyword);
    if (!item.hidden) count++;
  }
  document.querySelector('#count').textContent = count + ' / ' + directory.children.length;
}

if (directory) {
  query.addEventListener('input', filter);
  directory.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const code = button.parentElement.querySelector('code');
    const say = (zh, en) => {
      button.querySelector('[data-lang=zh]').textContent = zh;
      button.querySelector('[data-lang=en]').textContent = en;
    };
    try {
      await navigator.clipboard.writeText(code.textContent);
      say('已复制', 'Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      say('请手动复制', 'Copy manually');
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
    filter();
  } else {
    document.querySelector('#revision').textContent = data.version+' · '+data.published;
    const latest = data.updates.find(item => item.version === data.version);
    if (latest?.notes) {
      const notes = document.querySelector('#notes');
      notes.textContent = latest.notes;
      notes.lang = /\p{Script=Han}/u.test(latest.notes) ? 'zh-CN' : 'en';
    }
  }
}

document.addEventListener('languageshown', () => {
  for (const video of document.querySelectorAll('video')) if (!video.getClientRects().length) video.pause();
  if (directory) filter();
});
if (directory) filter();
// Addresses from earlier versions of these pages. The browser finds the current ones by itself.
function jump() {
  const legacy = location.hash.slice(1).replace(/-(zh|en)$/, '');
  const target = {demo:'film','whats-new':'film',crew:'features',restart:'features',change:'features',compare:'demo',install:directory?'skills':'guide',download:'guide',skills:'skills'}[legacy];
  const id = target || (legacy.startsWith('cat-') ? 'skills' : legacy);
  if ('#' + id !== location.hash) document.getElementById(id)?.scrollIntoView();
}
jump();
window.addEventListener('hashchange', () => { if (/-(zh|en)$/.test(location.hash)) jump(); });
// The exported document is also a usable offline snapshot.
fetch('https://forsakesoul.cc/product-data.json', {credentials:'omit',redirect:'error'})
  .then(response => response.ok ? response.json() : null)
  .then(data => { if (data?.[product]) populate(data[product]); })
  .catch(() => {});
