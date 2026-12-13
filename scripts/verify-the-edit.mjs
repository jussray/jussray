import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const html = await readFile(new URL('../site/the-edit.html', import.meta.url), 'utf8');
const scene = await readFile(new URL('../site/assets/home-scene.webp', import.meta.url));
const brandCss = await readFile(new URL('../site/assets/editorial-brand.css', import.meta.url), 'utf8');
const actionPages = new Map(await Promise.all(['confirm-editorial.html','unsubscribe-editorial.html'].map(async name=>['/'+name,await readFile(new URL('../site/'+name,import.meta.url),'utf8')])));
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if(url.origin==='https://editorial.test' && url.pathname==='/the-edit.html') return route.fulfill({contentType:'text/html',body:html});
    if(url.origin==='https://editorial.test' && url.pathname==='/assets/home-scene.webp') return route.fulfill({contentType:'image/webp',body:scene});
    if(url.origin==='https://editorial.test' && url.pathname==='/assets/editorial-brand.css') return route.fulfill({contentType:'text/css',body:brandCss});
    if(url.origin==='https://editorial.test' && actionPages.has(url.pathname)) return route.fulfill({contentType:'text/html',body:actionPages.get(url.pathname)});
    return route.abort();
  });
  await page.goto('https://editorial.test/the-edit.html');
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('h1').innerText(),'THE WORK,\nIN FOCUS.');
  assert.equal(await page.locator('.editorial').count(),3);
  assert.equal(await page.locator('.scene').evaluate(el=>getComputedStyle(el).animationName),'none');
  await mkdir('proof/site',{recursive:true});
  assert.equal(await page.locator('.edit-grid').evaluate(el=>getComputedStyle(el).display),'grid');
  assert.equal(await page.locator('.edit-crown').count(),1);
  assert.equal(await page.locator('[data-editorial-signup] form').isVisible(),false);
  assert.equal(await page.locator('.edit-index a').count(),4);
  await page.screenshot({path:'proof/site/the-edit-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile must not overflow');
  await page.screenshot({path:'proof/site/the-edit-mobile.png',fullPage:true});
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.scene').evaluate(el=>getComputedStyle(el).display),'none');
  assert.equal(await page.locator('.masthead nav').evaluate(el=>getComputedStyle(el).display),'none');
  assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).color),'rgb(23, 19, 28)');
  for(const section of await page.locator('.editorial').all()) {
    assert.equal(await section.evaluate(el=>getComputedStyle(el).breakInside),'avoid');
    assert.ok(await section.isVisible());
  }
  const pdf=await page.pdf({path:'proof/site/the-edit-print.pdf',format:'Letter',printBackground:false});
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  assert.ok(pdf.length>1000);
  await page.emulateMedia({media:'screen'});
  for(const name of ['confirm-editorial.html','unsubscribe-editorial.html']) {
    await page.goto('https://editorial.test/'+name);
    assert.equal(await page.locator('.edit-crown').count(),1);
    assert.equal(await page.locator('main.edit-glass').evaluate(el=>getComputedStyle(el).borderRadius),'22px');
    assert.equal(await page.locator('main button').isVisible(),false);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'proof/site/'+name.replace('.html','-mobile.png'),fullPage:true});
  }
  console.log('Editorial Chromium checks passed: branded desktop, mobile, confirm, unsubscribe, print CSS and PDF bytes (offline fonts fallback).');
} finally { await browser.close(); }
