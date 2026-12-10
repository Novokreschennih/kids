# Word cards 9–16 — приёмка

Дата проверки: 10.12.2026.

## Итог

Принято **16 из 16** карточек. Все 8 калибровочных карточек входят в партию:
`dad`, `bow`, `peony`, `banana`, `fog`, `python`, `willow`, `sofa`.

Третья партия догружена и принята: `water` (вода), `mint` (мята),
`pit` (яма), `uncle` (дядя). В `manifest.csv` все четыре строки переведены
в `ready`; для визуальной сверки добавлен `contact-sheet.jpg`.

## Принятые файлы

| Ключ | Слово | Урок | Файл | Интеграция |
| --- | --- | --- | --- | --- |
| `dad` | папа | 9 | `word_card_dad.jpg` | `src/assets/images/word_card_dad.jpg` |
| `peony` | пион | 11 | `word_card_peony.jpg` | `src/assets/images/word_card_peony.jpg` |
| `banana` | банан | 11 | `word_card_banana.jpg` | `src/assets/images/word_card_banana.jpg` |
| `note` | нота | 12 | `word_card_note.jpg` | `src/assets/images/word_card_note.jpg` |
| `bow` | бант | 12 | `word_card_bow.jpg` | `src/assets/images/word_card_bow.jpg` |
| `fog` | туман | 12 | `word_card_fog.jpg` | `src/assets/images/word_card_fog.jpg` |
| `python` | питон | 12 | `word_card_python.jpg` | `src/assets/images/word_card_python.jpg` |
| `willow` | ива | 13 | `word_card_willow.jpg` | `src/assets/images/word_card_willow.jpg` |
| `cotton` | вата | 13 | `word_card_cotton.jpg` | `src/assets/images/word_card_cotton.jpg` |
| `screw` | винт | 13 | `word_card_screw.jpg` | `src/assets/images/word_card_screw.jpg` |
| `smoke` | дым | 14 | `word_card_smoke.jpg` | `src/assets/images/word_card_smoke.jpg` |
| `sofa` | диван | 14 | `word_card_sofa.jpg` | `src/assets/images/word_card_sofa.jpg` |
| `water` | вода | 14 | `word_card_water.jpg` | `src/assets/images/word_card_water.jpg` |
| `mint` | мята | 16 | `word_card_mint.jpg` | `src/assets/images/word_card_mint.jpg` |
| `pit` | яма | 16 | `word_card_pit.jpg` | `src/assets/images/word_card_pit.jpg` |
| `uncle` | дядя | 16 | `word_card_uncle.jpg` | `src/assets/images/word_card_uncle.jpg` |

## Проверка

- Мастера: PNG 1600×1200, sRGB, без альфа-канала.
- Поставка: JPG 800×600, sRGB, качество 94; масса 34–72 КБ.
- Мастер и поставка совпадают по композиции: RMSE после ресайза 389–502
  (меньше 0.8 % диапазона), то есть это одна и та же сцена без кропа.
- Дубликатов и битых файлов нет; `tesseract` не нашёл текста, визуально
  водяных знаков и подписей тоже нет.
- Сюжеты соответствуют ключам и описаниям манифеста; стиль тёплой
  акварельной книжки совпадает с уже принятыми карточками.
- Фоны светлые, предметы целиком в кадре, есть поля для карточек.

## Что изменено в коде

- 16 ключей добавлены в `IllustrationKey` (`src/engine/curriculum.ts`).
- Все поставки скопированы в `src/assets/images/word_card_<key>.jpg`.
- Пути добавлены в `IMAGE_MAP` (`src/components/StoryIllustration.tsx`).
- Русские подписи добавлены в `LABELS_RU` (`Level3Words`, `WarmupLesson`).

Карточки пока не используются в уроках: играбельны только уроки 1–8, а
контент уроков 9–16 будет собираться после приёмки пилота. Ключи и файлы
подготовлены заранее.

## Статус полной партии

Партия 9–16 собрана полностью: 16 из 16 карточек приняты и интегрированы.
`contact-sheet.jpg` — только материал для визуальной сверки, в приложение
не входит. Осталось проверить уроки 14 и 16 на реальном контенте, когда они
станут играбельными.
