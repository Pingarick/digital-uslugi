(() => {
  'use strict';

  const CONFIG = window.FOOD_CONFIG || {};
  const DATA = window.FOOD_DATA;
  if (!DATA) return;

  const { CartStore, CATEGORIES, ADDONS, ZONES, MENU_ITEMS, fmtRub, itemById, variantFor, loadLastOrder, submitFoodOrder, IS_FILE } = DATA;

  let activeTab = 'menu';
  let activeCat = 'all';
  const selectedVariant = {};
  let tgWebApp = null;
  let tgUserId = null;
  let toastTimer = null;

  let sheetItemId = null;
  let sheetVariantId = null;
  let sheetAddons = new Set();

  MENU_ITEMS.forEach((item) => {
    selectedVariant[item.id] = item.variants[0].id;
  });

  const etaLine = document.getElementById('app-eta-line');
  const freeBar = document.getElementById('app-free-bar');
  const freeText = document.getElementById('app-free-text');
  const zoneCycleBtn = document.getElementById('app-zone-cycle');
  const meterFill = document.getElementById('app-meter-fill');
  const toastEl = document.getElementById('app-toast');

  const catsWrap = document.getElementById('app-cats');
  const dishList = document.getElementById('app-dish-list');
  const cartEmpty = document.getElementById('app-cart-empty');
  const cartContent = document.getElementById('app-cart-content');
  const cartList = document.getElementById('app-cart-list');
  const utensilsMinus = document.getElementById('app-utensils-minus');
  const utensilsPlus = document.getElementById('app-utensils-plus');
  const utensilsVal = document.getElementById('app-utensils-val');
  const promoForm = document.getElementById('app-promo-form');
  const promoInput = document.getElementById('app-promo-input');
  const promoNote = document.getElementById('app-promo-note');
  const receiptEl = document.getElementById('app-receipt');
  const checkoutForm = document.getElementById('app-checkout-form');
  const nameInput = document.getElementById('app-name');
  const phoneInput = document.getElementById('app-phone');
  const addressWrap = document.getElementById('app-address-wrap');
  const addressInput = document.getElementById('app-address');
  const commentInput = document.getElementById('app-comment');
  const errorEl = document.getElementById('app-error');
  const submitBtn = document.getElementById('app-submit-btn');
  const submitTotal = document.getElementById('app-submit-total');

  const orderEmpty = document.getElementById('app-order-empty');
  const orderCard = document.getElementById('app-order-card');
  const ordCode = document.getElementById('ord-code');
  const ordEta = document.getElementById('ord-eta');
  const ordMeta = document.getElementById('ord-meta');
  const tabCartBadge = document.getElementById('tab-cart-badge');

  const sheetBackdrop = document.getElementById('sheet-backdrop');
  const dishSheet = document.getElementById('dish-sheet');
  const sheetClose = document.getElementById('sheet-close');
  const sheetTitle = document.getElementById('sheet-title');
  const sheetImg = document.getElementById('sheet-img');
  const sheetDesc = document.getElementById('sheet-desc');
  const sheetVars = document.getElementById('sheet-vars');
  const sheetAddonsWrap = document.getElementById('sheet-addons-wrap');
  const sheetAddonsEl = document.getElementById('sheet-addons');
  const sheetAddBtn = document.getElementById('sheet-add-btn');
  const sheetPrice = document.getElementById('sheet-price');

  function haptic() {
    try { tgWebApp?.HapticFeedback?.impactOccurred('light'); } catch { /* ignore */ }
  }

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2100);
  }

  function initTelegramMiniAppIfPresent() {
    const looksLikeTg = !IS_FILE && (
      window.location.hash.includes('tgWebAppData') ||
      window.location.search.includes('tgWebAppPlatform') ||
      Boolean(window.Telegram && window.Telegram.WebApp)
    );
    if (!looksLikeTg) return;
    const attach = () => {
      if (!window.Telegram || !window.Telegram.WebApp) return;
      tgWebApp = window.Telegram.WebApp;
      tgWebApp.ready();
      tgWebApp.expand();
      const user = tgWebApp.initDataUnsafe && tgWebApp.initDataUnsafe.user;
      if (user) {
        tgUserId = user.id || null;
        if (nameInput && !nameInput.value && user.first_name) nameInput.value = user.first_name;
      }
    };
    if (window.Telegram && window.Telegram.WebApp) attach();
    else {
      const s = document.createElement('script');
      s.src = 'https://telegram.org/js/telegram-web-app.js';
      s.async = true;
      s.onload = attach;
      document.head.appendChild(s);
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.app-view').forEach((v) => {
      const match = v.id === `view-${tab}`;
      v.hidden = !match;
      v.classList.toggle('is-active', match);
    });
    document.querySelectorAll('.tab-item').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tab);
    });
    if (tab === 'order') renderOrderView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function makeStepperByKey(key, qty) {
    const wrap = document.createElement('div');
    wrap.className = 'app-stepper';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'app-step-btn';
    minus.textContent = '-';
    minus.setAttribute('aria-label', 'Меньше');
    minus.addEventListener('click', () => { haptic(); CartStore.changeKeyQty(key, -1); });
    const val = document.createElement('span');
    val.className = 'mono';
    val.style.minWidth = '16px';
    val.style.textAlign = 'center';
    val.style.fontWeight = '700';
    val.textContent = String(qty);
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'app-step-btn';
    plus.textContent = '+';
    plus.setAttribute('aria-label', 'Больше');
    plus.addEventListener('click', () => { haptic(); CartStore.changeKeyQty(key, 1); });
    wrap.append(minus, val, plus);
    return wrap;
  }

  function makeQuickControl(itemId, variantId) {
    const qty = CartStore.getQty(itemId, variantId);
    if (qty <= 0) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'app-add-btn';
      btn.textContent = '+ Добавить';
      btn.addEventListener('click', () => {
        haptic();
        CartStore.addItem(itemId, variantId, []);
        showToast('Добавлено в корзину');
      });
      return btn;
    }
    return makeStepperByKey(`${itemId}::${variantId}`, qty);
  }

  // Bottom sheet customization
  function renderSheet() {
    const item = itemById(sheetItemId);
    if (!item) return;
    const v = variantFor(item, sheetVariantId);
    sheetTitle.textContent = item.name;
    sheetImg.src = item.photo;
    sheetImg.alt = item.name;
    sheetDesc.textContent = item.desc;

    sheetVars.innerHTML = '';
    if (item.variants.length > 1) {
      item.variants.forEach((vr) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `app-var-btn${vr.id === v.id ? ' is-active' : ''}`;
        b.textContent = `${vr.label} · ${vr.weight}`;
        b.addEventListener('click', () => { sheetVariantId = vr.id; renderSheet(); });
        sheetVars.appendChild(b);
      });
    }

    sheetAddonsWrap.hidden = !item.customizable;
    sheetAddonsEl.innerHTML = '';
    let addonsSum = 0;
    if (item.customizable) {
      ADDONS.forEach((a) => {
        const checked = sheetAddons.has(a.id);
        if (checked) addonsSum += a.price;
        const lbl = document.createElement('label');
        lbl.className = 'sheet-addon-row';
        lbl.innerHTML = `<span class="sheet-addon-left"><input type="checkbox" ${checked ? 'checked' : ''}><span>${a.name}</span></span><span class="mono">+${a.price} ₽</span>`;
        lbl.querySelector('input').addEventListener('change', (e) => {
          if (e.target.checked) sheetAddons.add(a.id);
          else sheetAddons.delete(a.id);
          renderSheet();
        });
        sheetAddonsEl.appendChild(lbl);
      });
    }
    sheetPrice.textContent = fmtRub(v.price + addonsSum);
  }

  function openSheet(itemId) {
    const item = itemById(itemId);
    if (!item) return;
    sheetItemId = item.id;
    sheetVariantId = selectedVariant[item.id] || item.variants[0].id;
    sheetAddons = new Set();
    renderSheet();
    sheetBackdrop.hidden = false;
    dishSheet.hidden = false;
  }

  function closeSheet() {
    sheetBackdrop.hidden = true;
    dishSheet.hidden = true;
  }

  function renderCats() {
    if (!catsWrap) return;
    catsWrap.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `app-cat-pill${activeCat === cat.id ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(activeCat === cat.id));
      btn.textContent = cat.label;
      btn.addEventListener('click', () => { activeCat = cat.id; renderCats(); renderDishes(); });
      catsWrap.appendChild(btn);
    });
  }

  function renderDishes() {
    if (!dishList) return;
    dishList.innerHTML = '';
    const items = MENU_ITEMS.filter((i) => activeCat === 'all' || i.category === activeCat);
    items.forEach((item) => {
      const v = variantFor(item, selectedVariant[item.id]);
      const card = document.createElement('article');
      card.className = 'app-dish';

      const imgBtn = document.createElement('button');
      imgBtn.type = 'button';
      imgBtn.className = 'app-dish-img-btn';
      imgBtn.setAttribute('aria-label', `Настроить ${item.name}`);
      imgBtn.innerHTML = `<img src="${item.photo}" alt="${item.name}" width="100" height="100">`;
      imgBtn.addEventListener('click', () => openSheet(item.id));

      const info = document.createElement('div');
      info.className = 'app-dish-info';
      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'app-dish-name-btn';
      titleBtn.textContent = item.name;
      titleBtn.addEventListener('click', () => openSheet(item.id));

      const desc = document.createElement('p');
      desc.className = 'app-dish-desc';
      desc.textContent = item.desc;
      info.append(titleBtn, desc);

      if (item.customizable) {
        const hint = document.createElement('span');
        hint.className = 'app-custom-hint';
        hint.textContent = 'Нажмите для допов и бортика';
        info.appendChild(hint);
      }

      if (item.variants.length > 1) {
        const sw = document.createElement('div');
        sw.className = 'app-vars';
        item.variants.forEach((vr) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `app-var-btn${vr.id === v.id ? ' is-active' : ''}`;
          b.textContent = vr.label;
          b.addEventListener('click', () => { selectedVariant[item.id] = vr.id; renderDishes(); });
          sw.appendChild(b);
        });
        info.appendChild(sw);
      }

      const foot = document.createElement('div');
      foot.className = 'app-dish-foot';
      const price = document.createElement('span');
      price.className = 'app-price';
      price.textContent = fmtRub(v.price);
      foot.append(price, makeQuickControl(item.id, v.id));
      info.appendChild(foot);

      card.append(imgBtn, info);
      dishList.appendChild(card);
    });
  }

  function renderCart() {
    const sum = CartStore.getSummary();
    const state = CartStore.getState();

    document.querySelectorAll('.app-mode-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === state.fulfillment);
    });
    if (etaLine) etaLine.textContent = sum.isPickup ? `Самовывоз ${sum.eta} · -10%` : `${sum.zone.short} · ${sum.eta}`;
    if (zoneCycleBtn) zoneCycleBtn.textContent = `${sum.zone.short} ▾`;
    if (freeBar) freeBar.hidden = sum.isPickup;
    if (meterFill) meterFill.style.width = `${sum.freePct}%`;
    if (freeText) {
      freeText.textContent = sum.freeLeft === 0 && sum.subtotal > 0
        ? 'Доставка бесплатная'
        : `До бесплатной доставки: ${fmtRub(sum.freeLeft || sum.zone.freeFrom)}`;
    }
    if (tabCartBadge) {
      tabCartBadge.hidden = sum.count === 0;
      tabCartBadge.textContent = String(sum.count);
    }

    if (cartEmpty && cartContent) {
      cartEmpty.hidden = sum.rows.length > 0;
      cartContent.hidden = sum.rows.length === 0;
    }
    if (cartList) {
      cartList.innerHTML = '';
      sum.rows.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'app-cart-row';
        row.innerHTML = `
          <img src="${r.photo}" alt="" width="52" height="52">
          <div>
            <div class="app-cart-title">${r.name}</div>
            <div class="app-cart-sub">${r.variantLabel} · ${r.weight}</div>
            ${r.addonsText ? `<div class="app-cart-addons">+ ${r.addonsText}</div>` : ''}
          </div>
          <div><div class="app-cart-price mono">${fmtRub(r.lineTotal)}</div></div>
        `;
        row.lastElementChild.appendChild(makeStepperByKey(r.key, r.qty));
        cartList.appendChild(row);
      });
    }

    if (utensilsVal) utensilsVal.textContent = String(state.utensils);
    if (promoInput && document.activeElement !== promoInput) promoInput.value = state.promoCode;
    if (promoNote) {
      if (!state.promoCode) promoNote.hidden = true;
      else if (sum.isPickup) {
        promoNote.hidden = false;
        promoNote.classList.remove('is-err');
        promoNote.textContent = 'На самовывоз уже действует скидка 10%.';
      } else if (sum.promoValid) {
        promoNote.hidden = false;
        promoNote.classList.remove('is-err');
        promoNote.textContent = `Промокод ${CONFIG.promoCode} применён (-10%).`;
      } else {
        promoNote.hidden = false;
        promoNote.classList.add('is-err');
        promoNote.textContent = `Попробуйте промокод ${CONFIG.promoCode}.`;
      }
    }
    if (addressWrap) addressWrap.hidden = sum.isPickup;
    if (receiptEl) {
      receiptEl.innerHTML = `
        <div class="app-receipt-line"><span>Блюда (${sum.count})</span><span class="mono">${fmtRub(sum.subtotal)}</span></div>
        ${sum.discount > 0 ? `<div class="app-receipt-line"><span>${sum.discountReason}</span><span class="mono">-${fmtRub(sum.discount)}</span></div>` : ''}
        <div class="app-receipt-line"><span>${sum.isPickup ? 'Самовывоз' : 'Доставка'}</span><span class="mono">${sum.deliveryFee === 0 ? 'Бесплатно' : fmtRub(sum.deliveryFee)}</span></div>
        <div class="app-receipt-line is-total"><span>Итого</span><span class="mono">${fmtRub(sum.total)}</span></div>
      `;
    }
    if (submitTotal) submitTotal.textContent = fmtRub(sum.total);
  }

  function renderOrderView() {
    const last = loadLastOrder();
    if (!last) {
      if (orderEmpty) orderEmpty.hidden = false;
      if (orderCard) orderCard.hidden = true;
      return;
    }
    if (orderEmpty) orderEmpty.hidden = true;
    if (orderCard) orderCard.hidden = false;
    if (ordCode) ordCode.textContent = last.order_code || 'ЖТ-000';
    if (ordEta) ordEta.textContent = last.eta || '40-45 мин';
    if (ordMeta) {
      const itemsHtml = Array.isArray(last.items)
        ? last.items.map((it) => `${it.name} (${it.variantLabel})${it.addonsText ? ` [+ ${it.addonsText}]` : ''} × ${it.qty}`).join('<br>')
        : '';
      ordMeta.innerHTML = `<strong>Получение:</strong> ${last.zone_name || ''}<br><strong>Сумма:</strong> <span class="mono">${fmtRub(last.total_rub || 0)}</span><br><strong>Состав:</strong><br>${itemsHtml}`;
    }
  }

  // Stories quick actions
  document.getElementById('story-combo')?.addEventListener('click', () => {
    haptic();
    CartStore.addItem('combo-duo', 'std', []);
    showToast('Сет дня добавлен');
    switchTab('cart');
  });
  document.getElementById('story-promo')?.addEventListener('click', () => {
    haptic();
    CartStore.setFulfillment('delivery');
    CartStore.setPromo(CONFIG.promoCode || 'ПЕЧЬ10');
    showToast(`Промокод ${CONFIG.promoCode || 'ПЕЧЬ10'} применён`);
  });
  document.getElementById('story-pickup')?.addEventListener('click', () => {
    haptic();
    CartStore.setFulfillment('pickup');
    showToast('Включён самовывоз (-10%)');
  });

  // Bottom sheet events
  sheetClose?.addEventListener('click', closeSheet);
  sheetBackdrop?.addEventListener('click', closeSheet);
  sheetAddBtn?.addEventListener('click', () => {
    if (!sheetItemId) return;
    haptic();
    CartStore.addItem(sheetItemId, sheetVariantId, Array.from(sheetAddons));
    closeSheet();
    showToast('Блюдо добавлено в корзину');
  });

  // Tabs & controls
  document.querySelectorAll('.tab-item').forEach((btn) => {
    btn.addEventListener('click', () => { haptic(); switchTab(btn.dataset.tab); });
  });
  document.querySelectorAll('.app-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => { haptic(); CartStore.setFulfillment(btn.dataset.mode); });
  });
  zoneCycleBtn?.addEventListener('click', () => {
    const cur = CartStore.getState().zoneId;
    const idx = ZONES.findIndex((z) => z.id === cur);
    CartStore.setZone(ZONES[(idx + 1) % ZONES.length].id);
  });
  document.getElementById('app-go-menu')?.addEventListener('click', () => switchTab('menu'));
  document.getElementById('app-empty-order-menu')?.addEventListener('click', () => switchTab('menu'));
  document.getElementById('ord-new-btn')?.addEventListener('click', () => switchTab('menu'));

  utensilsMinus?.addEventListener('click', () => CartStore.setUtensils(CartStore.getState().utensils - 1));
  utensilsPlus?.addEventListener('click', () => CartStore.setUtensils(CartStore.getState().utensils + 1));
  promoForm?.addEventListener('submit', (e) => { e.preventDefault(); CartStore.setPromo(promoInput.value); });

  checkoutForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.hidden = true;
    const sum = CartStore.getSummary();
    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const address = addressInput.value.trim();

    if (name.length < 2) { errorEl.textContent = 'Укажите ваше имя.'; errorEl.hidden = false; return; }
    if (phone.replace(/\D/g, '').length < 7) { errorEl.textContent = 'Укажите корректный номер телефона.'; errorEl.hidden = false; return; }
    if (!sum.isPickup && address.length < 5) { errorEl.textContent = 'Укажите адрес доставки.'; errorEl.hidden = false; return; }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправляем...';
    const res = await submitFoodOrder({
      name,
      phone,
      address,
      comment: commentInput.value.trim(),
      source: tgWebApp ? 'telegram-miniapp' : 'pwa',
      clientTgId: tgUserId,
    });
    submitBtn.disabled = false;
    submitBtn.innerHTML = `Оформить заказ · <span class="mono" id="app-submit-total">${fmtRub(CartStore.getSummary().total)}</span>`;

    if (!res.ok) { errorEl.textContent = res.error; errorEl.hidden = false; return; }
    haptic();
    switchTab('order');
  });

  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  function sync() {
    renderDishes();
    renderCart();
  }

  CartStore.subscribe(sync);
  initTelegramMiniAppIfPresent();
  renderCats();
  sync();
  renderOrderView();
})();
