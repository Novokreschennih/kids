import React, { useMemo, useState } from 'react';
import { Shield, X } from 'lucide-react';
import { generateParentGateChallenge, verifyParentGateAnswer } from '../engine/parentGate';

interface ParentGateModalProps {
  onUnlock: () => void;
  onCancel: () => void;
}

export const ParentGateModal: React.FC<ParentGateModalProps> = ({ onUnlock, onCancel }) => {
  const challenge = useMemo(() => generateParentGateChallenge(), []);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyParentGateAnswer(challenge, answer)) {
      setError(false);
      onUnlock();
    } else {
      setError(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-gate-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md space-y-5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 id="parent-gate-title" className="text-lg font-bold text-slate-900">
                Вход для родителей
              </h2>
              <p className="text-xs text-slate-500">Защита детского режима от случайного перехода</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Закрыть окно проверки"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="parent-gate-input" className="block text-sm font-semibold text-slate-800">
              Решите пример, чтобы открыть аналитику и настройки:{' '}
              <span data-testid="parent-gate-challenge" className="font-mono-num">
                {challenge.prompt}
              </span>
            </label>
            <input
              id="parent-gate-input"
              type="number"
              inputMode="numeric"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setError(false);
              }}
              placeholder="Введите ответ"
              autoFocus
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-lg font-mono-num focus:outline-none focus:border-sky-600"
            />
            {error && (
              <p className="text-sm text-red-600 font-medium">
                Ответ не подходит. Попробуйте решить пример ещё раз.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 cursor-pointer"
            >
              Открыть кабинет
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
