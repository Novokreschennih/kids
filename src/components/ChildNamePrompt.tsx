import React, { useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import { UmkaAvatar } from './UmkaAvatar';
import { CHILD_GREETING_TEMPLATE } from '../engine/lessons';
import { getLocalSpeechClipPath, speakRussian, speakSpeechSequence } from '../utils/speech';

interface ChildNamePromptProps {
  initialName: string;
  soundEnabled: boolean;
  onSave: (name: string) => void;
  onSkip: () => void;
}

export const ChildNamePrompt: React.FC<ChildNamePromptProps> = ({
  initialName,
  soundEnabled,
  onSave,
  onSkip,
}) => {
  const [name, setName] = useState(
    initialName === 'Миша' || initialName === 'Малыш' ? '' : initialName
  );
  const [error, setError] = useState('');

  const trimmed = name.trim().slice(0, 24);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) {
      setError('Напишите имя или нажмите «Позже».');
      return;
    }
    onSave(trimmed);
  };

  const preview = () => {
    const childName = trimmed || 'дружок';
    const fullGreeting = `Привет, ${childName}! Давай поиграем со звуками!`;
    if (getLocalSpeechClipPath(fullGreeting, 'sentence')) {
      speakRussian(fullGreeting, soundEnabled, 0.9, 'sentence');
      return;
    }
    speakSpeechSequence(
      [
        { text: childName, kind: 'child', rate: 0.9 },
        { text: CHILD_GREETING_TEMPLATE, kind: 'sentence', rate: 0.9 },
      ],
      soundEnabled,
      fullGreeting,
      0.9,
      'child'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="child-name-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md space-y-5 overflow-y-auto rounded-3xl border-2 border-amber-200 bg-[#FFFDF9] p-6 shadow-[0_24px_60px_rgba(88,63,28,0.24)] sm:p-7">
        <div className="flex items-center gap-3">
          <UmkaAvatar size="md" />
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
              <Sparkles className="h-3 w-3" />
              Знакомимся
            </div>
            <h2 id="child-name-title" className="mt-1.5 font-display text-xl font-black text-slate-900">
              Как зовут ребёнка?
            </h2>
            <p className="text-xs leading-relaxed text-slate-500">
              Умка будет обращаться по имени в начале урока. Имя хранится в профиле на этом устройстве.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="child-name-prompt-input" className="block text-sm font-semibold text-slate-800">
              Имя или ник
            </label>
            <div className="flex gap-2">
              <input
                id="child-name-prompt-input"
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Например, Миша"
                autoFocus
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-sky-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={preview}
                aria-label="Послушать приветствие"
                title="Послушать приветствие"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </div>
            {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            <p className="text-xs leading-relaxed text-slate-500">
              Можно указать имя, уменьшительное имя или ник. Без имени Умка будет звать «Малыш».
              Для озвучки приветствия имя передаётся в сервис синтеза речи, а готовая
              озвучка может кэшироваться, чтобы не создавать её повторно.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onSkip}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Позже
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Сохранить
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
