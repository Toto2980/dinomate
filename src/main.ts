import './style.css';
import './manipulatives.css';
import { handleManipulative, renderManipulative } from './manipulatives.ts';
import { lessons, skillTitles } from './content.ts';
import type { Exercise, Skill } from './content.ts';
import {
  actor, adaptation, currentExercise, dailyCount, dailyLimit, initialState, stats, suggestedLesson, suggestedFactorLesson, operationStats, canMixed,
} from './state.ts';
import type { Action, State } from './state.ts';
import { loadProgress, openProgress, saveAction } from './storage.ts';
import { prepareOffline } from './offline.ts';

type View = 'welcome' | 'intro' | 'path' | 'mode' | 'practice' | 'checkpoint' | 'summary' | 'rest' | 'adult-gate' | 'adults';
const root = document.querySelector<HTMLDivElement>('#app')!;
type Track = 'base' | 'multiply' | 'divide' | 'mixed';
const tracks = { base: 'Suma y resta', multiply: 'Multiplicación', divide: 'División', mixed: 'Repaso combinado' };
const trackIcon = { base: '＋ −', multiply: '×', divide: '÷', mixed: '✦' };
const lessonTrack = (id: string): Track => id === 'MIX' ? 'mixed' : id.startsWith('M') ? 'multiply' : id.startsWith('V') ? 'divide' : 'base';
let track: Track = 'base';
const nodeIcons = ['🥚', '🌿', '🪵', '🍊', '⛰️', '🧭'];
const asset = (path: string) => import.meta.env.BASE_URL + path;
const escape = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
let view: View = 'welcome';
let state: State = initialState();
let db: IDBDatabase;
let busy = false;
let errorNotice = '';
let offlineReady = false;
let selectedLesson = 'L1';
let summaryTitle = '';
let helpOpen = false;
let answerText = '';
let merged = false;
let selectedObjects = new Set<number>();
let lineSteps = 0;
let voices: SpeechSynthesisVoice[] = [];

const button = (label: string, action: string, style = 'primary', attributes = '') =>
  `<button class="button ${style}" type="button" data-action="${action}" ${attributes}>${label}</button>`;
const dino = () => `<img class="hero-art" src="${asset(view === 'rest' ? 'dino-sleep.svg' : 'dino.svg')}" alt="" width="460" height="340" fetchpriority="high">`;
const hero = (title: string, label: string, message: string, extra = '') =>
  `<section class="hero"><div class="hero-copy"><p class="eyebrow">${label}</p><h1 tabindex="-1">${title}</h1>
      <p>${message}</p>${extra}</div>${dino()}</section>`;

function topbar() {
  const status = offlineReady ? '<span class="offline">Listo sin conexión</span>' : '';
  const sound = button(state.audio ? 'Voz activada' : 'Voz silenciada', 'audio', 'quiet', `aria-pressed="${state.audio}"`);
  return `<header class="topbar"><div class="brand"><span class="brand-icon" aria-hidden="true">✦</span> DinoMate</div>
    <div class="topbar-actions">${status}${view === 'welcome' ? '' : sound}</div></header>`;
}

function welcome() {
  const form = `<form class="name-form" data-form="name">
    <label for="dino-name">¿Cómo se llama tu dino?</label>
    <input id="dino-name" name="name" type="text" maxlength="24" placeholder="Nombre del dino" autocomplete="off" required>
    <button class="button primary" type="submit">Entrar al valle <span aria-hidden="true">→</span></button>
  </form>`;
  return hero('Valle de los dinos', 'Aventura de matemáticas',
    'Tu dino te espera. ¿Qué nombre le vas a poner?', form);
}

function path() {
  const done = dailyCount(state);
  const active = state.active && state.active.lesson ? state.active : null;
  const suggestion = track === 'multiply' || track === 'divide'
    ? suggestedFactorLesson(state, track) : state.diagnosticDone ? suggestedLesson(state) : '';
  const extra = `<span class="daily-label">${done} de ${dailyLimit} lecciones hoy</span>`;
  const nodes = lessons.filter(lesson => lessonTrack(lesson.id) === track && lesson.id !== 'MIX').map((lesson, index) => {
    const complete = state.completions.some(entry => entry.lesson === lesson.id);
    const current = active?.lesson === lesson.id;
    const recommended = suggestion === lesson.id;
    const label = current ? 'Retomar' : recommended ? 'Sugerida' : complete ? 'Hecha' : 'Jugar';
    return `<li><button type="button" class="node ${complete ? 'complete' : ''} ${recommended ? 'recommended' : ''}"
      data-action="lesson" data-value="${lesson.id}" ${active && !current || done >= dailyLimit ? 'disabled' : ''}>
      <span class="node-icon" aria-hidden="true">${track === 'base' ? nodeIcons[index] : (track === 'multiply' ? ['🪺','🦘','🧱','🔄','🌿'] : ['🍊','🏕️','🔎','🥚'])[index]}</span>
      <span class="node-copy"><strong>${lesson.title}</strong><small>${lesson.description}</small></span>
      <span class="node-status">${label}</span></button></li>`;
  }).join('');
  const explore = track !== 'base' || state.diagnosticDone || active ? '' :
    `<aside class="panel path-card"><div><h2>Primera exploración</h2><p>Probá algunas ideas para elegir por dónde empezar.</p></div>
      ${button(state.exploration ? 'Retomar exploración' : 'Explorar', 'explore', 'secondary')}</aside>`;
  const paused = active ? `<div class="panel path-card"><p>Tenés una lección empezada.</p>
    <div class="actions">${button('Retomar', 'resume', 'secondary')}${button('Terminar la lección', 'end', 'quiet')}</div></div>` : '';
  const restLink = done >= dailyLimit ? button('Ir al descanso', 'rest', 'primary') : '';
  const supplemental = (track === 'multiply' || track === 'divide') && !active && !state.factorDiagnosticDone
    ? '<aside class="panel path-card"><div><h2>Explorar grupos y repartos</h2><p>Cuatro desafíos para descubrir por dónde empezar.</p></div>' +
      button(state.factorExploration ? 'Retomar los desafíos' : 'Probar los desafíos', 'explore-factors', 'secondary') + '</aside>' : '';
  const selector = '<nav class="track-nav" aria-label="Recorridos">' + (Object.keys(tracks) as Track[]).map(key =>
    button('<span aria-hidden="true">' + trackIcon[key] + '</span>' + tracks[key], 'track', 'track-button',
      'data-value="' + key + '" aria-pressed="' + (track === key) + '"')).join('') + '</nav>';
  const mixed = '<div class="panel path-card"><div><h3>Una vuelta por lo aprendido</h3><p>' +
    (canMixed(state) ? 'Volvé a practicar ideas que ya conociste en el valle.' : 'Primero visitá una lección para conocer una idea.') +
    '</p></div>' + button('Jugar el repaso', 'lesson', 'primary',
      'data-value="MIX"' + (!canMixed(state) || active || done >= dailyLimit ? ' disabled' : '')) + '</div>';
  return hero('El camino del valle', 'Mapa de exploración', 'Explorá el valle con ' + escape(state.name) + '.', extra) +
    selector + `<section class="path-section" aria-labelledby="camino"><div class="section-head"><h2 id="camino">${track === 'base' ? 'Suma y resta hasta 20' : tracks[track]}</h2>${restLink}</div>
      ${paused}${explore}${supplemental}${track === 'mixed' ? mixed : '<ol class="path">' + nodes + '</ol>'}</section>`;
}

function mode() {
  const lesson = lessons.find(item => item.id === selectedLesson) ?? { title: 'Repaso combinado', intro: 'En cada desafío, fijate qué cambia y elegí cómo representarlo.' };
  return `<section class="panel route-panel"><p class="eyebrow">Antes de jugar</p><h1 tabindex="-1">${lesson.title}</h1>
    ${lesson.intro ? '<div class="lesson-intro"><p>' + lesson.intro + '</p>' + (state.audio && voices.length ? button('Escuchar explicación', 'speak-intro', 'quiet') : '') + '</div>' : ''}<p>¿Cómo querés jugar?</p><div class="mode-grid">
      ${button('<strong>Solo</strong><small>Jugá a tu ritmo.</small>', 'solo', 'primary')}
      ${button('<strong>Con alguien</strong><small>Jugá por turnos con una persona adulta.</small>', 'together', 'secondary')}
    </div>${button('Volver al camino', 'path', 'quiet')}</section>`;
}

function objectGroup(count: number, first: number, symbol: string, label: string) {
  if (count === 0) return '<span class="empty-objects">Grupo vacío</span>';
  return Array.from({ length: count }, (_, index) => {
    const objectIndex = first + index;
    return `<button type="button" class="object" data-action="object" data-value="${objectIndex}"
      aria-label="${label} ${index + 1}" aria-pressed="${selectedObjects.has(objectIndex)}"> <span aria-hidden="true">${symbol}</span></button>`;
  }).join('');
}

function objectScene(exercise: Exercise) {
  const joining = exercise.kind === 'join';
  const removing = exercise.kind === 'remove' || exercise.kind === 'story' && exercise.operator === '-';
  const story = exercise.kind === 'story';
  const icon = exercise.object === 'fruit' || removing && !exercise.object ? '🍊' : story ? '🌿' : '🥚';
  const name = icon === '🍊' ? 'Fruta' : icon === '🌿' ? 'Hoja' : 'Huevo';
  const combine = joining || story && exercise.operator === '+';
  const first = objectGroup(exercise.a, 0, icon, name);
  const second = combine ? objectGroup(exercise.b, exercise.a, icon, name) : '';
  const groups = combine && !merged
    ? `<div class="objects object-groups"><div aria-label="Primer grupo">${first}</div><span aria-hidden="true">+</span><div aria-label="Segundo grupo">${second}</div></div>`
    : `<div class="objects ${removing ? 'take-away' : ''}">${first}${second}</div>`;
  const control = combine ? button(merged ? 'Separar grupos' : 'Juntar grupos', 'merge', 'secondary', `aria-pressed="${merged}"`) : '';
  const marked = selectedObjects.size;
  const message = removing ? 'Marcaste ' + marked + ' de ' + exercise.b + ' para sacar.'
    : marked ? 'Marcaste ' + marked + '.' : 'Tocá las piezas para contarlas.';
  return `<div class="representation">${groups}<div class="scene-actions">${control}<span id="object-status" aria-live="polite">${message}</span></div></div>`;
}

function lineScene(exercise: Exercise) {
  const comparing = exercise.kind === 'compare';
  const missing = !comparing && exercise.operator === '?';
  const direction = exercise.operator === '-' ? -1 : 1;
  const total = missing ? exercise.b - exercise.a : exercise.b;
  const position = exercise.a + lineSteps * direction;
  const start = comparing ? Math.min(exercise.a, exercise.b) : Math.min(exercise.a, exercise.a + direction * total);
  const end = comparing ? Math.max(exercise.a, exercise.b) : Math.max(exercise.a, exercise.a + direction * total);
  const low = Math.max(0, start - 1);
  const high = Math.min(20, end + 1);
  const marks = Array.from({ length: high - low + 1 }, (_, index) => {
    const n = low + index;
    const mark = comparing ? n === exercise.a || n === exercise.b : n === position;
    return `<span class="line-mark ${mark ? 'at' : ''} ${n === 10 ? 'ten' : ''}" ${mark ? 'aria-current="true"' : ''}>${n}</span>`;
  }).join('');
  const progress = missing ? 'Pasos dados: ' + lineSteps + ' · Estás en ' + position + '.'
    : 'Saltos: ' + lineSteps + ' de ' + total + ' · Estás en ' + position + '.';
  const control = comparing ? '' : `<div class="scene-actions"><span aria-live="polite">${progress}</span>
    ${button(direction < 0 ? 'Saltar atrás' : 'Saltar adelante', 'jump', 'secondary', lineSteps >= total ? 'disabled' : '')}
    ${button('Empezar de nuevo', 'reset-line', 'quiet', lineSteps === 0 ? 'disabled' : '')}</div>`;
  return `<div class="representation"><div class="number-line" role="group" aria-label="Recta numérica">${marks}</div>${control}</div>`;
}

function interactionKey() { return state.active?.id + '/' + state.active?.index + '/' + currentExercise(state)?.id; }

function representation(exercise: Exercise, support: boolean) {
  if (exercise.factor) return renderManipulative(exercise, interactionKey(), support);
  if (exercise.kind === 'line' || exercise.kind === 'compare' || exercise.kind === 'story' && exercise.operator === '?') return lineScene(exercise);
  if (exercise.kind !== 'number') return objectScene(exercise);
  return support ? lineScene(exercise) : '';
}

function familyPrompt(exercise: Exercise) {
  if (exercise.operator === '×') return 'Pedile que muestre un grupo y cuente cuántas veces se repite. ¿Podría organizar las mismas piezas de otra forma?';
  if (exercise.operator === '÷') return 'Preguntale qué representa cada grupo, cómo sabe que son iguales y qué pasa con las piezas que quedan.';
  if (exercise.kind === 'compare') return 'Pedile que ubique los dos números en la recta y que explique cuál queda más a la derecha.';
  if (exercise.kind === 'remove' || exercise.operator === '-') return 'Preguntale con cuántas piezas empieza y cuáles tiene que quitar. Dejá que haga la cuenta.';
  if (exercise.kind === 'line' || exercise.kind === 'story') return 'Pedile que ubique el número de partida y te cuente qué representa cada salto.';
  return 'Preguntale cómo lo pensó y pedile que señale una pieza por cada número que diga.';
}

function answerControls(exercise: Exercise, exhausted: boolean) {
  if (exhausted) return button('Resolver con el dino', 'solve', 'primary');
  if (exercise.choices) {
    return `<div class="actions keypad" aria-label="Elegí una respuesta">${exercise.choices.map(value =>
      button(String(value), 'choice', 'secondary', `data-value="${value}"`)).join('')}</div>`;
  }
  return `<form class="answer-form keypad" data-form="answer">
    <label for="answer">Tu respuesta</label><div class="actions">
    <input id="answer" name="answer" type="text" inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3" placeholder="?"
      required autocomplete="off" value="${escape(answerText)}">
    <button class="button primary" type="submit">Comprobar</button></div></form>`;
}

function practice() {
  const run = state.active;
  const exercise = currentExercise(state);
  if (!run || !exercise) return path();
  const adult = actor(state) === 'adult';
  const exploration = !run.lesson;
  const step = run.index + 1;
  const size = run.exercises.length;
  const title = exploration ? (run.id === 'explore-factors' ? 'Grupos y repartos' : 'Exploración') : adult ? 'Turno de la persona adulta' : run.mode === 'together' ? 'Tu turno' : 'Práctica';
  const support = run.step === 'hint' || run.step === 'guide';
  const offerHint = run.step === 'question' && (exercise.factor?.stage === 'symbol' || !exploration && !adult && adaptation(state.attempts, exercise.skill) === 'support');
  const exhausted = run.step === 'guide' && run.tryNumber >= 4;
  let feedback = '';
  if (run.step === 'hint') feedback = `<section class="feedback hint" role="status"><h2>Probemos con una pista</h2><p>${exercise.hint}</p></section>`;
  if (run.step === 'guide') feedback = `<section class="feedback hint" role="status"><h2>Paso a paso</h2><p>${exercise.hint} ${exercise.guide}</p></section>`;
  if (run.step === 'solved') feedback = `<section class="feedback success" role="status"><h2>¡Eso es!</h2>
    <p>La respuesta es ${exercise.answer}. ${run.tryNumber > 2 || run.help ? 'Encontraste una forma con ayuda.' : 'Encontraste una respuesta que funciona.'}</p></section>`;
  const helper = helpOpen ? `<aside class="helper"><h2>Para la persona que acompaña</h2><p>${familyPrompt(exercise)}</p>
    ${button('Volver al ejercicio', 'close-help', 'secondary')}</aside>` : '';
  const talk = state.audio && voices.length ? button('Escuchar consigna', 'speak', 'quiet') : '';
  const adultTip = adult ? '<p class="adult-tip">Contá cómo lo pensaste. Si querés, mostrá una idea y conversen sobre cómo comprobarla.</p>' : '';
  const actions = run.step === 'solved' ? button(step === size ? 'Terminar' : 'Siguiente', 'next') +
    (run.offerEquivalent ? button('Probar un ejercicio parecido', 'equivalent', 'secondary') : '') :
    answerControls(exercise, exhausted) + `<div class="actions support-actions">
      ${button('Ayuda de alguien', 'help', 'quiet')}${offerHint ? button(exercise.factor?.stage === 'symbol' ? 'Usar objetos' : 'Probar con una pista', 'hint', 'quiet') : ''}
      ${run.step === 'hint' ? button('Ver paso a paso', 'guide', 'quiet') : ''}
      ${button(adult ? 'Saltar turno' : 'Omitir', 'skip', 'quiet')}</div>`;
  return `<section class="panel exercise"><div class="exercise-head"><p class="eyebrow">${title}</p>
      ${button('Pausar', 'pause', 'quiet')}</div><div class="progress-meta">
      <span>Ejercicio ${step} de ${size}${run.id === 'exploration' ? ' · Bloque ' + (step <= 5 ? '1' : '2') + ' de 2' : ''}</span>
      <progress class="progress" max="${size}" value="${step - 1}" aria-label="Ejercicios terminados"></progress></div>
      <h1 tabindex="-1">${exercise.prompt}</h1>${talk}${adultTip}${representation(exercise, support || run.step === 'solved')}
      ${feedback}${helper}${helpOpen ? '' : actions}</section>`;
}

function adultDetails() {
  const titles = { sum: 'Suma', subtract: 'Resta', multiply: 'Multiplicación', divide: 'División' };
  return '<div class="operation-grid">' + operationStats(state).map(item => {
    const errors = Object.entries(item.errors).sort((a, b) => b[1]! - a[1]!).map(([skill, n]) => skillTitles[skill as Skill] + ' (' + n + ')');
    return '<section class="operation-card"><h2>' + titles[item.operation] + '</h2><p><strong>' + item.level + '</strong></p>' +
      '<dl><dt>Resueltos sin ayuda / con ayuda</dt><dd>' + item.independent + ' / ' + item.assisted + '</dd>' +
      '<dt>Con objetos o problemas / con símbolos, sin ayuda</dt><dd>' + item.conceptual + ' / ' + item.symbolic + '</dd>' +
      '<dt>Habilidades afianzadas en el juego</dt><dd>' + (item.acquired.map(skill => skillTitles[skill]).join(', ') || 'Todavía sin evidencia suficiente') + '</dd>' +
      '<dt>Errores de primer intento</dt><dd>' + (errors.join(', ') || 'Ninguno registrado') + '</dd>' +
      '<dt>Para reforzar</dt><dd>' + (item.recommendation ? skillTitles[item.recommendation] : 'Explorar una actividad') + '</dd></dl></section>';
  }).join('') + '</div>';
}

function adultPanel() {
  const totals = stats(state);
  const rows = Object.entries(skillTitles).map(([skill, title]) =>
    `<tr><th scope="row">${title}</th><td>${totals.errors[skill as Skill] ?? 0}</td></tr>`).join('');
  return `<section class="panel adult-panel"><p class="eyebrow">Acompañamiento familiar</p><h1 tabindex="-1">Área de adultos</h1>
    <p>Cuatro operaciones · ${dailyCount(state)} de ${dailyLimit} lecciones completas hoy.</p>
    ${totals.children === 0 ? '<p>Todavía no hay suficientes intentos para ver cómo va la práctica.</p>' :
    '<dl class="stats"><div><dt>Ejercicios del niño</dt><dd>' + totals.children + '</dd></div>' +
    '<div><dt>Aciertos iniciales sin ayuda</dt><dd>' + totals.independent + '</dd></div>' +
    '<div><dt>Ejercicios con apoyo</dt><dd>' + totals.assisted + '</dd></div></dl>' +
    '<div class="table-wrap"><table><caption>Errores de primer intento por habilidad</caption><thead><tr>' +
    '<th scope="col">Habilidad</th><th scope="col">Errores</th></tr></thead><tbody>' + rows + '</tbody></table></div>'}
    ${adultDetails()}<p>El progreso se guarda en este navegador. Si se borran sus datos o cambiás de dispositivo, la app empieza de nuevo.</p>
    ${button('Volver al camino', 'path', 'secondary')}</section>`;
}

function page() {
  switch (view) {
    case 'welcome': return welcome();
    case 'intro': return hero('¡Hola, ' + escape(state.name) + '!', 'Primera expedición',
      'Hagamos una exploración cortita. Podés omitir cualquier ejercicio o seguir otro día.',
      '<div class="actions">' + button('Empezar exploración', 'explore') + button('Ahora no', 'path', 'quiet') + '</div>');
    case 'path': return path();
    case 'mode': return mode();
    case 'practice': return practice();
    case 'checkpoint': return hero('Primera parte lista', 'Exploración',
      'Podés hacer los ejercicios que faltan ahora o volver otro día.',
      '<div class="actions">' + button('Seguir explorando', 'resume') + button('Volver al camino', 'pause', 'quiet') + '</div>');
    case 'summary': return hero('¡Terminaste ' + escape(summaryTitle) + '!', 'Expedición completada',
      'Te tomaste el tiempo de probar. ¿Qué forma de contar te sirvió más?', button('Volver al camino', 'path'));
    case 'rest': return hero('Hasta mañana', 'El valle descansa',
      escape(state.name) + ' se va a dormir. Si tienen ganas, busquen tres hojas y cuenten qué pasa si suman dos.',
      button('Ver el camino', 'path', 'secondary'));
    case 'adult-gate': return `<section class="panel adult-panel"><h1 tabindex="-1">Área de adultos</h1>
      <p>¿Sos la persona adulta que acompaña?</p><div class="actions">${button('Sí, entrar', 'adults')}
      ${button('Volver al camino', 'path', 'quiet')}</div></section>`;
    case 'adults': return adultPanel();
  }
}

function render(focus?: string) {
  root.innerHTML = topbar() + `<main class="shell" id="contenido">
    ${errorNotice ? '<p role="alert" class="feedback">' + escape(errorNotice) + '</p>' : ''}${page()}</main>
    <footer class="footer">${state.name && (view === 'path' || view === 'rest') ?
    button('Área de adultos', 'adult-gate', 'quiet') : ''}</footer>`;
  if (focus) root.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
}

function navigate(next: View) {
  if ('speechSynthesis' in window && view === 'practice') speechSynthesis.cancel();
  view = next;
  render('h1');
  window.scrollTo(0, 0);
}

function resetInteraction() {
  helpOpen = false;
  answerText = '';
  merged = false;
  selectedObjects = new Set();
  lineSteps = 0;
}

async function dispatch(action: Action) {
  if (busy) return false;
  const revision = state.revision;
  busy = true;
  try {
    const result = await saveAction(db, action, revision);
    state = result.state;
    errorNotice = '';
    return result.applied;
  } catch {
    errorNotice = 'No pudimos guardar el cambio. Tu progreso anterior sigue en este navegador. Volvé a intentar.';
    render();
    return false;
  } finally {
    busy = false;
  }
}

function updateVoices() {
  if (!('speechSynthesis' in window)) return;
  voices = speechSynthesis.getVoices().filter(voice => voice.localService && /^es(?:[-_]|$)/i.test(voice.lang))
    .sort((first, second) => Number(/es-AR/i.test(second.lang)) - Number(/es-AR/i.test(first.lang)));
}

function speak(prompt = currentExercise(state)?.prompt) {
  if (!state.audio || !voices.length || !prompt) return;
  const text = prompt.replaceAll('×', ' por ').replaceAll('÷', ' dividido por ').replace(/(\d+)\s*\+\s*(\d+)/g, '$1 más $2').replace(/(\d+)\s*−\s*(\d+)/g, '$1 menos $2');
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voices[0];
  utterance.lang = voices[0].lang;
  utterance.rate = 0.88;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

async function enter(action: Action) {
  await dispatch(action);
  if (errorNotice) return;
  if (!state.active || state.active.paused || state.active.lesson && dailyCount(state) >= dailyLimit) {
    navigate(dailyCount(state) >= dailyLimit ? 'rest' : 'path');
    return;
  }
  resetInteraction();
  navigate('practice');
}

async function respond(action: Action) {
  const previous = state.active;
  const saved = await dispatch(action);
  if (errorNotice || !previous) return;
  const current = state.active;
  if (!current) {
    resetInteraction();
    if (!previous.lesson) {
      summaryTitle = previous.id === 'explore-factors' ? 'los desafíos de grupos y repartos' : 'la exploración';
      navigate('summary');
    } else if (dailyCount(state) >= dailyLimit) {
      navigate('rest');
    } else {
      summaryTitle = lessons.find(lesson => lesson.id === previous.lesson)?.title ?? (previous.lesson === 'MIX' ? 'el repaso combinado' : 'la lección');
      navigate('summary');
    }
    return;
  }
  if (current.id !== previous.id || current.paused) {
    resetInteraction();
    navigate('path');
    return;
  }
  if (current.index !== previous.index) {
    resetInteraction();
    if (current.id === 'exploration' && current.index === 5 && saved) {
      await dispatch({ type: 'pause' });
      navigate('checkpoint');
      return;
    }
    navigate('practice');
    return;
  }
  if (saved) answerText = '';
  render(current.step === 'solved' ? '[data-action="next"]' : current.step === 'guide' && current.tryNumber >= 4 ? '[data-action="solve"]' : '#answer');
}

root.addEventListener('input', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.id !== 'answer') return;
  answerText = input.value.replace(/[^\d]/g, '').slice(0, 3);
  input.value = answerText;
  input.setCustomValidity('');
});

root.addEventListener('submit', async event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (busy) return;
  const data = new FormData(form);
  if (form.dataset.form === 'name') {
    const name = String(data.get('name') ?? '');
    if (!name.trim()) {
      const input = form.querySelector('input')!;
      input.setCustomValidity('Escribí un nombre para tu dino.');
      input.reportValidity();
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
      return;
    }
    await dispatch({ type: 'name', name });
    if (state.name && !errorNotice) navigate('intro');
  } else if (form.dataset.form === 'answer') {
    const input = form.querySelector('input')!;
    const value = Number(input.value);
    const maximum = currentExercise(state)?.factor ? 100 : 20;
    if (!input.value || !Number.isInteger(value) || value < 0 || value > maximum) {
      input.setCustomValidity('Elegí un número del 0 al ' + maximum + '.');
      input.reportValidity();
      return;
    }
    await respond({ type: 'answer', value });
  }
});

root.addEventListener('click', async event => {
  const target = event.target;
  if (!(target instanceof Element) || busy) return;
  const control = target.closest<HTMLButtonElement>('button[data-action]');
  const action = control?.dataset.action;
  if (!control || !action) return;
  const value = control.dataset.value ?? '';
  const exercise = currentExercise(state);
  if (exercise && action.startsWith('manip-') && handleManipulative(exercise, interactionKey(), action, value)) {
    render();
    const selector = '[data-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : '');
    const focused = root.querySelector<HTMLElement>(selector + ':enabled') ?? root.querySelector<HTMLElement>('[data-action^="manip-"]:enabled');
    focused?.focus({ preventScroll: true });
    return;
  }
  switch (action) {
    case 'path':
    case 'rest':
    case 'adult-gate':
    case 'adults': navigate(action); break;
    case 'audio':
      await dispatch({ type: 'audio' });
      if (!state.audio && 'speechSynthesis' in window) speechSynthesis.cancel();
      render('[data-action="audio"]'); break;
    case 'track': if (Object.hasOwn(tracks, value)) { track = value as Track; render('[data-action="track"][aria-pressed="true"]'); } break;
    case 'explore-factors':
    case 'explore':
    case 'resume': await enter({ type: action }); break;
    case 'lesson':
      if (state.active?.lesson === value) await enter({ type: 'resume' });
      else { selectedLesson = value; navigate('mode'); }
      break;
    case 'solo':
    case 'together': await enter({ type: 'start', lesson: selectedLesson, mode: action }); break;
    case 'pause':
    case 'end':
      await dispatch({ type: action });
      if (!errorNotice) { resetInteraction(); navigate('path'); }
      break;
    case 'equivalent':
    case 'next':
    case 'skip':
    case 'hint':
    case 'guide': await respond({ type: action }); break;
    case 'choice': await respond({ type: 'answer', value: Number(value) }); break;
    case 'solve': await respond({ type: 'solve' }); break;
    case 'help':
      await dispatch({ type: 'help' });
      if (!errorNotice) { helpOpen = true; render('[data-action="close-help"]'); }
      break;
    case 'close-help': helpOpen = false; render('[data-action="help"]'); break;
    case 'object': {
      const index = Number(value);
      if (selectedObjects.has(index)) selectedObjects.delete(index);
      else selectedObjects.add(index);
      render('[data-action="object"][data-value="' + index + '"]');
      break;
    }
    case 'merge': merged = !merged; render('[data-action="merge"]'); break;
    case 'jump': lineSteps += 1; render('[data-action="jump"]:enabled, [data-action="reset-line"]'); break;
    case 'reset-line': lineSteps = 0; render('[data-action="jump"]'); break;
    case 'speak-intro': speak(lessons.find(lesson => lesson.id === selectedLesson)?.intro ?? 'Repasemos lo aprendido.'); break;
    case 'speak': speak(); break;
  }
});

function flagOfflineReady() {
  offlineReady = true;
  if (!root.querySelector('.offline')) {
    const badge = document.createElement('span');
    badge.className = 'offline';
    badge.textContent = 'Listo sin conexión';
    root.querySelector('.topbar-actions')?.prepend(badge);
  }
}

async function initialize() {
  try {
    db = await openProgress();
    state = await loadProgress(db);
  } catch {
    root.innerHTML = '<main class="shell"><section class="panel"><h1>No se pudo abrir el progreso</h1>' +
      '<p>Revisá si este navegador permite guardar datos para DinoMate y recargá la página.</p></section></main>';
    return;
  }
  updateVoices();
  if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => {
    updateVoices();
    if (view === 'practice' && !root.querySelector('[data-action="speak"]') && state.audio && voices.length) render();
  });
  if (state.active?.lesson) track = lessonTrack(state.active.lesson);
  if (state.name) {
    if (dailyCount(state) >= dailyLimit) navigate('rest');
    else if (state.active && !state.active.paused) navigate('practice');
    else navigate('path');
  } else render();

  void prepareOffline().then(ready => { if (ready) flagOfflineReady(); });
  if (navigator.storage?.persist && !await navigator.storage.persisted().catch(() => false)) {
    void navigator.storage.persist().catch(() => {});
  }

  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || busy) return;
    try {
      const latest = await loadProgress(db);
      if (busy) return;
      if (latest.revision !== state.revision) {
        state = latest;
        resetInteraction();
        navigate(!state.name ? 'welcome' : dailyCount(state) >= dailyLimit ? 'rest' : 'path');
      } else if (view === 'rest' && dailyCount(state) < dailyLimit) navigate('path');
    } catch {
      errorNotice = 'No pudimos volver a leer el progreso de este navegador.';
      render();
    }
  });
}

void initialize();
