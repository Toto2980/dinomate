import type { Exercise, Lesson } from './content.ts';

export type FactorSkill = 'MUL-01' | 'MUL-02' | 'MUL-03' | 'MUL-04' | 'MUL-05' | 'DIV-01' | 'DIV-02' | 'DIV-03' | 'DIV-04';
export const factorStages = ['build', 'visual', 'symbol', 'story', 'review'] as const;
export type FactorStage = typeof factorStages[number];
export type FactorLevel = 0 | 1 | 2;
export type FactorModel = 'groups' | 'jumps' | 'array' | 'turn' | 'share' | 'pack' | 'inverse' | 'remainder';
export type FactorItem = 'egg' | 'fruit' | 'block' | 'dino';

export interface FactorScene {
  model: FactorModel;
  item: FactorItem;
  stage: FactorStage;
  level: FactorLevel;
  groups: number;
  size: number;
  total: number;
  remainder: number;
}

export const factorSkillTitles: Record<FactorSkill, string> = {
  'MUL-01': 'Armar grupos iguales',
  'MUL-02': 'Contar con saltos de 2, 5 y 10',
  'MUL-03': 'Relacionar filas y columnas',
  'MUL-04': 'Intercambiar los factores',
  'MUL-05': 'Calcular con tablas conocidas',
  'DIV-01': 'Repartir en partes iguales',
  'DIV-02': 'Formar grupos de tamaño fijo',
  'DIV-03': 'Encontrar el factor que falta',
  'DIV-04': 'Reconocer el resto',
};

export function isFactorSkill(skill: string): skill is FactorSkill {
  return Object.hasOwn(factorSkillTitles, skill);
}

export const factorLessons: Lesson[] = [
  {
    id: 'M1', skills: ['MUL-01'], title: 'Los nidos gemelos',
    description: 'Prepará grupos con la misma cantidad.',
    intro: 'Poné 2 huevos en un nido y 2 en otro. Hay 2 + 2 = 4 huevos. Para escribir «dos grupos de dos», usá la multiplicación 2 × 2.',
  },
  {
    id: 'M2', skills: ['MUL-02'], title: 'Huellas a los saltos',
    description: 'Contá de a 2, de a 5 y de a 10.',
    intro: 'Desde el cero, tres saltos de 5 llegan al 5, al 10 y al 15. Sumar 5 + 5 + 5 da lo mismo que hacer 3 × 5. El primer número dice cuántos saltos das.',
  },
  {
    id: 'M3', skills: ['MUL-03'], title: 'El taller de bloques',
    description: 'Construí rectángulos con filas iguales.',
    intro: 'Armá dos filas de 3 bloques. Cada fila agrega otros 3, así que hay 3 + 3 = 6 bloques. También podés calcular 2 × 3.',
  },
  {
    id: 'M4', skills: ['MUL-04'], title: 'El mosaico que gira',
    description: 'Girá las filas y descubrí qué se conserva.',
    intro: 'Un piso tiene 2 filas de 3 bloques. Si lo girás, ves 3 filas de 2 con los mismos 6 bloques. Por eso 2 × 3 y 3 × 2 dan el mismo total.',
  },
  {
    id: 'M5', skills: ['MUL-05'], title: 'Atajos de la cantera',
    description: 'Usá una cuenta conocida para descubrir otra.',
    intro: 'Para calcular 3 × 6 podés armar primero 3 filas de 5, que dan 15. Si agregás un bloque en cada fila, llegás a 15 + 3 = 18.',
  },
  {
    id: 'V1', skills: ['DIV-01'], title: 'Merienda en el valle',
    description: 'Repartí hasta que a todos les toque igual.',
    intro: 'Dos dinos comparten 6 frutas. Dale una a cada uno en cada vuelta. Al terminar, cada dino tiene 3. Repartir 6 entre 2 se escribe 6 ÷ 2.',
  },
  {
    id: 'V2', skills: ['DIV-02'], title: 'Refugios de la manada',
    description: 'Descubrí cuántos grupos completos entran.',
    intro: 'Hay 6 dinos y caben 3 en cada refugio. Llenás un refugio y después otro. Usaste 2 refugios. Así, 6 ÷ 3 = 2 cuenta cuántos grupos armaste.',
  },
  {
    id: 'V3', skills: ['DIV-03'], title: 'Las huellas escondidas',
    description: 'Buscá el número que completa la multiplicación.',
    intro: 'Hay 12 huevos en 3 nidos iguales. ¿3 por cuánto da 12? Como 3 × 4 = 12, sabés que 12 ÷ 3 = 4. La multiplicación permite comprobar el reparto.',
  },
  {
    id: 'V4', skills: ['DIV-04'], title: 'Los bloques que sobran',
    description: 'Avanzado · Separá los grupos completos y el resto.',
    intro: 'Con 11 bloques podés armar 2 torres de 4. Usás 8 y quedan 3 sueltos. No alcanzan para otra torre de 4. Esos 3 son el resto.',
  },
];

const models: Record<FactorSkill, FactorModel> = {
  'MUL-01': 'groups', 'MUL-02': 'jumps', 'MUL-03': 'array', 'MUL-04': 'turn', 'MUL-05': 'array',
  'DIV-01': 'share', 'DIV-02': 'pack', 'DIV-03': 'inverse', 'DIV-04': 'remainder',
};

// The pair means (number of equal collections, items per collection), including in division.
type Pair = [number, number];
const pools = new Map<string, Pair[]>();

function pairPool(skill: FactorSkill, level: FactorLevel, stage: FactorStage): Pair[] {
  const concrete = stage !== 'symbol';
  const key = [skill, level, concrete].join('/');
  const saved = pools.get(key);
  if (saved) return saved;

  let sizes = [[2, 3, 4], [2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 7, 8, 9, 10]][level];
  if (skill === 'MUL-02') sizes = [2, 5, 10];
  if (skill === 'MUL-05') sizes = [[1, 2, 5, 10], [3, 4, 5, 6], [6, 7, 8, 9, 10]][level];
  const maxGroups = [4, 7, 10][level];
  const maxPieces = concrete ? 30 : 100;
  const result: Pair[] = [];
  for (let groups = 2; groups <= maxGroups; groups++) {
    for (const size of sizes) {
      const possibleRemainder = skill === 'DIV-04' ? size - 1 : 0;
      if (groups * size + possibleRemainder > maxPieces) continue;
      if (skill === 'MUL-04' && groups === size) continue;
      result.push([groups, size]);
    }
  }
  pools.set(key, result);
  return result;
}

function sceneItem(model: FactorModel, seed: number): FactorItem {
  switch (model) {
    case 'share':
    case 'groups': return seed % 2 === 0 ? 'egg' : 'fruit';
    case 'pack': return seed % 2 === 0 ? 'dino' : 'block';
    case 'inverse':
    case 'jumps': return 'egg';
    default: return 'block';
  }
}

function pieceCount(n: number, noun: string): string {
  return n + ' ' + noun + (n === 1 ? '' : 's');
}

type Copy = { prompt: string; hint: string; guide: string };

function mentalStrategy(groups: number, size: number): string {
  if (size === 1) return 'Un bloque en cada fila. Contá las filas para saber cuántos bloques hay.';
  if (size === 2) return 'Cada fila tiene dos bloques. Sumá el número de filas dos veces para hallar el doble.';
  if (size === 5 || size === 10) return 'Calculá cuánto hay en dos filas. Juntá pares de filas y agregá una fila suelta si quedó alguna.';
  const anchor = size > 5 ? 5 : 2;
  return 'Separá cada fila en ' + anchor + ' bloques y ' + (size - anchor) + ' más. Calculá ' + groups + ' × ' + anchor +
    ' y después ' + groups + ' × ' + (size - anchor) + '. Sumá los dos resultados.';
}

function multiplicationCopy(skill: FactorSkill, scene: FactorScene): Copy {
  const { groups, size, model, item, stage } = scene;
  const symbol = stage === 'symbol';
  const story = stage === 'story' || stage === 'review';
  const product = groups + ' × ' + size;
  const calculation = '¿Cuánto es ' + product + '?';
  switch (model) {
    case 'jumps': {
      const repeated = Array(groups).fill(size).join(' + ');
      return {
        prompt: symbol ? calculation : story
          ? 'Un dino avanza ' + size + ' pasos por salto. Si da ' + groups + ' saltos desde el cero, ¿a qué número llega?'
          : 'Da ' + groups + ' saltos de ' + size + ' desde cero. ¿Dónde terminás?',
        hint: 'Cada salto avanza ' + size + '. Contá los saltos por separado de los pasos.',
        guide: 'Probá un salto por vez. El recorrido representa ' + repeated + '. También podés escribir ' + product + '. Mirá dónde termina el último salto.',
      };
    }
    case 'array':
    case 'turn': {
      const rotating = model === 'turn';
      return {
        prompt: symbol ? calculation : rotating
          ? (story ? 'El dino gira un mosaico de ' : 'Girá el mosaico de ') + groups + ' filas de ' + size + ' bloques. ¿Cuántos bloques tiene al girarlo?'
          : story ? 'Para el piso del refugio hacen falta ' + groups + ' filas de ' + pieceCount(size, 'bloque') + '. ¿Cuántos bloques hay que llevar?'
          : 'Armá ' + groups + ' filas de ' + pieceCount(size, 'bloque') + '. ¿Cuántos bloques hay?',
        hint: rotating ? 'Mirá una fila antes y después de girar el mosaico.'
          : 'Completá una fila y fijate cuántas filas iguales hay.',
        guide: rotating ? 'Seguí un bloque al girar la figura. Las columnas pasan a ser filas. Podés calcular ' + product + ' o ' + size + ' × ' + groups + '.'
          : skill === 'MUL-05' ? mentalStrategy(groups, size)
          : 'Cada fila aporta ' + pieceCount(size, 'bloque') + '. Sumá una fila por vez o multiplicá la cantidad de filas por la de bloques en cada fila.',
      };
    }
    default: {
      const food = item === 'fruit';
      const container = food ? 'dino' : 'nido';
      const object = food ? 'fruta' : 'huevo';
      return {
        prompt: symbol ? calculation : story
          ? (food ? 'Hoy comen ' : 'Hay ') + pieceCount(groups, container) + '. Cada ' + container + (food ? ' necesita ' : ' tiene ') +
            pieceCount(size, object) + '. ¿Cuánt' + (food ? 'as frutas hacen falta?' : 'os huevos hay en total?')
          : food ? 'Dale ' + pieceCount(size, object) + ' a cada uno de los ' + pieceCount(groups, container) + '. ¿Cuántas frutas hacen falta?'
          : 'Poné ' + pieceCount(size, object) + ' en cada uno de los ' + pieceCount(groups, container) + '. ¿Cuántos huevos hay en total?',
        hint: 'Prepará un grupo de ' + size + '. Los demás grupos llevan la misma cantidad.',
        guide: 'Revisá los ' + pieceCount(groups, container) + ' uno por uno. Sumá ' + size + ' por cada grupo completo. Eso se escribe ' + product + '.',
      };
    }
  }
}

function divisionCopy(scene: FactorScene): Copy {
  const { groups, size, total, model, item, stage } = scene;
  const symbol = stage === 'symbol';
  const story = stage === 'story' || stage === 'review';
  const food = item === 'fruit';
  const object = food ? 'frutas' : 'huevos';
  const each = food ? 'dino' : 'nido';
  switch (model) {
    case 'share':
    case 'inverse': {
      const calculation = total + ' ÷ ' + groups;
      return {
        prompt: symbol ? '¿Cuánto es ' + calculation + '?' : story
          ? 'La manada tiene ' + total + ' ' + object + ' para ' + groups + ' ' + each + 's. Si reparte por igual, ¿qué cantidad toca en cada ' + each + '?'
          : 'Repartí ' + total + ' ' + object + ' por igual entre ' + groups + ' ' + each + 's. ¿Cuánt' + (food ? 'as frutas come cada dino?' : 'os huevos quedan en cada nido?'),
        hint: model === 'inverse' ? 'Pensá qué número multiplicado por ' + groups + ' puede dar ' + total + '.'
          : 'Dale una pieza a cada ' + each + ' antes de empezar otra vuelta.',
        guide: model === 'inverse' ? 'Armá ' + groups + ' grupos iguales y probá una cantidad por grupo. Multiplicá ' + groups + ' por esa cantidad. Ajustala hasta llegar a ' + total + '.'
          : 'Hacé vueltas completas hasta repartir todo. Comprobá que todos tengan lo mismo y contá las piezas de un solo ' + each + '.',
      };
    }
    case 'remainder': return {
      prompt: symbol ? 'Al dividir ' + total + ' entre ' + size + ', ¿cuál es el resto?' :
        'El dino arma torres de ' + size + ' bloques con ' + total + ' bloques. ¿Cuántos bloques quedan sueltos?',
      hint: 'Usá todos los grupos completos que puedas. Después mirá afuera de las torres.',
      guide: 'Completá torres de ' + size + ' hasta que no alcance para otra. Contá solamente los bloques sueltos. Si hay ' + size + ' o más sueltos, todavía podés armar otra.',
    };
    default: {
      const shelter = item === 'dino';
      return {
        prompt: symbol ? '¿Cuánto es ' + total + ' ÷ ' + size + '?' : shelter
          ? 'Llegan ' + total + ' dinos y entran ' + size + ' por refugio. ¿Cuántos refugios llenan?'
          : 'Hay ' + total + ' bloques. Cada torre lleva ' + size + ' bloques. ¿Cuántas torres completas podés armar?',
        hint: 'Separá un grupo de ' + size + '. Armá otro igual mientras alcancen las piezas.',
        guide: 'Armá grupos completos usando todas las piezas. Cada grupo vale un ' + (shelter ? 'refugio' : 'conjunto de bloques') +
          '. Contá los grupos que formaste para saber cuántos entran.',
      };
    }
  }
}

export function generateFactor(skill: FactorSkill, seed: number, avoid?: Exercise, requestedStage?: FactorStage, requestedLevel?: FactorLevel): Exercise {
  const previous = avoid?.skill === skill ? avoid.factor : undefined;
  const stage = requestedStage ?? previous?.stage ?? 'build';
  const level = requestedLevel ?? previous?.level ?? 0;
  const integer = Number.isSafeInteger(seed) ? seed : 0;
  const pool = pairPool(skill, level, stage);
  const start = ((integer % pool.length) + pool.length) % pool.length;
  const model = models[skill];
  const multiply = skill.startsWith('MUL');
  for (let offset = 0; offset < pool.length; offset++) {
    const [groups, size] = pool[(start + offset) % pool.length];
    const remainder = model === 'remainder' && integer % 5 !== 0 ? 1 + Math.abs(integer % (size - 1)) : 0;
    const total = groups * size + remainder;
    const a = multiply ? groups : total;
    const pack = model === 'pack' || model === 'remainder';
    const b = multiply || pack ? size : groups;
    if (previous && avoid && a === avoid.a && b === avoid.b) continue;
    if (previous && avoid && multiply && a === avoid.b && b === avoid.a) continue;
    const scene: FactorScene = { groups, size, total, remainder, model, stage, level, item: sceneItem(model, integer) };
    const copy = multiply ? multiplicationCopy(skill, scene) : divisionCopy(scene);
    return {
      ...copy, skill, a, b, operator: multiply ? '×' : '÷', kind: 'factors', factor: scene,
      id: [skill, stage, level, a, b, scene.item].join(':'),
      answer: multiply ? total : model === 'remainder' ? remainder : pack ? groups : size,
    };
  }
  throw new Error('El catálogo de ' + skill + ' necesita al menos dos variantes distintas.');
}

export const factorDiagnostic = [
  generateFactor('MUL-01', 1, undefined, 'build'),
  generateFactor('MUL-03', 3, undefined, 'visual'),
  generateFactor('DIV-01', 2, undefined, 'build'),
  generateFactor('DIV-02', 4, undefined, 'visual'),
].map((exercise, index) => ({ ...exercise, id: 'F0' + (index + 1) }));
