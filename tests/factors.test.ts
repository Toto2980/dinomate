import assert from 'node:assert/strict';
import test from 'node:test';
import { factorDiagnostic, factorStages, generate, lessons } from '../src/content.ts';
import type { FactorLevel, FactorSkill } from '../src/content.ts';

const factorLessons = lessons.filter(({ id }) => /^[MV]/.test(id));

test('each factor concept has an open lesson with a worked example and a distinct skill', () => {
  assert.deepEqual(factorLessons.map(({ id }) => id), ['M1', 'M2', 'M3', 'M4', 'M5', 'V1', 'V2', 'V3', 'V4']);
  assert.equal(new Set(factorLessons.flatMap(lesson => lesson.skills)).size, 9);
  for (const lesson of factorLessons) {
    assert.equal(lesson.skills.length, 1);
    assert.match(lesson.intro!, /\d/);
  }
  assert.deepEqual(factorStages, ['build', 'visual', 'symbol', 'story', 'review']);
});

test('supplemental diagnostic contains four independent items with distinct stable ids', () => {
  assert.equal(factorDiagnostic.length, 4);
  assert.equal(new Set(factorDiagnostic.map(exercise => exercise.id)).size, 4);
  assert.deepEqual(new Set(factorDiagnostic.map(exercise => exercise.operator)), new Set(['×', '÷']));
  for (const exercise of factorDiagnostic) assert.ok(exercise.factor);
});

test('visual groups, divisor, quotient, remainder and response agree in all phases and levels', () => {
  const tables = new Set<number>();
  const remainderCases = new Set<string>();
  for (const { skills } of factorLessons) {
    const skill = skills[0] as FactorSkill;
    for (const level of [0, 1, 2] as const) {
      for (const stage of factorStages) {
        for (let seed = 0; seed < 192; seed++) {
          const item = generate(skill, seed, undefined, stage, level);
          const scene = item.factor!;
          assert.equal(item.kind, 'factors');
          assert.equal(scene.stage, stage);
          assert.equal(scene.level, level);
          assert.equal(scene.total, scene.groups * scene.size + scene.remainder);
          assert.ok(scene.groups >= 1 && scene.size >= 1);
          assert.ok([scene.groups, scene.size, scene.total, scene.remainder, item.answer].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 100));
          assert.ok(item.prompt.length && item.hint.length && item.guide.length && !item.choices);
          if (item.operator === '×') {
            assert.equal(item.a, scene.groups);
            assert.equal(item.b, scene.size);
            assert.equal(item.answer, item.a * item.b);
            assert.equal(scene.remainder, 0);
            if (scene.model === 'turn') assert.notEqual(scene.groups, scene.size);
            if (skill === 'MUL-02') assert.ok([2, 5, 10].includes(scene.size));
            if (skill === 'MUL-05') tables.add(scene.size);
          } else {
            assert.equal(item.operator, '÷');
            assert.equal(item.a, scene.total);
            assert.ok(item.b > 0);
            assert.ok(scene.remainder < item.b);
            const packing = scene.model === 'pack' || scene.model === 'remainder';
            assert.equal(item.b, packing ? scene.size : scene.groups);
            const quotient = Math.floor(item.a / item.b);
            assert.equal(quotient, packing ? scene.groups : scene.size);
            assert.equal(item.answer, scene.model === 'remainder' ? item.a % item.b : quotient);
            if (scene.model === 'remainder') remainderCases.add(item.a % item.b === 0 ? 'exact' : 'leftover');
            else assert.equal(item.a % item.b, 0);
          }
        }
      }
    }
  }
  assert.deepEqual([...tables].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(remainderCases, new Set(['exact', 'leftover']));
});

test('equivalent retry preserves meaning, stage and level while changing operands', () => {
  for (const lesson of factorLessons) {
    const skill = lesson.skills[0] as FactorSkill;
    for (const stage of factorStages) {
      for (const level of [0, 1, 2] as FactorLevel[]) {
        for (let seed = 0; seed < 24; seed++) {
          const original = generate(skill, seed, undefined, stage, level);
          const next = generate(skill, seed, original);
          assert.deepEqual(next, generate(skill, seed, original));
          assert.notDeepEqual([original.a, original.b], [next.a, next.b]);
          assert.equal(next.factor!.model, original.factor!.model);
          assert.equal(next.factor!.stage, stage);
          assert.equal(next.factor!.level, level);
        }
      }
    }
  }
});
