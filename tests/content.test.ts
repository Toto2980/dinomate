import assert from 'node:assert/strict';
import test from 'node:test';
import { diagnostic, generate, isFactorSkill, lessons, skillTitles, type Skill, type Exercise } from '../src/content.ts';

const skills = (Object.keys(skillTitles) as Skill[]).filter(skill => !isFactorSkill(skill));

function assertExercise(exercise: Exercise): void {
  const { a, b, kind, operator, answer } = exercise;
  for (const value of [a, b, answer]) {
    assert(Number.isInteger(value) && value >= 0 && value <= 20, JSON.stringify(exercise));
  }

  assert(exercise.prompt.trim().length > 0);
  assert(exercise.hint.trim().length > 0);
  assert(exercise.guide.trim().length > exercise.hint.trim().length);

  if (kind === 'count') {
    assert.equal(answer, a);
  } else if (kind === 'compare') {
    assert.notEqual(a, b);
    assert.deepEqual(exercise.choices, [a, b]);
    assert.equal(answer, Math.max(a, b));
  } else if (operator === '+') {
    assert.equal(answer, a + b);
  } else if (operator === '-') {
    assert.equal(answer, a - b);
  } else {
    assert.equal(kind, 'story');
    assert(a < b);
    assert.equal(a + answer, b);
  }

  if (kind === 'join') assert.equal(operator, '+');
  if (kind === 'remove') assert.equal(operator, '-');
  if (kind === 'line') assert(operator === '+' || operator === '-');
}

test('diagnostic preserves the ten SRS activities and correct answers in order', () => {
  assert.deepEqual(
    diagnostic.map(({ id, skill, a, b, answer }) => [id, skill, a, b, answer]),
    [
      ['D01', 'NUM-01', 7, 0, 7], ['D02', 'NUM-01', 12, 9, 12],
      ['D03', 'SUM-01', 3, 4, 7], ['D04', 'SUM-01', 6, 2, 8],
      ['D05', 'SUM-02', 12, 4, 16], ['D06', 'SUM-03', 8, 5, 13],
      ['D07', 'RES-01', 8, 3, 5], ['D08', 'RES-02', 16, 4, 12],
      ['D09', 'RES-03', 13, 5, 8], ['D10', 'PRO-01', 7, 12, 5],
    ],
  );
  diagnostic.forEach(assertExercise);
});

test('diagnostic manipulatives match the objects named in their instructions', () => {
  assert.equal(diagnostic[0].object, 'egg');
  assert.equal(diagnostic[2].object, 'fruit');
  assert.match(diagnostic[2].guide, /frutas/);
  assert.equal(diagnostic[6].object, 'egg');
  assert.match(diagnostic[6].hint, /huevos/);
  assert.match(diagnostic[6].guide, /huevos/);
});

test('six lessons reach every MVP skill through purposeful combinations', () => {
  const original = lessons.filter(lesson => lesson.id.startsWith('L'));
  assert.deepEqual(original.map(({ id }) => id), ['L1', 'L2', 'L3', 'L4', 'L5', 'L6']);
  assert.deepEqual(new Set(original.flatMap(({ skills }) => skills)), new Set(skills));
  assert(lessons[0].skills.includes('NUM-01'));
  assert(lessons[4].skills.includes('RES-02'));
  assert(lessons[4].skills.includes('RES-03'));
  assert(lessons[5].skills.includes('PRO-01') && lessons[5].skills.some(skill => skill.startsWith('SUM')) && lessons[5].skills.some(skill => skill.startsWith('RES')));
});

test('1,024 seeds per skill preserve arithmetic, difficulty bands, representation, and zero', () => {
  const kinds = new Set<string>();
  const stories = new Set<string>();
  let hasAdditionZero = false;
  let hasSubtractionZero = false;
  for (const skill of skills) {
    const ids = new Set<string>();
    for (let seed = -128; seed < 896; seed += 1) {
      const exercise = generate(skill, seed);
      assert.equal(exercise.skill, skill);
      assertExercise(exercise);
      assert.deepEqual(generate(skill, seed), exercise, 'catalog must be deterministic');
      const { a, b, answer, kind, operator, id } = exercise;
      ids.add(id);
      kinds.add(kind);
      if (skill === 'SUM-01') assert(answer <= 10);
      if (skill === 'SUM-02') assert(a >= 10);
      if (skill === 'SUM-03') assert(a < 10 && b < 10 && answer > 10);
      if (skill === 'RES-01') assert(a <= 10);
      if (skill === 'RES-02') assert(a > 10 && answer >= 10);
      if (skill === 'RES-03') assert(a > 10 && answer < 10);
      if (operator === '+' && (a === 0 || b === 0)) hasAdditionZero = true;
      if (operator === '-' && answer === 0) hasSubtractionZero = true;
      if (kind === 'story') stories.add(operator);
    }
    assert(ids.size >= 15, `${skill} only produces ${ids.size} variants`);
  }
  assert(hasAdditionZero && hasSubtractionZero);
  assert.deepEqual(stories, new Set(['+', '-', '?']));
  assert.deepEqual(kinds, new Set(['count', 'compare', 'join', 'remove', 'line', 'number', 'story']));
});

test('repaso changes operands even when the seed deterministically picks the same item', () => {
  for (const skill of skills) {
    for (let seed = 0; seed < 100; seed += 1) {
      const original = generate(skill, seed);
      const variant = generate(skill, seed, original);
      assert.equal(variant.skill, skill);
      assert.notDeepEqual([variant.a, variant.b], [original.a, original.b]);
      if (variant.operator === '+' && original.operator === '+') {
        assert.notDeepEqual([variant.a, variant.b], [original.b, original.a]);
      }
      assertExercise(variant);
    }
  }
});
