export interface ParentGateChallenge {
  left: number;
  right: number;
  op: '+' | '×';
  prompt: string;
  expected: number;
}

const CHALLENGE_POOL: Array<{ left: number; right: number; op: '+' | '×' }> = [
  { left: 6, right: 9, op: '+' },
  { left: 7, right: 8, op: '+' },
  { left: 9, right: 5, op: '+' },
  { left: 8, right: 6, op: '+' },
  { left: 7, right: 9, op: '+' },
  { left: 12, right: 7, op: '+' },
  { left: 3, right: 4, op: '×' },
  { left: 3, right: 5, op: '×' },
  { left: 4, right: 4, op: '×' },
  { left: 4, right: 6, op: '×' },
];

export function generateParentGateChallenge(randomValue = Math.random()): ParentGateChallenge {
  const clamped = Number.isFinite(randomValue) ? Math.min(0.999999, Math.max(0, randomValue)) : 0;
  const item = CHALLENGE_POOL[Math.floor(clamped * CHALLENGE_POOL.length)];
  const expected = item.op === '+' ? item.left + item.right : item.left * item.right;
  return {
    left: item.left,
    right: item.right,
    op: item.op,
    prompt: `${item.left} ${item.op} ${item.right} = ?`,
    expected,
  };
}

export function verifyParentGateAnswer(challenge: ParentGateChallenge, rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed === challenge.expected;
}
