/* Каталог категорий, 24 моделей, работ и демо-квитанций сервиса «ПОРТ».
 * node: screen | battery | port | board | cooling (подсвечивается на векторной схеме устройства).
 */
window.PORT_DATA = {
  categories: [
    { id: 'iphone', label: 'iPhone', shape: 'phone' },
    { id: 'samsung', label: 'Samsung', shape: 'phone' },
    { id: 'xiaomi', label: 'Xiaomi / Poco', shape: 'phone' },
    { id: 'macbook', label: 'MacBook', shape: 'laptop' },
    { id: 'laptop', label: 'Ноутбуки Windows', shape: 'laptop' },
    { id: 'console', label: 'PlayStation / Steam Deck', shape: 'console' },
  ],

  models: [
    /* iPhone (5) */
    {
      id: 'iphone-16-pro', cat: 'iphone', name: 'iPhone 16 Pro',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея OLED оригинал (перенос True Tone)', stock: 'in_stock', time: '60 мин', warranty: '12 мес', price: 29900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора (без ошибки в настройках)', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 6900, node: 'battery' },
        { id: 'port', name: 'Чистка или замена разъёма USB-C', stock: 'in_stock', time: '40 мин', warranty: '6 мес', price: 3900, node: 'port' },
        { id: 'back', name: 'Замена заднего стекла (лазер)', stock: 'order', time: '1 день', warranty: '6 мес', price: 7900, node: 'board' },
      ],
    },
    {
      id: 'iphone-15-pro', cat: 'iphone', name: 'iPhone 15 Pro',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея OLED оригинал (True Tone)', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 24500, node: 'screen' },
        { id: 'scr-c', name: 'Переклейка стекла дисплея (родная матрица)', stock: 'in_stock', time: '3 ч', warranty: '6 мес', price: 12900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора + влагозащита', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 5900, node: 'battery' },
        { id: 'port', name: 'Замена шлейфа зарядки USB-C', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 4200, node: 'port' },
        { id: 'board', name: 'Пайка контроллера питания / после воды', stock: 'in_stock', time: '1-2 дня', warranty: '12 мес', price: 8500, node: 'board' },
      ],
    },
    {
      id: 'iphone-14-pro', cat: 'iphone', name: 'iPhone 14 Pro',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея OLED оригинал (True Tone)', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 19900, node: 'screen' },
        { id: 'bat', name: 'Замена АКБ (100% ёмкость + проклейка)', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 5200, node: 'battery' },
        { id: 'port', name: 'Замена разъёма Lightning и микрофона', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 3600, node: 'port' },
        { id: 'board', name: 'Восстановление Face ID / Audio IC', stock: 'in_stock', time: '1 день', warranty: '12 мес', price: 7400, node: 'board' },
      ],
    },
    {
      id: 'iphone-13', cat: 'iphone', name: 'iPhone 13',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея OLED (с сохранением True Tone)', stock: 'in_stock', time: '40 мин', warranty: '12 мес', price: 11900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора повышенной ёмкости', stock: 'in_stock', time: '35 мин', warranty: '12 мес', price: 4200, node: 'battery' },
        { id: 'port', name: 'Чистка / замена разъёма Lightning', stock: 'in_stock', time: '35 мин', warranty: '6 мес', price: 2900, node: 'port' },
        { id: 'back', name: 'Замена задней крышки (лазер)', stock: 'in_stock', time: '3 ч', warranty: '6 мес', price: 5400, node: 'board' },
      ],
    },
    {
      id: 'iphone-12', cat: 'iphone', name: 'iPhone 12',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея OLED оригинал / GX', stock: 'in_stock', time: '40 мин', warranty: '12 мес', price: 9400, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора + влагозащита', stock: 'in_stock', time: '35 мин', warranty: '12 мес', price: 3800, node: 'battery' },
        { id: 'spk', name: 'Чистка / замена слухового динамика', stock: 'in_stock', time: '35 мин', warranty: '6 мес', price: 2600, node: 'screen' },
        { id: 'board', name: 'Ремонт цепи заряда Tristar / Hydra', stock: 'in_stock', time: '1 день', warranty: '12 мес', price: 5900, node: 'board' },
      ],
    },

    /* Samsung (4) */
    {
      id: 'samsung-s24-ultra', cat: 'samsung', name: 'Samsung Galaxy S24 Ultra',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплейного модуля AMOLED оригинал', stock: 'order', time: '1-2 дня', warranty: '12 мес', price: 28900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора + восстановление герметичности', stock: 'in_stock', time: '60 мин', warranty: '12 мес', price: 4900, node: 'battery' },
        { id: 'port', name: 'Замена платы зарядки USB-C', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 3900, node: 'port' },
        { id: 'board', name: 'Диагностика и пайка после влаги', stock: 'in_stock', time: '1-2 дня', warranty: '12 мес', price: 7800, node: 'board' },
      ],
    },
    {
      id: 'samsung-s24', cat: 'samsung', name: 'Samsung S24',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея Dynamic AMOLED 2X в рамке', stock: 'in_stock', time: '90 мин', warranty: '12 мес', price: 20500, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора оригинал', stock: 'in_stock', time: '50 мин', warranty: '12 мес', price: 4400, node: 'battery' },
        { id: 'port', name: 'Замена разъёма Type-C (быстрая зарядка)', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 3200, node: 'port' },
        { id: 'back', name: 'Замена заднего стекла корпуса', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 3900, node: 'board' },
      ],
    },
    {
      id: 'samsung-s23', cat: 'samsung', name: 'Samsung S23',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплейного модуля оригинал', stock: 'in_stock', time: '60 мин', warranty: '12 мес', price: 16900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 3900, node: 'battery' },
        { id: 'port', name: 'Замена субплаты зарядки USB-C', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 2900, node: 'port' },
        { id: 'board', name: 'Пайка разъёма АКБ / контроллера заряда', stock: 'in_stock', time: '1 день', warranty: '12 мес', price: 5400, node: 'board' },
      ],
    },
    {
      id: 'samsung-a55', cat: 'samsung', name: 'Samsung Galaxy A55',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея Super AMOLED 120 Гц', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 9800, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора 5000 мАч', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 3100, node: 'battery' },
        { id: 'port', name: 'Замена разъёма USB-C', stock: 'in_stock', time: '40 мин', warranty: '6 мес', price: 2400, node: 'port' },
        { id: 'cam', name: 'Замена стекла блока камер', stock: 'in_stock', time: '35 мин', warranty: '6 мес', price: 1800, node: 'board' },
      ],
    },

    /* Xiaomi / Poco (4) */
    {
      id: 'xiaomi-14', cat: 'xiaomi', name: 'Xiaomi 14',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея OLED 120 Гц в рамке', stock: 'order', time: '1-2 дня', warranty: '6 мес', price: 15800, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора оригинал', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 3600, node: 'battery' },
        { id: 'port', name: 'Замена разъёма Type-C (90W charge)', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 2800, node: 'port' },
        { id: 'board', name: 'Реболл процессора / памяти после падения', stock: 'in_stock', time: '2 дня', warranty: '12 мес', price: 8900, node: 'board' },
      ],
    },
    {
      id: 'redmi-note-13-pro', cat: 'xiaomi', name: 'Redmi Note 13 Pro',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея AMOLED 120 Гц', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 7900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора оригинал', stock: 'in_stock', time: '40 мин', warranty: '12 мес', price: 2800, node: 'battery' },
        { id: 'port', name: 'Замена разъёма зарядки USB-C', stock: 'in_stock', time: '40 мин', warranty: '6 мес', price: 2200, node: 'port' },
        { id: 'sw', name: 'Прошивка / сброс зависания на логотипе', stock: 'in_stock', time: '45 мин', warranty: '3 мес', price: 1900, node: 'board' },
      ],
    },
    {
      id: 'redmi-note-13', cat: 'xiaomi', name: 'Redmi Note 13',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея AMOLED оригинал', stock: 'in_stock', time: '50 мин', warranty: '6 мес', price: 6500, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора', stock: 'in_stock', time: '40 мин', warranty: '12 мес', price: 2500, node: 'battery' },
        { id: 'port', name: 'Замена платы зарядки Type-C', stock: 'in_stock', time: '40 мин', warranty: '6 мес', price: 2100, node: 'port' },
        { id: 'spk', name: 'Замена нижнего динамика', stock: 'in_stock', time: '35 мин', warranty: '6 мес', price: 1800, node: 'port' },
      ],
    },
    {
      id: 'poco-x6-pro', cat: 'xiaomi', name: 'Poco X6 Pro',
      jobs: [
        { id: 'scr-o', name: 'Замена дисплея Flow AMOLED', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 8200, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора 5000 мАч', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 2900, node: 'battery' },
        { id: 'port', name: 'Замена разъёма Type-C 67W', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 2300, node: 'port' },
        { id: 'board', name: 'Ремонт контроллера питания после КЗ', stock: 'in_stock', time: '1-2 дня', warranty: '12 мес', price: 6200, node: 'board' },
      ],
    },

    /* MacBook (4) */
    {
      id: 'macbook-air-m3', cat: 'macbook', name: 'MacBook Air M3',
      jobs: [
        { id: 'scr', name: 'Замена матрицы Liquid Retina в сборе', stock: 'order', time: '2 дня', warranty: '12 мес', price: 38900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора (оригинальная ячейка)', stock: 'order', time: '1 день', warranty: '12 мес', price: 11900, node: 'battery' },
        { id: 'port', name: 'Замена порта MagSafe 3 / USB-C', stock: 'in_stock', time: '2 ч', warranty: '6 мес', price: 6900, node: 'port' },
        { id: 'board', name: 'Ультразвуковая чистка + пайка после залития', stock: 'in_stock', time: '1-2 дня', warranty: '12 мес', price: 12500, node: 'board' },
      ],
    },
    {
      id: 'macbook-air-m2', cat: 'macbook', name: 'MacBook Air M2',
      jobs: [
        { id: 'scr', name: 'Замена дисплея в сборе с крышкой', stock: 'in_stock', time: '1 день', warranty: '12 мес', price: 34500, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора с калибровкой', stock: 'in_stock', time: '2 ч', warranty: '12 мес', price: 10900, node: 'battery' },
        { id: 'cool', name: 'Профилактика и замена термоинтерфейса', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 3500, node: 'cooling' },
        { id: 'port', name: 'Ремонт контроллера зарядки CD3217 / USB-C', stock: 'in_stock', time: '1 день', warranty: '12 мес', price: 9800, node: 'port' },
      ],
    },
    {
      id: 'macbook-air-m1', cat: 'macbook', name: 'MacBook Air M1',
      jobs: [
        { id: 'scr', name: 'Замена матрицы Retina A2337', stock: 'in_stock', time: '3 ч', warranty: '12 мес', price: 24900, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора A2389', stock: 'in_stock', time: '90 мин', warranty: '12 мес', price: 8900, node: 'battery' },
        { id: 'kbd', name: 'Замена клавиатуры / отдельных клавиш', stock: 'in_stock', time: '1 день', warranty: '6 мес', price: 8400, node: 'board' },
        { id: 'port', name: 'Замена платы портов Thunderbolt / USB-C', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 5200, node: 'port' },
      ],
    },
    {
      id: 'macbook-pro-14', cat: 'macbook', name: 'MacBook Pro 14 M2/M3',
      jobs: [
        { id: 'scr', name: 'Замена матрицы Mini-LED ProMotion', stock: 'order', time: '2-3 дня', warranty: '12 мес', price: 54000, node: 'screen' },
        { id: 'cool', name: 'Чистка кулеров + термопаста Honeywell PTM7950', stock: 'in_stock', time: '2 ч', warranty: '6 мес', price: 4500, node: 'cooling' },
        { id: 'bat', name: 'Замена аккумулятора Pro 14', stock: 'order', time: '1-2 дня', warranty: '12 мес', price: 13900, node: 'battery' },
        { id: 'board', name: 'Компонентный ремонт материнской платы', stock: 'in_stock', time: '2-3 дня', warranty: '12 мес', price: 15900, node: 'board' },
      ],
    },

    /* Windows Laptops (4) */
    {
      id: 'asus-rog', cat: 'laptop', name: 'ASUS ROG / TUF Gaming',
      jobs: [
        { id: 'cool', name: 'Чистка + жидкий металл / PTM7950 + термопрокладки', stock: 'in_stock', time: '2 ч', warranty: '6 мес', price: 3900, node: 'cooling' },
        { id: 'scr', name: 'Замена матрицы 144/165 Гц IPS', stock: 'in_stock', time: '2 ч', warranty: '12 мес', price: 11900, node: 'screen' },
        { id: 'port', name: 'Перепайка разъёма питания DC / Type-C', stock: 'in_stock', time: '1 день', warranty: '6 мес', price: 3400, node: 'port' },
        { id: 'board', name: 'Ремонт цепей питания видеочипа / замена ШИМ', stock: 'in_stock', time: '2-3 дня', warranty: '12 мес', price: 9500, node: 'board' },
      ],
    },
    {
      id: 'lenovo-legion', cat: 'laptop', name: 'Lenovo Legion / IdeaPad',
      jobs: [
        { id: 'cool', name: 'Полная чистка системы охлаждения + PTM7950', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 3400, node: 'cooling' },
        { id: 'scr', name: 'Замена матрицы FHD / 2K IPS', stock: 'in_stock', time: '2 ч', warranty: '12 мес', price: 10500, node: 'screen' },
        { id: 'bat', name: 'Замена аккумулятора оригинал', stock: 'in_stock', time: '45 мин', warranty: '12 мес', price: 5400, node: 'battery' },
        { id: 'hinge', name: 'Восстановление петель и корпуса матрицы', stock: 'in_stock', time: '1 день', warranty: '12 мес', price: 4200, node: 'board' },
      ],
    },
    {
      id: 'hp-pavilion', cat: 'laptop', name: 'HP Pavilion / Victus',
      jobs: [
        { id: 'cool', name: 'Чистка СО + замена термопасты Arctic MX-6', stock: 'in_stock', time: '60 мин', warranty: '6 мес', price: 2400, node: 'cooling' },
        { id: 'scr', name: 'Замена матрицы 15.6 IPS', stock: 'in_stock', time: '90 мин', warranty: '12 мес', price: 8900, node: 'screen' },
        { id: 'ssd', name: 'Апгрейд SSD NVMe + перенос Windows и данных', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 2900, node: 'board' },
        { id: 'port', name: 'Замена разъёма зарядки', stock: 'in_stock', time: '2 ч', warranty: '6 мес', price: 2800, node: 'port' },
      ],
    },
    {
      id: 'acer-nitro', cat: 'laptop', name: 'Acer Nitro / Aspire',
      jobs: [
        { id: 'cool', name: 'Чистка + замена кулера и термопасты', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 3200, node: 'cooling' },
        { id: 'scr', name: 'Замена экрана 15.6 / 17.3 IPS', stock: 'in_stock', time: '2 ч', warranty: '12 мес', price: 9400, node: 'screen' },
        { id: 'kbd', name: 'Замена клавиатуры с подсветкой', stock: 'in_stock', time: '1 день', warranty: '6 мес', price: 4500, node: 'board' },
        { id: 'board', name: 'Пайка разъёма питания / мультиконтроллера', stock: 'in_stock', time: '1-2 дня', warranty: '12 мес', price: 6400, node: 'board' },
      ],
    },

    /* Consoles (3) */
    {
      id: 'ps5', cat: 'console', name: 'PlayStation 5',
      jobs: [
        { id: 'port', name: 'Замена порта HDMI 2.1 + тест 4K 120 Гц', stock: 'in_stock', time: '2 ч', warranty: '12 мес', price: 5900, node: 'port' },
        { id: 'cool', name: 'Чистка + перенанесение жидкого металла APU', stock: 'in_stock', time: '2 ч', warranty: '6 мес', price: 4200, node: 'cooling' },
        { id: 'stick', name: 'Замена стиков DualSense на датчики Холла', stock: 'in_stock', time: '60 мин', warranty: '12 мес', price: 2600, node: 'board' },
        { id: 'board', name: 'Ремонт блока питания / нет изображения', stock: 'in_stock', time: '1-2 дня', warranty: '12 мес', price: 7900, node: 'board' },
      ],
    },
    {
      id: 'ps4-pro', cat: 'console', name: 'PlayStation 4 Pro',
      jobs: [
        { id: 'cool', name: 'Полная чистка + замена термопасты и прокладок', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 2900, node: 'cooling' },
        { id: 'port', name: 'Замена разъёма HDMI + фильтр', stock: 'in_stock', time: '2 ч', warranty: '12 мес', price: 4400, node: 'port' },
        { id: 'ssd', name: 'Установка SSD 1 ТБ + перенос системы', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 2200, node: 'board' },
        { id: 'stick', name: 'Ремонт дрифта стиков DualShock 4', stock: 'in_stock', time: '45 мин', warranty: '6 мес', price: 1800, node: 'board' },
      ],
    },
    {
      id: 'steam-deck', cat: 'console', name: 'Steam Deck OLED / LCD',
      jobs: [
        { id: 'port', name: 'Замена разъёма зарядки USB-C 45W', stock: 'in_stock', time: '2 ч', warranty: '6 мес', price: 4800, node: 'port' },
        { id: 'cool', name: 'Чистка кулера + Honeywell PTM7950', stock: 'in_stock', time: '90 мин', warranty: '6 мес', price: 2900, node: 'cooling' },
        { id: 'stick', name: 'Апгрейд стиков на магнитные датчики Холла', stock: 'in_stock', time: '60 мин', warranty: '12 мес', price: 3200, node: 'board' },
        { id: 'bat', name: 'Замена аккумулятора Steam Deck', stock: 'order', time: '1-2 дня', warranty: '12 мес', price: 6400, node: 'battery' },
      ],
    },
  ],

  defaultTickets: [
    {
      code: 'ПР-402',
      model: 'iPhone 15 Pro',
      jobs: ['Замена дисплея OLED оригинал (True Tone)', 'Замена аккумулятора + влагозащита'],
      total: 29810,
      master: 'Дмитрий В.',
      step: 4,
      updated: 'Сегодня, 16:40',
      log: [
        '11:10  Принят в сервис (экран разбит, АКБ 79%).',
        '11:42  Диагностика: Face ID и плата исправны, дана смета 29 810 ₽ (скидка -10% на 2-ю работу).',
        '13:05  Установлен дисплей, True Tone перенесён, новая проклейка влагозащиты.',
        '16:40  Тест ОТК: яркость, тач, камеры и заряд 20W в норме. Готовим к выдаче.',
      ],
    },
    {
      code: 'ПР-418',
      model: 'MacBook Air M2',
      jobs: ['Профилактика и замена термоинтерфейса'],
      total: 3500,
      master: 'Артём К.',
      step: 3,
      updated: 'Сегодня, 17:15',
      log: [
        '14:20  Принят на профилактику (нагрев под нагрузкой до 94 °C).',
        '15:00  Вскрытие и осмотр платы: следов влаги нет.',
        '17:15  В работе: замена термопасты, продувка радиатора и чистка корпуса.',
      ],
    },
    {
      code: 'ПР-425',
      model: 'PlayStation 5',
      jobs: ['Замена порта HDMI 2.1 + тест 4K 120 Гц'],
      total: 5900,
      master: 'Максим С.',
      step: 5,
      updated: 'Сегодня, 18:05',
      log: [
        '10:30  Принята (вырваны контакты порта HDMI).',
        '11:15  Проверка дорожек под микроскопом, все линии целы.',
        '14:50  Порт HDMI 2.1 перепаян, выполнена ультразвуковая промывка зоны пайки.',
        '17:20  Стресс-тест 4K / 120 Гц пройден без артефактов.',
        '18:05  Готов к выдаче на ул. Демёхина, 22 (до 20:00).',
      ],
    },
  ],

  standards: [
    {
      code: '01',
      title: 'Микроскоп и BGA-пайка',
      desc: 'Инфракрасная паяльная станция, лабораторный БП и микроскоп. Чиним контроллеры питания, HDMI и последствия влаги без замены платы целиком.',
    },
    {
      code: '02',
      title: 'True Tone, Face ID и калибровка',
      desc: 'Переносим серийные данные программатором при замене дисплея и батареи. Сохраняем заводскую цветопередачу и биометрию.',
    },
    {
      code: '03',
      title: 'Влагозащита и прижим',
      desc: 'Перед сборкой наносим новую заводскую проклейку по периметру корпуса и выдерживаем пресс, чтобы экран не отходил через месяц.',
    },
    {
      code: '04',
      title: 'Оплата после проверки ОТК',
      desc: 'Сначала вы тестируете устройство на стойке (сеть, звук, тач, камеры, заряд), потом оплачиваете и получаете гарантийный талон.',
    },
  ],
};
