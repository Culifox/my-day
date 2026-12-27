/* Новые разделы My Day: Соцсети, Подвешенные задачи и Луки (галерея фото в IndexedDB). */

const SOC_PLATFORMS = [
  { id: 'all', label: 'Все' },
  { id: 'ig', label: 'Instagram' },
  { id: 'tg', label: 'Telegram' },
  { id: 'pin', label: 'Pinterest' },
  { id: 'tt', label: 'TikTok' }
];
const SOC_STATUS = {
  idea: { label: 'Идея', bg: '#fcefb4' },
  wip: { label: 'В работе', bg: '#e4e1fb' },
  done: { label: 'Выложено', bg: '#d8f1e8' }
};
const LOOK_TAGS = ['На каждый день', 'Работа', 'Выход', 'Осень/Зима', 'Весна/Лето'];

let socFilter = 'all';
let lookFilter = 'all';
let looksCache = [];
let looksLoaded = false;

/* ---------- IndexedDB для фото луков ---------- */
const LOOKS_DB = 'myday-looks-db';
const LOOKS_STORE = 'looks';

function openLooksDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(LOOKS_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LOOKS_STORE)) {
        db.createObjectStore(LOOKS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function looksLoadAll() {
  try {
    const db = await openLooksDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(LOOKS_STORE, 'readonly');
      const req = tx.objectStore(LOOKS_STORE).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.at || 0) - (a.at || 0));
        looksCache = list;
        looksLoaded = true;
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    looksLoaded = true;
    return looksCache;
  }
}

async function lookSaveDb(item) {
  const db = await openLooksDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LOOKS_STORE, 'readwrite');
    tx.objectStore(LOOKS_STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function lookDeleteDb(id) {
  const db = await openLooksDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LOOKS_STORE, 'readwrite');
    tx.objectStore(LOOKS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function compressImage(file, maxSide = 960, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) { h = Math.round(h * maxSide / w); w = maxSide; }
          else { w = Math.round(w * maxSide / h); h = maxSide; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ---------- Раздел: Соцсети ---------- */
function ensureSocials() {
  state.socials = state.socials || [];
  state.parked = state.parked || [];
}

function viewSocials() {
  ensureSocials();
  $('title').textContent = 'Соцсети';
  const items = state.socials.filter(x => socFilter === 'all' || x.platform === socFilter);
  const doneCnt = state.socials.filter(x => x.status === 'done').length;
  const wipCnt = state.socials.filter(x => x.status === 'wip').length;

  let html = '<div class="hero" style="--tone:#f4b6d9"><div>' +
    '<div class="num">' + state.socials.length + '</div>' +
    '<div class="lbl">идей и постов</div>' +
    '<div class="pill">в работе: ' + wipCnt + ' · выложено: ' + doneCnt + '</div>' +
    '</div><div class="fire" style="font-size:44px">📱</div></div>';

  html += '<div class="chips" style="margin:14px 0 10px;display:flex;gap:6px;overflow-x:auto;padding-bottom:2px">' +
    SOC_PLATFORMS.map(p => '<button class="' + (socFilter === p.id ? 'pick' : '') + '" data-act="socf" data-id="' + p.id + '" style="flex:none;padding:8px 13px;border-radius:99px;font-size:13px;font-weight:700;background:' + (socFilter === p.id ? '#1b1b1f' : '#fff') + ';color:' + (socFilter === p.id ? '#fff' : '#1b1b1f') + '">' + p.label + '</button>').join('') +
    '</div>';

  if (!items.length) {
    html += '<div class="note" style="color:var(--muted);text-align:center;padding:22px 16px">Пока пусто. Нажми «+ Добавить пост» внизу, чтобы закинуть идею для Instagram, Telegram, Pinterest или TikTok.</div>';
  } else {
    html += items.slice().reverse().map(x => {
      const pl = SOC_PLATFORMS.find(p => p.id === x.platform) || SOC_PLATFORMS[1];
      const st = SOC_STATUS[x.status] || SOC_STATUS.idea;
      return '<div class="row plain" data-act="socedit" data-id="' + x.id + '" style="cursor:pointer">' +
        '<div class="emo" style="background:' + st.bg + ';font-size:18px">' + (x.platform === 'tg' ? '✈️' : x.platform === 'pin' ? '📌' : x.platform === 'tt' ? '🎬' : '📸') + '</div>' +
        '<div class="info"><div class="name">' + esc(x.title) + '</div>' +
        '<div class="meta">' + pl.label + ' · ' + st.label + (x.note ? ' · ' + esc(x.note) : '') + '</div></div>' +
        '</div>';
    }).join('');
  }
  view.innerHTML = html;
}

function socialForm(it) {
  ensureSocials();
  formSheet({
    title: it ? 'Пост / идея' : 'Новая идея для соцсетей',
    ok: it ? 'Сохранить' : 'Добавить',
    fields: [
      { key: 'title', ph: 'О чём пост или рилс?', value: it && it.title },
      { key: 'note', ph: 'Заметка, дата или ссылка', value: it && it.note, after: true }
    ],
    chips: [
      { key: 'platform', value: it ? it.platform : (socFilter !== 'all' ? socFilter : 'ig'), items: [['ig', 'Instagram'], ['tg', 'Telegram'], ['pin', 'Pinterest'], ['tt', 'TikTok']] },
      { key: 'status', value: it ? it.status : 'idea', items: [['idea', 'Идея'], ['wip', 'В работе'], ['done', 'Выложено']] }
    ],
    valid: v => !!v.title,
    save: v => {
      const data = { title: v.title, note: v.note, platform: v.platform, status: v.status };
      if (it) Object.assign(it, data);
      else state.socials.push(Object.assign({ id: newId(), at: Date.now() }, data));
    },
    del: it ? () => { state.socials = state.socials.filter(x => x !== it); } : null
  });
}

function socialsAct(act, id) {
  if (act === 'socf') { socFilter = id; buzz('light'); render(); }
  else if (act === 'socedit') { socialForm(state.socials.find(x => x.id === id)); }
}

/* ---------- Раздел: Подвешенные задачи ---------- */
function viewParked() {
  ensureSocials();
  $('title').textContent = 'Подвешенные';
  const items = state.parked;

  let html = '<div class="hero" style="--tone:#fad6b8"><div>' +
    '<div class="num">' + items.length + '</div>' +
    '<div class="lbl">подвешенных задач</div>' +
    '<div class="pill">на потом или жду ответа</div>' +
    '</div><div class="fire" style="font-size:44px">⏳</div></div>';

  if (!items.length) {
    html += '<div class="note" style="color:var(--muted);text-align:center;padding:22px 16px;margin-top:14px">Ничего не висит. Сюда можно сбрасывать дела «на подумать», ожидания и всё, что пока не готово в «Задачи».</div>';
  } else {
    html += '<div class="sub">Нажми на задачу, чтобы изменить или перенести в «Задачи»</div>';
    html += items.map(x => '<div class="row plain" data-act="pkedit" data-id="' + x.id + '" style="cursor:pointer">' +
      '<div class="emo" style="background:#fcefb4;font-size:19px">⏳</div>' +
      '<div class="info"><div class="name">' + esc(x.name) + '</div>' +
      (x.note ? '<div class="meta">' + esc(x.note) + '</div>' : '<div class="meta">подвешена</div>') + '</div>' +
      '<button class="ghost" style="flex:none;width:auto;padding:7px 11px;font-size:12px;margin:0" data-act="pkmove" data-id="' + x.id + '">В задачи →</button>' +
      '</div>').join('');
  }
  view.innerHTML = html;
}

function parkedForm(it) {
  ensureSocials();
  formSheet({
    title: it ? 'Подвешенная задача' : 'Подвесить задачу',
    ok: it ? 'Сохранить' : 'Добавить',
    fields: [
      { key: 'name', ph: 'Что подвесить?', value: it && it.name },
      { key: 'note', ph: 'Кого жду / почему на паузе', value: it && it.note }
    ],
    valid: v => !!v.name,
    save: v => {
      const data = { name: v.name, note: v.note };
      if (it) Object.assign(it, data);
      else state.parked.push(Object.assign({ id: newId(), at: Date.now() }, data));
    },
    del: it ? () => { state.parked = state.parked.filter(x => x !== it); } : null
  });
}

function parkedAct(act, id) {
  if (act === 'pkmove') {
    const it = state.parked.find(x => x.id === id);
    if (!it) return;
    state.tasks.push({ id: newId(), name: it.name, done: false, date: keyOf(new Date()) });
    state.parked = state.parked.filter(x => x.id !== id);
    buzz('medium'); save(); render();
    return;
  }
  if (act === 'pkedit') parkedForm(state.parked.find(x => x.id === id));
}

/* ---------- Раздел: Луки (фото-галерея) ---------- */
function viewLooks() {
  $('title').textContent = 'Луки';
  if (!looksLoaded) {
    looksLoadAll().then(() => { if (tab === 'looks') render(); });
  }
  const items = looksCache.filter(x => lookFilter === 'all' || x.tag === lookFilter);

  let html = '<div class="hero" style="--tone:#cdc8f6"><div>' +
    '<div class="num">' + looksCache.length + '</div>' +
    '<div class="lbl">сохранённых луков</div>' +
    '<div class="pill">хранятся прямо на устройстве</div>' +
    '</div><div class="fire" style="font-size:44px">👗</div></div>';

  html += '<div style="margin:12px 0"><label class="ghost" style="display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;background:#1b1b1f;color:#fff;border-color:#1b1b1f;padding:13px">' +
    '📷 Загрузить фото лука' +
    '<input type="file" id="lookFileInput" accept="image/*" multiple style="display:none"></label></div>';

  html += '<div class="chips" style="margin:4px 0 12px;display:flex;gap:6px;overflow-x:auto;padding-bottom:2px">' +
    ['all'].concat(LOOK_TAGS).map(t => '<button data-act="lkf" data-id="' + esc(t) + '" style="flex:none;padding:8px 13px;border-radius:99px;font-size:12.5px;font-weight:700;background:' + (lookFilter === t ? '#1b1b1f' : '#fff') + ';color:' + (lookFilter === t ? '#fff' : '#1b1b1f') + '">' + (t === 'all' ? 'Все' : t) + '</button>').join('') +
    '</div>';

  if (!items.length) {
    html += '<div class="note" style="color:var(--muted);text-align:center;padding:24px 16px">Пока нет фото. Нажми «Загрузить фото лука» выше — можно сразу несколько.</div>';
  } else {
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      items.map(x => '<button data-act="lkview" data-id="' + x.id + '" style="background:#fff;border-radius:20px;overflow:hidden;text-align:left;padding:0;box-shadow:0 4px 16px -12px rgba(40,40,80,.35)">' +
        '<img src="' + x.src + '" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;display:block">' +
        '<div style="padding:8px 10px"><div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(x.title || 'Без названия') + '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin-top:2px">' + esc(x.tag || 'На каждый день') + '</div></div></button>').join('') +
      '</div>';
  }

  view.innerHTML = html;
  const inp = $('lookFileInput');
  if (inp) {
    inp.onchange = async () => {
      const files = Array.from(inp.files || []);
      if (!files.length) return;
      for (const f of files) {
        try {
          const src = await compressImage(f, 960, 0.78);
          const item = { id: newId(), src, title: '', tag: lookFilter === 'all' ? 'На каждый день' : lookFilter, at: Date.now() };
          await lookSaveDb(item);
          looksCache.unshift(item);
        } catch (e) {}
      }
      buzz('medium');
      render();
    };
  }
}

function lookViewSheet(it) {
  if (!it) return;
  sheetKind = 'look';
  sheet.innerHTML = '<h2>Лук</h2>' +
    '<img src="' + it.src + '" alt="" style="width:100%;max-height:52vh;object-fit:cover;border-radius:18px;margin-bottom:10px">' +
    '<input id="lkTitle" placeholder="Название или повод" value="' + esc(it.title || '') + '">' +
    '<div class="chips" style="flex-wrap:wrap">' + LOOK_TAGS.map(t => '<button data-lkt="' + esc(t) + '" class="' + (it.tag === t ? 'pick' : '') + '">' + t + '</button>').join('') + '</div>' +
    '<button class="save" id="lkSave">Сохранить</button>' +
    '<button class="kill" id="lkDel">Удалить фото</button>';
  let curTag = it.tag || 'На каждый день';
  sheet.querySelectorAll('[data-lkt]').forEach(b => b.onclick = () => {
    curTag = b.dataset.lkt;
    sheet.querySelectorAll('[data-lkt]').forEach(x => x.classList.toggle('pick', x === b));
  });
  $('lkSave').onclick = async () => {
    it.title = $('lkTitle').value.trim();
    it.tag = curTag;
    await lookSaveDb(it);
    closeSheet();
    render();
  };
  $('lkDel').onclick = () => ask('Удалить это фото?', async ok => {
    if (!ok) return;
    await lookDeleteDb(it.id);
    looksCache = looksCache.filter(x => x.id !== it.id);
    closeSheet();
    render();
  });
  document.body.classList.remove('editing');
  document.body.classList.add('adding');
}

function looksAct(act, id) {
  if (act === 'lkf') { lookFilter = id; buzz('light'); render(); }
  else if (act === 'lkview') lookViewSheet(looksCache.find(x => x.id === id));
}
