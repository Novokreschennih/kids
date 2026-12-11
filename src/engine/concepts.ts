/**
 * Short, original methodological definitions used by the child hints and the
 * parent mini-dictionary. The child-facing text is intentionally one or two
 * sentences: a child should hear the idea, not a lecture.
 */

export type ConceptId =
  | 'sound'
  | 'letter'
  | 'syllable'
  | 'word'
  | 'sentence'
  | 'reading';

export interface Concept {
  id: ConceptId;
  title: string;
  /** Child-facing sentence spoken by Umka. */
  childText: string;
  /** Slightly fuller wording for the parent cabinet. */
  parentText: string;
}

export const CONCEPTS: Record<ConceptId, Concept> = {
  sound: {
    id: 'sound',
    title: 'Звук',
    childText: 'Звук мы слышим и произносим. Гласный можно спеть, согласный шумит.',
    parentText:
      'Звук — то, что слышно и произносится. Гласный звучит свободно и поётся, согласный встречает преграду: губы, язык или зубы.',
  },
  letter: {
    id: 'letter',
    title: 'Буква',
    childText: 'Букву мы видим и пишем. Это значок, которым записан звук.',
    parentText:
      'Буква — графический знак для звука. Её видят, пишут и обводят; звук слышат и произносят.',
  },
  syllable: {
    id: 'syllable',
    title: 'Слог',
    childText: 'Слог — это кусочек слова. Его произносят одним выдохом и можно хлопнуть.',
    parentText:
      'Слог — часть слова на один выдох. В русском языке число слогов обычно равно числу гласных.',
  },
  word: {
    id: 'word',
    title: 'Слово',
    childText: 'Слово называет предмет. Оно состоит из одного или нескольких слогов.',
    parentText:
      'Слово называет предмет, признак или действие и состоит из одного или нескольких слогов.',
  },
  sentence: {
    id: 'sentence',
    title: 'Предложение',
    childText: 'Предложение рассказывает, кто что делает. В конце предложения точка.',
    parentText:
      'Предложение соединяет слова по смыслу. Оно начинается с заглавной буквы, а в конце ставится точка.',
  },
  reading: {
    id: 'reading',
    title: 'Чтение',
    childText: 'Чтение — это когда буквы превращаются в звуки, а звуки складываются в слово.',
    parentText:
      'Чтение — узнавание букв, соединение их в звуки и слоги, чтобы получить слово и смысл.',
  },
};

export const CONCEPT_LIST: Concept[] = Object.values(CONCEPTS);

/** Concepts shown on the corresponding legacy level screen. */
export const LEVEL_CONCEPTS: Record<number, ConceptId[]> = {
  1: ['sound', 'letter'],
  2: ['syllable'],
  3: ['word'],
  4: ['sentence'],
  5: ['reading'],
};

/** Concepts for the seven primer-course steps. `null` hides the hint. */
export const PRIMER_STEP_CONCEPTS: Array<ConceptId | null> = [
  'sound',
  'letter',
  'syllable',
  'word',
  'reading',
  'sentence',
  null,
];
