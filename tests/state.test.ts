import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, transition, currentExercise, actor, dayKey, dailyCount, adaptation, suggestedLesson, stats } from '../src/state.ts';
import type { Action, Attempt, State } from '../src/state.ts';

const today = new Date(2026, 11, 2, 23, 59);
const tomorrow = new Date(2026, 11, 3, 0, 1);
function play(state: State, action: Action, now = today) {
  return transition(state, action, state.revision, now);
}
const welcome = () => play(initialState(), { type: 'name', name: '  Trini  ' });
const start = (mode: 'solo' | 'together' = 'solo') => play(welcome(), { type: 'start', lesson: 'L1', mode });

test('name is trimmed and empty input is ignored', () => {
  assert.equal(welcome().name, 'Trini');
  assert.equal(play(initialState(), { type: 'name', name: ' ' }).name, '');
});

test('exploration can omit, pause and resume without consuming the lesson cap', () => {
  const explored = play(welcome(), { type: 'explore' });
  const skipped = play(explored, { type: 'skip' });
  const resumed = play(play(skipped, { type: 'pause' }), { type: 'explore' });
  assert.equal(resumed.active?.index, 1);
  assert.equal(resumed.attempts[0].skipped, true);
  assert.equal(dailyCount(resumed, today), 0);
  assert.equal(suggestedLesson(resumed), 'L1');
});

test('hint, assisted retry and delayed review preserve the original mistake', () => {
  const active = start();
  const exercise = currentExercise(active)!;
  const wrong = (exercise.answer + 1) % 21;
  const first = play(active, { type: 'answer', value: wrong });
  assert.equal(first.active?.step, 'hint');
  assert.equal(transition(first, { type: 'answer', value: wrong }, active.revision, today), first);
  const second = play(first, { type: 'answer', value: wrong });
  assert.equal(second.active?.step, 'guide');
  const solved = play(second, { type: 'answer', value: exercise.answer });
  assert.equal(solved.active?.step, 'solved');
  assert.equal(solved.attempts[0].assisted, false);
  assert.equal(solved.attempts[2].assisted, true);
  assert.equal(solved.review[0].exercise.id, exercise.id);
});

test('adult answers are excluded from child statistics and assistance is tracked', () => {
  const together = start('together');
  const withHelp = play(together, { type: 'help' });
  const correct = play(withHelp, { type: 'answer', value: currentExercise(withHelp)!.answer });
  const adult = play(correct, { type: 'next' });
  assert.equal(actor(adult), 'adult');
  const wrong = play(adult, { type: 'answer', value: (currentExercise(adult)!.answer + 1) % 21 });
  assert.equal(stats(wrong).children, 1);
  assert.equal(stats(wrong).independent, 0);
  assert.equal(stats(wrong).assisted, 1);
  assert.equal(wrong.review.length, 0);
  assert.equal(actor(play(wrong, { type: 'skip' })), 'child');
  assert.equal(stats(play(withHelp, { type: 'skip' })).assisted, 1);
});

test('a third mistake can be resolved with the guide without an endless retry loop', () => {
  const active = start();
  const answer = currentExercise(active)!.answer;
  const mistake: Action = { type: 'answer', value: (answer + 1) % 21 };
  const exhausted = play(play(play(active, mistake), mistake), mistake);
  assert.equal(play(exhausted, mistake), exhausted);
  const guided = play(exhausted, { type: 'solve' });
  assert.equal(guided.active?.step, 'solved');
  assert.equal(guided.attempts.at(-1)?.assisted, true);
});

test('daily cap is checked on the local completion date and completion is idempotent', () => {
  let state = start();
  for (let lesson = 0; lesson < 3; lesson++) {
    while (state.active) state = play(state, { type: 'skip' });
    if (lesson < 2) state = play(state, { type: 'start', lesson: 'L1', mode: 'solo' });
  }
  assert.equal(dayKey(today), '2026-12-02');
  assert.equal(dailyCount(state, today), 3);
  assert.equal(play(state, { type: 'start', lesson: 'L1', mode: 'solo' }), state);
  assert.ok(play(state, { type: 'start', lesson: 'L1', mode: 'solo' }, tomorrow).active);
  assert.equal(transition(state, { type: 'skip' }, state.revision - 1, today), state);
});

test('independent first attempts control recommendation, and review uses different operands', () => {
  const original = start();
  const exercise = currentExercise(original)!;
  const wrong = play(original, { type: 'answer', value: (exercise.answer + 1) % 21 });
  const attempt = wrong.attempts[0];
  const entries = (outcomes: boolean[]): Attempt[] => outcomes.map(correct => ({ ...attempt, correct }));
  assert.equal(adaptation(entries([true, true, true, false, true]), exercise.skill), 'advance');
  assert.equal(adaptation(entries([false, true, false]), exercise.skill), 'support');
  assert.equal(adaptation(entries([false, false]), exercise.skill), 'maintain');
  assert.equal(adaptation([{ ...attempt, assisted: true }, { ...attempt, actor: 'adult' }], exercise.skill), 'maintain');
  let finished = wrong;
  while (finished.active) finished = play(finished, { type: 'skip' });
  const review = play(finished, { type: 'start', lesson: 'L2', mode: 'solo' });
  const variant = review.active!.exercises[0];
  assert.equal(variant.skill, exercise.skill);
  assert.notDeepEqual([variant.a, variant.b], [exercise.a, exercise.b]);
});

test('a requested hint preserves the try number and marks the first answer as assisted', () => {
  const practice = start();
  const hint = play(practice, { type: 'hint' });
  assert.equal(hint.active?.step, 'hint');
  const solved = play(hint, { type: 'answer', value: currentExercise(hint)!.answer });
  assert.equal(solved.attempts[0].number, 1);
  assert.equal(solved.attempts[0].assisted, true);
  assert.equal(stats(solved).independent, 0);
});
