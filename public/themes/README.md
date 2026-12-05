# Миры «Слогомира»

Тема — это папка с манифестом и картинками. React-код при добавлении нового мира
менять не нужно: достаточно добавить папку и строку в `index.json`.

## Структура

```text
public/themes/
  index.json                 ← список миров для экрана выбора
  forest/
    theme.json               ← манифест текущего мира
    preview.webp             ← карточка в выборе мира (необязательно)
    picker.webp              ← фон выбора уроков (необязательно)
    scenes/
      meadow.webp
      meadow-mobile.webp
      forest.webp
      forest-mobile.webp
      town.webp
      town-mobile.webp
      castle.webp
      castle-mobile.webp
      parent.webp
      parent-mobile.webp
    stations/
      warmup.webp
      level_0.webp
      ...
```

## index.json

```json
{
  "defaultTheme": "forest",
  "themes": [
    {
      "id": "heroes",
      "label": "Город героев",
      "tagline": "Крыши, плащи и большие буквы",
      "preview": "/themes/heroes/preview.webp",
      "manifest": "/themes/heroes/theme.json"
    }
  ]
}
```

`forest` всегда добавляется загрузчиком, даже если его нет в списке.

## theme.json

Обязательные поля:

- `id` — совпадает с id в `index.json`;
- `label` — название мира;
- `scenes` — пять сцен: `meadow`, `forest`, `town`, `castle`, `parent`;
  у каждой `desktop` и, желательно, `mobile`.

Необязательные:

- `tagline` — подпись на карточке;
- `preview` — картинка для выбора мира;
- `map` — необязательный широкий фон карты мира (`desktop`, `mobile`);
  если не задан, используется текущая карта леса;
- `picker` — необязательный фон экрана выбора уроков (`desktop`, `mobile`);
  если не задан, берётся сцена этой темы, подобранная под уровень
  (`forest`, `town`, `meadow`, `castle`);
- `palette` — `accent`, `accentSoft`, `surface`, `ink` (CSS-переменные
  `--theme-accent`, `--theme-accent-soft`, `--theme-surface`, `--theme-ink`);
- `stations` — переопределения картинок станций (`warmup`, `level_0`…`level_5`);
- `lessons` — переопределения картинок уроков (`l0_1`…`l5_3`).

Если сцена, станция или урок не заданы, используется текущая картинка леса.
Так неполная тема не ломает приложение.

Пример станции:

```json
"map": { "desktop": "/themes/heroes/map.webp" },
"picker": { "desktop": "/themes/heroes/picker.webp" },
"stations": {
  "warmup": { "src": "/themes/heroes/stations/warmup.webp", "scaleClass": "scale-[1.1]" },
  "level_0": "/themes/heroes/stations/level_0.webp"
}
```

Можно указывать строку или объект с `src`, `scaleClass`, `posClass`.
Относительные пути считаются от папки темы.

## Картинки

- Формат: WebP (можно AVIF позже), фон — JPG/WebP без прозрачности.
- Размеры: desktop 1600×1000, mobile 800×1200, preview 640×360.
- Вес: стараться ≤ 250–300 КБ на фон, ≤ 150 КБ на станцию.
- Стиль: тёплая детская иллюстрация, без мелких деталей и пугающих элементов.
- Не менять Умку без отдельного решения: маскот остаётся узнаваемым.

## Поведение

- Загружается только выбранный мир; остальные превью — лениво.
- `/themes/` кешируется service worker’ом после первого открытия.
- Если тема не загрузилась или манифест битый — показывается лес.
- Офлайн-переключение на незакешированный мир невозможно: остаётся текущий.

## Добавление мира

1. Создать `public/themes/<id>/`.
2. Положить `theme.json` и картинки.
3. Добавить запись в `public/themes/index.json`.
4. Проверить `npm run lint`, `npm test`, `npm run build`.
5. Открыть приложение, выбрать мир, проверить мобильный вид и офлайн.
