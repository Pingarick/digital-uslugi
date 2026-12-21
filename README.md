# digital:uslugi

Сайт-визитка частного специалиста: сайты под ключ, Telegram-боты (`aiogram`), помощники с базой знаний (RAG), автоматизация рутины и таблиц (Excel / Google).

Работает полностью статически: HTML + CSS + ES2020+, без сборки, фреймворков и внешних сетевых запросов.

## Структура

```text
site-data.js     единый файл данных: контакты, услуги, цены, примеры работ, шаги, FAQ
index.html       семантическая разметка и модальная галерея
styles.css       сетка-миллиметровка, бумажная фактура, локальные Manrope + IBM Plex Sans
app.js           рендер из site-data.js, калькулятор, фильтры, галерея (←/→/Esc), заявка
assets/fonts/    локальные woff2-шрифты Manrope и IBM Plex Sans (OFL)
assets/works/    оптимизированные превью работ
_headers         заголовки безопасности и кэширования для Cloudflare Pages
```

## Как легко дополнять и обновлять визитку

Весь контент лежит в одном файле **`site-data.js`** — верстку трогать не нужно:

- **Вставить реальные контакты:** в блоке `contacts` заполните `avitoUrl`, `telegramUrl`, `phoneDisplay` и `phoneHref` (например, `'tel:+79591234567'`).
- **Добавить или поменять услугу / цену:** отредактируйте массив `services`. Изменение сразу появится в калькуляторе, таблице цен и выпадающем списке заявки.
- **Добавить новый пример работы:**
  1. Положите оптимизированный `.jpg` в `assets/works/`.
  2. Скопируйте один объект в массиве `works` в `site-data.js` и укажите `img`, `title`, `category` (`sites` / `tables` / `1c` / `decks`), `kind` (`browser` или `doc`), `summary` и `detail`.
  3. Карточка сразу появится в сетке, фильтрах и галерее-просмотрщике.
- **Обновить живой сайт:** `git add . && git commit -m "Update works" && git push` — GitHub Pages и Cloudflare Pages пересоберут страницу сами.

## Локальный запуск

Откройте `index.html` двойным кликом в браузере или запустите `python -m http.server 8000`.

## Хостинг на Cloudflare Pages (бесплатно)

1. Откройте [dash.cloudflare.com](https://dash.cloudflare.com/) и войдите в аккаунт.
2. Перейдите в `Workers & Pages` -> `Create` -> `Pages` -> `Connect to Git`.
3. Выберите репозиторий `Pingarick/digital-uslugi`.
4. Настройки сборки оставьте пустыми (Framework preset: `None`, Build command: пусто, Output directory: `/`).
5. Нажмите `Save and Deploy`. Через 30 секунд сайт получит бесплатный адрес `*.pages.dev` с HTTPS.
