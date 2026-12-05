# Промпты для миров «Слогомира»

Промпты написаны на английском — так генераторы картинок работают стабильнее.
Русские пояснения — для нас.

## Как пользоваться

1. Сначала сгенерируйте **preview** мира. Это задаст стиль и композицию.
2. Для остальных картинок используйте preview как style/reference image, если
   генератор это умеет. Если нет — один и тот же seed и master style.
3. Для каждой сцены генерируйте **два файла отдельно**: desktop и mobile.
   Не обрезайте desktop в mobile: на телефоне нужна другая композиция.
4. Для станций — квадрат 1024×1024, один центральный объект/сцена.
5. Никакого текста, букв, логотипов и UI. Весь текст в приложении — HTML.
6. После генерации: WebP, оптимизация, имена файлов как в `public/themes/README.md`.

## Master style (добавлять в начало каждого промпта)

```text
A children's educational app illustration in the same warm watercolor-and-gouache storybook style as the existing Slogomir forest theme: soft paper texture, gentle hand-painted edges, cozy magical atmosphere, muted warm cream base, rounded friendly shapes, clear silhouettes, uncluttered composition, soft diffused light. The mascot is a small round owl with warm brown feathers, big amber eyes, round glasses and a knitted scarf; keep this exact character design and add only the theme costume described below. For scene backgrounds, do not include the mascot or any characters; use the mascot only in station vignettes and previews. For ages 4–8: safe, kind, calm, no scary elements. No text, no letters, no words, no logos, no watermarks, no UI, no frames, no borders. High resolution, clean edges, suitable for a web app background.
```

## Negative prompt (для всех)

```text
text, letters, words, typography, logo, watermark, signature, UI, buttons, frames, borders, photorealistic, 3D render, harsh shadows, neon oversaturation, scary, horror, weapons, guns, blood, violence, creepy faces, crowds, clutter, distorted anatomy, extra limbs, low resolution, jpeg artifacts
```

Для отдельных миров добавляйте:

- Герои: `copyrighted superhero, Batman, Superman, Marvel, DC, guns, violence`.
- Космос: `scary alien, horror, black hole, dark void`.
- Королевство: `scary dragon, weapons, stereotypical princess only, text on banners`.

## Карта мира

Для карты нужен отдельный широкий фон: извилистая тропа, 2–3 узнаваемых
ориентира, спокойные зоны под карточки станций. Если отдельной карты нет,
приложение использует текущую карту леса. Для lite-бандла «Города героев»
картой служит сцена `forest.webp` — это допустимый временный вариант.

## Размеры

| Файл | Размер | Композиция |
| --- | --- | --- |
| `preview.webp` | 1280×720 (16:9) | широкий общий план мира |
| `map.webp` | 1600×1000 (16:10) или 16:9 | фон карты мира, извилистая тропа, спокойные зоны под станции |
| `picker.webp` | 1600×1000 (16:10) или 16:9 | необязательный фон выбора уроков; без него берутся сцены темы по уровню |
| `scenes/<scene>.webp` | 1600×1000 (16:10) | горизонт в нижней трети, спокойный центр/верх под UI |
| `scenes/<scene>-mobile.webp` | 800×1200 (2:3) | главное — в нижних двух третях, спокойный верх, края без важных деталей |
| `stations/<id>.webp` | 1024×1024 | центральный объект/сцена, фон мягкий, читается в 96 px |

---

# 1. Город героев (`heroes`)

Палитра: тёплый закат, бирюза, коралловый, золотые окна. Без оружия,
злодеев и узнаваемых франшиз. Герой — ребёнок или Умка в плаще.

## Preview

```text
[MASTER STYLE]
Wide establishing shot of a friendly superhero city at golden hour: rounded rooftops, a cozy rooftop garden, a small art-deco headquarters on a hill, warm lit windows, soft teal and coral palette, the small owl mascot wearing a tiny superhero cape standing on a rooftop, inviting and safe, no people, no text. Cinematic 16:9 composition, calm sky in the upper third for a title overlay.
```

## Сцены

### meadow — «Солнечная крыша»

```text
[MASTER STYLE]
A cozy rooftop garden above a friendly superhero city at golden hour: raised flower beds, a small safe playground, string lights, potted plants, a distant rounded skyline, warm peach and teal palette, calm open sky in the upper third. Desktop: wide 16:10, horizon low, empty center for UI. Mobile: vertical 2:3, main garden in the lower half, calm sky above. No people, no text.
```

### forest — «Городской парк»

```text
[MASTER STYLE]
A friendly city park with one big old tree and a tiny treehouse library, a winding path, wooden benches, hanging lanterns, soft green and teal, warm sunset light through leaves, calm open sky in the upper third. Desktop: wide 16:10. Mobile: vertical 2:3, treehouse in the lower half, calm canopy above. No people, no text.
```

### town — «Площадь героев»

```text
[MASTER STYLE]
A cozy superhero city square with low rounded buildings, a small clock tower, colorful awnings, warm lit windows, clean streets, a few planters, soft teal and coral, late afternoon light. Desktop: wide 16:10, square in the lower third. Mobile: vertical 2:3, clock tower and awnings in the lower half, calm sky above. No cars, no people, no text.
```

### castle — «Штаб героев»

```text
[MASTER STYLE]
A friendly superhero headquarters on a hill: an art-deco tower with a big round window, a soft flag, a rooftop landing pad, warm windows, coral and teal, sunset sky. Desktop: wide 16:10, tower slightly right of center, calm sky left. Mobile: vertical 2:3, tower in the lower two thirds. No people, no text, no logos.
```

### parent — «Тихий кабинет»

```text
[MASTER STYLE]
A quiet parent study with a wooden desk, a cup of tea, stacked books, a small superhero cape hanging on a hook, a warm lamp, soft cream and teal, a window with a gentle city skyline. Calm, no people, no text. Desktop: wide 16:10. Mobile: vertical 2:3, desk in the lower half.
```

## Станции

### warmup

```text
[MASTER STYLE]
Square vignette: the small owl mascot wearing a tiny superhero cape, stretching on a rooftop at sunrise, a soft yoga mat, warm golden light, gentle city skyline behind, centered subject, soft cream background. No text.
```

### level_0 — слух

```text
[MASTER STYLE]
Square vignette: the owl wearing big friendly headphones, listening to the city, a small retro radio, floating soft musical notes, teal and coral, centered, cozy. No text.
```

### level_1 — буквы и звуки

```text
[MASTER STYLE]
Square vignette: a friendly hero utility belt with colorful geometric badges, a magnifying glass and a small compass, no letters or symbols that look like text, soft cream and teal background, centered. No text.
```

### level_2 — слоги

```text
[MASTER STYLE]
Square vignette: two friendly small hero sidekicks passing a glowing energy orb between them, teamwork, warm coral and teal, soft city roof background, centered. No text.
```

### level_3 — слова

```text
[MASTER STYLE]
Square vignette: the owl reading a comic book in a cozy headquarters, a warm lamp, a soft blanket, blank speech bubbles with no text, centered. No text.
```

### level_4 — фразы

```text
[MASTER STYLE]
Square vignette: a mission planning table with a blank city map, small toy buildings, a compass and colored markers, warm lamp light, centered. No text, no letters on the map.
```

### level_5 — истории

```text
[MASTER STYLE]
Square vignette: the owl storyteller on a rooftop at night, reading to tiny glowing fireflies, soft city lights below, cozy and magical, centered. No text.
```

---

# 2. Космос (`space`)

Палитра: тёмно-синий, фиолетовый, тёплое золото звёзд, бирюзовая планета,
кремовые акценты. Не мрачно, не страшно.

## Preview

```text
[MASTER STYLE]
Wide establishing shot of a cozy friendly space station orbiting a soft ringed planet: warm round windows, plants, a small rocket, stars and pastel nebula, the owl mascot in a soft round astronaut helmet, inviting and calm, no people, no text. Cinematic 16:9, calm sky in the upper third.
```

## Сцены

### meadow — «Солнечная планета»

```text
[MASTER STYLE]
A sunny meadow on a small friendly planet: soft pink and mint grass, floating rocks, a distant ringed planet, stars visible in a pastel daytime sky, gentle hills, calm open sky in the upper third. Desktop: wide 16:10. Mobile: vertical 2:3, meadow in the lower half. No people, no text.
```

### forest — «Кристальный сад»

```text
[MASTER STYLE]
A crystal space garden inside a soft dome: bioluminescent trees, friendly fireflies, floating books, a winding path, warm teal and violet, cozy light, calm upper third. Desktop: wide 16:10. Mobile: vertical 2:3, trees in the lower two thirds. No people, no text.
```

### town — «Космический рынок»

```text
[MASTER STYLE]
A cozy space station market with round windows, warm lights, small rounded ships, plants in pots, soft blankets and lanterns, teal and gold, calm and friendly. Desktop: wide 16:10. Mobile: vertical 2:3, market stalls in the lower half. No people, no text.
```

### castle — «Обсерватория»

```text
[MASTER STYLE]
An observatory tower on a ringed planet: a big friendly telescope, star maps without text, warm gold and navy, a round window with stars, soft nebula outside. Desktop: wide 16:10, tower slightly right. Mobile: vertical 2:3, telescope in the lower two thirds. No people, no text.
```

### parent — «Каюта»

```text
[MASTER STYLE]
A quiet spacecraft cabin with a wooden desk, a cup of tea, books, a warm lamp, a round window with stars and a ringed planet, soft cream and navy, no people, no text. Desktop: wide 16:10. Mobile: vertical 2:3, desk in the lower half.
```

## Станции

### warmup

```text
[MASTER STYLE]
Square vignette: the owl astronaut in a soft round helmet, stretching in zero gravity, cozy stars and a small planet, centered, warm and calm. No text.
```

### level_0 — слух

```text
[MASTER STYLE]
Square vignette: the owl in a space helmet with headphones, listening to radio signals, soft waves and planets, centered, teal and gold. No text.
```

### level_1 — буквы и звуки

```text
[MASTER STYLE]
Square vignette: a constellation of glowing geometric shapes around a small telescope, a star chart with no text, deep navy and warm gold, centered. No letters, no text.
```

### level_2 — слоги

```text
[MASTER STYLE]
Square vignette: two small rounded rockets connecting with a glowing energy beam, teamwork, stars and a soft planet, centered. No text.
```

### level_3 — слова

```text
[MASTER STYLE]
Square vignette: the owl reading a floating book in a space library, planets outside a round window, warm lamp light, centered. No text.
```

### level_4 — фразы

```text
[MASTER STYLE]
Square vignette: a mission control table with a holographic blank map, soft buttons and lights, a tiny model rocket, no text, centered. No letters.
```

### level_5 — истории

```text
[MASTER STYLE]
Square vignette: the owl storyteller surrounded by cute tiny star creatures and fireflies, a cozy spaceship interior, warm and magical, centered. No text, no scary aliens.
```

---

# 3. Сказочное королевство (`kingdom`)

Палитра: бирюза, тёплое золото, мягкий розовый, крем. Не только «для девочек»:
замок, сад, феи, дракончик — интересно любому ребёнку.

## Preview

```text
[MASTER STYLE]
Wide establishing shot of a friendly fairy-tale kingdom: a soft castle with round towers, a flower garden, lanterns, a winding path, the owl mascot wearing a tiny flower crown, golden-hour light, teal and warm gold palette, inviting, no people, no text. Cinematic 16:9, calm sky in the upper third.
```

## Сцены

### meadow — «Цветочный луг»

```text
[MASTER STYLE]
A flower meadow with soft hills, butterflies, a distant fairy-tale castle, golden afternoon light, calm sky in the upper third, teal and warm gold. Desktop: wide 16:10. Mobile: vertical 2:3, flowers in the lower half. No people, no text.
```

### forest — «Сад-библиотека»

```text
[MASTER STYLE]
An enchanted garden library with tall trees, hanging lanterns, books resting on branches, flowers and soft moss, warm teal and gold, calm canopy above. Desktop: wide 16:10. Mobile: vertical 2:3, books and lanterns in the lower two thirds. No people, no text.
```

### town — «Сказочная улица»

```text
[MASTER STYLE]
A cozy fairy-tale village street with rounded roofs, a bakery, flower stalls, warm lit windows, lanterns, soft teal and rose, calm sky above. Desktop: wide 16:10. Mobile: vertical 2:3, shopfronts in the lower half. No people, no text.
```

### castle — «Замок чтения»

```text
[MASTER STYLE]
A friendly castle library with round towers, stained glass, banners with no text or crests, warm light, books and soft chairs, teal and gold. Desktop: wide 16:10, castle slightly right. Mobile: vertical 2:3, towers in the lower two thirds. No people, no text.
```

### parent — «Королевский кабинет»

```text
[MASTER STYLE]
A quiet royal study with a wooden desk, a cup of tea, books, a soft chair, a window with a garden and distant castle, warm cream and teal, no people, no text. Desktop: wide 16:10. Mobile: vertical 2:3, desk in the lower half.
```

## Станции

### warmup

```text
[MASTER STYLE]
Square vignette: the owl wearing a tiny flower crown, stretching in a garden, butterflies, soft morning light, centered. No text.
```

### level_0 — слух

```text
[MASTER STYLE]
Square vignette: the owl listening to a magical shell, soft musical notes, flowers and lanterns, centered, warm and calm. No text.
```

### level_1 — буквы и звуки

```text
[MASTER STYLE]
Square vignette: colorful glowing geometric gems and abstract fairy runes around a magnifying glass, no letters, no text, soft cream and teal, centered.
```

### level_2 — слоги

```text
[MASTER STYLE]
Square vignette: two friendly fairies or small owls joining ribbons of light, teamwork, flowers and soft sparkles, centered. No text.
```

### level_3 — слова

```text
[MASTER STYLE]
Square vignette: the owl reading a storybook under a big tree, butterflies and soft lanterns, warm light, centered. No text.
```

### level_4 — фразы

```text
[MASTER STYLE]
Square vignette: a map table with a blank fairy-tale map, small castle models, lanterns and a compass, no text, centered.
```

### level_5 — истории

```text
[MASTER STYLE]
Square vignette: the owl storyteller with a tiny friendly dragon and fireflies in a cozy garden, warm and magical, centered. No text, no scary dragon.
```

---

# Лес (`forest`)

Лес уже готов. Если захотите перегенерировать — используйте те же сцены:
`meadow` — солнечный луг, `forest` — лесная библиотека, `town` — городок слов,
`castle` — замок чтения, `parent` — тихий кабинет. Стиль и Умка те же.

---

# Чек-лист приёмки

- [ ] Нет текста, букв, логотипов и водяных знаков.
- [ ] Умка узнаваем: круглый, очки, шарф, тёплые коричневые перья.
- [ ] Нет оружия, злодеев, страшных существ и мрачных сцен.
- [ ] Desktop: спокойный центр/верх под UI, горизонт низко.
- [ ] Mobile: главное в нижних двух третях, края без важных деталей.
- [ ] Станция читается в 96 px, объект по центру.
- [ ] Файлы названы по схеме и лежат в `public/themes/<id>/`.
- [ ] `theme.json` и `index.json` обновлены.
- [ ] `npm run lint`, `npm test`, `npm run build`.
- [ ] Мир выбран в приложении, проверены фон, станции, мобильный вид и офлайн.
