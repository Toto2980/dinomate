import { factorLessons, factorSkillTitles, generateFactor, isFactorSkill } from './factors.ts';
import type { FactorLevel, FactorScene, FactorSkill, FactorStage } from './factors.ts';
export { factorDiagnostic, factorStages, isFactorSkill } from './factors.ts';
export type { FactorItem, FactorLevel, FactorModel, FactorScene, FactorSkill, FactorStage } from './factors.ts';

export const contentVersion = 2;
type LegacySkill = 'NUM-01' | 'SUM-01' | 'SUM-02' | 'SUM-03' | 'RES-01' | 'RES-02' | 'RES-03' | 'PRO-01';
export type Skill = LegacySkill | FactorSkill;
type Kind = 'count' | 'compare' | 'join' | 'remove' | 'line' | 'number' | 'story' | 'factors';
type Operator = '+' | '-' | '?' | '×' | '÷';
type Manipulative = 'egg' | 'fruit';

export interface Exercise {
  id: string;
  skill: Skill;
  prompt: string;
  answer: number;
  kind: Kind;
  a: number;
  b: number;
  operator: Operator;
  hint: string;
  guide: string;
  choices?: number[];
  object?: Manipulative;
  factor?: FactorScene;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  skills: Skill[];
  intro?: string;
}

export const skillTitles: Record<Skill, string> = {
  'NUM-01': 'Contar y comparar',
  'SUM-01': 'Sumar hasta 10',
  'SUM-02': 'Sumar sin cruzar el 10',
  'SUM-03': 'Sumar cruzando el 10',
  'RES-01': 'Restar hasta 10',
  'RES-02': 'Restar sin cruzar el 10',
  'RES-03': 'Restar cruzando el 10',
  'PRO-01': 'Resolver problemas',
  ...factorSkillTitles,
};

export const lessons: Lesson[] = [
  { id: 'L1', title: 'Juntar huevos', description: 'Contá y reuní dos grupos.', skills: ['SUM-01', 'NUM-01'],
    intro: 'Un nido tiene 3 huevos y otro tiene 2. El de 3 tiene más. Si los juntás y contás de a uno, hay 5. Eso es 3 + 2 = 5.' },
  { id: 'L2', title: 'Alimentar dinosaurios', description: 'Sumá cantidades de hasta 20.', skills: ['SUM-02'],
    intro: 'El dino tiene 12 hojas y encuentra 3 más. Empezá en 12 y seguí contando 13, 14, 15. Ahora tiene 15 hojas.' },
  { id: 'L3', title: 'Construir el puente', description: 'Llegá al 10 y seguí con los saltos.', skills: ['SUM-03'],
    intro: 'Para sumar 8 + 5, avanzá 2 desde el 8 y llegás al 10. Todavía quedan 3 de los 5 pasos. Con esos 3 llegás a 13.' },
  { id: 'L4', title: 'Quitar frutas', description: 'Sacá algunas y contá las que quedan.', skills: ['RES-01'],
    intro: 'Tenés 7 frutas. Si separás 2 para el dino, te quedan 5. Podés comprobarlo contando las que quedaron. Eso es 7 − 2 = 5.' },
  { id: 'L5', title: 'Volver a la cueva', description: 'Retrocedé en la recta hasta la cueva.', skills: ['RES-02', 'RES-03'],
    intro: 'Desde el 13, volver 2 pasos te lleva al 11. Para volver 5, primero retrocedé 3 hasta el 10 y después 2 más. Llegás al 8.' },
  { id: 'L6', title: 'Rescate en la selva', description: 'Resolvé historias con todo lo que practicaste.', skills: ['PRO-01', 'SUM-03', 'RES-03'],
    intro: 'Si tenés 8 hojas y traés 5, juntás 13. Si después sacás 5, volvés a tener 8. ¿Cuántas te faltan para llegar de 8 a 13? Las mismas 5 hojas.' },
  ...factorLessons,
];

function count(a: number): Exercise {
  return {
    id: 'NUM-01:contar:' + a,
    skill: 'NUM-01', a, b: 0, answer: a, operator: '?', kind: 'count',
    object: 'egg',
    prompt: '¿Cuántos huevos hay?',
    hint: 'Señalá los huevos de a uno.',
    guide: 'Tocá cada huevo mientras contás. El último número que digas es el total. Si el nido está vacío, hay cero.',
  };
}

function compare(a: number, b: number): Exercise {
  return {
    id: 'NUM-01:comparar:' + a + ':' + b,
    skill: 'NUM-01', a, b, answer: Math.max(a, b), operator: '?', kind: 'compare',
    prompt: '¿Cuál es mayor, ' + a + ' o ' + b + '?',
    hint: 'Buscá los dos números en la recta.',
    guide: 'Imaginate que contás desde cero. De estos dos números, el que nombrás después queda más a la derecha y es el mayor.',
    choices: [a, b],
  };
}

function addition(skill: Skill, a: number, b: number, kind: Kind, object: Manipulative = 'egg'): Exercise {
  let prompt = '¿Cuánto es ' + a + ' + ' + b + '?';
  let hint = 'Empezá en ' + a + ' y avanzá ' + b + ' pasos.';
  let guide = 'Ubicá el ' + a + ' como punto de partida. Contá solo los pasos hacia adelante. Anotá el número donde terminás.';
  if (kind === 'join') {
    const pieces = object === 'egg' ? 'huevos' : 'frutas';
    prompt = object === 'egg'
      ? 'Juntá los dos grupos. ¿Cuántos huevos hay en total?'
      : 'Juntá los dos grupos. ¿Cuántas frutas hay en total?';
    hint = 'Juntá los grupos y contá cada pieza una vez.';
    guide = 'Contá el primer grupo de ' + pieces + '. Seguí contando en el segundo desde donde quedaste. Si un grupo está vacío, seguí con el otro.';
  }
  if (skill === 'SUM-03') {
    const toTen = 10 - a;
    hint = 'Desde ' + a + ', hacé ' + toTen + ' pasos para llegar al 10.';
    guide = 'Ya hiciste ' + toTen + ' de los ' + b + ' pasos. Hacé los ' + (b - toTen) + ' que faltan desde el 10 y anotá dónde llegaste.';
  }
  if (kind === 'story') {
    prompt = 'Hay ' + quantity(a, 'hoja') + ' en el nido. El dino trae ' + b + ' más. ¿Cuántas hojas hay ahora?';
    hint = 'Mostrá las hojas del nido y las que trae el dino.';
    guide = 'Dibujá un grupo de ' + a + ' y otro de ' + b + '. Juntalos y contá todas las hojas, una vez cada una.';
  }
  return {
    id: skill + ':+:' + a + ':' + b,
    skill, a, b, kind, operator: '+', answer: a + b, prompt, hint, guide,
    object: kind === 'join' ? object : undefined,
  };
}

function subtraction(skill: Skill, a: number, b: number, kind: Kind, object: Manipulative = 'fruit'): Exercise {
  let prompt = '¿Cuánto es ' + a + ' − ' + b + '?';
  let hint = 'Empezá en ' + a + ' y volvé ' + b + ' pasos.';
  let guide = 'Ubicá el ' + a + ' como punto de partida. Contá solo los pasos hacia atrás. Anotá el número donde terminás.';
  if (kind === 'remove') {
    const noun = object === 'fruit' ? 'fruta' : 'huevo';
    prompt = 'Hay ' + quantity(a, noun) + '. Sacá ' + b + '. ¿Qué cantidad queda?';
    hint = 'Marcá qué vas a sacar: ' + quantity(b, noun) + '.';
    guide = 'Empezá con el grupo de ' + quantity(a, noun) + '. Tocá para sacar ' + quantity(b, noun) + ' y contá solamente lo que quedó.';
  }
  if (skill === 'RES-03') {
    const toTen = a - 10;
    hint = 'Desde ' + a + ', retrocedé ' + toTen + ' pasos hasta el 10.';
    guide = 'Ya volviste ' + toTen + ' de los ' + b + ' pasos. Retrocedé los ' + (b - toTen) + ' que faltan y anotá a qué número llegaste.';
  }
  if (kind === 'story') {
    prompt = 'Hay ' + quantity(a, 'fruta') + '. El dino come ' + b + '. ¿Cuántas frutas quedan?';
    hint = 'Mostrá las frutas y separá las que come el dino.';
    guide = 'Dibujá ' + a + ' frutas y tachá ' + b + '. Después contá solamente las que no tachaste.';
  }
  return {
    id: skill + ':-:' + a + ':' + b,
    skill, a, b, kind, operator: '-', answer: a - b, prompt, hint, guide,
    object: kind === 'remove' ? object : undefined,
  };
}

function quantity(count: number, noun: string): string {
  return count + ' ' + noun + (count === 1 ? '' : 's');
}

function missing(a: number, b: number): Exercise {
  return {
    id: 'PRO-01:faltan:' + a + ':' + b,
    skill: 'PRO-01', a, b, answer: b - a, operator: '?', kind: 'story',
    prompt: 'Hay ' + quantity(a, 'fruta') + ' y el dino necesita ' + b + '. ¿Cuántas faltan?',
    hint: 'Empezá en ' + a + ' y seguí contando hasta llegar a ' + b + '.',
    guide: 'Arrancá en ' + a + '. Levantá un dedo o tocá una marca por cada paso hasta el ' + b + '. Respondé cuántos pasos hiciste.',
  };
}

export const diagnostic: Exercise[] = [
  count(7),
  compare(12, 9),
  { ...addition('SUM-01', 3, 4, 'join', 'fruit'), prompt: 'Juntá 3 y 4 frutas. ¿Cuántas hay en total?' },
  addition('SUM-01', 6, 2, 'number'),
  addition('SUM-02', 12, 4, 'number'),
  addition('SUM-03', 8, 5, 'line'),
  { ...subtraction('RES-01', 8, 3, 'remove', 'egg'), prompt: 'De 8 huevos, quitá 3. ¿Cuántos quedan?' },
  subtraction('RES-02', 16, 4, 'number'),
  subtraction('RES-03', 13, 5, 'line'),
  missing(7, 12),
].map((exercise, index) => ({ ...exercise, id: 'D' + String(index + 1).padStart(2, '0') }));

function orderKey(id: string): number {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function buildCatalog(): Record<LegacySkill, Exercise[]> {
  const catalog: Record<LegacySkill, Exercise[]> = {
    'NUM-01': [], 'SUM-01': [], 'SUM-02': [], 'SUM-03': [],
    'RES-01': [], 'RES-02': [], 'RES-03': [], 'PRO-01': [],
  };

  for (let a = 0; a <= 20; a += 1) {
    catalog['NUM-01'].push(count(a));
    for (let b = 0; b <= 20; b += 1) {
      const sum = a + b;
      const difference = a - b;

      if (a !== b) catalog['NUM-01'].push(compare(a, b));
      if (sum <= 10) catalog['SUM-01'].push(addition('SUM-01', a, b, 'join'));
      if (a >= 10 && sum <= 20) catalog['SUM-02'].push(addition('SUM-02', a, b, 'number'));
      if (a < 10 && b < 10 && sum > 10) catalog['SUM-03'].push(addition('SUM-03', a, b, 'line'));
      if (a <= 10 && difference >= 0) catalog['RES-01'].push(subtraction('RES-01', a, b, 'remove'));
      if (a > 10 && difference >= 10) catalog['RES-02'].push(subtraction('RES-02', a, b, 'line'));
      if (a > 10 && difference >= 0 && difference < 10) catalog['RES-03'].push(subtraction('RES-03', a, b, 'line'));

      if (a >= 1 && b >= 1 && sum <= 20) catalog['PRO-01'].push(addition('PRO-01', a, b, 'story'));
      if (b >= 1 && difference >= 0) catalog['PRO-01'].push(subtraction('PRO-01', a, b, 'story'));
      if (a < b) catalog['PRO-01'].push(missing(a, b));
    }
  }

  for (const entries of Object.values(catalog)) entries.sort((left, right) => orderKey(left.id) - orderKey(right.id));
  return catalog;
}

const catalog = buildCatalog();

function repeatsOperands(candidate: Exercise, original: Exercise): boolean {
  if (candidate.a === original.a && candidate.b === original.b) return true;
  const orderDoesNotMatter = (candidate.operator === '+' && original.operator === '+')
    || (candidate.kind === 'compare' && original.kind === 'compare');
  return orderDoesNotMatter && candidate.a === original.b && candidate.b === original.a;
}

export function generate(skill: Skill, seed: number, avoid?: Exercise, stage?: FactorStage, level?: FactorLevel): Exercise {
  if (isFactorSkill(skill)) return generateFactor(skill, seed, avoid, stage, level);
  const entries = catalog[skill];
  const integer = Number.isFinite(seed) ? Math.trunc(seed) : 0;
  let index = ((integer % entries.length) + entries.length) % entries.length;
  if (avoid) {
    while (repeatsOperands(entries[index], avoid)) index = (index + 1) % entries.length;
  }
  const exercise = entries[index];
  return exercise.choices ? { ...exercise, choices: [...exercise.choices] } : { ...exercise };
}
