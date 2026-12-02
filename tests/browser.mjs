import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { verifyExpansion, verifyUpgrade } from './expansion-browser.mjs';
import { chromium } from 'playwright-core';

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
const dist = resolve('dist');
await readFile(join(dist, 'sw.js'));
const base = '/dinomate/';
let nextRelease = false;
let activeDist = dist;
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (!pathname.startsWith(base) || pathname.includes('..')) {
    res.writeHead(404).end();
    return;
  }
  const filename = pathname.slice(base.length) || 'index.html';
  try {
    let file = await readFile(join(activeDist, filename));
    if (nextRelease && filename === 'sw.js') {
      file = file.toString().replace(/(const cacheName = cachePrefix \+ )"[^"]+"/, '$1"e2e-upgrade"');
    }
    res.writeHead(200, { 'Content-Type': mime[extname(filename)] ?? 'application/octet-stream' }).end(file);
  } catch {
    res.writeHead(404).end();
  }
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port + base;
const screenshots = process.env.DINOMATE_SCREENSHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });
let browser;
const origins = new Set();
const errors = [];

async function capture(page, name) {
  if (screenshots) await page.screenshot({ path: join(screenshots, name + '.png'), fullPage: true });
}

function observe(page) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => origins.add(new URL(request.url()).origin));
  page.setDefaultTimeout(7_500);
}

const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const see = (page, text) => page.getByText(text, { exact: true }).waitFor();
const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor();
const day = new Date(2026, 11, 2, 20);
const nextDay = new Date(2026, 11, 3, 20);

async function answer(page, value) {
  await page.getByLabel('Tu respuesta').fill(String(value));
  await click(page, 'Comprobar');
}

async function noOverflow(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
}

async function quickLesson(page, name) {
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await click(page, 'Solo Jugá a tu ritmo.');
  for (let i = 1; i <= 5; i++) {
    await see(page, 'Ejercicio ' + i + ' de 5');
    await click(page, 'Omitir');
  }
}

try {
  browser = await chromium.launch({
    executablePath: process.env.DINOMATE_CHROMIUM || undefined,
    args: ['--disable-gpu', '--disable-crash-reporter'],
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  observe(page);
  await page.clock.setFixedTime(day);
  await page.goto(url);
  await heading(page, 'Valle de los dinos');
  await noOverflow(page);
  await capture(page, 'bienvenida-mobile');
  // Native keyboard access reaches the first form field and can submit the welcome.
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'dino-name');
  await page.keyboard.type('Trini');
  await page.keyboard.press('Enter');
  await heading(page, '¡Hola, Trini!');
  await click(page, 'Empezar exploración');
  await see(page, 'Ejercicio 1 de 10 · Bloque 1 de 2');
  assert.equal(await page.getByRole('button', { name: /^Huevo \d+$/ }).count(), 7);
  await page.getByRole('button', { name: 'Huevo 1', exact: true }).tap();
  assert.equal(await page.getByRole('button', { name: 'Huevo 1', exact: true }).getAttribute('aria-pressed'), 'true');
  await click(page, 'Pausar');
  await heading(page, 'El camino del valle');
  await page.reload();
  await click(page, 'Retomar exploración');
  await see(page, 'Ejercicio 1 de 10 · Bloque 1 de 2');
  await answer(page, 6);
  await heading(page, 'Probemos con una pista');
  await answer(page, 6);
  await heading(page, 'Paso a paso');
  await answer(page, 6);
  await click(page, 'Resolver con el dino');
  await heading(page, '¡Eso es!');
  await click(page, 'Siguiente');
  await see(page, 'Ejercicio 2 de 10 · Bloque 1 de 2');
  await click(page, '12');
  await heading(page, '¡Eso es!');
  await click(page, 'Siguiente');
  for (let i = 3; i <= 5; i++) {
    await see(page, 'Ejercicio ' + i + ' de 10 · Bloque 1 de 2');
    await click(page, 'Omitir');
  }
  await heading(page, 'Primera parte lista');
  await click(page, 'Volver al camino');
  await page.reload();
  await click(page, 'Retomar exploración');
  await see(page, 'Ejercicio 6 de 10 · Bloque 2 de 2');
  await capture(page, 'recta-mobile');
  await noOverflow(page);
  await click(page, 'Saltar adelante');
  await see(page, 'Saltos: 1 de 5 · Estás en 9.');
  for (let i = 6; i <= 10; i++) {
    await see(page, 'Ejercicio ' + i + ' de 10 · Bloque 2 de 2');
    await click(page, 'Omitir');
  }
  await heading(page, '¡Terminaste la exploración!');
  await click(page, 'Volver al camino');
  await capture(page, 'mapa-mobile');
  await noOverflow(page);
  await see(page, '0 de 3 lecciones hoy');

  await page.getByRole('button', { name: /Juntar huevos/ }).click();
  await click(page, 'Con alguien Jugá por turnos con una persona adulta.');
  await see(page, 'Tu turno');
  await click(page, 'Ayuda de alguien');
  await heading(page, 'Para la persona que acompaña');
  await click(page, 'Volver al ejercicio');
  const choices = page.locator('[data-action="choice"]');
  if (await choices.count()) {
    const correct = Math.max(...(await choices.allTextContents()).map(Number));
    await click(page, String(correct));
  } else {
    await answer(page, await page.locator('.object').count());
  }
  await heading(page, '¡Eso es!');
  await click(page, 'Siguiente');
  await see(page, 'Turno de la persona adulta');
  await click(page, 'Saltar turno');
  await see(page, 'Ejercicio 3 de 5');
  await page.reload();
  await see(page, 'Ejercicio 3 de 5');
  const stale = await context.newPage();
  observe(stale);
  await stale.clock.setFixedTime(day);
  await stale.goto(url);
  await see(stale, 'Ejercicio 3 de 5');
  // Dispatch both events from the same revision; IndexedDB serializes the writes.
  await Promise.all(['Omitir', 'Omitir'].map((label, index) =>
    [page, stale][index].getByRole('button', { name: label, exact: true }).dispatchEvent('click')));
  await see(page, 'Ejercicio 4 de 5');
  await see(stale, 'Ejercicio 4 de 5');
  await stale.close();
  await click(page, 'Saltar turno');
  await see(page, 'Ejercicio 5 de 5');
  await click(page, 'Omitir');
  await heading(page, '¡Terminaste Juntar huevos!');
  await click(page, 'Volver al camino');
  await quickLesson(page, 'Alimentar dinosaurios');
  await heading(page, '¡Terminaste Alimentar dinosaurios!');
  await click(page, 'Volver al camino');
  await quickLesson(page, 'Quitar frutas');
  await heading(page, 'Hasta mañana');

  await see(page, 'Listo sin conexión');
  const session = await context.newCDPSession(page);
  const installability = await session.send('Page.getInstallabilityErrors');
  assert.deepEqual(installability.installabilityErrors.filter(entry => entry.errorId !== 'in-incognito'), []);
  await context.setOffline(true);
  await page.reload();
  await heading(page, 'Hasta mañana');
  await see(page, 'Listo sin conexión');
  await click(page, 'Área de adultos');
  await heading(page, 'Área de adultos');
  await click(page, 'Sí, entrar');
  await see(page, 'Cuatro operaciones · 3 de 3 lecciones completas hoy.');
  assert.equal(await page.getByRole('table').count(), 1);
  const assisted = page.locator('.stats div').filter({ hasText: 'Ejercicios con apoyo' });
  assert.equal(await assisted.locator('dd').textContent(), '2');
  await capture(page, 'adultos-mobile');
  await click(page, 'Volver al camino');
  assert.equal(await page.locator('.node:disabled').count(), 6);
  await page.clock.setFixedTime(nextDay);
  await page.reload();
  await heading(page, 'El camino del valle');
  await see(page, '0 de 3 lecciones hoy');
  await click(page, 'Voz activada');
  await click(page, 'Voz silenciada');
  await page.getByRole('button', { name: /Volver a la cueva/ }).click();
  await click(page, 'Solo Jugá a tu ritmo.');
  await see(page, 'Ejercicio 1 de 5');
  await click(page, 'Omitir');
  await see(page, 'Ejercicio 2 de 5');
  await page.reload();
  await see(page, 'Ejercicio 2 de 5');
  await context.setOffline(false);
  nextRelease = true;
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
  await page.close();
  const updated = await context.newPage();
  observe(updated);
  await updated.clock.setFixedTime(nextDay);
  await updated.goto(url);
  await see(updated, 'Ejercicio 2 de 5');
  await see(updated, 'Listo sin conexión');
  await updated.waitForFunction(async () => (await caches.keys()).some(key => key.endsWith(':e2e-upgrade')));
  await context.close();
  console.log('Móvil Chromium · teclado, tacto, exploración, reintentos, ayuda, cooperación, guardado entre pestañas, límite, modo offline y actualización');

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  observe(desktop);
  await desktop.goto(url);
  await heading(desktop, 'Valle de los dinos');
  await capture(desktop, 'bienvenida-desktop');
  await desktop.getByLabel('¿Cómo se llama tu dino?').fill('<img src=x>');
  await desktop.getByRole('button', { name: 'Entrar al valle' }).click();
  await heading(desktop, '¡Hola, <img src=x>!');
  assert.equal(await desktop.locator('img[src="x"]').count(), 0);
  await click(desktop, 'Ahora no');
  await heading(desktop, 'El camino del valle');
  await capture(desktop, 'mapa-desktop');
  await click(desktop, 'Área de adultos');
  await click(desktop, 'Sí, entrar');
  await see(desktop, 'Todavía no hay suficientes intentos para ver cómo va la práctica.');
  await desktop.setViewportSize({ width: 320, height: 700 });
  await noOverflow(desktop);
  await verifyExpansion(browser, url, screenshots);
  if (process.env.DINOMATE_PREVIOUS_DIST) {
    nextRelease = false;
    await verifyUpgrade(browser, url, previous => { activeDist = previous ? resolve(process.env.DINOMATE_PREVIOUS_DIST) : dist; });
  }
  await desktop.addInitScript(() => Object.defineProperty(window, 'indexedDB', {
    value: { open() { throw new Error('Blocked by fixture'); } },
  }));
  await desktop.reload();
  await heading(desktop, 'No se pudo abrir el progreso');
  assert.deepEqual(errors, []);
  assert.deepEqual([...origins], [new URL(url).origin]);
  console.log('Escritorio Chromium · estado vacío, nombre como texto, ancho de 320 px, bloqueo de almacenamiento y red solo del mismo origen');
} finally {
  await browser?.close();
  server.close();
}
