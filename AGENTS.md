# AGENTS.md — «Читаем с 0» / Слогомир

Ты работаешь с детским приложением **«Слогомир»** (`slogomir-kids`): обучение
чтению с нуля, уровни 0–5, родительский кабинет, локальный прогресс, AI-истории,
AI-разбор для родителя, TTS и PRO-лицензии.

Этот файл — вводная для coding-агента. Сначала прочитай его целиком, потом
смотри код. Главное правило: **не ломать детский локальный режим и текущие
бесплатные функции**. Платежи, аккаунты и серверные лицензии добавляются
поэтапно.

## 0. Текущая задача владельца (02.12.2026)

Партнёрская программа — **только один уровень 40%**. Второй уровень
отключён: `0%` в Monecle, коде, текстах и документации.

Чек-лист:

- [x] Monecle `EditGood` для `101729` (PRO) и `101730` (Семья):
      первый уровень `40/40`, второй `0/0`, `min_partner_sales=0`.
- [x] Проверить `GetGoods`: у обоих продуктов 40/40 и 0/0.
- [x] `landing_url` = `https://slogomir.ru/`.
- [x] Убрать из `PartnerProgramView.tsx` второй уровень и все связанные суммы.
- [x] Убрать из `ParentProView.tsx` второй уровень.
- [x] Обновить `backend/README.md`: один уровень 40%, второй 0%,
      `landing_url` ведёт на `https://slogomir.ru/`.
- [x] Ссылка регистрации партнёра:
      `https://monecle.com/cabinet/register/?ph=xB2eWRXaSicNQM5G`.
- [x] Проверить поиском `src` и `backend` — запрещённых формулировок нет.
- [x] `npm run lint && npm test && npm run build`; открыть `/partners` и
      родительский PRO-раздел.
- [ ] Тестовый продукт `101731` не добавлять в партнёрку; после E2E убрать.

## 1. Что уже есть

- Frontend: React 19 + Vite 8 + Tailwind 4, `src/`.
- Локальный dev-сервер: `server.ts` (Express + Vite), он же дублирует AI/TTS
  endpoints для разработки.
- Прод:
  - лендинг `https://slogomir.ru` — Netlify `slogomir-landing`, папка `landing/`;
  - приложение `https://app.slogomir.ru` — Netlify `slogomir-kids`;
  - старый `https://slogomir-kids.netlify.app` остаётся алиасом приложения.
  - git `Novokreschennih/kids`, ветка `main`.
- DNS: делегировано на Netlify DNS. `slogomir.ru` и `app.slogomir.ru`
  работают по HTTPS; `www.slogomir.ru`, `slogomir.online` и
  `www.slogomir.online` редиректят на `https://slogomir.ru/`.
- Лендинг: `landing/` — статический сайт, без сборки. Деплой:
  `cd landing && npx netlify deploy --dir . --site 2267e2f0-c1fc-42af-8579-9b3817f77282 --prod --no-build`.
- Визуальный слой приложения: `StorybookBackdrop` (сцены meadow / forest / town /
  castle / parent), `TutorHint` с крылом Умки. Настройки `quietAnimations` и
  `showHints` хранятся в `LearnerSettings`, переключаются в кабинете родителя
  («Время и приватность»). Подсказка сейчас встроена в `Level2Syllables`.
- Миры/темы: каркас в `src/theme/` (`ThemeContext`, `loader`, `ThemePicker`),
  манифесты в `public/themes/`. `index.json` — список миров, `forest/theme.json`
  — текущий лес, `public/themes/README.md` — как добавить новый мир. Выбор
  хранится в `LearnerSettings.themeId` (пусто = лес). Сцены, фон карты, фон
  выбора уроков и станции берутся из темы, при отсутствии — фолбэк на лес.
  Выбор мира открывается вручную (кнопка на карте и в кабинете родителя);
  первый запуск имя не спрашивает и окно выбора само не показывает.
  `/themes/` кешируется service worker’ом; битый манифест не ломает приложение.
- Аудиополитика уроков: при входе звучит только короткое вступление
  (`useLessonIntro`), без целевой буквы/слога/слова. Целевой звук, слог или
  слово — только по кнопке «Слушать». Настройка `autoPlayLessonIntro` (по
  умолчанию `true`) отключает автоматическое вступление. В «Разминке дня» и
  шагах Букваря текст задания и целевые единицы **не** запускаются сами:
  инструкция и звук играют только по явному нажатию.
- Музыка и звуки интерфейса: `src/utils/audioDirector.ts` — отдельная шина
  фоновой музыки. Оригинальные лупы: карта — весёлая детская тема
  `public/audio/music/map-ambient.mp3` (32 с, 120 BPM, C-dur, скрипт
  `scripts/generate-map-music.ts`), альбом — спокойный эмбиент
  `public/audio/music/album-ambient.mp3` (46 с, скрипт
  `deliverables/album-ambient/synthesize-album-ambient.mjs`, см. README там же).
  Музыка звучит только на карте и в альбоме, по умолчанию **выключена**.
  В уроках, Букваре, разминке и кабинете родителя музыки нет. Музыка плавно
  приглушается при речи/TTS, ставится на паузу при скрытой вкладке и
  запускается только после
  жеста пользователя. Настройки `uiSoundsEnabled`, `musicEnabled` и
  `musicVolume` (0–1) хранятся в `LearnerSettings`; старые сохранения
  нормализуются безопасно. Короткие сигналы интерфейса (`playUiChime`) не
  зависят от настройки озвучки уроков `soundEnabled`.
- Базовые звуки букв и слогов (`public/audio/speech/ph_*.wav`,
  `syl_*.wav`) генерируются `scripts/generate-local-speech.ts --provider
  polza` тем же голосом **Aoede** (Gemini), что и остальные клипы. Мужской
  голос старой озвучки не используется; при перегенерации скрипт сам
  подставляет Aoede для Gemini и не отправляет неподдерживаемый `speed`.
- Короткие объяснения понятий («звук», «буква», «слог», «слово»,
  «предложение», «чтение») лежат в `src/engine/concepts.ts`, показываются
  ребёнку компонентом `ConceptHint` на уровнях 1–5 и по шагам Букваря, а
  также собраны в мини-словарь родительского кабинета. Каждая фраза имеет
  клип `concept_*.mp3` в `public/audio/speech/clips` и озвучивается только
  по кнопке.
- Level 1 — пилот буквенных юнитов: 5 гласных (А, О, У, Ы, И), для каждой
  3 шага (знакомство → домино → сыщик) по 3 попытки. Прогресс —
  `LearnerState.letterPilot`, компонент `Level1LetterPilot`, данные
  `src/engine/letterPilot.ts`. Пилот завершается после 5 гласных и не помечает
  весь уровень 1 пройденным; согласные — следующий этап.
- Букварь — новый линейный путь обучения: 40 уроков, 7 этапов, 33 буквы в
  методическом порядке (`src/engine/primerCourse.ts`). Тексты, слоги, слова,
  задания и иллюстрации оригинальные; из букваря взяты только метод и порядок
  букв. Играбельны все 40 уроков: 1–2 — по 4 шага, 3–40 — по 7 шагов
  (`sound → letter → syllables → reading → words → meaning → review`).
  После завершения урока основная кнопка ведёт в игру-поляну с тем же номером;
  после победы на поляне — к следующему уроку Букваря. Прогресс —
  `LearnerState.primerCourse` (`courseVersion`,
  `currentLessonNumber`, `completedLessonNumbers`, `currentStepIndex`), старые
  состояния бэкфиллятся в `normalizeLearnerStateForToday`. Уроки открываются
  строго по порядку: следующий — только после завершения предыдущего,
  пройденные остаются для повтора. Шаг сохраняется через `updatePrimerStep`.
  Шаг «Буква и звук» считается завершённым, только когда ребёнок и обвёл
  букву, и нашёл её среди похожих (на подготовительном уроке 1 — только
  узнавание). Все инструкции пилота озвучены локальными клипами Aoede.
- «Приключение: Тропа Умки» — 2D-платформер во вкладке «Приключение»
  (`src/components/AdventureView.tsx`, `src/components/adventure/AdventureRunnerView.tsx`,
  движок `src/engine/adventure.ts`, `adventureSim.ts`, `adventureBot.ts`,
  рендер `src/adventure/renderAdventure.ts`). 40 полян = уроки Букваря 1–40:
  лисёнок Тиша бежит по лесу, перепрыгивает ручьи и пеньки, собирает жёлуди, а
  Умка озвучивает «ворота знаний» (выбор по картинке/тексту или мост-слияние
  букв). Тексты заданий синхронизированы с Букварём; озвучка — через
  `speakRussian`/локальные клипы, как в Букваре. Ошибка не блокирует: мягкая
  подсказка, звук и повтор. Прогресс —
  `LearnerState.adventure` (`completedLevelNumbers`, `starsByLevel`,
  `acornsByLevel`, `currentLevelNumber`), звёзды 1–3 (прохождение, оба жёлудя,
  без ошибок), +15 XP за первую победу на поляне (`completeAdventureLevel`,
  идемпотентно). Управление: ← → / A D, прыжок Пробел/↑/W, пауза Esc/P;
  на сенсорных экранах — кнопки и тапы по карточкам/буквам. `?autostart=adventure`
  и `?adventureLevel=N` открывают вкладку/поляну напрямую. Детерминированный
  движок и бот прохождения всех 40 полян — в `src/engine/adventure.test.ts`.
  Сводка для родителя — в «Освоении и советах» (`parent-adventure-section`).
- Аудио пилота: на входе может автоматически звучать только короткое
  приветствие или переход «Теперь буква …» из локальных клипов `pilot_*.mp3`.
  Задание содержит целевой звук/слово и запускается только кнопкой «Задание».
  Последовательность клипов играет `playLocalSpeechSequence`, без TTS.
  Уровень 1 использует 15 заданий + 5 переходов. Клипы генерируются
  тем же конвейером, что и остальная библиотека: Gemini Aoede, 24 кГц, 64k,
  `loudnorm −18 LUFS`. Команда:
  `npx tsx scripts/generate-static-clips.ts --provider polza --model google/gemini-3.8-flash-tts --only pilot_ --force`.
- Обводка буквы: `evaluateStrokeTraceFromStrokes` в `src/engine/mastery.ts`
  требует не меньше 50% длины пути, 78% общего покрытия и 65% покрытия
  **каждой отдельной линии**. Штрихи не соединяются между собой, поэтому одна
  проведённая линия или частичная обводка не засчитываются. `LetterTraceCanvas`
  показывает прогресс и подсказку «нужны все линии».
- Имя ребёнка: необязательное поле только в родительском кабинете. Хранится
  локально в `LearnerState.childName`, по умолчанию «Малыш». В озвучку,
  AI-запросы и дочерние экраны не передаётся; первый запуск имя не спрашивает.
- Вступления уровней: `buildLessonIntroText(levelId)` в
  `src/engine/lessons.ts` — фиксированный тёплый текст без имени. Не произносит
  целевую букву/слог/слово. Приветствие и вступления — локальные клипы
  (`CHILD_GREETING_TEMPLATE`, `CHILD_LEVEL_INTRO_TEMPLATES`), без TTS имени.
- PWA: `public/manifest.webmanifest`, `public/sw.js`, иконки в `public/icons/`.
  Установка на домашний экран, офлайн-оболочка и локальные звуки; AI/TTS и
  аккаунт требуют интернет. Service worker регистрируется только в production.
  Глобальный `InstallPrompt` слушает `beforeinstallprompt` и показывает док
  установки на всех экранах; на iOS — инструкция «Поделиться → На экран Домой».
- Netlify Functions:
  - `netlify/functions/ai-story.ts` — AI-история;
  - `netlify/functions/parent-insights.ts` — AI-разбор прогресса;
  - `netlify/functions/tts.ts` — озвучка;
  - `netlify/functions/pro-waitlist.ts` — legacy-предзапись PRO в Netlify Blobs.
- Общий серверный Polza-клиент: `netlify/lib/polza.ts`.
- Проверка доступа к AI/TTS: `netlify/lib/access.ts` — требует вход родителя,
  активную лицензию, привязанную к устройству (`X-Device-Id`), и ведёт дневные
  квоты по лицензии в Netlify Blobs (`slogomir-ai-quota`). Клиент отправляет
  `Authorization: Bearer <session token>` и `X-Device-Id`; без входа
  рантайм-TTS не вызывается, остаются локальные клипы и браузерный голос.
- Прогресс, истории и отчёты — только в `localStorage`:
  - `slogomir_learner_state_v1`;
  - `slogomir_ai_stories_v1`;
  - отчёты родителя — по имени ребёнка.
- PRO продаётся **разово навсегда**: `ParentProView` показывает тарифы, а
  аккаунт — кнопки оплаты Monecle. Цены: PRO 1 490 ₽; Семья 1 990 ₽.
  Месячных тарифов нет; лицензия выдаётся после polling оплаты.
- Backend: `backend/` — Yandex Cloud Function + YDB + API Gateway в отдельном
  каталоге `slogomir` (`b1gui2u4i86j79b6supq`).
  - API: `https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net`.
  - Реализованы родительский аккаунт (email + пароль) и лицензии с привязкой
    устройств; ключи выдаются вручную через `/admin/licenses`.
  - Подробности, ID ресурсов и деплой — `backend/README.md`.
- Monecle checkout, webhook и polling реализованы в `backend/src/monecle.js`:
  продукты `101729` (PRO) и `101730` (Семья), тестовый `101731`, seller ID
  `24533`, секрет — ключ `MONECLE_SECRET` в общем Lockbox `slogomir-secrets`
  (`e6qdbns1p34c07ijn2vt`).
  Автоматическая выдача бессрочной лицензии после оплаты и отзыв при возврате работают. Основной канал — polling `GetOrders` раз в минуту; общий callback Monecle не используется.
- Партнёрская программа Monecle: один уровень 40%; блок в родительском
  кабинете и публичная страница `/partners`.
- Юридические страницы заполнены: реквизиты продавца, оферта, политика
  конфиденциальности, возврат и поддержка — `https://slogomir.ru/legal.html`.
  Поддержка: `support@slogomir.ru`; почта на Zoho Mail Free, MX/SPF/DKIM
  настроены в Netlify DNS, ящик создан.
- Postbox/email-верификации, сброса пароля, админки, CRM и писем-чеков
  пока нет. Polling Monecle и таймер уже есть. Публичный платный трафик ещё не включать: сначала
  проверить приём/отправку `support@slogomir.ru` и провести E2E-оплату.
- Аккаунт сейчас в режиме раннего доступа (email + пароль, без подтверждения
  email и восстановления пароля).

## 2. Команды

```bash
npm run dev      # tsx server.ts, локальный Express + Vite
npm run lint     # tsc --noEmit
npm test         # engine + speech + audio director + AI access tests
npm run build    # vite build
npm run preview  # preview dist

# backend/
npm run check    # node --check всех backend-модулей
npm test         # unit-тесты безопасности/лицензий
```

Проверять после изменений: `npm run lint && npm test && npm run build`.
Netlify Functions локально удобнее проверять через `netlify dev`, но не
предполагай, что он настроен; проверь.

## 3. Текущая архитектура и её слабые места

1. `server.ts` и `netlify/functions/*` **дублируют** AI/TTS-логику. Если меняешь
   промпт, модель, валидацию или TTS — обнови оба места или вынеси общий модуль.
2. AI/TTS в Netlify Functions закрыты проверкой родительского аккаунта и
   активной лицензии, привязанной к устройству. Дневные квоты по лицензии:
   TTS 100, истории 10, ИИ-разборы 5 (меняются через
   `SLOGOMIR_TTS_DAILY_LIMIT`, `SLOGOMIR_STORY_DAILY_LIMIT`,
   `SLOGOMIR_INSIGHTS_DAILY_LIMIT`). Проверка лицензии кэшируется на минуту;
   при недоступном backend/Blobs сервис отвечает 503, а не работает бесплатно.
   Локальный `server.ts` остаётся dev-дублем без гейта и не должен
   использоваться как production.
3. `pro-waitlist` — legacy-форма; заказы идут через Monecle polling.
   Предзапись не является оплатой или лицензией.
4. `netlify.toml` отправляет все неизвестные `/api/*` в
   `/api-unavailable.json` (404). Новый endpoint = функция + redirect.
5. Прогресс не синхронизируется между устройствами. Это осознанный local-first
   выбор; не ломать его без миграции.

## 4. Что построено в Tachiscope и что из этого переносить

Reference implementation: `/home/yaronov/Проекты/speed-reading` (Tachiscope).
Это **другой продукт**, не копировать его тексты, цены, БД и секреты. Брать
только проверенные паттерны.

Там уже работают:

- Yandex Cloud: API Gateway → Cloud Function → YDB Serverless.
- Lockbox для секретов, Postbox для писем, Monecle для оплат.
- Лицензии: ключ, device binding, активация, отзыв, перенос устройства.
- Monecle: webhook + polling, идемпотентность, возврат → отзыв лицензии.
- Админка `/admin`: вход по паролю, сессия 60 минут, заказы, лицензии,
  поддержка, заметки, теги, аудит.
- Поддержка: форма → YDB → письмо → inbox → ответ через Postbox.
- Consent-баннер Метрики, UTM, цели.
- Мониторинг, бэкапы YDB, отдельные runtime/deploy service accounts.

Полезные файлы Tachiscope:

- `backend/src/index.js` — маршруты;
- `backend/src/monecle.js` — подпись, polling, возвраты;
- `backend/src/license.js` — ключи и device binding;
- `backend/src/db.js` — YDB-схема и запросы;
- `backend/src/admin.js` — вход и админ-API;
- `backend/src/support.js` — заявки;
- `backend/src/email.js` — Postbox-письма;
- `backend/api-gateway.yaml` — маршруты API Gateway;
- `backend/scripts/deploy.sh` — деплой;
- `src/admin/` — UI админки;
- `docs/admin.md`, `docs/payments.md`, `docs/operations.md`,
  `docs/email-setup.md`, `docs/launch-checklist.md`.

**Не использовать** ресурсы Tachiscope (YDB, API Gateway, Lockbox, продукты
Monecle) для Слогомира. Нужен отдельный контур. Если у продавца один Monecle
аккаунт — это нормально, но продукты, ключи и аналитика должны быть отдельными.

## 5. Целевая схема для Слогомира

Рекомендуемый вариант (аккаунты/лицензии уже частично реализованы):

```text
Netlify (React SPA)
   ↓
Yandex Cloud API Gateway      ← уже deployed
   ↓
Cloud Function (Node)         ← уже deployed
   ↓
YDB Serverless + Lockbox      ← аккаунты, лицензии, секреты
   ↑
Monecle (оплаты) / Postbox (письма) / Polza (AI/TTS) — ещё не подключены
```

Netlify остаётся фронтом. Backend — отдельный Yandex Cloud каталог
`slogomir` (не Tachiscope). AI/TTS можно оставить в Netlify на первом этапе,
но перед платным запуском они должны проверять лицензию через Yandex API.
Лучше перенести AI/TTS в тот же Yandex backend, чтобы не было двух контуров.

### Почему не оставить всё на Netlify Functions

Netlify Blobs и Functions хороши для waitlist и прототипа, но для платежей,
лицензий, админки и аудита нужны транзакционные данные, секреты, бэкапы и
понятный YDB-контур. Tachiscope-паттерн уже проверен в бою.

## 6. Модель данных

Минимальные таблицы YDB:

- `orders` — заказ Monecle, email, сумма, статус, license_key, даты, raw.
- `licenses` — ключ, заказ, email, план, статус, device_id, expires_at,
  child_limit, activated_at, last_seen_at.
- `ai_usage` — license_key + period, actions, tokens_in/out.
- `ai_keys` — опционально свой ключ Polza, зашифрованный.
- `support_tickets` — заявка.
- `support_messages` — сообщения заявки (in/out).
- `admin_notes` — заметки по клиенту/заказу.
- `customer_tags` — теги клиента.
- `audit_log` — действия владельца.
- `rate_limits` — вход в админку и публичные формы.

Для бессрочных лицензий используется `expires_at = 0`. Для подписок позже
добавить `subscriptions`/`renewals`, но не начинать с них без отдельного
платёжного провайдера.

## 7. Лицензии и PRO

MVP: **пожизненная разовая покупка**, не подписка. Решение владельца подтверждено.

- `PRO · навсегда` — 1 490 ₽, 2 устройства, 3 профиля;
- `Семья · навсегда` — 1 990 ₽, 5 устройств, 5 профилей;
- месячных тарифов нет.

Аккаунт родителя и привязка устройств уже реализованы в `backend/`.
Ключи выдаются автоматически после оплаты Monecle (polling) или вручную
через `/admin/licenses`.

Ключ:

- формат `SLOG-XXXX-XXXX-XXXX`;
- детерминирован из `order_id` через HMAC, как в Tachiscope;
- хранит план и `expires_at`;
- привязка к устройству, перенос через «Отвязать устройство»;
- `family` даёт `child_limit=5`, `pro` — 3 (или сколько решите).

В приложении:

- после активации хранить `slogomir_license_v1` (token, plan, email,
  expiresAt, childLimit);
- Free-режим не блокировать;
- при истечении — мягко возвращать в Free, не удалять прогресс;
- AI/TTS вызывать только с `Authorization: Bearer <session token>` и
  `X-Device-Id`; сервер сам проверяет активную лицензию и квоту;
- deviceId генерировать через `crypto.randomUUID()` и хранить локально
  (`slogomir_device_id_v1`).

## 8. Monecle

Продавец тот же, если это тот же самозанятый, но продукты — новые:

- `PRO · навсегда` — 1 490 ₽;
- `Семья · навсегда` — 1 990 ₽;
- тестовый продукт — 10 ₽ (отдельный, только для E2E).

Уже сделано:

- продукты `101729` / `101730` / `101731`; карточки заполнены через API
  `EditGood`: название, описание, контент, кнопка оплаты, возврат на сайт;
- обложки загружены в кабинет Monecle, `img` у PRO и Семьи заполнен;
- `success_url` карточек ведёт на `https://app.slogomir.ru/`, в контенте есть
  ссылки на оферту, возврат и поддержку;
- `GetOrders` polling раз в минуту; callback не обязателен;
- идемпотентность по `order_id`, возврат → `refunded` + `revoked`;
- тестовый продукт 10 ₽; выключить после E2E;
- партнёрская программа: один уровень 40%, второй 0%; `landing_url` ведёт на
  корень приложения; комиссии выставлены через `EditGood`.

Осталось:

- проверить приём/отправку `support@slogomir.ru` (Zoho Mail Free);
- реальный E2E-платёж и возврат.

### Партнёрская программа

Решение владельца: **один уровень 40%**, второй уровень **0%**.

- Monecle: `comission_1_value_1/2=40` (тип `0`), `comission_2_value_1/2=0`
  (тип `0`), `min_partner_sales=0` для `101729` и `101730`.
- Тестовый `101731` в партнёрскую программу не добавлять.
- `landing_url` продуктов — `https://slogomir.ru/`.
- Регистрация партнёра:
  `https://monecle.com/cabinet/register/?ph=xB2eWRXaSicNQM5G`.
- В приложении: `PartnerProgramView` и блок в `ParentProView` показывают только
  «40% с покупки». Второй уровень отключён.
- В Monecle UI остаётся только первый уровень; это ожидаемо. Если UI показывает
  ненулевой второй уровень — убрать через `EditGood` и перепроверить `GetGoods`.
- Атрибуция по ссылке на само приложение — отдельный этап. Если делать, передать
  `partner_id` из URL в `createMonecleCheckout` и в поля Monecle.

Перед подпиской обязательно проверить, как Monecle присылает `paid_order` на
каждое продление. Не обещать подписку в UI, пока это не проверено.

## 9. AI и TTS

Production-эндпоинты закрыты гейтом `netlify/lib/access.ts`:

- нужен вход родителя (session token) и активная лицензия, привязанная
  к устройству (`X-Device-Id`);
- дневные квоты на лицензию: TTS 100, истории 10, ИИ-разборы 5
  (`SLOGOMIR_*_DAILY_LIMIT`, хранятся в Netlify Blobs `slogomir-ai-quota`);
- аварийный выключатель `SLOGOMIR_AI_DISABLED=1`;
- backend/Blobs недоступны — ответ 503, бесплатного обхода нет;
- Netlify Blobs при `onlyIfNew`/`onlyIfMatch` не бросает исключение, а
  возвращает `{ modified: false }` — квоту нельзя считать записанной без
  проверки `modified`, иначе параллельные запросы обойдут лимит;
- гейт и квоты покрыты тестами `netlify/lib/access.test.ts` (сценарии без
  лицензии, без привязки, истёкшая лицензия, кэш, конфликты записи, лимит).

Free-режим остаётся локальным: прогресс, статические клипы и браузерный
`speechSynthesis` работают без аккаунта; рантайм-TTS и AI — только с
лицензией. Локальный `server.ts` по-прежнему без гейта и предназначен только
для разработки.

Осталось:

- свой ключ Polza — безлимит, хранить зашифрованным;
- месячные лимиты платформенных AI-действий (сейчас дневные);
- перенос AI/TTS в Yandex backend, чтобы не было двух контуров;
- не отправлять в AI лишние данные ребёнка: только уровень, освоенные
  буквы/слоги, ошибки; без имени/ника, email, телефона, адреса, голоса;
- AI-запросы не логировать с персональными данными;
- родительский AI-разбор — только по явному действию родителя;
- в детском режиме никакого AI-чата и рекламы.

TTS: основная модель — Gemini `google/gemini-3.8-flash-tts`, голос **Aoede**
(тот же, что в статических клипах), fallback — `openai/gpt-4o-mini-tts` и
`openai/tts-1`. В Netlify первый холодный запрос к Polza по IPv6 зависал;
`setDefaultResultOrder('ipv4first')` в `netlify/functions/tts.ts` и `server.ts`
это чинит — проверить cold start после деплоя. Gemini может вернуть WAV даже
при запросе MP3, клиент определяет формат по RIFF. У запроса есть таймаут
`POLZA_TTS_TIMEOUT_MS` (в Netlify — 20 секунд, чтобы пережить холодный старт
Gemini; тёплый запрос — 4–6 секунд) и отдельный таймаут чтения JSON.
Если Polza не ответил, приложение переходит на локальные клипы или браузерный
`speechSynthesis`; урок не ломается.

Повторные TTS-фразы кэшируются в Netlify Blobs (`slogomir-tts-cache`) по
SHA-256 от текста, `kind`, скорости, модели и голоса; TTL — 90 дней
(`POLZA_TTS_CACHE_TTL_DAYS`). Браузер дополнительно хранит полученное аудио в
IndexedDB `slogomir-speech-v1`. Клиентский запрос к `/api/tts` обрывается через
12 секунд и уходит в браузерный fallback, чтобы не ждать 504. Приветствие и
вступления уровней собраны из локальных шаблонов (`CHILD_GREETING_TEMPLATE`,
`CHILD_LEVEL_INTRO_TEMPLATES`); имя ребёнка в TTS не передаётся. Фиксированные
фразы должны лежать в `public/audio/speech/clips` и не ходить в рантайм-TTS:
генерация — `npm run speech:generate:clips:gemini`.

Инструкции будущих уроков-букваря лежат в `src/engine/primerPrompts.ts` и
озвучиваются только клипами Aoede (`prompt_*`). Компонент
`PrimerInstruction` показывает текст и кнопку повтора; для новых инструкций
сначала добавьте фразу в `PRIMER_PROMPTS`, затем сгенерируйте клип
`npm run speech:generate:clips:gemini -- --only prompt_`.

## 10. Админка и CRM

Сделать отдельный `/admin` (отдельный Vite entry, `noindex`, без PWA):

- вход по паролю, scrypt-хеш в Lockbox, сессия 60 минут;
- дашборд: оплаты, выручка, активные лицензии, истекающие, AI-расход,
  открытые заявки;
- заказы: поиск по email/номеру/ключу, фильтр;
- карточка клиента: заказы, лицензии, устройства, дети (если появятся),
  заметки, теги, обращения;
- действия: переотправить ключ, сменить email, сбросить устройство, отозвать,
  вернуть, заметка, тег;
- поддержка: inbox, ответы через Postbox, статусы;
- аудит действий;
- пароль восстановления — CLI-скрипт через Lockbox, без email-reset.

Не делать в v1: воронку продаж, скоринг лидов, массовые рассылки,
мультитенантность.

## 11. Поддержка и почта

- Домен: `slogomir.ru`; поддержка — `support@slogomir.ru` на Zoho Mail Free.
- MX `mx.zoho.com` / `mx2.zoho.com` / `mx3.zoho.com`, SPF
  `v=spf1 include:zohomail.com ~all`, DKIM `zmail._domainkey` — в Netlify DNS.
- Форма → `POST /support` → YDB → письмо владельцу + автоответ клиенту —
  следующий этап; Postbox для транзакционных писем пока не подключён.
- Ответ из админки → Postbox → клиенту, с `Reply-To: support@...`.
- Старые заявки Netlify Forms можно оставить резервом, но новые — в YDB.
- Шаблоны: оплата/ключ, активация, перенос устройства, возврат, AI, TTS.

## 12. Юридика и дети

Это детский продукт, поэтому нельзя копировать взрослую политику Tachiscope.

Обязательно:

- оферта, политика конфиденциальности, возврат;
- реквизиты продавца (ФИО, ИНН, статус);
- родительское согласие на обработку данных ребёнка;
- отдельное согласие на голос/микрофон, если появится запись;
- минимизация данных: не хранить лишнее на сервере;
- AI: указать Polza.ai и модель, не отправлять чувствительные данные;
- никакой рекламы и покупок в детском режиме;
- проверить 152-ФЗ и практику для детских приложений с юристом.

## 13. Аналитика

- Яндекс Метрика только на родительских/взрослых экранах, не в детском режиме.
- Consent-баннер до загрузки счётчика.
- Webvisor не включать: может записать ребёнка/данные.
- Цели: `pro_open`, `checkout_start`, `payment_return`, `license_activated`,
  `ai_action`, `waitlist_submit`.
- UTM и `yclid` сохранять.
- Никаких имён/email детей в параметрах событий.

## 14. Инфраструктура

Отдельный Yandex Cloud каталог `slogomir`:

- YDB Serverless;
- Cloud Function (Node 22);
- API Gateway;
- Lockbox;
- Postbox (домен);
- service accounts: runtime (YDB + Lockbox), gateway (invoker), deploy
  (только деплой);
- S3 bucket для `function.zip`;
- таймер Monecle-poll раз в минуту;
- GitHub Actions uptime;
- бэкапы YDB (автоматические + ручные перед рискованными изменениями).

Секреты: `LICENSE_HMAC_SECRET`, `LICENSE_KEY_SECRET`, `ADMIN_TOKEN`,
`MONECLE_SECRET`, `SMTP_PASSWORD`, `SMTP_USER`, `POLZA_PLATFORM_KEY`,
`AI_MASTER_KEY`, `ADMIN_UI_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`.

Не коммитить `.env`, `function.zip`, `node_modules`, ключи service account.

## 15. План внедрения

1. **Решение владельца:** пожизненная покупка; цены; family limit; домен
   `slogomir.ru` куплен; реквизиты; AI/TTS лимиты.
2. **Отдельный Yandex Cloud контур:** health endpoint, YDB schema, Lockbox.
3. **Monecle:** тестовый продукт 10 ₽ → polling → письмо → ключ →
   активация → возврат.
4. **Лицензии в приложении:** активация, статус, отвязка, Free/Pro границы.
5. **AI/TTS gating:** [x] проверка лицензии/устройства и дневные квоты;
   [ ] свой ключ Polza; [ ] перенос AI/TTS в Yandex backend.
6. **Админка:** вход, дашборд, заказы, лицензии, поддержка, аудит.
7. **Юридика/поддержка/аналитика:** оферта, privacy, refund, support@,
   Метрика, consent.
8. **E2E:** реальная оплата 1 490/1 990 ₽, письмо, активация, возврат.
9. **Только потом** платный трафик.

## 16. Правила для агента

- Сначала читай `AGENTS.md`, потом `package.json`, `netlify.toml`, `server.ts`,
  `netlify/functions/*`, `src/components/ParentProView.tsx`.
- Перед правкой проверь `git status` и `git log --oneline -5`.
- Не менять ключи `localStorage` без миграции.
- Не ломать `server.ts` и Netlify Functions: они оба нужны.
- Не добавлять платежи без возврата, поддержки и юридических страниц.
- Не отправлять данные ребёнка в AI/аналитику без необходимости.
- Не включать Webvisor и рекламу в детском режиме.
- Не копировать Tachiscope-тексты, цены, product ID и БД.
- После изменений: `npm run lint && npm test && npm run build`.
- Если меняешь AI/TTS — проверь и локальный `server.ts`, и Netlify function.
- Live-проверки в браузере (Playwright) не должны тратить Polza TTS: блокируй
  запросы `page.route('**/api/tts', (route) => route.abort())` или выключай
  `autoPlayLessonIntro` в тестовом профиле. Иначе каждый вход в экран урока
  запускает авто-вступление и списывает деньги.

## 17. Открытые вопросы к владельцу

Решено:

- пожизненная разовая покупка;
- PRO 1 490 ₽, Семья 1 990 ₽;
- PRO — 2 устройства / 3 профиля, Family — 5 устройств / 5 профилей;
- родительский аккаунт обязателен;
- партнёрская программа: один уровень 40% от суммы заказа;
- публичная страница `/partners` и блок в кабинете родителя;
- PWA: manifest, service worker, установка на домашний экран;
- лендинг на `slogomir.ru`, приложение на `app.slogomir.ru`;
- лимиты AI/TTS нужны; стартовые дневные квоты: TTS 100, истории 10,
  ИИ-разборы 5.

Ещё открыто:

1. Проверить приём и отправку `support@slogomir.ru` (Zoho Mail Free).
2. Финальные лимиты AI/TTS по тарифам (сейчас общие дневные квоты на лицензию).
3. Monecle: продукты, карточки, обложки, polling, таймер и партнёрская ставка
   40% настроены. Осталось проверить реальный E2E-платёж и отключить тестовый
   `101731`.

## 18. Reference implementation

Tachiscope: `/home/yaronov/Проекты/speed-reading`.

Смотри паттерны, не копируй бизнес-логику целиком. Для Слогомира другие
цены, другая аудитория, детские данные и, вероятно, другие лимиты.
