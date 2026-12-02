import assert from 'node:assert/strict';
import { join } from 'node:path';

const visible = (page, selector) => page.locator(selector).waitFor({ state: 'visible' });
const press = (page, action, value) => page.locator('[data-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : '')).click();

async function checkpoint(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('dinomate:/dinomate/', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const get = db.transaction('state').objectStore('state').get('progress');
      get.onsuccess = () => { db.close(); resolve(get.result); };
      get.onerror = () => { db.close(); reject(get.error); };
    };
  }));
}

async function submit(page, value) {
  const choices = page.locator('[data-action="choice"]');
  if (await choices.count()) await press(page, 'choice', String(value));
  else {
    await page.getByLabel('Tu respuesta').fill(String(value));
    await page.getByRole('button', { name: 'Comprobar' }).click();
  }
}

async function begin(page, url, name) {
  await page.goto(url);
  await page.getByLabel('¿Cómo se llama tu dino?').fill(name);
  await page.getByRole('button', { name: 'Entrar al valle' }).click();
  await press(page, 'path');
  await page.getByRole('heading', { name: 'El camino del valle' }).waitFor();
}

async function waitStep(page, index) {
  await page.getByText('Ejercicio ' + index + ' de 5', { exact: true }).waitFor();
}

export async function verifyUpgrade(browser, url, servePrevious) {
  const context = await browser.newContext();
  try {
    servePrevious(true);
    const page = await context.newPage();
    await begin(page, url, 'Sauro');
    await press(page, 'explore');
    await press(page, 'skip');
    await page.getByText('Ejercicio 2 de 10 · Bloque 1 de 2', { exact: true }).waitFor();
    await press(page, 'pause');
    await press(page, 'lesson', 'L1');
    await press(page, 'solo');
    for (let i = 1; i <= 5; i++) { await waitStep(page, i); await press(page, 'skip'); }
    await press(page, 'path');
    await press(page, 'lesson', 'L2');
    await press(page, 'together');
    await waitStep(page, 1);
    const exercise = (await checkpoint(page)).active.exercises[0];
    await submit(page, (exercise.answer + 1) % 21);
    await page.getByRole('heading', { name: 'Probemos con una pista' }).waitFor();
    await press(page, 'audio');
    await page.getByRole('button', { name: 'Voz silenciada' }).waitFor();
    await page.getByText('Listo sin conexión', { exact: true }).waitFor();
    const original = await checkpoint(page);
    assert.equal(original.schema, 1);
    assert.equal(original.completions.length, 1);
    assert.equal(original.review.length, 1);
    assert.equal(original.exploration.index, 1);
    servePrevious(false);
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
    await page.close();
    const updated = await context.newPage();
    await updated.goto(url);
    await updated.getByRole('heading', { name: 'Probemos con una pista' }).waitFor();
    await updated.getByRole('button', { name: 'Voz silenciada' }).waitFor();
    const migrated = await checkpoint(updated);
    assert.equal(migrated.schema, 2);
    for (const field of ['name', 'audio', 'revision', 'attempts', 'completions', 'active', 'exploration', 'diagnosticDone', 'review']) {
      assert.deepEqual(migrated[field], original[field], field);
    }
    await submit(updated, exercise.answer);
    await press(updated, 'next');
    await waitStep(updated, 2);
    console.log('Actualización desde la build anterior: nombre, voz, revisión, intentos, repaso, límite, diagnóstico pausado y lección cooperativa conservados');
  } finally {
    servePrevious(false);
    await context.close();
  }
}

export async function verifyExpansion(browser, url, screenshots) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await begin(page, url, 'Roco');
    await press(page, 'track', 'mixed');
    assert.equal(await page.locator('[data-value="MIX"]').isDisabled(), true);
    await press(page, 'track', 'multiply');
    await press(page, 'explore-factors');
    await press(page, 'skip');
    await page.getByText('Ejercicio 2 de 4', { exact: true }).waitFor();
    await press(page, 'pause');
    await page.getByRole('heading', { name: 'El camino del valle' }).waitFor();
    await page.reload();
    await press(page, 'track', 'multiply');
    await press(page, 'explore-factors');
    await page.getByText('Ejercicio 2 de 4', { exact: true }).waitFor();
    for (let i = 2; i <= 4; i++) {
      await page.getByText('Ejercicio ' + i + ' de 4', { exact: true }).waitFor();
      await press(page, 'skip');
    }
    await press(page, 'path');
    await press(page, 'track', 'multiply');
    await press(page, 'lesson', 'M1');
    await visible(page, '.lesson-intro');
    await press(page, 'together');
    await waitStep(page, 1);
    const manip = page.locator('[data-action^="manip-"]:enabled').first();
    await manip.tap();
    if (screenshots) await page.screenshot({ path: join(screenshots, 'grupos-v11.png'), fullPage: true });
    await press(page, 'help');
    await press(page, 'close-help');
    const first = (await checkpoint(page)).active.exercises[0];
    await submit(page, (first.answer + 1) % 101);
    await page.getByRole('heading', { name: 'Probemos con una pista' }).waitFor();
    await submit(page, (first.answer + 1) % 101);
    await page.getByRole('heading', { name: 'Paso a paso' }).waitFor();
    await submit(page, first.answer);
    await press(page, 'equivalent');
    await page.getByLabel('Tu respuesta').waitFor();
    const variant = (await checkpoint(page)).active.exercises[0];
    assert.equal(variant.skill, first.skill);
    assert.notDeepEqual([variant.a, variant.b], [first.a, first.b]);
    await submit(page, variant.answer);
    await press(page, 'next');
    await page.getByText('Turno de la persona adulta', { exact: true }).waitFor();
    for (let i = 2; i <= 5; i++) { await waitStep(page, i); await press(page, 'skip'); }
    await press(page, 'path');
    await press(page, 'track', 'divide');
    await press(page, 'lesson', 'V1');
    await press(page, 'solo');
    await waitStep(page, 1);
    await page.getByText('Listo sin conexión', { exact: true }).waitFor();
    await context.setOffline(true);
    await page.reload();
    await waitStep(page, 1);
    await page.locator('[data-action^="manip-"]:enabled').first().tap();
    if (screenshots) await page.screenshot({ path: join(screenshots, 'reparto-v11.png'), fullPage: true });
    await page.setViewportSize({ width: 320, height: 700 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    for (let i = 1; i <= 5; i++) { await waitStep(page, i); await press(page, 'skip'); }
    await press(page, 'path');
    await press(page, 'track', 'mixed');
    await press(page, 'lesson', 'MIX');
    await press(page, 'solo');
    await waitStep(page, 1);
    const mixed = (await checkpoint(page)).active.exercises;
    assert.deepEqual(new Set(mixed.map(ex => ex.skill.slice(0,3))), new Set(['MUL','DIV']));
    await press(page, 'pause');
    await press(page, 'adult-gate');
    await press(page, 'adults');
    assert.equal(await page.locator('.operation-card').count(), 4);
    assert.deepEqual(pageErrors, []);
    console.log('Ampliación móvil: cuatro desafíos, grupos, reparto, guía y variante, turnos, prácticas mezcladas, panel y modo offline');
  } finally {
    await context.close();
  }
}
