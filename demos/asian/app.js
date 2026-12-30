(() => {
  'use strict';

  const CFG = window.YUZU_CONFIG || {};
  const MENU = window.YUZU_MENU || { zones: [], categories: [], tags: [], addons: [], items: [] };
  const STORAGE_KEY = CFG.storageKey || 'yuzu_cart_v1';

  const state = {
    fulfillment: 'delivery',
    zoneId: 'center',
    category: 'all',
    tag: 'all',
    promoCode: '',
    chopRegular: 2,
    chopTraining: 0,
    cart: [],
    selectedVariants: {},
    modalItemId: null,
    modalVariantId: null,
    modalAddons: [],
    lastOrder: null,
  };

  MENU.items.forEach((it) => {
    state.selectedVariants[it.id] = it.variants[it.variants.length > 1 && it.category === 'rolls' ? 1 : 0].id;
  });

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return;
      if (raw.fulfillment === 'pickup' || raw.fulfillment === 'delivery') state.fulfillment = raw.fulfillment;
      if (MENU.zones.some((z) => z.id === raw.zoneId)) state.zoneId = raw.zoneId;
      if (typeof raw.promoCode === 'string') state.promoCode = raw.promoCode;
      if (Number.isFinite(raw.chopRegular)) state.chopRegular = Math.max(0, Math.min(20, raw.chopRegular));
      if (Number.isFinite(raw.chopTraining)) state.chopTraining = Math.max(0, Math.min(20, raw.chopTraining));
      if (Array.isArray(raw.cart)) state.cart = raw.cart.filter((c) => c && c.itemId && c.variantId && c.qty > 0);
      if (raw.lastOrder && raw.lastOrder.order_code) state.lastOrder = raw.lastOrder;
    } catch {
      // ignore invalid storage
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          fulfillment: state.fulfillment,
          zoneId: state.zoneId,
          promoCode: state.promoCode,
          chopRegular: state.chopRegular,
          chopTraining: state.chopTraining,
          cart: state.cart,
          lastOrder: state.lastOrder,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  function fmtRub(n) {
    return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getZone() {
    return MENU.zones.find((z) => z.id === state.zoneId) || MENU.zones[0];
  }

  function getItem(id) {
    return MENU.items.find((i) => i.id === id);
  }

  function getVariant(item, variantId) {
    if (!item) return null;
    return item.variants.find((v) => v.id === variantId) || item.variants[0];
  }

  function getAddon(id) {
    return MENU.addons.find((a) => a.id === id);
  }

  function cartKey(itemId, variantId, addons) {
    const sorted = Array.isArray(addons) ? [...new Set(addons)].sort().join(',') : '';
    return `${itemId}|${variantId}|${sorted}`;
  }

  function getUnitPrice(entry) {
    const item = getItem(entry.itemId);
    const variant = getVariant(item, entry.variantId);
    if (!item || !variant) return 0;
    const extras = (entry.addons || []).reduce((sum, aid) => sum + (getAddon(aid)?.price || 0), 0);
    return variant.price + extras;
  }

  function calcTotals() {
    const zone = getZone();
    const subtotal = state.cart.reduce((sum, entry) => sum + getUnitPrice(entry) * entry.qty, 0);
    const count = state.cart.reduce((sum, entry) => sum + entry.qty, 0);
    const promoValid = state.promoCode.trim().toUpperCase() === String(CFG.promoCode || 'ЮДЗУ10').toUpperCase();
    const discountPct = state.fulfillment === 'pickup' ? 10 : promoValid ? 10 : 0;
    const discount = Math.round((subtotal * discountPct) / 100);
    const afterDiscount = Math.max(0, subtotal - discount);
    const deliveryFee = state.fulfillment === 'pickup' || subtotal === 0 || afterDiscount >= zone.freeFrom ? 0 : zone.fee;
    const remaining = state.fulfillment === 'pickup' ? 0 : Math.max(0, zone.freeFrom - afterDiscount);
    const total = afterDiscount + deliveryFee;
    return { zone, subtotal, count, promoValid, discountPct, discount, afterDiscount, deliveryFee, remaining, total };
  }

  function renderSpiceBars(level) {
    const n = Math.max(0, Math.min(3, Number(level || 0)));
    if (n === 0) return '';
    let bars = '';
    for (let i = 1; i <= 3; i += 1) {
      bars += `<span class="spice-bar${i <= n ? ' is-on' : ''}"></span>`;
    }
    return `<span class="spice-meter" title="Острота ${n} из 3" aria-label="Острота ${n} из 3">${bars}</span>`;
  }

  function declItems(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} позиция`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} позиции`;
    return `${n} позиций`;
  }

  function showToast(msg) {
    const el = document.getElementById('site-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function addToCart(itemId, variantId, addons = []) {
    const item = getItem(itemId);
    const variant = getVariant(item, variantId);
    if (!item || !variant) return;
    const cleanAddons = [...new Set(addons)].filter((id) => Boolean(getAddon(id))).sort();
    const key = cartKey(item.id, variant.id, cleanAddons);
    const existing = state.cart.find((e) => cartKey(e.itemId, e.variantId, e.addons) === key);
    if (existing) existing.qty = Math.min(30, existing.qty + 1);
    else state.cart.push({ itemId: item.id, variantId: variant.id, addons: cleanAddons, qty: 1 });
    saveState();
    renderAll();
    showToast(`Добавлено: ${item.name} (${variant.label})`);
  }

  function updateQty(key, delta) {
    const idx = state.cart.findIndex((e) => cartKey(e.itemId, e.variantId, e.addons) === key);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    saveState();
    renderAll();
  }

  function updateKitchenStatus() {
    const wrap = document.getElementById('kitchen-status');
    const txt = document.getElementById('kitchen-status-text');
    if (!wrap || !txt) return;
    const now = new Date();
    const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
    const localHour = (utcHours + 3) % 24;
    const isOpen = localHour >= (CFG.openHour ?? 11) && localHour < (CFG.closeHour ?? 23);
    wrap.classList.toggle('is-closed', !isOpen);
    txt.textContent = isOpen
      ? 'Кухня открыта · принимаем до 23:00'
      : 'Кухня закрыта · откроемся в 11:00';
  }

  function renderZonePills() {
    const host = document.getElementById('hero-zones');
    if (host) {
      host.innerHTML = MENU.zones
        .map(
          (z) =>
            `<button type="button" class="zone-pill${z.id === state.zoneId ? ' is-active' : ''}" data-zone="${z.id}">${escHtml(z.short)} · ${escHtml(z.eta)} · от ${fmtRub(z.freeFrom)}</button>`
        )
        .join('');
    }
    const select = document.getElementById('order-zone');
    if (select) {
      select.innerHTML = MENU.zones
        .map(
          (z) =>
            `<option value="${z.id}"${z.id === state.zoneId ? ' selected' : ''}>${escHtml(z.name)} (${escHtml(z.eta)})</option>`
        )
        .join('');
    }
    const tbody = document.getElementById('zones-tbody');
    if (tbody) {
      tbody.innerHTML = MENU.zones
        .map(
          (z) =>
            `<tr><th scope="row">${escHtml(z.name)}</th><td class="mono">${escHtml(z.eta)}</td><td class="mono">${fmtRub(z.fee)}</td><td class="mono">${fmtRub(z.freeFrom)}</td></tr>`
        )
        .join('');
    }
  }

  function renderFilters() {
    const catHost = document.getElementById('cat-tabs');
    if (catHost) {
      catHost.innerHTML = MENU.categories
        .map(
          (c) =>
            `<button type="button" class="cat-tab" role="tab" aria-selected="${c.id === state.category ? 'true' : 'false'}" data-cat="${c.id}">${escHtml(c.label)}</button>`
        )
        .join('');
    }
    const tagHost = document.getElementById('tag-chips');
    if (tagHost) {
      tagHost.innerHTML = MENU.tags
        .map(
          (t) =>
            `<button type="button" class="tag-chip${t.id === state.tag ? ' is-active' : ''}" data-tag="${t.id}">${escHtml(t.label)}</button>`
        )
        .join('');
    }
  }

  function renderCatalog() {
    const grid = document.getElementById('menu-grid');
    if (!grid) return;
    const filtered = MENU.items.filter((it) => {
      if (state.category !== 'all' && it.category !== state.category) return false;
      if (state.tag !== 'all' && !it.tags.includes(state.tag)) return false;
      return true;
    });

    if (!filtered.length) {
      grid.innerHTML = '<p style="color:var(--muted);padding:24px 0;">По выбранным фильтрам блюд нет. Попробуйте сбросить тег.</p>';
      return;
    }

    grid.innerHTML = filtered
      .map((it) => {
        const activeVarId = state.selectedVariants[it.id] || it.variants[0].id;
        const variant = getVariant(it, activeVarId);
        const simpleKey = cartKey(it.id, variant.id, []);
        const existing = state.cart.find((e) => cartKey(e.itemId, e.variantId, e.addons) === simpleKey);
        const flagHtml = it.tags.includes('hit')
          ? '<span class="dish-flag">Хит</span>'
          : it.tags.includes('baked')
            ? '<span class="dish-flag is-sand">Запеч.</span>'
            : '';

        const variantsHtml =
          it.variants.length > 1
            ? `<div class="variant-switch" role="group" aria-label="Выбор варианта">${it.variants
                .map(
                  (v) =>
                    `<button type="button" class="variant-btn${v.id === variant.id ? ' is-active' : ''}" data-item="${it.id}" data-var="${v.id}">${escHtml(v.label)}</button>`
                )
                .join('')}</div>`
            : '';

        const actionHtml = existing
          ? `<div class="stepper">
               <button type="button" class="step-btn" data-qty-key="${escHtml(simpleKey)}" data-qty-delta="-1" aria-label="Уменьшить">-</button>
               <span class="mono stepper-qty">${existing.qty}</span>
               <button type="button" class="step-btn" data-qty-key="${escHtml(simpleKey)}" data-qty-delta="1" aria-label="Увеличить">+</button>
             </div>`
          : `<button type="button" class="add-btn" data-quick-add="${it.id}" data-quick-variant="${variant.id}">+ В заказ</button>`;

        return `<article class="dish-row">
          <button type="button" class="dish-media-btn" data-open-modal="${it.id}" aria-label="Настроить ${escHtml(it.name)}">
            <img src="${escHtml(it.img)}" alt="${escHtml(it.alt)}" width="750" height="560" loading="lazy">
            ${flagHtml}
          </button>
          <div class="dish-info">
            <div class="dish-top-line">
              <button type="button" class="dish-title-btn" data-open-modal="${it.id}">${escHtml(it.name)}</button>
              ${renderSpiceBars(it.spice)}
            </div>
            <p class="dish-desc">${escHtml(it.desc)}</p>
            ${variantsHtml}
            <div class="dish-foot">
              <div class="price-block">
                <span class="price-main">${fmtRub(variant.price)}</span>
                <span class="price-weight">${escHtml(variant.weight)}</span>
              </div>
              ${actionHtml}
            </div>
          </div>
        </article>`;
      })
      .join('');
  }

  function renderMetersAndHeader() {
    const t = calcTotals();
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === state.fulfillment);
    });

    const pct = state.fulfillment === 'pickup' ? 100 : Math.min(100, (t.afterDiscount / t.zone.freeFrom) * 100);
    const meterText =
      state.fulfillment === 'pickup'
        ? 'Самовывоз: скидка 10% применена'
        : t.remaining === 0 && t.subtotal > 0
          ? 'Доставка в ваш район бесплатная'
          : `До бесплатной доставки: ${fmtRub(t.remaining)}`;

    const inlineTxt = document.getElementById('inline-free-text');
    const inlineZone = document.getElementById('inline-free-zone');
    const inlineFill = document.getElementById('inline-free-fill');
    if (inlineTxt) inlineTxt.textContent = meterText;
    if (inlineZone) inlineZone.textContent = state.fulfillment === 'pickup' ? 'Самовывоз' : t.zone.short;
    if (inlineFill) inlineFill.style.width = `${pct}%`;

    const drawerTxt = document.getElementById('drawer-free-text');
    const drawerFill = document.getElementById('drawer-free-fill');
    const drawerEta = document.getElementById('drawer-eta');
    if (drawerTxt) drawerTxt.textContent = meterText;
    if (drawerFill) drawerFill.style.width = `${pct}%`;
    if (drawerEta) {
      drawerEta.textContent =
        state.fulfillment === 'pickup'
          ? 'Самовывоз: ул. Советская, 48 (-10%)'
          : `Доставка ${t.zone.eta} · ${t.zone.short}`;
    }

    const countEl = document.getElementById('header-cart-count');
    if (countEl) countEl.textContent = String(t.count);

    const mobileBar = document.getElementById('mobile-cart-bar');
    if (mobileBar) {
      mobileBar.hidden = t.count === 0;
      const mc = document.getElementById('mobile-cart-count');
      const ms = document.getElementById('mobile-cart-sub');
      const mt = document.getElementById('mobile-cart-total');
      if (mc) mc.textContent = declItems(t.count);
      if (ms) ms.textContent = state.fulfillment === 'pickup' ? 'Самовывоз -10%' : `${t.zone.short} · ${t.zone.eta}`;
      if (mt) mt.textContent = fmtRub(t.total);
    }
  }

  function renderCart() {
    const t = calcTotals();
    const listEl = document.getElementById('cart-items-list');
    const emptyEl = document.getElementById('cart-empty');
    const extrasEl = document.getElementById('cart-extras');
    const successEl = document.getElementById('order-success');
    if (!listEl || !emptyEl || !extrasEl) return;

    if (successEl && !successEl.hidden) return;

    const isEmpty = state.cart.length === 0;
    emptyEl.hidden = !isEmpty;
    extrasEl.hidden = isEmpty;

    listEl.innerHTML = state.cart
      .map((entry) => {
        const item = getItem(entry.itemId);
        const variant = getVariant(item, entry.variantId);
        if (!item || !variant) return '';
        const key = cartKey(entry.itemId, entry.variantId, entry.addons);
        const unit = getUnitPrice(entry);
        const addonText = (entry.addons || [])
          .map((aid) => getAddon(aid)?.name)
          .filter(Boolean)
          .join(', ');
        return `<div class="cart-row">
          <img src="${escHtml(item.img)}" alt="${escHtml(item.name)}" width="56" height="56">
          <div>
            <div class="cart-row-name">${escHtml(item.name)}</div>
            <div class="cart-row-meta">${escHtml(variant.label)} · ${escHtml(variant.weight)}</div>
            ${addonText ? `<div class="cart-row-addons">+ ${escHtml(addonText)}</div>` : ''}
          </div>
          <div>
            <div class="cart-row-price">${fmtRub(unit * entry.qty)}</div>
            <div class="stepper">
              <button type="button" class="step-btn" data-qty-key="${escHtml(key)}" data-qty-delta="-1" aria-label="Меньше">-</button>
              <span class="mono stepper-qty">${entry.qty}</span>
              <button type="button" class="step-btn" data-qty-key="${escHtml(key)}" data-qty-delta="1" aria-label="Больше">+</button>
            </div>
          </div>
        </div>`;
      })
      .join('');

    const regVal = document.getElementById('chop-reg-val');
    const trnVal = document.getElementById('chop-trn-val');
    if (regVal) regVal.textContent = String(state.chopRegular);
    if (trnVal) trnVal.textContent = String(state.chopTraining);

    const promoInput = document.getElementById('promo-input');
    const promoStatus = document.getElementById('promo-status');
    if (promoInput && document.activeElement !== promoInput) promoInput.value = state.promoCode;
    if (promoStatus) {
      if (!state.promoCode) {
        promoStatus.hidden = true;
      } else if (t.promoValid) {
        promoStatus.hidden = false;
        promoStatus.classList.remove('is-err');
        promoStatus.textContent = state.fulfillment === 'pickup'
          ? 'Самовывоз уже даёт скидку 10% (скидки не суммируются).'
          : `Промокод ${CFG.promoCode} применён: скидка 10%.`;
      } else {
        promoStatus.hidden = false;
        promoStatus.classList.add('is-err');
        promoStatus.textContent = `Промокод не найден. Попробуйте ${CFG.promoCode}.`;
      }
    }

    const receipt = document.getElementById('receipt-summary');
    if (receipt) {
      receipt.innerHTML = [
        `<div class="receipt-line"><span>Блюда</span><span class="mono">${fmtRub(t.subtotal)}</span></div>`,
        t.discount > 0
          ? `<div class="receipt-line"><span>Скидка (${t.discountPct}%)</span><span class="mono">-${fmtRub(t.discount)}</span></div>`
          : '',
        `<div class="receipt-line"><span>${state.fulfillment === 'pickup' ? 'Самовывоз' : 'Доставка'}</span><span class="mono">${t.deliveryFee === 0 ? 'Бесплатно' : fmtRub(t.deliveryFee)}</span></div>`,
        `<div class="receipt-line is-total"><span>Итого</span><span class="mono">${fmtRub(t.total)}</span></div>`,
      ].join('');
    }

    const submitTotal = document.getElementById('checkout-submit-total');
    if (submitTotal) submitTotal.textContent = fmtRub(t.total);

    const addrWrap = document.getElementById('order-address-wrap');
    const zoneWrap = document.getElementById('order-zone-wrap');
    if (addrWrap) addrWrap.hidden = state.fulfillment === 'pickup';
    if (zoneWrap) zoneWrap.hidden = state.fulfillment === 'pickup';
  }

  function renderAll() {
    renderZonePills();
    renderFilters();
    renderCatalog();
    renderMetersAndHeader();
    renderCart();
  }

  /* Modal */
  function openDishModal(itemId) {
    const item = getItem(itemId);
    if (!item) return;
    state.modalItemId = item.id;
    state.modalVariantId = state.selectedVariants[item.id] || item.variants[0].id;
    state.modalAddons = [];
    renderDishModal();
    document.getElementById('dish-backdrop').hidden = false;
    document.getElementById('dish-modal').hidden = false;
  }

  function closeDishModal() {
    document.getElementById('dish-backdrop').hidden = true;
    document.getElementById('dish-modal').hidden = true;
    state.modalItemId = null;
  }

  function renderDishModal() {
    const item = getItem(state.modalItemId);
    if (!item) return;
    const variant = getVariant(item, state.modalVariantId);
    document.getElementById('dish-modal-img').src = item.img;
    document.getElementById('dish-modal-img').alt = item.alt;
    document.getElementById('dish-modal-title').textContent = item.name;
    document.getElementById('dish-modal-desc').textContent = item.desc;
    document.getElementById('dish-modal-weight').textContent = variant.weight;
    document.getElementById('dish-modal-spice').innerHTML = renderSpiceBars(item.spice);

    const varHost = document.getElementById('dish-modal-variants');
    varHost.innerHTML = item.variants.length > 1
      ? `<div class="variant-switch">${item.variants
          .map(
            (v) =>
              `<button type="button" class="variant-btn${v.id === variant.id ? ' is-active' : ''}" data-modal-var="${v.id}">${escHtml(v.label)} · ${fmtRub(v.price)}</button>`
          )
          .join('')}</div>`
      : '';

    const eligibleAddons = item.addonGroup
      ? MENU.addons.filter((a) => a.groups.includes(item.addonGroup))
      : [];
    const addonsWrap = document.getElementById('dish-modal-addons-wrap');
    const addonsHost = document.getElementById('dish-modal-addons');
    addonsWrap.hidden = eligibleAddons.length === 0;
    addonsHost.innerHTML = eligibleAddons
      .map(
        (a) => `<label class="addon-row">
          <span class="addon-left">
            <input type="checkbox" value="${a.id}" data-modal-addon="${a.id}"${state.modalAddons.includes(a.id) ? ' checked' : ''}>
            <span>${escHtml(a.name)}</span>
          </span>
          <span class="mono">+${fmtRub(a.price)}</span>
        </label>`
      )
      .join('');

    const extras = state.modalAddons.reduce((s, id) => s + (getAddon(id)?.price || 0), 0);
    document.getElementById('dish-modal-price').textContent = fmtRub(variant.price + extras);
  }

  /* Drawer */
  function openCartDrawer() {
    const successEl = document.getElementById('order-success');
    if (successEl && state.cart.length > 0) successEl.hidden = true;
    renderCart();
    document.getElementById('cart-backdrop').hidden = false;
    document.getElementById('cart-drawer').hidden = false;
    document.getElementById('cart-open-btn')?.setAttribute('aria-expanded', 'true');
  }

  function closeCartDrawer() {
    document.getElementById('cart-backdrop').hidden = true;
    document.getElementById('cart-drawer').hidden = true;
    document.getElementById('cart-open-btn')?.setAttribute('aria-expanded', 'false');
  }

  /* Checkout */
  async function handleCheckout(e) {
    e.preventDefault();
    const errEl = document.getElementById('checkout-error');
    const btn = document.getElementById('checkout-submit');
    errEl.hidden = true;

    const name = document.getElementById('order-name').value.trim();
    const phone = document.getElementById('order-phone').value.trim();
    const address = document.getElementById('order-address').value.trim();
    const comment = document.getElementById('order-comment').value.trim();

    if (name.length < 2) {
      errEl.textContent = 'Укажите имя (минимум 2 символа).';
      errEl.hidden = false;
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      errEl.textContent = 'Укажите корректный номер телефона.';
      errEl.hidden = false;
      return;
    }
    if (state.fulfillment === 'delivery' && address.length < 5) {
      errEl.textContent = 'Укажите улицу, дом и квартиру.';
      errEl.hidden = false;
      return;
    }

    const t = calcTotals();
    const payload = {
      brand: CFG.brandKey || 'yuzu',
      fulfillment: state.fulfillment,
      zone_id: state.zoneId,
      promo_code: state.promoCode.trim().toUpperCase(),
      chopsticks_regular: state.chopRegular,
      chopsticks_training: state.chopTraining,
      utensils: state.chopRegular + state.chopTraining,
      client_name: name,
      client_phone: phone,
      client_address: address,
      comment,
      source: 'web',
      items: state.cart.map((c) => ({
        item_id: c.itemId,
        variant_id: c.variantId,
        addons: c.addons || [],
        qty: c.qty,
      })),
    };

    btn.disabled = true;
    const origHtml = btn.innerHTML;
    btn.textContent = 'Отправляем заказ...';

    let orderResult = null;
    try {
      const resp = await fetch(`${CFG.supabaseUrl}/functions/v1/create-food-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: CFG.supabaseAnonKey,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'Ошибка оформления заказа');
      orderResult = data.order;
    } catch (err) {
      // Honest local fallback if offline or blocked
      if (!navigator.onLine || /Failed to fetch|NetworkError/i.test(String(err))) {
        orderResult = {
          order_code: `ЮД-${Math.floor(100 + Math.random() * 900)}`,
          total_rub: t.total,
          offline: true,
        };
      } else {
        errEl.textContent = err.message || 'Не удалось оформить заказ.';
        errEl.hidden = false;
        btn.disabled = false;
        btn.innerHTML = origHtml;
        return;
      }
    }

    state.lastOrder = {
      order_code: orderResult.order_code,
      total_rub: orderResult.total_rub,
      fulfillment: state.fulfillment,
      zone: t.zone.short,
      eta: t.zone.eta,
      createdAt: new Date().toISOString(),
    };
    state.cart = [];
    saveState();
    btn.disabled = false;
    btn.innerHTML = origHtml;

    document.getElementById('cart-items-list').innerHTML = '';
    document.getElementById('cart-empty').hidden = true;
    document.getElementById('cart-extras').hidden = true;
    const successEl = document.getElementById('order-success');
    document.getElementById('success-code').textContent = orderResult.order_code;
    document.getElementById('success-desc').textContent = orderResult.offline
      ? `Сохранили черновик заказа на ${fmtRub(orderResult.total_rub)} локально (нет соединения с сервером). Позвоните на ${CFG.phoneDisplay} для подтверждения.`
      : `Сумма ${fmtRub(orderResult.total_rub)}. Чек уже отправлен на кухню. ${state.fulfillment === 'pickup' ? 'Ждём вас на ул. Советская, 48.' : `Привезём за ${t.zone.eta}.`}`;
    successEl.hidden = false;
    renderMetersAndHeader();
    renderCatalog();
  }

  /* Scroll reveals */
  function initReveals() {
    const items = Array.from(document.querySelectorAll('.rv'));
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
    setTimeout(() => items.forEach((el) => el.classList.add('is-visible')), 2400);
  }

  /* PWA install prompt */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
  });

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const modeBtn = e.target.closest('.mode-btn');
      if (modeBtn) {
        state.fulfillment = modeBtn.dataset.mode === 'pickup' ? 'pickup' : 'delivery';
        saveState();
        renderMetersAndHeader();
        renderCart();
        return;
      }

      const zoneBtn = e.target.closest('.zone-pill');
      if (zoneBtn) {
        state.zoneId = zoneBtn.dataset.zone;
        saveState();
        renderAll();
        return;
      }

      const catBtn = e.target.closest('.cat-tab');
      if (catBtn) {
        state.category = catBtn.dataset.cat;
        renderFilters();
        renderCatalog();
        return;
      }

      const tagBtn = e.target.closest('.tag-chip');
      if (tagBtn) {
        state.tag = tagBtn.dataset.tag;
        renderFilters();
        renderCatalog();
        return;
      }

      const varBtn = e.target.closest('.variant-btn[data-item]');
      if (varBtn) {
        state.selectedVariants[varBtn.dataset.item] = varBtn.dataset.var;
        renderCatalog();
        return;
      }

      const addBtn = e.target.closest('[data-quick-add]');
      if (addBtn) {
        addToCart(addBtn.dataset.quickAdd, addBtn.dataset.quickVariant, []);
        return;
      }

      const qtyBtn = e.target.closest('[data-qty-key]');
      if (qtyBtn) {
        updateQty(qtyBtn.dataset.qtyKey, Number(qtyBtn.dataset.qtyDelta));
        return;
      }

      const openModalBtn = e.target.closest('[data-open-modal]');
      if (openModalBtn) {
        openDishModal(openModalBtn.dataset.openModal);
        return;
      }

      const modalVar = e.target.closest('[data-modal-var]');
      if (modalVar) {
        state.modalVariantId = modalVar.dataset.modalVar;
        renderDishModal();
        return;
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('[data-modal-addon]')) {
        const id = e.target.dataset.modalAddon;
        if (e.target.checked) {
          if (!state.modalAddons.includes(id)) state.modalAddons.push(id);
        } else {
          state.modalAddons = state.modalAddons.filter((x) => x !== id);
        }
        renderDishModal();
      }
      if (e.target.id === 'order-zone') {
        state.zoneId = e.target.value;
        saveState();
        renderAll();
      }
    });

    document.getElementById('cart-open-btn')?.addEventListener('click', openCartDrawer);
    document.getElementById('mobile-cart-open')?.addEventListener('click', openCartDrawer);
    document.getElementById('cart-close-btn')?.addEventListener('click', closeCartDrawer);
    document.getElementById('cart-backdrop')?.addEventListener('click', closeCartDrawer);
    document.getElementById('empty-browse-btn')?.addEventListener('click', () => {
      closeCartDrawer();
      document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
    });
    document.getElementById('success-close-btn')?.addEventListener('click', () => {
      document.getElementById('order-success').hidden = true;
      closeCartDrawer();
    });

    document.getElementById('dish-modal-close')?.addEventListener('click', closeDishModal);
    document.getElementById('dish-backdrop')?.addEventListener('click', closeDishModal);
    document.getElementById('dish-modal-add')?.addEventListener('click', () => {
      if (!state.modalItemId) return;
      addToCart(state.modalItemId, state.modalVariantId, state.modalAddons);
      closeDishModal();
    });

    document.getElementById('chop-reg-minus')?.addEventListener('click', () => {
      state.chopRegular = Math.max(0, state.chopRegular - 1);
      saveState();
      renderCart();
    });
    document.getElementById('chop-reg-plus')?.addEventListener('click', () => {
      state.chopRegular = Math.min(20, state.chopRegular + 1);
      saveState();
      renderCart();
    });
    document.getElementById('chop-trn-minus')?.addEventListener('click', () => {
      state.chopTraining = Math.max(0, state.chopTraining - 1);
      saveState();
      renderCart();
    });
    document.getElementById('chop-trn-plus')?.addEventListener('click', () => {
      state.chopTraining = Math.min(20, state.chopTraining + 1);
      saveState();
      renderCart();
    });

    document.getElementById('apply-promo-shortcut')?.addEventListener('click', () => {
      state.promoCode = CFG.promoCode || 'ЮДЗУ10';
      state.fulfillment = 'delivery';
      saveState();
      renderMetersAndHeader();
      renderCart();
      showToast(`Промокод ${state.promoCode} применён`);
    });

    document.getElementById('promo-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.promoCode = (document.getElementById('promo-input')?.value || '').trim().toUpperCase();
      saveState();
      renderMetersAndHeader();
      renderCart();
    });

    document.getElementById('checkout-form')?.addEventListener('submit', handleCheckout);

    const navToggle = document.getElementById('nav-toggle');
    const mobileMenu = document.getElementById('mobile-menu');
    navToggle?.addEventListener('click', () => {
      const open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      if (mobileMenu) mobileMenu.hidden = open;
    });
    mobileMenu?.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        navToggle?.setAttribute('aria-expanded', 'false');
        mobileMenu.hidden = true;
      });
    });

    document.getElementById('pwa-install-btn')?.addEventListener('click', async () => {
      const hint = document.getElementById('install-hint');
      if (deferredInstall) {
        deferredInstall.prompt();
        await deferredInstall.userChoice;
        deferredInstall = null;
        return;
      }
      if (hint) {
        hint.textContent = 'На iPhone нажмите «Поделиться» и выберите «На экран Домой». На Android нажмите меню браузера и «Установить приложение».';
        hint.hidden = false;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDishModal();
        closeCartDrawer();
      }
    });
  }

  loadState();
  updateKitchenStatus();
  renderAll();
  bindEvents();
  initReveals();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => undefined);
  }
})();
