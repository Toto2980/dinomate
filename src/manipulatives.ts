import type { Exercise, FactorItem, FactorScene } from './content.ts';

type Move = { action: string; target: number };
type Workspace = { key: string; moves: Move[]; turned: boolean };
let current: Workspace = { key: '', moves: [], turned: false };

const themes = {
  egg: { one: 'huevo', many: 'huevos', holder: 'Nido' },
  fruit: { one: 'fruta', many: 'frutas', holder: 'Dino' },
  block: { one: 'bloque', many: 'bloques', holder: 'Torre' },
  dino: { one: 'dino', many: 'dinos', holder: 'Refugio' },
} as const;

function workbench(key: string): Workspace {
  if (current.key === key) return current;
  current = { key, moves: [], turned: false };
  // Only the current arrangement is kept, in this tab; it isn't evidence of an answer.
  try {
    const saved = JSON.parse(sessionStorage.getItem('dinomate:objects:' + location.pathname) ?? 'null');
    if (saved?.key === key && Array.isArray(saved.moves) && saved.moves.length <= 100
      && saved.moves.every((move: Move) => move && typeof move.action === 'string' && Number.isInteger(move.target))) {
      current = { key, moves: saved.moves, turned: saved.turned === true };
    }
  } catch { /* The activity also works with storage unavailable. */ }
  return current;
}

function persist(board: Workspace) {
  try { sessionStorage.setItem('dinomate:objects:' + location.pathname, JSON.stringify(board)); }
  catch { /* In-memory pieces remain available. */ }
}

function isArrayModel(scene: FactorScene) {
  return scene.model === 'array' || scene.model === 'turn';
}

function isSharing(scene: FactorScene) {
  return scene.model === 'share' || scene.model === 'inverse';
}

function totalPlaced(marks: number[]) {
  return marks.reduce((sum, value) => sum + value, 0);
}

function addLine(scene: FactorScene, marks: number[], isRow: boolean) {
  const lines = isRow ? scene.groups : scene.size;
  const length = isRow ? scene.size : scene.groups;
  for (let line = 0; line < lines; line++) {
    const indices = Array.from({ length }, (_, offset) => isRow ? line * scene.size + offset : offset * scene.size + line);
    if (indices.some(index => !marks[index])) {
      for (const index of indices) marks[index] = 1;
      return true;
    }
  }
  return false;
}

function movePieces(scene: FactorScene, marks: number[], move: Move): boolean {
  if (isArrayModel(scene)) {
    if (move.action === 'row' || move.action === 'column') return addLine(scene, marks, move.action === 'row');
    return false;
  }
  if (scene.model === 'pack' || scene.model === 'remainder' || scene.model === 'jumps') {
    const action = scene.model === 'jumps' ? 'jump' : 'pack';
    if (move.action !== action || marks[0] >= scene.groups) return false;
    marks[0]++;
    return true;
  }
  const remaining = scene.total - totalPlaced(marks);
  if (remaining <= 0) return false;
  const share = isSharing(scene);
  if (move.action === 'place') {
    if (move.target < 0 || move.target >= marks.length || (!share && marks[move.target] >= scene.size)) return false;
    marks[move.target]++;
    return true;
  }
  if (move.action !== 'round' || (share && remaining < scene.groups)) return false;
  for (let index = 0; index < marks.length; index++) {
    if (share || marks[index] < scene.size) marks[index]++;
  }
  return true;
}

function positions(scene: FactorScene, board: Workspace) {
  const length = isArrayModel(scene) ? scene.total : scene.model === 'groups' || isSharing(scene) ? scene.groups : 1;
  const marks: number[] = Array(length).fill(0);
  for (const move of board.moves) movePieces(scene, marks, move);
  return marks;
}

export function handleManipulative(exercise: Exercise, key: string, action: string, value = '') {
  const scene = exercise.factor;
  if (!scene || !action.startsWith('manip-')) return false;
  const board = workbench(key + '/' + exercise.id);
  let kind = action.slice('manip-'.length);
  if (kind === 'undo') {
    board.moves.pop();
  } else if (kind === 'turn' && scene.model === 'turn') {
    board.turned = !board.turned;
  } else {
    if (board.turned && kind === 'row') kind = 'column';
    else if (board.turned && kind === 'column') kind = 'row';
    const target = Number(value);
    if (!Number.isInteger(target)) return false;
    const move = { action: kind, target };
    if (movePieces(scene, positions(scene, board), move)) board.moves.push(move);
  }
  persist(board);
  return true;
}

function button(label: string, action: string, disabled: boolean, extra = '') {
  return `<button type="button" class="button secondary" data-action="manip-${action}" ${extra} ${disabled ? 'disabled' : ''}>${label}</button>`;
}

function amount(item: FactorItem, count: number) {
  return count + ' ' + (count === 1 ? themes[item].one : themes[item].many);
}

function tokens(item: FactorItem, count: number) {
  const piece = `<i class="factor-token token-${item}" aria-hidden="true">${item === 'dino' ? '🦕' : ''}</i>`;
  return piece.repeat(count);
}

function reserve(scene: FactorScene, count: number) {
  const summary = (count === 1 ? 'Queda ' : 'Quedan ') + amount(scene.item, count);
  return `<div class="factor-reserve"><p aria-live="polite">${summary} en la reserva.</p>
    <div class="factor-pieces" aria-hidden="true">${tokens(scene.item, count)}</div></div>`;
}

function piles(scene: FactorScene, marks: number[]) {
  const share = isSharing(scene);
  const remaining = scene.total - totalPlaced(marks);
  const theme = themes[scene.item];
  const pileButtons = marks.map((count, index) => {
    const holder = theme.holder + ' ' + (index + 1);
    const disabled = (share ? remaining <= 0 : count >= scene.size);
    const pieces = tokens(scene.item, count);
    return `<button class="factor-pile" data-action="manip-place" data-value="${index}" type="button"
      aria-label="${holder}, ${amount(scene.item, count)}. Agregar una pieza" ${disabled ? 'disabled' : ''}>
      <strong>${holder}</strong><span class="factor-pieces" aria-hidden="true">${pieces}</span><span>${amount(scene.item, count)}</span></button>`;
  }).join('');
  const instruction = share ? 'Tocá un grupo para repartir una pieza.' : 'Tocá cada grupo para poner sus piezas.';
  let thinking = marks.join(' + ');
  if (remaining === 0 && !share) thinking += ' = ' + scene.groups + ' × ' + scene.size;
  if (share) {
    thinking = remaining > 0 ? 'Buscá que cada grupo reciba la misma cantidad.'
      : marks.every(count => count === marks[0]) ? 'Todos recibieron lo mismo. Contá las piezas de un grupo.'
      : 'Hay distintas cantidades. Deshacé una jugada y probá otro reparto.';
  }
  const round = share ? 'Dar una a cada grupo' : 'Agregar una a cada grupo incompleto';
  const relation = scene.model === 'inverse' ? `<p class="factor-equation">${scene.groups} × □ = ${scene.total}</p>` : '';
  return `<p>${instruction}</p>${share ? reserve(scene, remaining) : ''}<div class="factor-piles">${pileButtons}</div>
    <p class="factor-thinking" aria-live="polite">${thinking}</p>${relation}
    ${button(round, 'round', share ? remaining < scene.groups : remaining === 0)}`;
}

function bundles(scene: FactorScene, completed: number) {
  const remaining = scene.total - completed * scene.size;
  const built = Array.from({ length: completed }, (_, index) => `<div class="factor-bundle" role="group"
    aria-label="Grupo ${index + 1}, ${amount(scene.item, scene.size)}"><span class="factor-pieces" aria-hidden="true">
    ${tokens(scene.item, scene.size)}</span></div>`).join('');
  return `${reserve(scene, remaining)}<div class="factor-bundles">${built}</div>
    ${button('Formar un grupo de ' + scene.size, 'pack', remaining < scene.size)}
    ${remaining < scene.size ? '<p class="factor-thinking">Compará lo que quedó con el tamaño de un grupo.</p>' : ''}`;
}

function rectangle(scene: FactorScene, marks: number[], turned: boolean) {
  const rows = turned ? scene.size : scene.groups;
  const cols = turned ? scene.groups : scene.size;
  const cells = Array.from({ length: scene.total }, (_, index) => {
    const source = turned ? (index % cols) * scene.size + Math.floor(index / cols) : index;
    return `<span class="factor-cell" data-filled="${Boolean(marks[source])}">${marks[source] ? tokens(scene.item, 1) : ''}</span>`;
  }).join('');
  const placed = totalPlaced(marks);
  const shape = rows + (rows === 1 ? ' fila de ' : ' filas de ') + cols;
  const full = placed === scene.total;
  return `<p class="factor-thinking" aria-live="polite">${shape} · ${amount(scene.item, placed)} en el tablero.</p>
    <div class="factor-grid" aria-hidden="true" style="--factor-cols:${cols}">${cells}</div>
    <div class="factor-controls">${button('Completar una fila', 'row', full)}${button('Completar una columna', 'column', full)}
    ${scene.model === 'turn' ? button('Girar el tablero', 'turn', false, `aria-pressed="${turned}"`) : ''}</div>`;
}

function jumps(scene: FactorScene, progress: number) {
  const marks = Array.from({ length: scene.groups + 1 }, (_, index) =>
    `<span class="factor-tick" ${index === progress ? 'aria-current="step"' : ''}>${index <= progress ? index * scene.size : '·'}</span>`).join('');
  return `<p>Tocá para saltar de ${scene.size} en ${scene.size}.</p>
    <div class="factor-track" aria-hidden="true">${marks}</div>
    <p class="factor-thinking" aria-live="polite">Estás en ${progress * scene.size}. Saltos dados: ${progress} de ${scene.groups}.</p>
    ${button('Saltar ' + scene.size, 'jump', progress >= scene.groups)}`;
}

export function renderManipulative(exercise: Exercise, key: string, support = false) {
  const scene = exercise.factor;
  if (!scene || (scene.stage === 'symbol' && !support)) return '';
  const board = workbench(key + '/' + exercise.id);
  const marks = positions(scene, board);
  let content = '';
  switch (scene.model) {
    case 'array':
    case 'turn': content = rectangle(scene, marks, board.turned); break;
    case 'pack':
    case 'remainder': content = bundles(scene, marks[0]); break;
    case 'jumps': content = jumps(scene, marks[0]); break;
    default: content = piles(scene, marks);
  }
  return `<section class="factor-workshop" aria-label="Mesa de exploración">${content}
    <div class="factor-tools">${button('Deshacer una jugada', 'undo', !board.moves.length)}</div></section>`;
}
