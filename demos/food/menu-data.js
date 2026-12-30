/* Единый каталог блюд, допы, зоны доставки, хранилище корзины и отправка заказа для сайта и Mini App. */
(function () {
  'use strict';

  const CONFIG = window.FOOD_CONFIG || {};
  const CART_KEY = 'jt.cart.v2';
  const LAST_ORDER_KEY = 'jt.last_order.v2';
  const IS_FILE = window.location.protocol === 'file:';

  const CATEGORIES = [
    { id: 'all', label: 'Все меню' },
    { id: 'hits', label: 'Хиты и сеты' },
    { id: 'pizza', label: 'Пицца из печи' },
    { id: 'hot', label: 'Фокачча и закуски' },
    { id: 'drinks', label: 'Напитки и соусы' },
  ];

  const TAG_FILTERS = [
    { id: 'all', label: 'Все' },
    { id: 'hit', label: 'Хиты' },
    { id: 'spicy', label: 'Острое' },
    { id: 'veggie', label: 'Без мяса' },
  ];

  const ADDONS = [
    { id: 'cheese_crust', name: 'Сырный бортик', price: 120 },
    { id: 'extra_mozzarella', name: 'Двойная моцарелла', price: 90 },
    { id: 'jalapeno', name: 'Халапеньо', price: 70 },
    { id: 'garlic_sauce', name: 'Чесночный соус к бортикам', price: 60 },
  ];

  const ZONES = [
    { id: 'center', name: 'Центр и Коцюбинского', short: 'Центр', eta: '40-45 мин', fee: 150, freeFrom: 1200 },
    { id: 'east', name: 'Восточные кварталы и Городок', short: 'Восток', eta: '50-55 мин', fee: 200, freeFrom: 1500 },
    { id: 'south', name: 'Южные кварталы и Мирный', short: 'Юг / Мирный', eta: '55-65 мин', fee: 250, freeFrom: 1800 },
  ];

  const MENU_ITEMS = [
    {
      id: 'combo-duo',
      category: 'hits',
      name: 'Сет «Две из печи + фокачча»',
      desc: 'Пепперони 33 см, страчателла с мортаделлой 33 см и тёплая фокачча с розмарином.',
      photo: 'assets/photos/combo-hit.jpg',
      tags: ['hit'],
      featured: true,
      customizable: false,
      variants: [{ id: 'std', label: 'на 3-4 чел.', weight: '1 420 г', price: 1490 }],
    },
    {
      id: 'pizza-pepperoni',
      category: 'pizza',
      name: 'Пепперони из печи',
      desc: 'Острые ломтики пепперони, моцарелла фьор ди латте, томатный соус, свежий базилик.',
      photo: 'assets/photos/pizza-pepperoni.jpg',
      tags: ['hit', 'spicy'],
      customizable: true,
      variants: [
        { id: '25', label: '25 см', weight: '410 г', price: 540 },
        { id: '33', label: '33 см', weight: '620 г', price: 790 },
      ],
    },
    {
      id: 'pizza-stracciatella',
      category: 'pizza',
      name: 'Страчателла и мортаделла',
      desc: 'Сливочный соус, мортаделла, свежая страчателла, дроблёная фисташка и оливковое масло.',
      photo: 'assets/photos/pizza-stracciatella.jpg',
      tags: ['hit'],
      customizable: true,
      variants: [
        { id: '25', label: '25 см', weight: '430 г', price: 620 },
        { id: '33', label: '33 см', weight: '650 г', price: 890 },
      ],
    },
    {
      id: 'pizza-fourcheese',
      category: 'pizza',
      name: 'Четыре сыра с мёдом',
      desc: 'Моцарелла, горгонзола, чеддер, пармезан, свежемолотый перец и капля цветочного мёда.',
      photo: 'assets/photos/pizza-fourcheese.jpg',
      tags: ['veggie'],
      customizable: true,
      variants: [
        { id: '25', label: '25 см', weight: '400 г', price: 580 },
        { id: '33', label: '33 см', weight: '610 г', price: 840 },
      ],
    },
    {
      id: 'pizza-bbqbeef',
      category: 'pizza',
      name: 'Томлёная говядина и халапеньо',
      desc: 'Рваная говядина из печи, красный лук, маринованный халапеньо, сыр и томатная база.',
      photo: 'assets/photos/pizza-bbqbeef.jpg',
      tags: ['spicy'],
      customizable: true,
      variants: [
        { id: '25', label: '25 см', weight: '440 г', price: 650 },
        { id: '33', label: '33 см', weight: '670 г', price: 940 },
      ],
    },
    {
      id: 'combo-evening',
      category: 'hits',
      name: 'Сет на двоих с крылышками',
      desc: 'Любая сырная или мясная база 33 см, запечённые крылышки 8 шт. и два морса.',
      photo: 'assets/photos/wings-baked.jpg',
      tags: ['hit'],
      customizable: false,
      variants: [{ id: 'std', label: 'на 2 чел.', weight: '1 380 г', price: 1290 }],
    },
    {
      id: 'focaccia-rosemary',
      category: 'hot',
      name: 'Фокачча с розмарином и солью',
      desc: 'Пышная лепёшка из теста 48 часов выдержки с оливковым маслом и крупной морской солью.',
      photo: 'assets/photos/focaccia-rosemary.jpg',
      tags: ['veggie'],
      customizable: false,
      variants: [
        { id: 'std', label: '4 куска', weight: '260 г', price: 290 },
        { id: 'lg', label: '8 кусков', weight: '510 г', price: 480 },
      ],
    },
    {
      id: 'wings-baked',
      category: 'hot',
      name: 'Крылышки в глазури из печи',
      desc: 'Запечены до хрустящей корочки в паприке и мёде. Подаются с соусом ранч.',
      photo: 'assets/photos/wings-baked.jpg',
      tags: ['spicy', 'hit'],
      customizable: false,
      variants: [
        { id: '6', label: '6 шт.', weight: '320 г', price: 390 },
        { id: '12', label: '12 шт.', weight: '620 г', price: 690 },
      ],
    },
    {
      id: 'drink-berry',
      category: 'drinks',
      name: 'Морс облепиха и брусника',
      desc: 'Собственная варка без красителей и лишнего сахара. Подаём охлаждённым в стекле.',
      photo: 'assets/photos/drink-berry.jpg',
      tags: ['veggie'],
      customizable: false,
      variants: [
        { id: '05', label: '0,5 л', weight: '500 мл', price: 190 },
        { id: '10', label: '1,0 л', weight: '1 000 мл', price: 340 },
      ],
    },
    {
      id: 'sauce-duo',
      category: 'drinks',
      name: 'Пара соусов к бортикам',
      desc: 'Сырный с травами и чесночно-томатный домашней варки в удобных соусниках.',
      photo: 'assets/photos/focaccia-rosemary.jpg',
      tags: ['veggie'],
      customizable: false,
      variants: [{ id: 'std', label: '2 × 50 г', weight: '100 г', price: 120 }],
    },
  ];

  function fmtRub(value) {
    return Math.round(Number(value) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }

  function itemById(itemId) {
    return MENU_ITEMS.find((i) => i.id === itemId) || null;
  }

  function variantFor(item, variantId) {
    if (!item) return null;
    return item.variants.find((v) => v.id === variantId) || item.variants[0] || null;
  }

  function addonById(addonId) {
    return ADDONS.find((a) => a.id === addonId) || null;
  }

  function zoneById(zoneId) {
    return ZONES.find((z) => z.id === zoneId) || ZONES[0];
  }

  function normalizeAddons(addonIds) {
    if (!Array.isArray(addonIds)) return [];
    const seen = new Set();
    const out = [];
    addonIds.forEach((raw) => {
      const id = String(raw || '').trim();
      if (addonById(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out.sort();
  }

  function cartKey(itemId, variantId, addonIds = []) {
    const clean = normalizeAddons(addonIds);
    return clean.length ? `${itemId}::${variantId}::${clean.join(',')}` : `${itemId}::${variantId}`;
  }

  function defaultState() {
    return {
      fulfillment: 'delivery',
      zoneId: 'center',
      promoCode: '',
      utensils: 2,
      items: {},
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        fulfillment: parsed.fulfillment === 'pickup' ? 'pickup' : 'delivery',
        zoneId: zoneById(parsed.zoneId).id,
        promoCode: String(parsed.promoCode || '').trim().toUpperCase(),
        utensils: Math.max(0, Math.min(20, Number(parsed.utensils ?? 2))),
        items: parsed.items && typeof parsed.items === 'object' ? parsed.items : {},
      };
    } catch {
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }

  function loadLastOrder() {
    try {
      const raw = localStorage.getItem(LAST_ORDER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveLastOrder(order) {
    try {
      localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
    } catch {
      // ignore storage errors
    }
  }

  const listeners = new Set();
  let state = loadState();

  function emit() {
    saveState(state);
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {
        // ignore listener error
      }
    });
  }

  function getQty(itemId, variantId, addonIds = []) {
    return Number(state.items[cartKey(itemId, variantId, addonIds)] || 0);
  }

  function setKeyQty(key, qty) {
    const next = Math.max(0, Math.min(30, Math.round(Number(qty) || 0)));
    if (next <= 0) delete state.items[key];
    else state.items[key] = next;
    emit();
  }

  function changeKeyQty(key, delta) {
    setKeyQty(key, Number(state.items[key] || 0) + delta);
  }

  function setQty(itemId, variantId, qty) {
    setKeyQty(cartKey(itemId, variantId), qty);
  }

  function changeQty(itemId, variantId, delta) {
    changeKeyQty(cartKey(itemId, variantId), delta);
  }

  function addItem(itemId, variantId, addonIds = []) {
    changeKeyQty(cartKey(itemId, variantId, addonIds), 1);
  }

  function clearCart() {
    state.items = {};
    state.promoCode = '';
    emit();
  }

  function setFulfillment(mode) {
    state.fulfillment = mode === 'pickup' ? 'pickup' : 'delivery';
    emit();
  }

  function setZone(zoneId) {
    state.zoneId = zoneById(zoneId).id;
    emit();
  }

  function setPromo(code) {
    state.promoCode = String(code || '').trim().toUpperCase();
    emit();
  }

  function setUtensils(count) {
    state.utensils = Math.max(0, Math.min(20, Math.round(Number(count) || 0)));
    emit();
  }

  function getSummary() {
    const rows = [];
    let count = 0;
    let subtotal = 0;

    Object.entries(state.items).forEach(([key, qtyRaw]) => {
      const qty = Number(qtyRaw || 0);
      if (qty <= 0) return;
      const parts = key.split('::');
      const itemId = parts[0];
      const variantId = parts[1];
      const addonIds = parts[2] ? normalizeAddons(parts[2].split(',')) : [];
      const item = itemById(itemId);
      const variant = variantFor(item, variantId);
      if (!item || !variant) return;

      const addonsObjs = addonIds.map(addonById).filter(Boolean);
      const addonsPrice = addonsObjs.reduce((acc, a) => acc + a.price, 0);
      const addonsText = addonsObjs.map((a) => a.name).join(', ');
      const unitPrice = variant.price + addonsPrice;
      const lineTotal = unitPrice * qty;
      count += qty;
      subtotal += lineTotal;
      rows.push({
        key,
        itemId: item.id,
        variantId: variant.id,
        addonIds,
        addonsText,
        name: item.name,
        variantLabel: variant.label,
        weight: variant.weight,
        photo: item.photo,
        unitPrice,
        qty,
        lineTotal,
      });
    });

    const zone = zoneById(state.zoneId);
    const promoValid = state.promoCode === String(CONFIG.promoCode || 'ПЕЧЬ10').toUpperCase();
    const isPickup = state.fulfillment === 'pickup';
    const discountPct = isPickup ? Number(CONFIG.pickupDiscountPct || 10) : (promoValid ? Number(CONFIG.promoDiscountPct || 10) : 0);
    const discountReason = isPickup ? 'Скидка за самовывоз 10%' : (promoValid ? `Промокод ${CONFIG.promoCode} (-10%)` : '');
    const discount = Math.round((subtotal * discountPct) / 100);
    const afterDiscount = Math.max(0, subtotal - discount);

    const deliveryFee = isPickup || subtotal === 0 || afterDiscount >= zone.freeFrom ? 0 : zone.fee;
    const freeLeft = isPickup ? 0 : Math.max(0, zone.freeFrom - afterDiscount);
    const freePct = isPickup ? 100 : Math.min(100, Math.round((afterDiscount / zone.freeFrom) * 100));
    const total = afterDiscount + deliveryFee;

    return {
      rows,
      count,
      subtotal,
      discount,
      discountPct,
      discountReason,
      promoValid,
      isPickup,
      zone,
      deliveryFee,
      freeLeft,
      freePct,
      total,
      eta: isPickup ? '20-25 мин' : zone.eta,
    };
  }

  function liveKitchenStatus() {
    const msk = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const decHour = msk.getUTCHours() + msk.getUTCMinutes() / 60;
    const isOpen = decHour >= (CONFIG.openHour || 10) && decHour < (CONFIG.closeHour || 22.5);
    return {
      isOpen,
      label: isOpen ? 'Печь 380 °C · принимаем до 22:30' : 'Сейчас закрыто · откроемся в 10:00',
    };
  }

  async function submitFoodOrder(extra) {
    const sum = getSummary();
    if (!sum.rows.length) {
      return { ok: false, error: 'Добавьте хотя бы одно блюдо в корзину.' };
    }

    const payload = {
      fulfillment: state.fulfillment,
      zone_id: sum.isPickup ? 'pickup' : sum.zone.id,
      promo_code: sum.promoValid ? state.promoCode : '',
      utensils: state.utensils,
      items: sum.rows.map((r) => ({
        item_id: r.itemId,
        variant_id: r.variantId,
        addons: r.addonIds,
        qty: r.qty,
      })),
      client_name: String(extra.name || '').trim(),
      client_phone: String(extra.phone || '').trim(),
      client_address: sum.isPickup ? CONFIG.address : String(extra.address || '').trim(),
      comment: String(extra.comment || '').trim(),
      source: String(extra.source || 'web'),
      client_tg_id: extra.clientTgId ? Number(extra.clientTgId) : null,
    };

    const localReceipt = {
      id: `local-${Date.now()}`,
      order_code: `ЖТ-${Math.floor(100 + Math.random() * 899)}`,
      created_at: new Date().toISOString(),
      fulfillment: payload.fulfillment,
      zone_name: sum.isPickup ? `Самовывоз (${CONFIG.address})` : sum.zone.name,
      eta: sum.eta,
      items: sum.rows,
      subtotal_rub: sum.subtotal,
      discount_rub: sum.discount,
      delivery_rub: sum.deliveryFee,
      total_rub: sum.total,
      client_name: payload.client_name,
      client_phone: payload.client_phone,
      client_address: payload.client_address,
      status: 'new',
      demoMode: IS_FILE,
    };

    if (IS_FILE || !CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey) {
      saveLastOrder(localReceipt);
      clearCart();
      return { ok: true, order: localReceipt, offlineDemo: true };
    }

    try {
      const resp = await fetch(`${CONFIG.supabaseUrl.replace(/\/+$/, '')}/functions/v1/create-food-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: CONFIG.supabaseAnonKey,
          Authorization: `Bearer ${CONFIG.supabaseAnonKey}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        return { ok: false, error: data.error || 'Не удалось отправить заказ. Попробуйте ещё раз.' };
      }
      const saved = {
        ...localReceipt,
        id: data.order.id || localReceipt.id,
        order_code: data.order.order_code || localReceipt.order_code,
        subtotal_rub: data.order.subtotal_rub ?? localReceipt.subtotal_rub,
        discount_rub: data.order.discount_rub ?? localReceipt.discount_rub,
        delivery_rub: data.order.delivery_rub ?? localReceipt.delivery_rub,
        total_rub: data.order.total_rub ?? localReceipt.total_rub,
        telegramSent: Boolean(data.telegramSent),
        demoMode: false,
      };
      saveLastOrder(saved);
      clearCart();
      return { ok: true, order: saved, offlineDemo: false };
    } catch {
      return { ok: false, error: 'Ошибка соединения. Попробуйте ещё раз или позвоните на кухню.' };
    }
  }

  window.FOOD_DATA = {
    IS_FILE,
    CATEGORIES,
    TAG_FILTERS,
    ADDONS,
    ZONES,
    MENU_ITEMS,
    fmtRub,
    itemById,
    variantFor,
    addonById,
    zoneById,
    liveKitchenStatus,
    loadLastOrder,
    saveLastOrder,
    submitFoodOrder,
    CartStore: {
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      getState: () => state,
      getSummary,
      getQty,
      setQty,
      changeQty,
      changeKeyQty,
      addItem,
      clearCart,
      setFulfillment,
      setZone,
      setPromo,
      setUtensils,
    },
  };
})();
