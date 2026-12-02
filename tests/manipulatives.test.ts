import assert from 'node:assert/strict';
import test from 'node:test';
import type { Exercise, FactorModel, FactorStage } from '../src/content.ts';
import { handleManipulative, renderManipulative } from '../src/manipulatives.ts';

function exercise(model: FactorModel, stage: FactorStage = 'build'): Exercise {
  const groups = 3;
  const size = 2;
  const remainder = model === 'remainder' ? 1 : 0;
  const total = groups * size + remainder;
  const division = ['share', 'pack', 'inverse', 'remainder'].includes(model);
  return {
    id: 'test-' + model, skill: division ? 'DIV-01' : 'MUL-01', kind: 'factors', prompt: 'Probá con objetos.',
    a: division ? total : groups, b: model === 'share' || model === 'inverse' ? groups : size,
    operator: division ? '÷' : '×', answer: model === 'remainder' ? remainder : division ? model === 'pack' ? groups : size : total,
    hint: '', guide: '', factor: { stage, level: 0, model, item: 'egg', groups, size, total, remainder },
  };
}

test('the child builds equal sets, watches the repeated sum and can undo a whole round', () => {
  const ex = exercise('groups');
  const key = 'group-test';
  assert.match(renderManipulative(ex, key), /Nido 1/);
  handleManipulative(ex, key, 'manip-place', '0');
  handleManipulative(ex, key, 'manip-round', '');
  assert.match(renderManipulative(ex, key), /2 \+ 1 \+ 1/);
  handleManipulative(ex, key, 'manip-undo', '');
  assert.match(renderManipulative(ex, key), /1 \+ 0 \+ 0/);
  assert.equal(handleManipulative(ex, key, 'unknown', ''), false);
});

test('sharing permits unequal arrangements, preserves the total and lets a child correct them', () => {
  const ex = exercise('share');
  const key = 'share-test';
  for (let i = 0; i < 6; i++) handleManipulative(ex, key, 'manip-place', '0');
  let html = renderManipulative(ex, key);
  assert.match(html, /Quedan 0 huevos/);
  assert.match(html, /distintas cantidades/);
  for (let i = 0; i < 6; i++) handleManipulative(ex, key, 'manip-undo', '');
  for (let round = 0; round < 2; round++) handleManipulative(ex, key, 'manip-round', '');
  html = renderManipulative(ex, key);
  assert.match(html, /Todos recibieron lo mismo/);
  assert.match(html, /Quedan 0 huevos/);
});

test('each packed group consumes exactly its size; only the leftover stays in reserve', () => {
  const ex = exercise('remainder');
  const key = 'remainder-test';
  assert.match(renderManipulative(ex, key), /Quedan 7 huevos/);
  for (let i = 0; i < 4; i++) handleManipulative(ex, key, 'manip-pack', '');
  assert.match(renderManipulative(ex, key), /Queda 1 huevo/);
  assert.equal(renderManipulative(ex, key).match(/class="factor-bundle"/g)?.length, 3);
  handleManipulative(ex, key, 'manip-undo', '');
  assert.match(renderManipulative(ex, key), /Quedan 3 huevos/);
});

test('turning the rectangle preserves each piece and fills the next displayed column', () => {
  const ex = exercise('turn');
  const key = 'turn-test';
  handleManipulative(ex, key, 'manip-row', '');
  let html = renderManipulative(ex, key);
  assert.equal(html.match(/data-filled="true"/g)?.length, 2);
  handleManipulative(ex, key, 'manip-turn', '');
  html = renderManipulative(ex, key);
  assert.match(html, /2 filas de 3/);
  assert.equal(html.match(/data-filled="true"/g)?.length, 2);
  handleManipulative(ex, key, 'manip-column', '');
  assert.equal(renderManipulative(ex, key).match(/data-filled="true"/g)?.length, 4);
});

test('a jump advances exactly one equal interval and the next exercise starts at zero', () => {
  const ex = exercise('jumps');
  assert.match(renderManipulative(ex, 'j1'), /Estás en 0/);
  handleManipulative(ex, 'j1', 'manip-jump', '');
  assert.match(renderManipulative(ex, 'j1'), /Estás en 2/);
  for (let i = 0; i < 4; i++) handleManipulative(ex, 'j1', 'manip-jump', '');
  assert.match(renderManipulative(ex, 'j1'), /Estás en 6/);
  assert.match(renderManipulative(ex, 'j2'), /Estás en 0/);
});

test('symbolic tasks open the appropriate model only when support is requested', () => {
  const ex = exercise('inverse', 'symbol');
  assert.equal(renderManipulative(ex, 'inverse'), '');
  assert.match(renderManipulative(ex, 'inverse', true), /3 × □ = 6/);
});
