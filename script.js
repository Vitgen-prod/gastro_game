/* ===== Глобальные узлы ===== */
const startBtn    = document.getElementById('startBtn');
const startScreen = document.getElementById('startScreen');
const cabinet     = document.getElementById('cabinet');
const overlay     = document.getElementById('introOverlay');
const mapScreen   = document.getElementById('mapScreen');
const shopScreen  = document.getElementById('shopScreen');

/* ===== API ===== */
const API = 'https://script.google.com/macros/s/AKfycbyiOWJigo-eMzypSPrDCHPLMt0MnraQv0jLH5H5xymFNIda56QsKObkXwzqUt9RTSOahA/exec';


/* ===== Состояние ===== */
const state = { id:null, level:1, score:0, purchases:0, shopItems: [true, false, false, false, false] };

/* ===== Утилиты ===== */
const lsKey = id => `gn_user_${id}`;

function getCurrentLevel() {
  // Определяем текущий уровень на основе заполненности предыдущих уровней
  if ((state.level1Purchases || 0) < 5) return 1;
  if ((state.level2Purchases || 0) < 5) return 2;
  if ((state.level3Purchases || 0) < 5) return 3;
  return 4;
}

function isLevelAvailable(level) {
  // Уровень 1 всегда доступен
  if (level === 1) return true;
  
  // Уровень 2 доступен если уровень 1 заполнен (все 5 товаров куплены)
  if (level === 2) {
    const level1Completed = state.shopItems ? state.shopItems.filter(Boolean).length >= 5 : (state.level1Purchases || 0) >= 5;
    return level1Completed;
  }
  
  // Уровень 3 доступен если уровни 1 и 2 заполнены
  if (level === 3) {
    const level1Completed = state.shopItems ? state.shopItems.filter(Boolean).length >= 5 : (state.level1Purchases || 0) >= 5;
    return level1Completed && (state.level2Purchases || 0) >= 5;
  }
  
  // Уровень 4 доступен если уровни 1, 2 и 3 заполнены
  if (level === 4) {
    const level1Completed = state.shopItems ? state.shopItems.filter(Boolean).length >= 5 : (state.level1Purchases || 0) >= 5;
    return level1Completed && (state.level2Purchases || 0) >= 5 && (state.level3Purchases || 0) >= 5;
  }
  
  return false;
}

function renderStatus(){
  document.querySelectorAll('[data-bind="level"]').forEach(n => n.textContent = state.level);
  document.querySelectorAll('[data-bind="score"]').forEach(n => n.textContent = state.score);
  
  // Рассчитываем прогресс текущего уровня
  const currentLevel = getCurrentLevel();
  let currentLevelPurchases;
  
  if (currentLevel === 1) {
    // Для первого уровня прогресс рассчитывается на основе купленных товаров
    currentLevelPurchases = state.shopItems ? state.shopItems.filter(Boolean).length : (state.level1Purchases || 0);
  } else {
    // Для остальных уровней используем счетчик покупок
    currentLevelPurchases = state[`level${currentLevel}Purchases`] || 0;
  }
  
  // Обновляем прогресс-бар (5 товаров максимум = 100%, каждый товар = 20%)
  const progressPercent = Math.min(100, currentLevelPurchases * 20);
  const progressFill = document.getElementById('progressFill');
  const progressFillShop = document.getElementById('progressFillShop');
  
  if (progressFill) {
    progressFill.style.width = progressPercent + '%';
  }
  if (progressFillShop) {
    progressFillShop.style.width = progressPercent + '%';
  }
  
  // Обновляем доступность уровней
  updateLevelAvailability();
}
function saveLocal(){
  if (!state.id) return;
  localStorage.setItem(lsKey(state.id), JSON.stringify({
    level: state.level, 
    score: state.score, 
    purchases: state.purchases,
    level1Purchases: state.level1Purchases || 0,
    level2Purchases: state.level2Purchases || 0,
    level3Purchases: state.level3Purchases || 0,
    level4Purchases: state.level4Purchases || 0,
    shopItems: state.shopItems || [true, false, false, false, false]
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
    state.level1Purchases = Number(d.level1Purchases)||0;
    state.level2Purchases = Number(d.level2Purchases)||0;
    state.level3Purchases = Number(d.level3Purchases)||0;
    state.level4Purchases = Number(d.level4Purchases)||0;
    state.shopItems = d.shopItems || [true, false, false, false, false];
    
    // Синхронизируем данные о покупках из магазина
    const purchasedCount = state.shopItems.filter(Boolean).length;
    state.level1Purchases = purchasedCount;
    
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
      
      // Загружаем данные о покупках из столбца Buy-1
      const buy1Data = d['Buy-1'] || '';
      if (buy1Data) {
        // Парсим покупки из строки (например: "1,2,3" -> [true, true, true, false, false])
        const purchasedItems = buy1Data.split(',').map(x => x.trim()).filter(x => x);
        state.shopItems = [false, false, false, false, false]; // Начинаем с пустого массива
        purchasedItems.forEach(itemNum => {
          const index = parseInt(itemNum) - 1; // itemNum=1 -> index=0, itemNum=2 -> index=1
          if (index >= 0 && index < 5) {
            state.shopItems[index] = true;
          }
        });
      } else {
        // Если данных нет, первый товар куплен по умолчанию
        state.shopItems = [true, false, false, false, false];
      }
      
      // Синхронизируем level1Purchases с количеством купленных товаров
      state.level1Purchases = state.shopItems.filter(Boolean).length;
      
      saveLocal();
      return true;
    }
    return false;
  }catch{ return false; }
}

/* ===== Обновление покупок в Google Sheets ===== */
async function updatePurchasesInGoogleSheet() {
  if (!state.id) return;
  
  // Формируем строку с купленными товарами (например: "1,2,3")
  const purchasedItems = [];
  state.shopItems.forEach((isPurchased, index) => {
    if (isPurchased) {
      purchasedItems.push(index + 1); // Номер товара (1, 2, 3, 4, 5)
    }
  });
  const buy1Value = purchasedItems.join(',');
  
  const url = `${API}?action=set&id=${encodeURIComponent(state.id)}&buy1=${encodeURIComponent(buy1Value)}&score=${state.score}&t=${Date.now()}`;
  try {
    await fetch(url, { cache: 'no-store' });
    console.log('Покупки и счет обновлены в Google Sheets:', buy1Value, 'Score:', state.score);
  } catch (e) {
    console.error('Ошибка обновления покупок:', e);
  }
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

// Публичная функция для обновления покупок в Google Sheets
window.updatePurchasesInGoogleSheet = updatePurchasesInGoogleSheet;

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

function renderShopProgress() {
  // Обновляем прогресс для всех уровней
  for (let level = 1; level <= 4; level++) {
    let progressPercent;
    
    if (level === 1) {
      // Для первого уровня прогресс рассчитывается на основе купленных товаров (каждый товар = 20%)
      const purchasedCount = state.shopItems ? state.shopItems.filter(Boolean).length : (state.level1Purchases || 0);
      progressPercent = Math.min(100, purchasedCount * 20);
    } else {
      // Для остальных уровней каждый товар = 20%
      const purchases = state[`level${level}Purchases`] || 0;
      progressPercent = Math.min(100, purchases * 20);
    }
    
    const progressFill = document.getElementById(`shopProgress${level}`);
    const progressText = document.querySelector(`.shop-lv${level} .shop-level-percent`);
    
    if (progressFill) {
      progressFill.style.width = progressPercent + '%';
    }
    if (progressText) {
      progressText.textContent = Math.round(progressPercent) + '% прокачено';
    }
  }
  
  // Обновляем изображения карточек в зависимости от заполненности предыдущих уровней
  updateShopCardImages();
}

function updateShopCardImages() {
  // Определяем заполненность первого уровня
  const level1Completed = state.shopItems ? state.shopItems.filter(Boolean).length >= 5 : (state.level1Purchases || 0) >= 5;
  
  // Карточка 2 уровня: меняем на card-lv2.png если уровень 1 заполнен
  const card2 = document.querySelector('.shop-lv2 .shop-level-image');
  if (card2) {
    if (level1Completed) {
      card2.src = 'card-lv2.png';
    } else {
      card2.src = 'card-level2block-1vers.png';
    }
  }
  
  // Карточка 3 уровня: меняем на card-lv3.png если уровень 2 заполнен
  const card3 = document.querySelector('.shop-lv3 .shop-level-image');
  if (card3) {
    if ((state.level2Purchases || 0) >= 5) {
      card3.src = 'card-lv3.png';
    } else {
      card3.src = 'card-level3block-1vers.png';
    }
  }
  
  // Карточка 4 уровня: меняем на card-lv4.png если уровень 3 заполнен
  const card4 = document.querySelector('.shop-lv4 .shop-level-image');
  if (card4) {
    if ((state.level3Purchases || 0) >= 5) {
      card4.src = 'card-lv4.png';
    } else {
      card4.src = 'card-level4block-1vers.png';
    }
  }
}

function renderShop(){
  if (!shopScreen) return;
  console.log('renderShop вызвана'); // Отладка
  
  const cards = shopScreen.querySelectorAll('.shop-level-card');
  console.log('Найдено карточек:', cards.length); // Отладка
  
  // Обновляем прогресс-бары
  renderShopProgress();
  
         cards.forEach(card => {
           const lvl = Number(card.dataset.level);
           console.log('Настройка карточки уровня:', lvl); // Отладка
           
           // Убираем блокировку со всех карточек - все уровни всегда доступны
           card.classList.remove('locked');
           
           // Удаляем старый обработчик если есть
           card.onclick = null;
    
    // Добавляем новый обработчик
    card.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.log('Клик по карточке магазина уровня:', lvl);
      alert(`Открыта карточка магазина уровня ${lvl} (страница будет добавлена позже)`);
    });
    
           // Также добавляем onclick для совместимости
           card.onclick = (e) => {
             e.preventDefault();
             e.stopPropagation();
             console.log('onclick карточки магазина уровня:', lvl);
             
             // Проверяем доступность уровня (логическая блокировка без визуальных изменений)
             if (!isLevelAvailable(lvl)) {
               alert(`Уровень ${lvl} заблокирован! Сначала заполните предыдущий уровень.`);
               return;
             }
             
             // Переходим на страницу магазина уровня
             if (lvl === 1) {
               window.location.href = `shop-lvl1.html?id=${state.id}`;
             } else {
               // Для других уровней показываем алерт
               alert(`Магазин уровня ${lvl} будет добавлен позже`);
             }
           };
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





