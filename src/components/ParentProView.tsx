import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileText, Handshake, Mic, Printer, ShieldCheck, Sparkles, Star, Wand2 } from 'lucide-react';
import { loadAiStories } from '../utils/storyLibrary';
import { ParentAccountCard } from './ParentAccountCard';

interface ParentProViewProps {
  childName: string;
  reportGeneratedAt: string | null;
  onOpenAnalytics: () => void;
  onOpenPrintables: () => void;
}

export const ParentProView: React.FC<ParentProViewProps> = ({
  childName,
  reportGeneratedAt,
  onOpenAnalytics,
  onOpenPrintables,
}) => {
  const [savedStoriesCount] = useState(() => loadAiStories().length);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-sky-50 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-300 bg-white/80 px-3 py-1 text-xs font-extrabold text-violet-800">
              <Sparkles className="h-3.5 w-3.5" />
              Ранний доступ
            </div>
            <h1 className="font-display text-3xl font-black text-slate-900">PRO для родителей</h1>
            <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
              Больше персонализации, понятная аналитика и материалы для занятий. Основной курс
              чтения остаётся бесплатным — PRO добавляет то, что помогает родителю видеть картину
              целиком.
            </p>
          </div>
          <div className="rounded-2xl border border-violet-200 bg-white/85 px-4 py-3 text-sm">
            <div className="text-xs font-bold uppercase tracking-wide text-violet-700">Профиль</div>
            <div className="mt-0.5 font-display text-lg font-black text-slate-900">{childName}</div>
          </div>
        </div>
      </section>

      <ParentAccountCard />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={onOpenAnalytics}
          className="rounded-2xl border-2 border-sky-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-sky-400 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <FileText className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </div>
          <h2 className="mt-4 font-display text-lg font-black text-slate-900">Отчёт по прогрессу</h2>
          <p className="mt-1 text-sm text-slate-600">
            {reportGeneratedAt
              ? `Сохранённый отчёт от ${new Date(reportGeneratedAt).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                })} уже в кабинете.`
              : 'Сформируйте первый разбор по текущим ошибкам и прогрессу ребёнка.'}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenPrintables}
          className="rounded-2xl border-2 border-amber-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-amber-400 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Printer className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </div>
          <h2 className="mt-4 font-display text-lg font-black text-slate-900">Печатные материалы</h2>
          <p className="mt-1 text-sm text-slate-600">
            Базовые карточки букв и слогов уже доступны. Персональные листы с именем ребёнка —
            следующий шаг.
          </p>
        </button>

        <div className="rounded-2xl border-2 border-violet-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-extrabold text-emerald-700">
              уже работает
            </span>
          </div>
          <h2 className="mt-4 font-display text-lg font-black text-slate-900">Библиотека историй</h2>
          <p className="mt-1 text-sm text-slate-600">
            {savedStoriesCount > 0
              ? `В библиотеке сохранено ${savedStoriesCount} персональных ${
                  savedStoriesCount === 1 ? 'история' : 'историй'
                }.`
              : 'Сгенерируйте историю в уровне 5 — она сохранится в библиотеке на этом устройстве.'}
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-violet-700">Возможности PRO</div>
            <h2 className="mt-1 font-display text-2xl font-black text-slate-900">
              Что уже работает, а что появится позже
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500">Без рекламы в детском режиме</span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            {
              icon: Wand2,
              title: 'Истории под ребёнка',
              text: 'ИИ соберёт историю из знакомых букв, слогов и слов. Истории сохраняются и доступны для повторного чтения.',
              status: 'Работает',
            },
            {
              icon: FileText,
              title: 'Отчёт по прогрессу',
              text: 'Понятный разбор ошибок, темпа и следующих шагов. Последний отчёт сохраняется в кабинете.',
              status: 'Работает',
            },
            {
              icon: Printer,
              title: 'Персональные листы',
              text: 'Прописи, карточки и мини-книжка с именем ребёнка и текущими буквами для занятий без экрана.',
              status: 'Скоро',
            },
            {
              icon: Mic,
              title: 'Речевой дневник',
              text: 'С согласия родителя — мягкая проверка чтения вслух: пропущенные слова, темп и слова для повторения.',
              status: 'Скоро',
            },
            {
              icon: Star,
              title: 'Свои слова',
              text: 'Имена семьи, питомцы, любимые места — приложение сделает из них карточки, слоги и истории.',
              status: 'Скоро',
            },
            {
              icon: ShieldCheck,
              title: 'Отчёт специалисту',
              text: 'PDF с прогрессом и типичными трудностями для логопеда или учителя. Без диагнозов и оценок.',
              status: 'Скоро',
            },
          ].map((feature) => (
            <div key={feature.title} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <feature.icon className="h-5 w-5 text-violet-700" />
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                    feature.status === 'Работает'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {feature.status}
                </span>
              </div>
              <h3 className="mt-2 font-display text-base font-extrabold text-slate-900">
                {feature.title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{feature.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold leading-relaxed text-slate-600">
          В тариф сейчас входят возможности со статусом «Работает». Пункты «Скоро» появятся позже —
          мы сообщим о запуске в родительском кабинете.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-6">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Бесплатно</div>
          <div className="mt-1 font-display text-3xl font-black text-slate-900">0 ₽</div>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {[
              'Весь курс 0–5 уровней',
              'Локальная библиотека звуков',
              'Базовый прогресс и советы',
              'Один профиль ребёнка',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-3xl border-2 border-violet-400 bg-violet-50/70 p-6 shadow-sm">
          <div className="absolute -top-3 left-5 rounded-full bg-violet-600 px-3 py-1 text-[11px] font-extrabold text-white">
            Рекомендуем
          </div>
          <div className="text-xs font-bold uppercase tracking-wide text-violet-800">PRO</div>
          <div className="mt-1 font-display text-3xl font-black text-slate-900">
            1 490 ₽<span className="text-base font-bold text-slate-600"> разово</span>
          </div>
          <div className="text-sm font-semibold text-violet-800">Навсегда, без подписки</div>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {['Библиотека ИИ-историй', 'Отчёт по прогрессу', 'До 3 профилей детей', 'До 2 устройств'].map(
              (item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                  {item}
                </li>
              )
            )}
          </ul>
        </div>

        <div className="rounded-3xl border-2 border-slate-200 bg-white p-6">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Семья</div>
          <div className="mt-1 font-display text-3xl font-black text-slate-900">
            1 990 ₽<span className="text-base font-bold text-slate-600"> разово</span>
          </div>
          <div className="text-sm font-semibold text-slate-600">Навсегда, без подписки</div>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {['Всё, что уже работает в PRO', 'До 5 профилей детей', 'До 5 устройств'].map(
              (item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  {item}
                </li>
              )
            )}
          </ul>
        </div>
      </section>
      <p className="text-xs font-semibold leading-relaxed text-slate-500">
        Печатные материалы с именем ребёнка, речевой дневник, свои слова и отчёт специалисту пока
        в разработке и не входят в оплату текущего тарифа.
      </p>

      <section className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-violet-50 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white/80 px-3 py-1 text-xs font-extrabold text-emerald-800">
              <Handshake className="h-3.5 w-3.5" />
              Партнёрам
            </div>
            <h2 className="mt-3 font-display text-2xl font-black text-slate-900">
              Рекомендуйте Слогомир — получайте 40%
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              Партнёрская программа через Monecle: 40% с покупки по вашей ссылке.
              Регистрация, статистика и выплаты — в кабинете Monecle.
            </p>
          </div>
          <div className="rounded-2xl border border-violet-200 bg-white/85 px-5 py-4 text-center">
            <div className="font-display text-3xl font-black text-violet-800">40%</div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-violet-700">
              с покупки
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white/85 p-4">
            <div className="font-display text-base font-extrabold text-slate-900">
              PRO · 1 490 ₽
            </div>
            <div className="mt-1 text-xs text-slate-600">596 ₽ с покупки</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/85 p-4">
            <div className="font-display text-base font-extrabold text-slate-900">
              Семья · 1 990 ₽
            </div>
            <div className="mt-1 text-xs text-slate-600">796 ₽ с покупки</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href="/partners"
            className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-display text-sm font-extrabold text-white border-b-4 border-violet-800 hover:bg-violet-700"
          >
            Подробнее о программе
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="https://monecle.com/cabinet/register/?ph=xB2eWRXaSicNQM5G"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-3 font-display text-sm font-extrabold text-slate-800 hover:border-emerald-300 hover:text-emerald-800"
          >
            Стать партнёром
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Суммы указаны до комиссии Monecle. Программа не гарантирует доход.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
            <h2 className="font-display text-lg font-black text-emerald-950">Приватность и безопасность</h2>
          </div>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-emerald-950">
            <li>• ИИ работает только по запросу родителя, а не постоянно в фоне.</li>
            <li>• Сохранённые истории и отчёты хранятся в браузере на этом устройстве.</li>
            <li>• Аккаунт и лицензии хранятся на сервере Yandex Cloud; прогресс ребёнка остаётся локальным.</li>
            <li>• Голос не отправляется без отдельного согласия в настройках приватности.</li>
            <li>• В детском режиме нет рекламы, покупок и открытого ИИ-чата.</li>
            <li>• PRO и Семья — разовая покупка навсегда, без автоматических списаний.</li>
          </ul>
        </div>

        <div className="rounded-3xl border-2 border-violet-200 bg-white p-6" id="pro-payment">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-700" />
            <h2 className="font-display text-lg font-black text-slate-900">Оплата и лицензии</h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Оплата проходит на защищённой странице Monecle. После оплаты лицензия появится в
            аккаунте в течение минуты. Укажите на странице оплаты тот же email, что в аккаунте.
          </p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700">
            <li>• PRO — 1 490 ₽ разово, навсегда.</li>
            <li>• Семья — 1 990 ₽ разово, навсегда.</li>
            <li>• Без подписки и автоматических списаний.</li>
            <li>• Если оплата не появилась — напишите в поддержку.</li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Перед покупкой можно прочитать{' '}
            <a
              href="https://slogomir.ru/legal.html#offer"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-violet-700 underline decoration-violet-300 underline-offset-2 hover:text-violet-900"
            >
              оферту
            </a>
            ,{' '}
            <a
              href="https://slogomir.ru/legal.html#refund"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-violet-700 underline decoration-violet-300 underline-offset-2 hover:text-violet-900"
            >
              условия возврата
            </a>{' '}
            и{' '}
            <a
              href="https://slogomir.ru/legal.html#support"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-violet-700 underline decoration-violet-300 underline-offset-2 hover:text-violet-900"
            >
              контакты поддержки
            </a>
            .
          </p>
        </div>
      </section>

    </div>
  );
};
