import { contentVersion, diagnostic, generate, lessons } from './content.ts';
import type { Exercise, Skill } from './content.ts';

type Actor = 'child' | 'adult';
type Mode = 'solo' | 'together';
type Step = 'question' | 'hint' | 'guide' | 'solved';
type Run = {
  id: string;
  lesson: string;
  mode: Mode;
  exercises: Exercise[];
  index: number;
  step: Step;
  tryNumber: number;
  help: boolean;
  paused: boolean;
  reviewId?: string;
};
export type Attempt = {
  id: string;
  run: string;
  exploration: boolean;
  exercise: Exercise;
  actor: Actor;
  value: number | null;
  correct: boolean;
  number: number;
  hint: boolean;
  assisted: boolean;
  skipped: boolean;
  at: string;
};
type Completion = { id: string; lesson: string; day: string };
type ReviewItem = { id: string; sourceRun: string; exercise: Exercise };
export type State = {
  schema: 1;
  content: number;
  revision: number;
  name: string;
  audio: boolean;
  diagnosticDone: boolean;
  exploration: Run | null;
  active: Run | null;
  attempts: Attempt[];
  review: ReviewItem[];
  completions: Completion[];
};
export type Action =
  | { type: 'name'; name: string }
  | { type: 'start'; lesson: string; mode: Mode }
  | { type: 'answer'; value: number }
  | { type: 'audio' | 'explore' | 'resume' | 'pause' | 'end' | 'help' | 'hint' | 'guide' | 'solve' | 'skip' | 'next' };

export const dailyLimit = 3;
const explorationId = 'exploration';

export function initialState(): State {
  return {
    schema: 1, content: contentVersion, revision: 0, name: '', audio: true, diagnosticDone: false,
    exploration: null, active: null, attempts: [], review: [], completions: [],
  };
}

export function dayKey(now = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
}

export function dailyCount(state: State, now = new Date()) {
  const day = dayKey(now);
  return state.completions.filter(item => item.day === day).length;
}

export function currentExercise(state: State) {
  return state.active?.exercises[state.active.index];
}

export function actor(state: State): Actor {
  const run = state.active;
  return run?.mode === 'together' && run.index % 2 === 1 ? 'adult' : 'child';
}

export function adaptation(attempts: Attempt[], skill: Skill) {
  const recent = attempts.filter(attempt => attempt.exercise.skill === skill && !attempt.exploration &&
    attempt.actor === 'child' && attempt.number === 1 && !attempt.assisted && !attempt.skipped).slice(-5);
  if (recent.length === 5 && recent.filter(attempt => attempt.correct).length >= 4) return 'advance';
  if (recent.length >= 3 && recent.slice(-3).filter(attempt => !attempt.correct).length >= 2) return 'support';
  return 'maintain';
}

const skillPath: Skill[][] = [['SUM-01', 'SUM-02', 'SUM-03'], ['RES-01', 'RES-02', 'RES-03']];
function adjustedSkill(skill: Skill, attempts: Attempt[]) {
  const path = skillPath.find(track => track.includes(skill));
  const adjustment = adaptation(attempts, skill);
  if (!path || adjustment === 'maintain') return skill;
  const offset = adjustment === 'advance' ? 1 : -1;
  return path[path.indexOf(skill) + offset] ?? skill;
}

export function suggestedLesson(state: State) {
  if (!state.diagnosticDone) return 'L1';
  const evidence = state.attempts.filter(attempt => attempt.exploration && attempt.number === 1 && !attempt.skipped && !attempt.assisted);
  const need = lessons.find(lesson => evidence.some(attempt => !attempt.correct && lesson.skills.includes(attempt.exercise.skill)));
  return need?.id ?? lessons.find(lesson => lesson.skills.some(skill => !evidence.some(attempt => attempt.exercise.skill === skill)))?.id ?? 'L6';
}

export function stats(state: State) {
  const outcomes = new Map<string, Attempt[]>();
  const assisted = new Set<string>();
  for (const attempt of state.attempts) {
    if (attempt.actor !== 'child') continue;
    const key = attempt.run + '/' + attempt.exercise.id;
    if (attempt.assisted) assisted.add(key);
    if (attempt.skipped) continue;
    const previous = outcomes.get(key) ?? [];
    previous.push(attempt);
    outcomes.set(key, previous);
  }
  const exercises = [...outcomes.values()];
  const errors: Partial<Record<Skill, number>> = {};
  for (const [first] of exercises) {
    if (!first.correct) errors[first.exercise.skill] = (errors[first.exercise.skill] ?? 0) + 1;
  }
  return {
    children: exercises.length,
    independent: exercises.filter(([first]) => !first.assisted && first.number === 1 && first.correct).length,
    assisted: assisted.size,
    errors,
  };
}

function newRun(id: string, lesson: string, mode: Mode, exercises: Exercise[], reviewId?: string): Run {
  return { id, lesson, mode, exercises, index: 0, step: 'question', tryNumber: 1, help: false, paused: false, reviewId };
}

function makeLesson(state: State, lesson: typeof lessons[number], mode: Mode): Run {
  const seed = state.revision * 83;
  const queued = state.review.find(item => state.active?.id !== item.sourceRun);
  const exercises: Exercise[] = [];
  if (queued) exercises.push(generate(queued.exercise.skill, seed, queued.exercise));
  while (exercises.length < 5) {
    const index = exercises.length;
    const skill = adjustedSkill(lesson.skills[index % lesson.skills.length], state.attempts);
    exercises.push(generate(skill, seed + 29 * (index + 1), exercises.at(-1)));
  }
  // Exercise ids identify placements inside a session, even if two templates share operands.
  return newRun('lesson-' + state.revision, lesson.id, mode,
    exercises.map((exercise, index) => ({ ...exercise, id: exercise.id + ':' + index })), queued?.id);
}

function replaceRun(state: State, active: Run | null, previous: Run) {
  return { ...state, active, exploration: previous.id === explorationId ? active : state.exploration };
}

function advance(state: State, run: Run, now: Date): State {
  const index = run.index + 1;
  if (index < run.exercises.length) {
    return replaceRun(state, { ...run, index, step: 'question', tryNumber: 1, help: false }, run);
  }
  if (run.id === explorationId) return { ...state, active: null, exploration: null, diagnosticDone: true };
  return {
    ...state, active: null,
    completions: [...state.completions, { id: run.id, lesson: run.lesson, day: dayKey(now) }],
  };
}

function record(state: State, run: Run, exercise: Exercise, value: number | null, now: Date): State {
  const who = actor(state);
  const correct = value === exercise.answer;
  const skipped = value === null;
  const assisted = run.help || run.step !== 'question';
  const attempt: Attempt = {
    id: run.id + '/' + run.index + '/' + run.tryNumber, run: run.id, exploration: run.id === explorationId,
    exercise, actor: who, value, correct, number: run.tryNumber, hint: run.step === 'hint' || run.step === 'guide',
    assisted, skipped, at: now.toISOString(),
  };
  let review = state.review;
  if (who === 'child' && correct && run.index === 0 && run.reviewId) {
    review = review.filter(entry => entry.id !== run.reviewId);
  }
  if (who === 'child' && !correct && !skipped && run.tryNumber === 1 && !(run.index === 0 && run.reviewId)) {
    review = [...review, { id: attempt.id, sourceRun: run.id, exercise }];
  }
  const updated = { ...state, attempts: [...state.attempts, attempt], review };
  if (skipped) return advance(updated, run, now);
  const step = correct ? 'solved' : run.tryNumber === 1 ? 'hint' : 'guide';
  return replaceRun(updated, { ...run, step, tryNumber: run.tryNumber + 1 }, run);
}

function reduce(state: State, action: Action, now: Date): State {
  if (action.type === 'name') {
    const name = action.name.trim().replace(/\s+/gu, ' ').slice(0, 24);
    return state.name || !name ? state : { ...state, name };
  }
  if (action.type === 'audio') return { ...state, audio: !state.audio };
  if (!state.name) return state;
  const run = state.active;
  if (action.type === 'start') {
    const lesson = lessons.find(item => item.id === action.lesson);
    const occupied = run && (run.id !== explorationId || !run.paused);
    if (!lesson || occupied || dailyCount(state, now) >= dailyLimit) return state;
    return { ...state, active: makeLesson(state, lesson, action.mode) };
  }
  if (action.type === 'explore') {
    if (state.diagnosticDone || (run && run.id !== explorationId)) return state;
    const exploration = state.exploration ?? newRun(explorationId, '', 'solo', diagnostic);
    const active = { ...exploration, paused: false };
    return { ...state, active, exploration: active };
  }
  if (!run) return state;
  if (action.type === 'pause') return run.paused ? state : replaceRun(state, { ...run, paused: true }, run);
  if (action.type === 'end') return run.id === explorationId ? replaceRun(state, { ...run, paused: true }, run) : { ...state, active: null };
  if (run.id !== explorationId && dailyCount(state, now) >= dailyLimit) return state;
  if (action.type === 'resume') return !run.paused ? state : replaceRun(state, { ...run, paused: false }, run);
  if (run.paused) return state;
  if (action.type === 'next') return run.step === 'solved' ? advance(state, run, now) : state;
  if (run.step === 'solved') return state;
  if (action.type === 'help') return run.help ? state : replaceRun(state, { ...run, help: true }, run);
  if (action.type === 'hint') return run.step !== 'question' ? state : replaceRun(state, { ...run, step: 'hint' }, run);
  if (action.type === 'guide') return replaceRun(state, { ...run, step: 'guide' }, run);
  const exercise = run.exercises[run.index];
  if (action.type === 'skip') return record(state, run, exercise, null, now);
  if (action.type === 'solve' && run.step === 'guide' && run.tryNumber >= 4) {
    return record(state, run, exercise, exercise.answer, now);
  }
  if (action.type === 'answer' && Number.isInteger(action.value) && action.value >= 0 && action.value <= 20) {
    if (run.step === 'guide' && run.tryNumber >= 4) return state;
    return record(state, run, exercise, action.value, now);
  }
  return state;
}

export function transition(state: State, action: Action, expectedRevision: number, now = new Date()): State {
  if (state.revision !== expectedRevision) return state;
  const next = reduce(state, action, now);
  return next === state ? state : { ...next, revision: state.revision + 1 };
}
