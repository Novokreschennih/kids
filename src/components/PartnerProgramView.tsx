import React, { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Handshake,
  HelpCircle,
  Link2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';

const PARTNER_REGISTER_URL = 'https://monecle.com/cabinet/register?type=partner';
const PARTNER_CATALOG_URL = 'https://monecle.com/cabinet/affiliate_program/products';

const earnings = [
  { plan: 'PRO', price: '1 490 ₽', first: '596 ₽', second: '149 ₽' },
  { plan: 'Семья', price: '1 990 ₽', first: '796 ₽', second: '199 ₽' },
];

const steps = [
  {
    icon: Users,
    title: 'Зарегистрируйте партнёрский кабинет',
    text: 'Откройте регистрацию партнёра Monecle. Это отдельный кабинет, не кабинет покупателя.',
  },
  {
    icon: ShieldCheck,
    title: 'Пройдите верификацию',
    text: 'Физлицо, самозанятый, ИП или юрлицо — Monecle проверит данные перед выплатами.',
  },
  {
    icon: Link2,
    title: 'Возьмите ссылку на «Слогомир»',
    text: 'В каталоге партнёрских продуктов найдите PRO или Семью и скопируйте свою ссылку.',
  },
  {
    icon: TrendingUp,
    title: 'Делитесь и следите за статистикой',
    text: 'Партнёрская ссылка и отчёты по заказам доступны в кабинете Monecle.',
  },
];

const rules = [
  '40% с суммы оплаченного заказа по вашей ссылке.',
  '10% с суммы заказов партнёров, которых пригласили вы.',
  'Комиссия считается от суммы заказа, а не от прибыли.',
  'Выплаты, верификация и налоги — по правилам Monecle.',
  'Возврат заказа отменяет вознаграждение по правилам Monecle.',
  'Программа не гарантирует доход и не является инвестицией.',
];

export const PartnerProgramView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  useEffect(() => {
    document.title = 'Партнёрам — Слогомир';
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-violet-50 via-white to-emerald-50 text-slate-900">
      <header className="border-b border-violet-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-bold text-slate-700 transition-colors hover:text-violet-800 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            В приложение
          </button>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-700" />
            <span className="font-display text-sm font-black tracking-wide text-slate-900">
              СЛОГОМИР
            </span>
          </div>
          <a
            href={PARTNER_REGISTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden min-h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-extrabold text-white hover:bg-violet-700 sm:inline-flex"
          >
            Стать партнёром
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        <section className="overflow-hidden rounded-3xl border-2 border-violet-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-300 bg-violet-50 px-3 py-1 text-xs font-extrabold text-violet-800">
                <Handshake className="h-3.5 w-3.5" />
                Партнёрская программа
              </div>
              <h1 className="mt-4 font-display text-3xl font-black leading-tight text-slate-900 sm:text-4xl">
                Рекомендуйте Слогомир и получайте 40%
              </h1>
              <p className="mt-3 text-base leading-relaxed text-slate-700">
                Двухуровневая программа через Monecle: 40% с покупки по вашей ссылке и 10% с
                покупок партнёров, которых пригласили вы. Без подписки и повторных списаний —
                только разовые покупки.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={PARTNER_REGISTER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-display font-extrabold text-white border-b-4 border-violet-800 hover:bg-violet-700"
                >
                  Стать партнёром в Monecle
                  <ExternalLink className="h-4 w-4" />
                </a>
                <a
                  href={PARTNER_CATALOG_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-5 py-3 font-display font-extrabold text-slate-800 hover:border-violet-300 hover:text-violet-800"
                >
                  Каталог продуктов
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5 text-center">
                <div className="font-display text-4xl font-black text-violet-800">40%</div>
                <div className="mt-1 text-xs font-bold uppercase tracking-wide text-violet-700">
                  1 уровень
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                <div className="font-display text-4xl font-black text-emerald-800">10%</div>
                <div className="mt-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
                  2 уровень
                </div>
              </div>
              <div className="col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  С одной покупки
                </div>
                <div className="mt-1 font-display text-2xl font-black text-slate-900">
                  до 50% суммы заказа
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Суммы до комиссии Monecle. Итоговая выплата — по правилам сервиса.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-700" />
            <h2 className="font-display text-2xl font-black text-slate-900">Сколько можно заработать</h2>
          </div>
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-bold">Тариф</th>
                  <th className="px-4 py-3 font-bold">Цена</th>
                  <th className="px-4 py-3 font-bold">1 уровень · 40%</th>
                  <th className="px-4 py-3 font-bold">2 уровень · 10%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {earnings.map((row) => (
                  <tr key={row.plan}>
                    <td className="px-4 py-4 font-extrabold text-slate-900">{row.plan}</td>
                    <td className="px-4 py-4 font-semibold text-slate-700">{row.price}</td>
                    <td className="px-4 py-4 font-extrabold text-violet-800">{row.first}</td>
                    <td className="px-4 py-4 font-extrabold text-emerald-800">{row.second}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Пример при оплате без скидок и возвратов. Комиссия Monecle удерживается отдельно.
          </p>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-700" />
            <h2 className="font-display text-2xl font-black text-slate-900">Как это работает</h2>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {steps.map((step, index) => (
              <div key={step.title} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-xs font-black text-slate-400">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-extrabold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              <h2 className="font-display text-xl font-black text-emerald-950">Условия программы</h2>
            </div>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-emerald-950">
              {rules.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                  {rule}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-slate-600" />
              <h2 className="font-display text-xl font-black text-slate-900">Частые вопросы</h2>
            </div>
            <div className="mt-4 space-y-3">
              {[
                {
                  q: 'Нужен ли опыт в маркетинге?',
                  a: 'Нет. Достаточно получить партнёрскую ссылку в кабинете Monecle и делиться ей там, где вам удобно.',
                },
                {
                  q: 'Когда и как приходят выплаты?',
                  a: 'Сроки, способ выплаты и удержания зависят от правил Monecle и вашего налогового статуса. Актуальная информация — в партнёрском кабинете.',
                },
                {
                  q: 'Можно ли продвигать оба тарифа?',
                  a: 'Да. У PRO и Семьи отдельные продукты и ссылки. Комиссия одинаковая — 40% и 10%.',
                },
                {
                  q: 'Что будет при возврате заказа?',
                  a: 'Возврат отменяет партнёрское вознаграждение по правилам Monecle. Если выплата уже прошла, сумма может быть скорректирована.',
                },
              ].map((item) => (
                <details key={item.q} className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-extrabold text-slate-900 marker:hidden">
                    <span>{item.q}</span>
                    <span className="text-lg leading-none text-slate-400 transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border-2 border-violet-300 bg-gradient-to-br from-violet-600 to-violet-800 p-6 text-white sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold">
                <Handshake className="h-3.5 w-3.5" />
                Партнёрство
              </div>
              <h2 className="mt-3 font-display text-2xl font-black sm:text-3xl">
                Готовы рекомендовать Слогомир?
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-violet-100">
                Зарегистрируйтесь как партнёр Monecle, пройдите верификацию и возьмите ссылку на
                продукт. Slogomir не выплачивает вознаграждение напрямую — все расчёты идут через
                Monecle.
              </p>
            </div>
            <a
              href={PARTNER_REGISTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-toy inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 font-display font-extrabold text-violet-800 border-b-4 border-violet-300 hover:bg-violet-50"
            >
              Стать партнёром
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </section>

        <footer className="pb-8 text-center text-xs leading-relaxed text-slate-500">
          <p>
            Партнёрская программа проводится на платформе Monecle. Слогомир не является
            платёжным агентом и не гарантирует доход. Условия, верификация, выплаты и налоги —
            по правилам Monecle.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 inline-flex items-center gap-2 font-bold text-violet-700 hover:text-violet-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Вернуться в приложение
          </button>
        </footer>
      </main>
    </div>
  );
};
