# Лендинг Слогомира

Статический сайт для `https://slogomir.ru`. Приложение живёт отдельно на
`https://app.slogomir.ru`.

## Деплой

```bash
cd landing
npx netlify deploy --dir . --site 2267e2f0-c1fc-42af-8579-9b3817f77282 --prod --no-build
```

Netlify project: `slogomir-landing`
(`2267e2f0-c1fc-42af-8579-9b3817f77282`).

## Домены и DNS

Netlify DNS zone `slogomir.ru`:

- `slogomir.ru` → `slogomir-landing.netlify.app`
- `www.slogomir.ru` → `slogomir-landing.netlify.app`
- `app.slogomir.ru` → `slogomir-kids.netlify.app`

Nameservers для регистратора:

```text
dns1.p03.nsone.net
dns2.p03.nsone.net
dns3.p03.nsone.net
dns4.p03.nsone.net
```

Для `slogomir.online` (редирект на `slogomir.ru`):

```text
dns1.p08.nsone.net
dns2.p08.nsone.net
dns3.p08.nsone.net
dns4.p08.nsone.net
```

После смены NS у регистратора Netlify выпускает SSL автоматически.
Домены уже делегированы: `https://slogomir.ru/` и `https://app.slogomir.ru/`
работают, остальные адреса редиректят на лендинг.

## Что менять

- Цены и тексты: `index.html`.
- Стили: `styles.css`.
- Аналитика: `script.js`, константа `METRIKA_ID` (пусто = аналитика выключена).
- Скриншоты: `assets/screens/*.webp`. Сняты с production-приложения; при
  изменении UI их нужно переснять. Размеры: `map-mobile.webp` и
  `lesson-mobile.webp` — 780×1688 (390×844 в 2x), `parent-desktop.webp` —
  1280×900. Для мобильной карты футер скрывается перед снимком.
- OG-картинка: `assets/og-cover.jpg`.
- Юридические тексты: `legal.html` — заполнены реквизиты продавца
  (Новокрещенных Ярослав Леонидович, самозанятый, ИНН 031201724702) и контакт
  `support@slogomir.ru`. Почта — Zoho Mail Free; MX/SPF/DKIM настроены в
  Netlify DNS.
- `robots.txt` и `sitemap.xml` указывают на `https://slogomir.ru`.

## Проверка

```bash
python3 -m http.server 4174 --bind 127.0.0.1
# открыть http://127.0.0.1:4174/
```

После деплоя проверить:

- `https://slogomir.ru/` — 200;
- `https://slogomir.ru/legal.html` — 200;
- `https://app.slogomir.ru/` — приложение;
- `https://app.slogomir.ru/partners` — партнёрская страница;
- `https://slogomir.ru/partners` — 302 на `https://app.slogomir.ru/partners`;
- `https://slogomir.online/` — 301 на `https://slogomir.ru/`;
- `https://www.slogomir.ru/` — 301 на `https://slogomir.ru/`.
