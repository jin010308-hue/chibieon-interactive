#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  if (pathname === '/api/backup' || pathname === '/api/today') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true,"data":null}'); }   // the Vercel function, not served here
  const file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ locale: 'ko-KR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack || e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.route('**/three.min.js', route => route.fulfill({
      body: fs.readFileSync(path.join(ROOT, 'node_modules/three/build/three.min.js')),
      contentType: 'application/javascript'
    }));
    await page.goto(`http://127.0.0.1:${server.address().port}/?test=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof state !== 'undefined' && renderer.info.render.frame > 3, null, { timeout: 30000 });
    const startup = await page.evaluate(() => ({
      testMode: TEST_MODE, level: state.level, furUnlocked: texModeUnlocked('fur'),
      chromeUnlocked: texModeUnlocked('chrome'), mode: TEXTURE.mode,
      bubble: BUBBLE.on, panelOpen: TEXTURE.panelOpen
    }));
    const trace = [];
    await page.evaluate(() => {
      window.__chromeClickTrace = [];
      document.getElementById('texture-grid').addEventListener('click', (event) => {
        window.__chromeClickTrace.push({
          target: event.target && event.target.outerHTML ? event.target.outerHTML.slice(0, 180) : String(event.target),
          tex: event.target && event.target.closest ? (event.target.closest('[data-tex]') || {}).dataset?.tex || null : null
        });
      }, true);
    });
    await page.evaluate(() => document.getElementById('btn-fur').click()); // folded inside the menu on a phone
    await page.waitForFunction(() => TEXTURE.panelOpen, null, { timeout: 5000 });
    const chromeButton = page.locator('#texture-grid [data-tex="chrome"]');
    await chromeButton.waitFor({ state: 'visible' });
    const before = await chromeButton.innerText();
    await chromeButton.click();
    await page.waitForTimeout(300);
    const clickState = await page.evaluate(() => ({
      level: state.level, furUnlocked: texModeUnlocked('fur'), chromeUnlocked: texModeUnlocked('chrome'),
      mode: TEXTURE.mode, active: LIQUID_CHROME.active, panelOpen: TEXTURE.panelOpen,
      buttonClass: document.querySelector('#texture-grid [data-tex="chrome"]').className,
      toast: document.getElementById('toast-text')?.textContent || '',
      trace: window.__chromeClickTrace
    }));
    if (!clickState.active || clickState.mode !== 'chrome') {
      throw new Error('Liquid Chrome click did not activate. ' + JSON.stringify({ startup, clickState, errors }));
    }
    const active = await page.evaluate(() => {
      let total = 0, physical = 0;
      characterRoot.traverse(o => {
        if (!o.isMesh) return;
        total++;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some(m => m && m.isMeshPhysicalMaterial)) physical++;
      });
      return {
        mode: TEXTURE.mode, active: LIQUID_CHROME.active, totalMeshes: total, physicalMeshes: physical,
        torsoPhysical: torsoMesh.material.isMeshPhysicalMaterial,
        backManePhysical: backManeMesh.material.isMeshPhysicalMaterial,
        facePhysical: faceMesh.material.isMeshPhysicalMaterial,
        tailPhysical: tailTip.material.isMeshPhysicalMaterial,
        env: !!scene.environment, leftRim: chromeRimLeft.intensity, rightRim: chromeRimRight.intensity,
        rendererFrame: renderer.info.render.frame
      };
    });
    await page.screenshot({ path: path.join(ROOT, 'liquid-chrome-smoke.png'), fullPage: true });
    await page.locator('#texture-grid [data-tex="clay"]').click();
    const restored = await page.evaluate(() => ({
      mode: TEXTURE.mode, active: LIQUID_CHROME.active,
      torsoOriginal: torsoMesh.material === matTorso,
      maneOriginal: backManeMesh.material === matClayVertex,
      tailOriginal: tailTip.material === matTailTip,
      leftRim: chromeRimLeft.intensity
    }));
    console.log(JSON.stringify({ startup, buttonText: before, clickState, active, restored, errors }, null, 2));
    if (!active.active || active.mode !== 'chrome' || active.physicalMeshes < 3 ||
        !active.torsoPhysical || !active.backManePhysical || !active.facePhysical || !active.tailPhysical ||
        !active.env || active.leftRim <= 0 || !restored.torsoOriginal || !restored.maneOriginal ||
        !restored.tailOriginal || restored.active || errors.length) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
