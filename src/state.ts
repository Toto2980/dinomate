import { contentVersion, diagnostic, factorDiagnostic, factorStages, generate, lessons, skillTitles } from './content.ts';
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
  reviewIndex?: number;
  offerEquivalent?: boolean;
  equivalentUsed?: boolean;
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
  schema: 2;
  content: number;
  revision: number;
  name: string;
  audio: boolean;
  diagnosticDone: boolean;
  exploration: Run | null;
  factorDiagnosticDone: boolean;
  factorExploration: Run | null;
  introducedSkills: Skill[];
  active: Run | null;
  attempts: Attempt[];
  review: ReviewItem[];
  completions: Completion[];
};
export type Action =
  | { type: 'name'; name: string }
  | { type: 'start'; lesson: string; mode: Mode }
  | { type: 'answer'; value: number }
  | { type: 'audio' | 'explore' | 'explore-factors' | 'resume' | 'pause' | 'end' | 'help' | 'hint' | 'guide' | 'solve' | 'equivalent' | 'skip' | 'next' };

export const dailyLimit = 3;
const explorationId = 'exploration';
const factorsId = 'explore-factors';
export const mixedLessonId = 'MIX';
const isDiagnostic = (run: Run) => run.id === explorationId || run.id === factorsId;

export function initialState(): State {
  return {
    schema: 2, content: contentVersion, revision: 0, name: '', audio: true, diagnosticDone: false,
    factorDiagnosticDone: false, factorExploration: null, introducedSkills: [],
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
  const evidence = state.attempts.filter(attempt => attempt.run === explorationId && attempt.number === 1 && !attempt.skipped && !attempt.assisted);
  const classic = lessons.filter(lesson => lesson.id.startsWith('L'));
  const need = classic.find(lesson => evidence.some(attempt => !attempt.correct && lesson.skills.includes(attempt.exercise.skill)));
  return need?.id ?? classic.find(lesson => lesson.skills.some(skill => !evidence.some(attempt => attempt.exercise.skill === skill)))?.id ?? 'L6';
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

export type Operation = 'sum' | 'subtract' | 'multiply' | 'divide';
const operations: Operation[] = ['sum', 'subtract', 'multiply', 'divide'];

function skillOperation(skill: Skill): Operation | null {
  if (skill.startsWith('SUM-')) return 'sum';
  if (skill.startsWith('RES-')) return 'subtract';
  if (skill.startsWith('MUL-')) return 'multiply';
  if (skill.startsWith('DIV-')) return 'divide';
  return null;
}

function operationOf(exercise: Exercise) {
  if (exercise.skill === 'PRO-01') return exercise.operator === '+' ? 'sum' : 'subtract';
  return skillOperation(exercise.skill);
}

export function suggestedFactorLesson(state: State, operation: 'multiply' | 'divide'): string | undefined {
  const probed = state.attempts.filter(a => a.run === factorsId && operationOf(a.exercise) === operation && a.number === 1 && !a.skipped);
  if (!probed.length) return undefined;
  const path = lessons.filter(lesson => skillOperation(lesson.skills[0]) === operation);
  const need = path.find(lesson => probed.some(a => a.exercise.skill === lesson.skills[0] && (!a.correct || a.assisted)));
  const unexplored = path.find(lesson => !probed.some(a => a.exercise.skill === lesson.skills[0]));
  return (need ?? unexplored ?? path.at(-1))?.id;
}

function independentPractice(attempt: Attempt) {
  return !attempt.exploration && attempt.actor === 'child' && attempt.number === 1 && !attempt.assisted && !attempt.skipped;
}

function symbolic(exercise: Exercise) {
  return exercise.factor ? exercise.factor.stage === 'symbol' : exercise.kind === 'number';
}

export function practiceLevel(attempts: Attempt[], skill: Skill): 0 | 1 | 2 {
  let level: 0 | 1 | 2 = 0;
  let recent: boolean[] = [];
  for (const attempt of attempts) {
    if (!independentPractice(attempt) || attempt.exercise.skill !== skill || attempt.exercise.factor?.level !== level) continue;
    recent = [...recent, attempt.correct].slice(-5);
    if (level < 2 && recent.length === 5 && recent.filter(Boolean).length >= 4) {
      level = level === 0 ? 1 : 2;
      recent = [];
    } else if (level > 0 && recent.length >= 3 && recent.slice(-3).filter(ok => !ok).length >= 2) {
      level = level === 2 ? 1 : 0;
      recent = [];
    }
  }
  return level;
}

type OperationStats = {
  operation: Operation;
  level: string;
  acquired: Skill[];
  errors: Partial<Record<Skill, number>>;
  independent: number;
  assisted: number;
  conceptual: number;
  symbolic: number;
  recommendation: Skill | null;
};

export function operationStats(state: State): OperationStats[] {
  return operations.map(operation => {
    const attempts = state.attempts.filter(a => !a.exploration && a.actor === 'child' && !a.skipped && operationOf(a.exercise) === operation);
    const solved = attempts.filter(a => a.correct);
    const independent = solved.filter(independentPractice);
    const errors: Partial<Record<Skill, number>> = {};
    for (const a of attempts.filter(a => a.number === 1 && !a.correct)) {
      errors[a.exercise.skill] = (errors[a.exercise.skill] ?? 0) + 1;
    }
    const skills = [...new Set(attempts.map(a => a.exercise.skill))];
    const acquired = skills.filter(skill => {
      const recent = attempts.filter(a => a.exercise.skill === skill && independentPractice(a)).slice(-5);
      return recent.length === 5 && recent.filter(a => a.correct).length >= 4 && recent.some(a => a.correct && !symbolic(a.exercise));
    });
    const pending = state.review.find(item => operationOf(item.exercise) === operation)?.exercise.skill;
    const frequent = skills.filter(skill => errors[skill] && !acquired.includes(skill)).sort((a,b) => (errors[b] ?? 0) - (errors[a] ?? 0));
    const startSkill = (Object.keys(skillTitles) as Skill[]).find(skill => skillOperation(skill) === operation && !acquired.includes(skill));
    const conceptual = independent.filter(a => !symbolic(a.exercise)).length;
    const tier = Math.max(0, ...skills.map(skill => practiceLevel(attempts, skill)));
    const level = !attempts.length ? 'Por explorar' : tier === 2 ? 'Desafíos ampliados' :
      tier === 1 || acquired.length ? 'En avance' : 'En práctica inicial';
    return { operation, acquired, errors, level, independent: independent.length, assisted: solved.length - independent.length,
      conceptual, symbolic: independent.length - conceptual, recommendation: pending ?? frequent[0] ?? startSkill ?? null };
  });
}

export function canMixed(state: State) {
  return state.introducedSkills.some(skill => skillOperation(skill) !== null);
}

function makeMixed(state: State, mode: Mode): Run {
  const skills = state.introducedSkills.filter(skill => skillOperation(skill) !== null);
  const available = operations.filter(op => skills.some(skill => skillOperation(skill) === op));
  const seed = state.revision * 83;
  const queued = state.review.find(item => skills.includes(item.exercise.skill));
  const exercises: Exercise[] = [];
  const used = new Set<Operation>();
  if (queued) {
    exercises.push(generate(queued.exercise.skill, seed, queued.exercise, 'review', practiceLevel(state.attempts, queued.exercise.skill)));
    used.add(skillOperation(queued.exercise.skill)!);
  }
  function choose(opt: Skill[]) {
    // First look for current support needs, then fill gaps in independent evidence.
    const priority = (skill: Skill) => {
      const evidence = state.attempts.filter(a => independentPractice(a) && a.exercise.skill === skill);
      const errors = evidence.slice(-5).filter(a => !a.correct).length;
      const inRun = exercises.filter(x => x.skill === skill).length;
      return errors * 4 - Math.min(evidence.length, 8) - inRun * 10;
    };
    const offset = (state.revision + exercises.length) % opt.length;
    const rotated = [...opt.slice(offset), ...opt.slice(0,offset)];
    return rotated.sort((a,b) => priority(b) - priority(a))[0];
  }
  function add(skill: Skill) {
    const variant = generate(skill, seed + 29 * (exercises.length + 1), exercises.at(-1), 'review', practiceLevel(state.attempts,skill));
    exercises.push(variant);
  }
  for (const op of available) {
    if (!used.has(op)) add(choose(skills.filter(skill => skillOperation(skill) === op)));
  }
  while (exercises.length < 5) add(choose(skills));
  return newRun('lesson-' + state.revision, mixedLessonId, mode, placements(exercises), queued?.id);
}

function placements(exercises: Exercise[]) {
  return exercises.map((exercise, index) => ({ ...exercise, id: exercise.id + ':' + index }));
}

function newRun(id: string, lesson: string, mode: Mode, exercises: Exercise[], reviewId?: string): Run {
  return { id, lesson, mode, exercises, index: 0, step: 'question', tryNumber: 1, help: false, paused: false, reviewId };
}

function makeLesson(state: State, lesson: typeof lessons[number], mode: Mode): Run {
  const seed = state.revision * 83;
  const primary = lesson.skills[0];
  const operation = skillOperation(primary);
  if (operation === 'multiply' || operation === 'divide') {
    const level = practiceLevel(state.attempts, primary);
    const queued = state.review.find(item => item.exercise.skill === primary);
    const exercises: Exercise[] = [];
    for (const stage of factorStages) {
      const prior = stage === 'review' && queued ? queued.exercise : exercises.at(-1);
      exercises.push(generate(primary, seed + exercises.length * 29, prior, stage, level));
    }
    const run = newRun('lesson-' + state.revision, lesson.id, mode, placements(exercises), queued?.id);
    return { ...run, reviewIndex: factorStages.indexOf('review') };
  }
  const queued = state.review.find(item => !item.exercise.factor && state.active?.id !== item.sourceRun);
  const exercises: Exercise[] = [];
  if (queued) exercises.push(generate(queued.exercise.skill, seed, queued.exercise));
  while (exercises.length < 5) {
    const index = exercises.length;
    const skill = adjustedSkill(lesson.skills[index % lesson.skills.length], state.attempts);
    exercises.push(generate(skill, seed + 29 * (index + 1), exercises.at(-1)));
  }
  // Exercise ids identify placements inside a session, even if two templates share operands.
  return newRun('lesson-' + state.revision, lesson.id, mode, placements(exercises), queued?.id);
}

function replaceRun(state: State, active: Run | null, previous: Run) {
  return { ...state, active, exploration: previous.id === explorationId ? active : state.exploration,
    factorExploration: previous.id === factorsId ? active : state.factorExploration };
}

function advance(state: State, run: Run, now: Date): State {
  const index = run.index + 1;
  if (index < run.exercises.length) {
    return replaceRun(state, { ...run, index, step: 'question', tryNumber: 1, help: false, offerEquivalent: false, equivalentUsed: false }, run);
  }
  if (run.id === explorationId) return { ...state, active: null, exploration: null, diagnosticDone: true };
  if (run.id === factorsId) return { ...state, active: null, factorExploration: null, factorDiagnosticDone: true };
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
    id: run.id + '/' + run.index + (run.equivalentUsed ? '/variant/' : '/') + run.tryNumber, run: run.id, exploration: isDiagnostic(run),
    exercise, actor: who, value, correct, number: run.tryNumber, hint: run.step === 'hint' || run.step === 'guide',
    assisted, skipped, at: now.toISOString(),
  };
  let review = state.review;
  const reviewing = run.index === (run.reviewIndex ?? 0) && !!run.reviewId;
  if (who === 'child' && correct && reviewing) {
    review = review.filter(entry => entry.id !== run.reviewId);
  }
  if (who === 'child' && !correct && !skipped && run.tryNumber === 1 && !reviewing) {
    review = [...review, { id: attempt.id, sourceRun: run.id, exercise }];
  }
  const updated = { ...state, attempts: [...state.attempts, attempt], review };
  if (skipped) return advance(updated, run, now);
  const step = correct ? 'solved' : run.tryNumber === 1 ? 'hint' : 'guide';
  const offerEquivalent = correct && run.step === 'guide' && !run.equivalentUsed && !isDiagnostic(run);
  return replaceRun(updated, { ...run, step, tryNumber: run.tryNumber + 1, offerEquivalent }, run);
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
    const occupied = run && (!isDiagnostic(run) || !run.paused);
    if (occupied || dailyCount(state, now) >= dailyLimit) return state;
    if (action.lesson === mixedLessonId) return canMixed(state) ? { ...state, active: makeMixed(state, action.mode) } : state;
    const lesson = lessons.find(item => item.id === action.lesson);
    if (!lesson) return state;
    return { ...state, active: makeLesson(state, lesson, action.mode),
      introducedSkills: [...new Set([...state.introducedSkills, ...lesson.skills])] };
  }
  if (action.type === 'explore' || action.type === 'explore-factors') {
    const factors = action.type === 'explore-factors';
    const id = factors ? factorsId : explorationId;
    if (factors ? state.factorDiagnosticDone : state.diagnosticDone) return state;
    if (run && run.id !== id && !(isDiagnostic(run) && run.paused)) return state;
    const previous = factors ? state.factorExploration : state.exploration;
    const active = previous ? { ...previous, paused: false } : newRun(id, '', 'solo', factors ? factorDiagnostic : diagnostic);
    return replaceRun(state, active, active);
  }
  if (!run) return state;
  if (action.type === 'pause') return run.paused ? state : replaceRun(state, { ...run, paused: true }, run);
  if (action.type === 'end') return isDiagnostic(run) ? replaceRun(state, { ...run, paused: true }, run) : { ...state, active: null };
  if (!isDiagnostic(run) && dailyCount(state, now) >= dailyLimit) return state;
  if (action.type === 'resume') return !run.paused ? state : replaceRun(state, { ...run, paused: false }, run);
  if (run.paused) return state;
  if (action.type === 'next') return run.step === 'solved' ? advance(state, run, now) : state;
  if (action.type === 'equivalent' && run.step === 'solved' && run.offerEquivalent) {
    const current = run.exercises[run.index];
    const next = generate(current.skill, state.revision * 83, current);
    const exercises = [...run.exercises];
    exercises[run.index] = { ...next, id: next.id + ':variant:' + run.index };
    return replaceRun(state, { ...run, exercises, step: 'question', tryNumber: 1, help: false,
      equivalentUsed: true, offerEquivalent: false }, run);
  }
  if (run.step === 'solved') return state;
  if (action.type === 'help') return run.help ? state : replaceRun(state, { ...run, help: true }, run);
  if (action.type === 'hint') return run.step !== 'question' ? state : replaceRun(state, { ...run, step: 'hint' }, run);
  if (action.type === 'guide') return replaceRun(state, { ...run, step: 'guide' }, run);
  const exercise = run.exercises[run.index];
  if (action.type === 'skip') return record(state, run, exercise, null, now);
  if (action.type === 'solve' && run.step === 'guide' && run.tryNumber >= 4) {
    return record(state, run, exercise, exercise.answer, now);
  }
  if (action.type === 'answer' && Number.isInteger(action.value) && action.value >= 0 && action.value <= (exercise.factor ? 100 : 20)) {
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
