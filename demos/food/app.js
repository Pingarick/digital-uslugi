(() => {
  'use strict';

  const CONFIG = window.FOOD_CONFIG || {};
  const DATA = window.FOOD_DATA;
  if (!DATA) return;

  const { CartStore, CATEGORIES, TAG_FILTERS, ZONES, MENU_ITEMS, fmtRub, variantFor, liveKitchenStatus, submitFoodOrder } = DATA;

  let activeCat = 'all';
  let activeTag = 'all';
  const selectedVariant = {};
  let deferredInstallPrompt = null;
  let lastFocused = null;

  MENU_ITEMS.forEach((item) => {
    selectedVariant[item.id] = item.variants[0].id;
  });

  // Elements
  const statusWrap = document.getElementById('kitchen-status');
  const statusText = document.getElementById('kitchen-status-text');
  const headerCartCount = document.getElementById('header-cart-count');
  const cartOpenBtn = document.getElementById('cart-open-btn');
  const cartCloseBtn = document.getElementById('cart-close-btn');
  const cartBackdrop = document.getElementById('cart-backdrop');
  const cartDrawer = document.getElementById('cart-drawer');
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  const heroZones = document.getElementById('hero-zones');
  const heroWindowGrid = document.getElementById('hero-window-grid');
  const catTabs = document.getElementById('cat-tabs');
  const tagChips = document.getElementById('tag-chips');
  const menuGrid = document.getElementById('menu-grid');
  const zonesTbody = document.getElementById('zones-tbody');

  const inlineFreeText = document.getElementById('inline-free-text');
  const inlineFreeZone = document.getElementById('inline-free-zone');
  const inlineFreeFill = document.getElementById('inline-free-fill');

  const mobileCartBar = document.getElementById('mobile-cart-bar');
  const mobileCartOpen = document.getElementById('mobile-cart-open');
  const mobileCartCount = document.getElementById('mobile-cart-count');
  const mobileCartSub = document.getElementById('mobile-cart-sub');
  const mobileCartTotal = document.getElementById('mobile-cart-total');

  const drawerEta = document.getElementById('drawer-eta');
  const drawerFreeMeter = document.getElementById('drawer-free-meter');
  const drawerFreeText = document.getElementById('drawer-free-text');
  const drawerFreeFill = document.getElementById('drawer-free-fill');
  const cartItemsList = document.getElementById('cart-items-list');
  const cartEmpty = document.getElementById('cart-empty');
  const cartExtras = document.getElementById('cart-extras');
  const emptyBrowseBtn = document.getElementById('empty-browse-btn');
  const utensilsMinus = document.getElementById('utensils-minus');
  const utensilsPlus = document.getElementById('utensils-plus');
  const utensilsVal = document.getElementById('utensils-val');
  const promoForm = document.getElementById('promo-form');
  const promoInput = document.getElementById('promo-input');
  const promoStatus = document.getElementById('promo-status');
  const receiptSummary = document.getElementById('receipt-summary');

  const checkoutForm = document.getElementById('checkout-form');
  const orderName = document.getElementById('order-name');
  const orderPhone = document.getElementById('order-phone');
  const orderAddressWrap = document.getElementById('order-address-wrap');
  const orderAddress = document.getElementById('order-address');
  const orderZoneWrap = document.getElementById('order-zone-wrap');
  const orderZone = document.getElementById('order-zone');
  const orderComment = document.getElementById('order-comment');
  const checkoutError = document.getElementById('checkout-error');
  const checkoutSubmit = document.getElementById('checkout-submit');
  const checkoutSubmitTotal = document.getElementById('checkout-submit-total');

  const orderSuccess = document.getElementById('order-success');
  const successCode = document.getElementById('success-code');
  const successDesc = document.getElementById('success-desc');
  const successCloseBtn = document.getElementById('success-close-btn');

  const pwaInstallBtn = document.getElementById('pwa-install-btn');
  const installHint = document.getElementById('install-hint');

  function pluralItems(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} позиция`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} позиции`;
    return `${n} позиций`;
  }

  function updateStatus() {
    const st = liveKitchenStatus();
    if (statusText) statusText.textContent = st.label;
    if (statusWrap) statusWrap.classList.toggle('is-closed', !st.isOpen);
  }

  function makeQtyControl(itemId, variantId, solid = false) {
    const qty = CartStore.getQty(itemId, variantId);
    if (qty <= 0) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = solid ? 'add-btn is-solid' : 'add-btn';
      btn.textContent = '+ В корзину';
      btn.addEventListener('click', () => CartStore.changeQty(itemId, variantId, 1));
      return btn;
    }
    const wrap = document.createElement('div');
    wrap.className = 'stepper';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'step-btn';
    minus.setAttribute('aria-label', 'Убрать одну штуку');
    minus.textContent = '-';
    minus.addEventListener('click', () => CartStore.changeQty(itemId, variantId, -1));

    const val = document.createElement('span');
    val.className = 'stepper-qty';
    val.textContent = String(qty);

    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'step-btn';
    plus.setAttribute('aria-label', 'Добавить ещё одну штуку');
    plus.textContent = '+';
    plus.addEventListener('click', () => CartStore.changeQty(itemId, variantId, 1));

    wrap.append(minus, val, plus);
    return wrap;
  }

  function renderHeroModesAndZones() {
    const state = CartStore.getState();
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === state.fulfillment);
    });
    if (heroZones) {
      heroZones.hidden = state.fulfillment === 'pickup';
      heroZones.innerHTML = '';
      ZONES.forEach((z) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `zone-pill${state.zoneId === z.id ? ' is-active' : ''}`;
        pill.textContent = `${z.short} · ${z.eta}`;
        pill.addEventListener('click', () => CartStore.setZone(z.id));
        heroZones.appendChild(pill);
      });
    }
  }

  function renderHeroWindow() {
    if (!heroWindowGrid) return;
    heroWindowGrid.innerHTML = '';
    const featured = MENU_ITEMS.find((i) => i.featured);
    const hits = MENU_ITEMS.filter((i) => i.heroSlot).sort((a, b) => a.heroSlot - b.heroSlot);
    const cards = [featured, ...hits].filter(Boolean);

    cards.forEach((item) => {
      const variant = item.variants[item.variants.length - 1] || item.variants[0];
      const article = document.createElement('article');
      article.className = `window-card${item.featured ? ' is-featured' : ''}`;

      const media = document.createElement('div');
      media.className = 'window-media';
      const img = document.createElement('img');
      img.src = item.photo;
      img.alt = item.name;
      img.width = item.featured ? 900 : 750;
      img.height = item.featured ? 675 : 560;
      if (item.featured) img.setAttribute('fetchpriority', 'high');
      media.appendChild(img);

      const tag = document.createElement('span');
      tag.className = 'window-tag';
      tag.textContent = item.featured ? 'Сет дня' : 'Хит печи';
      media.appendChild(tag);

      const body = document.createElement('div');
      body.className = 'window-body';
      const copy = document.createElement('div');
      const heading = document.createElement(item.featured ? 'h2' : 'h3');
      heading.textContent = item.name;
      const p = document.createElement('p');
      p.textContent = item.desc;
      copy.append(heading, p);

      const foot = document.createElement('div');
      foot.className = 'window-foot';
      const price = document.createElement('div');
      price.className = 'price-block';
      price.innerHTML = `<span class="price-main">${fmtRub(variant.price)}</span><span class="price-weight">${variant.label} · ${variant.weight}</span>`;
      foot.append(price, makeQtyControl(item.id, variant.id, Boolean(item.featured)));

      body.append(copy, foot);
      article.append(media, body);
      heroWindowGrid.appendChild(article);
    });
  }

  function renderMenuControls() {
    if (catTabs) {
      catTabs.innerHTML = '';
      CATEGORIES.forEach((cat, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-tab';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(activeCat === cat.id));
        btn.tabIndex = activeCat === cat.id ? 0 : -1;
        btn.textContent = cat.label;
        btn.addEventListener('click', () => {
          activeCat = cat.id;
          renderMenuControls();
          renderMenuGrid();
        });
        btn.addEventListener('keydown', (e) => {
          let next = null;
          if (e.key === 'ArrowRight') next = (idx + 1) % CATEGORIES.length;
          if (e.key === 'ArrowLeft') next = (idx - 1 + CATEGORIES.length) % CATEGORIES.length;
          if (next !== null) {
            e.preventDefault();
            activeCat = CATEGORIES[next].id;
            renderMenuControls();
            renderMenuGrid();
            const target = catTabs.querySelectorAll('[role="tab"]')[next];
            if (target) target.focus();
          }
        });
        catTabs.appendChild(btn);
      });
    }

    if (tagChips) {
      tagChips.innerHTML = '';
      TAG_FILTERS.forEach((t) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tag-chip${activeTag === t.id ? ' is-active' : ''}`;
        btn.textContent = t.label;
        btn.addEventListener('click', () => {
          activeTag = t.id;
          renderMenuControls();
          renderMenuGrid();
        });
        tagChips.appendChild(btn);
      });
    }
  }

  function renderMenuGrid() {
    if (!menuGrid) return;
    menuGrid.innerHTML = '';
    const filtered = MENU_ITEMS.filter((item) => {
      if (activeCat !== 'all' && item.category !== activeCat) return false;
      if (activeTag !== 'all' && !item.tags.includes(activeTag)) return false;
      return true;
    });

    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'section-sub';
      empty.textContent = 'По этому фильтру блюд нет. Выберите другую категорию.';
      menuGrid.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const activeVar = variantFor(item, selectedVariant[item.id]);
      const card = document.createElement('article');
      card.className = 'dish-card';

      const media = document.createElement('div');
      media.className = 'dish-media';
      const img = document.createElement('img');
      img.src = item.photo;
      img.alt = item.name;
      img.width = 750;
      img.height = 560;
      img.loading = 'lazy';
      media.appendChild(img);

      if (item.tags.length) {
        const badges = document.createElement('div');
        badges.className = 'dish-badges';
        item.tags.slice(0, 2).forEach((tag) => {
          const b = document.createElement('span');
          b.className = `dish-badge${tag === 'hit' ? ' is-hit' : tag === 'spicy' ? ' is-spicy' : ''}`;
          b.textContent = tag === 'hit' ? 'Хит' : tag === 'spicy' ? 'Острое' : 'Без мяса';
          badges.appendChild(b);
        });
        media.appendChild(badges);
      }

      const body = document.createElement('div');
      body.className = 'dish-body';
      const title = document.createElement('h3');
      title.className = 'dish-title';
      title.textContent = item.name;
      const desc = document.createElement('p');
      desc.className = 'dish-desc';
      desc.textContent = item.desc;
      body.append(title, desc);

      if (item.variants.length > 1) {
        const sw = document.createElement('div');
        sw.className = 'variant-switch';
        item.variants.forEach((v) => {
          const vb = document.createElement('button');
          vb.type = 'button';
          vb.className = `variant-btn${v.id === activeVar.id ? ' is-active' : ''}`;
          vb.textContent = v.label;
          vb.addEventListener('click', () => {
            selectedVariant[item.id] = v.id;
            renderMenuGrid();
          });
          sw.appendChild(vb);
        });
        body.appendChild(sw);
      }

      const foot = document.createElement('div');
      foot.className = 'dish-foot';
      const priceBlock = document.createElement('div');
      priceBlock.className = 'price-block';
      priceBlock.innerHTML = `<span class="price-main">${fmtRub(activeVar.price)}</span><span class="price-weight">${activeVar.label} · ${activeVar.weight}</span>`;
      foot.append(priceBlock, makeQtyControl(item.id, activeVar.id, false));
      body.appendChild(foot);

      card.append(media, body);
      menuGrid.appendChild(card);
    });
  }

  function renderZonesTable() {
    if (zonesTbody) {
      zonesTbody.innerHTML = '';
      ZONES.forEach((z) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <th scope="row">${z.name}</th>
          <td class="mono">${z.eta}</td>
          <td class="mono">${fmtRub(z.fee)}</td>
          <td class="mono">${fmtRub(z.freeFrom)}</td>
        `;
        zonesTbody.appendChild(tr);
      });
    }
    if (orderZone) {
      orderZone.innerHTML = '';
      ZONES.forEach((z) => {
        const opt = document.createElement('option');
        opt.value = z.id;
        opt.textContent = `${z.name} (${z.eta}, бесплатно от ${fmtRub(z.freeFrom)})`;
        orderZone.appendChild(opt);
      });
    }
  }

  function renderCartAndMeters() {
    const sum = CartStore.getSummary();
    const state = CartStore.getState();

    if (headerCartCount) headerCartCount.textContent = String(sum.count);
    if (inlineFreeZone) inlineFreeZone.textContent = sum.isPickup ? 'Самовывоз' : sum.zone.short;
    if (inlineFreeFill) inlineFreeFill.style.width = `${sum.freePct}%`;
    if (inlineFreeText) {
      inlineFreeText.textContent = sum.isPickup
        ? 'Самовывоз · скидка 10% активна'
        : sum.freeLeft === 0 && sum.subtotal > 0
          ? 'Доставка бесплатная'
          : `До бесплатной доставки: ${fmtRub(sum.freeLeft || sum.zone.freeFrom)}`;
    }

    if (mobileCartBar) {
      mobileCartBar.hidden = sum.count === 0;
      if (mobileCartCount) mobileCartCount.textContent = pluralItems(sum.count);
      if (mobileCartSub) mobileCartSub.textContent = sum.isPickup ? 'Самовывоз -10%' : `${sum.zone.short} · ${sum.eta}`;
      if (mobileCartTotal) mobileCartTotal.textContent = fmtRub(sum.total);
    }

    if (drawerEta) {
      drawerEta.textContent = sum.isPickup ? `Самовывоз · ${CONFIG.address} (${sum.eta})` : `${sum.zone.name} · ${sum.eta}`;
    }
    if (drawerFreeMeter) drawerFreeMeter.hidden = sum.isPickup;
    if (drawerFreeFill) drawerFreeFill.style.width = `${sum.freePct}%`;
    if (drawerFreeText) {
      drawerFreeText.textContent = sum.freeLeft === 0 && sum.subtotal > 0
        ? 'Поздравляем, доставка бесплатная'
        : `Добавьте на ${fmtRub(sum.freeLeft || sum.zone.freeFrom)} для бесплатной доставки`;
    }

    if (cartItemsList && cartEmpty && cartExtras) {
      const showingSuccess = orderSuccess && !orderSuccess.hidden;
      if (!showingSuccess) {
        cartEmpty.hidden = sum.rows.length > 0;
        cartExtras.hidden = sum.rows.length === 0;
      }
      cartItemsList.innerHTML = '';
      if (!showingSuccess) {
        sum.rows.forEach((r) => {
          const row = document.createElement('div');
          row.className = 'cart-row';
          row.innerHTML = `
            <img src="${r.photo}" alt="" width="56" height="56">
            <div>
              <div class="cart-row-name">${r.name}</div>
              <div class="cart-row-meta">${r.variantLabel} · ${r.weight}</div>
            </div>
            <div>
              <div class="cart-row-price">${fmtRub(r.lineTotal)}</div>
            </div>
          `;
          row.lastElementChild.appendChild(makeQtyControl(r.itemId, r.variantId, false));
          cartItemsList.appendChild(row);
        });
      }
    }

    if (utensilsVal) utensilsVal.textContent = String(state.utensils);
    if (promoInput && document.activeElement !== promoInput) promoInput.value = state.promoCode;
    if (promoStatus) {
      if (!state.promoCode) {
        promoStatus.hidden = true;
      } else if (sum.isPickup) {
        promoStatus.hidden = false;
        promoStatus.classList.remove('is-err');
        promoStatus.textContent = 'При самовывозе уже действует максимальная скидка 10%.';
      } else if (sum.promoValid) {
        promoStatus.hidden = false;
        promoStatus.classList.remove('is-err');
        promoStatus.textContent = `Промокод ${CONFIG.promoCode} применён (-10%).`;
      } else {
        promoStatus.hidden = false;
        promoStatus.classList.add('is-err');
        promoStatus.textContent = `Промокод не найден. Попробуйте ${CONFIG.promoCode}.`;
      }
    }

    if (orderAddressWrap) orderAddressWrap.hidden = sum.isPickup;
    if (orderZoneWrap) orderZoneWrap.hidden = sum.isPickup;
    if (orderZone) orderZone.value = state.zoneId;

    if (receiptSummary) {
      receiptSummary.innerHTML = `
        <div class="receipt-line"><span>Блюда (${sum.count})</span><span class="mono">${fmtRub(sum.subtotal)}</span></div>
        ${sum.discount > 0 ? `<div class="receipt-line"><span>${sum.discountReason}</span><span class="mono">-${fmtRub(sum.discount)}</span></div>` : ''}
        <div class="receipt-line"><span>${sum.isPickup ? 'Самовывоз' : 'Доставка'}</span><span class="mono">${sum.deliveryFee === 0 ? 'Бесплатно' : fmtRub(sum.deliveryFee)}</span></div>
        <div class="receipt-line is-total"><span>Итого</span><span class="mono">${fmtRub(sum.total)}</span></div>
      `;
    }
    if (checkoutSubmitTotal) checkoutSubmitTotal.textContent = fmtRub(sum.total);
  }

  function openDrawer() {
    if (!cartDrawer || !cartBackdrop) return;
    lastFocused = document.activeElement;
    if (orderSuccess) orderSuccess.hidden = true;
    renderCartAndMeters();
    cartBackdrop.hidden = false;
    cartDrawer.hidden = false;
    cartOpenBtn?.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    cartCloseBtn?.focus();
  }

  function closeDrawer() {
    if (!cartDrawer || !cartBackdrop) return;
    cartBackdrop.hidden = true;
    cartDrawer.hidden = true;
    cartOpenBtn?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  // Events
  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => CartStore.setFulfillment(btn.dataset.mode));
  });
  cartOpenBtn?.addEventListener('click', openDrawer);
  mobileCartOpen?.addEventListener('click', openDrawer);
  cartCloseBtn?.addEventListener('click', closeDrawer);
  cartBackdrop?.addEventListener('click', closeDrawer);
  emptyBrowseBtn?.addEventListener('click', () => {
    closeDrawer();
    document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
  });
  successCloseBtn?.addEventListener('click', () => {
    if (orderSuccess) orderSuccess.hidden = true;
    closeDrawer();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cartDrawer && !cartDrawer.hidden) closeDrawer();
  });

  navToggle?.addEventListener('click', () => {
    const open = navToggle.getAttribute('aria-expanded') === 'true';
    mobileMenu.hidden = open;
    navToggle.setAttribute('aria-expanded', String(!open));
  });
  mobileMenu?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileMenu.hidden = true;
      navToggle?.setAttribute('aria-expanded', 'false');
    });
  });

  utensilsMinus?.addEventListener('click', () => CartStore.setUtensils(CartStore.getState().utensils - 1));
  utensilsPlus?.addEventListener('click', () => CartStore.setUtensils(CartStore.getState().utensils + 1));
  orderZone?.addEventListener('change', () => CartStore.setZone(orderZone.value));

  promoForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    CartStore.setPromo(promoInput.value);
  });

  checkoutForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!checkoutError) return;
    checkoutError.hidden = true;

    const sum = CartStore.getSummary();
    const name = orderName.value.trim();
    const phone = orderPhone.value.trim();
    const address = orderAddress.value.trim();

    if (name.length < 2) {
      checkoutError.textContent = 'Укажите ваше имя (минимум 2 буквы).';
      checkoutError.hidden = false;
      orderName.focus();
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      checkoutError.textContent = 'Укажите корректный номер телефона.';
      checkoutError.hidden = false;
      orderPhone.focus();
      return;
    }
    if (!sum.isPickup && address.length < 5) {
      checkoutError.textContent = 'Укажите улицу, дом и квартиру для доставки.';
      checkoutError.hidden = false;
      orderAddress.focus();
      return;
    }

    checkoutSubmit.disabled = true;
    checkoutSubmit.textContent = 'Отправляем на кухню...';
    const result = await submitFoodOrder({
      name,
      phone,
      address,
      comment: orderComment.value.trim(),
      source: 'web',
    });
    checkoutSubmit.disabled = false;
    checkoutSubmit.innerHTML = `Оформить заказ · <span class="mono" id="checkout-submit-total">${fmtRub(CartStore.getSummary().total)}</span>`;

    if (!result.ok) {
      checkoutError.textContent = result.error;
      checkoutError.hidden = false;
      return;
    }

    const ord = result.order;
    if (cartItemsList) cartItemsList.innerHTML = '';
    if (cartEmpty) cartEmpty.hidden = true;
    if (cartExtras) cartExtras.hidden = true;
    if (orderSuccess) {
      orderSuccess.hidden = false;
      successCode.textContent = ord.order_code;
      successDesc.textContent = ord.demoMode
        ? `Заказ на сумму ${fmtRub(ord.total_rub)} сохранён локально (демо-режим без сети). Статус можно посмотреть в приложении.`
        : `Заказ на сумму ${fmtRub(ord.total_rub)} передан на кухню (${ord.zone_name}, ориентир ${ord.eta}).`;
    }
  });

  // PWA install & Service Worker (only on http/https)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  pwaInstallBtn?.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      return;
    }
    if (installHint) {
      installHint.hidden = false;
      installHint.textContent = 'На Android в Chrome откройте меню (три точки) и выберите «Установить приложение». На iPhone в Safari нажмите «Поделиться» и «На экран Домой».';
    }
  });
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // Reveal observer with 2.5s safety fallback
  const revealEls = document.querySelectorAll('.rv');
  const showAll = () => revealEls.forEach((el) => el.classList.add('is-visible'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
    setTimeout(showAll, 2500);
  } else {
    showAll();
  }

  // Sync UI on cart updates
  function syncAll() {
    renderHeroModesAndZones();
    renderHeroWindow();
    renderMenuGrid();
    renderCartAndMeters();
  }

  CartStore.subscribe(syncAll);
  updateStatus();
  renderMenuControls();
  renderZonesTable();
  syncAll();
})();
