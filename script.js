/* ===== Глобальные узлы ===== */
const startBtn    = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const cabinet     = document.getElementById('cabinet');
const overlay     = document.getElementById('introOverlay');
const mapScreen   = document.getElementById('mapScreen');
const shopScreen  = document.getElementById('shopScreen');

/* ===== API ===== */
const API = 'https://script.google.com/macros/s/AKfycby_rPc5W8Ob_73C7EAu6QM0W0WWMeQPpIzk8G8e_TkWca44h51kiHs8CgoOf891Y87Psg/exec';


/* ===== Состояние ===== */
const state = { id:null, level:1, score:0, purchases:0 };

/* ===== Утилиты ===== */
const lsKey = id => `gn_user_${id}`;

function renderStatus(){
  document.querySelectorAll('[data-bind="level"]').forEach(n => n.textContent = state.level);
  document.querySelectorAll('[data-bind="score"]').forEach(n => n.textContent = state.score);
  
  // Обновляем прогресс-бар (5 заданий = 100%, каждое задание = 20%)
  const progressPercent = Math.min(100, (state.purchases || 0) * 20);
  document.getElementById('progressFill').style.width = progressPercent + '%';
  document.getElementById('progressFillShop').style.width = progressPercent + '%';
  
  // Обновляем доступность уровней
  updateLevelAvailability();
}
function saveLocal(){
  if (!state.id) return;
  localStorage.setItem(lsKey(state.id), JSON.stringify({
    level: state.level, score: state.score, purchases: state.purchases
  }));
}
function loadLocal(id){
  try{
    const raw = localStorage.getItem(lsKey(id));
    if (!raw) return false;
    const d = JSON.parse(raw);
    state.id = id;
    state.level = Number(d.level)||1;
    state.score = Number(d.score)||0;
    state.purchases = Math.max(0, Math.min(5, Number(d.purchases)||0));
    return true;
  }catch{ return false; }
}
async function loadFromAPI(id){
  const url = `${API}?id=${encodeURIComponent(id)}&t=${Date.now()}`;
  try{
    const r = await fetch(url, { cache:'no-store' });
    const j = await r.json();
    if (j && j.ok){
      const d = j.data || {};
      state.id        = id;
      state.level     = Number(d.level ?? d.Level) || 1;
      state.score     = Number(d.score ?? d.Score) || 0;
      state.purchases = Math.max(0, Math.min(5, Number(d.progress ?? d.Progress ?? 0)));
      saveLocal();
      return true;
    }
    return false;
  }catch{ return false; }
}
function getClientId(){
  const u = new URL(location.href);
  return (u.searchParams.get('id') || 'demo').trim();
}

/* ===== Публичные сеттеры ===== */
window.setPurchases = n => { 
  state.purchases = Math.max(0, Math.min(5, Number(n)||0)); 
  checkLevelUp();
  renderStatus(); 
  saveLocal(); 
};
window.addPurchase  = () => { 
  if (state.purchases < 5){ 
    state.purchases += 1; 
    checkLevelUp();
    renderStatus(); 
    saveLocal(); 
  } 
};
window.setScore     = v => { state.score = Number(v)||0; renderStatus(); saveLocal(); };
window.setLevel     = v => { state.level = Number(v)||1; renderStatus(); saveLocal(); };

// Проверка повышения уровня
function checkLevelUp() {
  if (state.purchases >= 5 && state.level < 4) {
    state.level += 1;
    state.purchases = 0; // Сбрасываем прогресс для нового уровня
    console.log(`Повышение до уровня ${state.level}!`);
  }
}

/* ===== Переключение экранов ===== */
function showScreen(which){
  if (which === 'shop'){ mapScreen.classList.add('hidden'); shopScreen.classList.remove('hidden'); renderShop(); }
  else { shopScreen.classList.add('hidden'); mapScreen.classList.remove('hidden'); }
}

/* ===== Магазин ===== */
function getLevelProgressSteps(lvl){ return (lvl === 1) ? (state.purchases || 0) : 0; }
function renderShop(){
  if (!shopScreen) return;
  shopScreen.querySelectorAll('.shop-card').forEach(card => {
    const lvl = Number(card.dataset.level);
    if (state.level >= lvl) card.classList.remove('locked'); else card.classList.add('locked');
    const steps = Math.max(0, Math.min(5, getLevelProgressSteps(lvl)));
    const pct  = steps * 20;
    const fill = card.querySelector('.shop-fill');
    const txt  = card.querySelector('.shop-percent span');
    if (fill) fill.style.width = pct + '%';
    if (txt)  txt.textContent = pct;
    card.onclick = () => { if (!card.classList.contains('locked')) alert(`Открыта карточка уровня ${lvl} (заглушка).`); };
  });
}

/* ===== Старт всегда со старт-экрана ===== */
document.addEventListener('DOMContentLoaded', () => {
  startScreen.classList.remove('hidden');
  cabinet.classList.add('hidden');
});

/* ===== Вход ===== */
startBtn.addEventListener('click', async () => {
  startScreen.classList.add('hidden');
  cabinet.classList.remove('hidden');
  overlay.classList.remove('hidden');
  mapScreen.setAttribute('aria-hidden','false');

  const id = getClientId();
  const ok = await loadFromAPI(id);
  if (!ok) { const hasLocal = loadLocal(id); if (!hasLocal) state.id = id; }
  renderStatus();
});

/* ===== Попап-интро ===== */
document.getElementById('btnOk').addEventListener('click', () => overlay.classList.add('hidden'));

/* ===== Управление уровнями ===== */
function updateLevelAvailability() {
  document.querySelectorAll('.level-card').forEach(card => {
    // Убираем блокировку со всех уровней
    card.classList.remove('locked');
    card.querySelector('.lock-overlay')?.remove();
  });
}

// Обработчики кликов по уровням
// Обработчики кликов по уровням
//document.querySelectorAll('.level-card').forEach(card => {
  //card.addEventListener('click', () => {
   // const level = Number(card.dataset.level);
    //console.log('Открыт уровень:', level);

// Переход по уровням: только уровень 1 ведёт на castle.html
document.addEventListener('click', (e) => {
  const el = e.target.closest('.lvl, .level-card'); // работает и для .lvl, и для .level-card
  if (!el) return;

  e.preventDefault();
  const level = Number(el.dataset.level || 0);
  const id = (window.state && state.id) ? state.id : getClientId();

  if (level === 1) {
    window.location.href = `castle.html?id=${encodeURIComponent(id)}`;
  } else {
    alert(`Открывается уровень ${level} (страница будет позже)`);
  }
});


// Кнопка "ОТКРЫТЬ НОВЫЙ УРОВЕНЬ" удалена из дизайна
// Для тестирования прогресса можно использовать: window.addPurchase()

// Информационная кнопка убрана

/* ===== Нижнее меню ===== */
document.querySelectorAll('#bottomNav .tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const id = state.id || getClientId();
    const t = tab.dataset.tab;
    console.log('Clicked tab:', t); // Отладка
    if (t === 'casino'){ location.href = `casino.html?id=${encodeURIComponent(id)}`; return; }
    if (t === 'friends'){ 
      console.log('Opening Telegram bot...'); // Отладка
      window.open('https://t.me/Gastronomads_bot?start=ref_go', '_blank'); 
      return; 
    }
    if (t === 'shop') showScreen('shop'); else showScreen('map');
  });
});

/* ===== Первый рендер ===== */
document.addEventListener('DOMContentLoaded', () => {
renderStatus();
});





