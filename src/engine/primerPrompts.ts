/**
 * Fixed spoken instructions for the primer-style course.
 *
 * These are intentionally original, child-facing formulations. The primer's
 * methodology is the reference; its page text and exercises are not copied.
 * Every prompt must have a bundled Gemini/Aoede clip, so the course never
 * depends on runtime TTS for a standard instruction.
 */
export const PRIMER_PROMPTS = {
  listenWords: 'Послушай слова.',
  readLetters: 'Прочитай буквы.',
  readSyllables: 'Прочитай слоги.',
  readWords: 'Прочитай слова.',
  readSentence: 'Прочитай предложение.',
  readText: 'Прочитай текст.',
  nameWords: 'Назови слова, которые начинаются с этой буквы.',
  inventWords:
    'Эти слова начинаются с букв, которые ты уже знаешь. Придумай свои слова с этими буквами.',
  findLetter: 'Найди букву.',
  traceLetter: 'Обведи букву.',
  mergeSyllable: 'Протяни звук и прочитай слог.',
  readBySyllables: 'Прочитай слово по слогам.',
  readWholeWord: 'Прочитай слово целиком.',
  answerQuestion: 'Ответь на вопрос.',
  listenRepeat: 'Послушай и повтори.',
  lookAndName: 'Посмотри на картинку и назови слово.',
  choosePicture: 'Выбери подходящую картинку.',
  readAloud: 'Прочитай вслух.',
  wellDone: 'Молодец!',
  tryAgain: 'Попробуй ещё раз.',
} as const;

export type PrimerPromptId = keyof typeof PRIMER_PROMPTS;

export function primerPromptText(id: PrimerPromptId): string {
  return PRIMER_PROMPTS[id];
}
