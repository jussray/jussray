const { test, expect } = require('@playwright/test');
const path = require('node:path');

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-375', width: 375, height: 812 },
];

for (const viewport of viewports) {
  test(`${viewport.name}: founder profile is usable and truthful`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
    });
    const page = await context.newPage();
    // Reuse the original checked-in artwork without depending on the production network.
    await page.route('https://www.jussco.company/assets/juss-fountain-foreground*.webp', route => {
      const name = new URL(route.request().url()).pathname.split('/').pop();
      return route.fulfill({ path: path.join(__dirname, '../site/assets', name), contentType: 'image/webp' });
    });

    const consoleErrors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    const response = await page.goto('http://127.0.0.1:4173/profile/', { waitUntil: 'networkidle' });
    expect(response && response.ok()).toBeTruthy();

    await expect(page).toHaveTitle('Juss Rayy | Founder, Product & Systems Architect');
    await expect(page.getByRole('heading', { level: 1, name: 'I build human-centered products and founder-controlled systems.' })).toBeVisible();
    const heroArt=page.getByRole('img',{name:'Illustrated founder at a desk beside a panoramic fountain view'});
    const heroCopy=page.locator('.hero-copy');
    await expect(heroArt).toBeVisible();
    await expect.poll(async()=>heroArt.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    const artBox=await heroArt.boundingBox();
    const copyBox=await heroCopy.boundingBox();
    if(viewport.width>900){
      expect(copyBox.x-artBox.x).toBeGreaterThanOrEqual(artBox.width*.40);
      expect(copyBox.x+copyBox.width).toBeLessThanOrEqual(artBox.x+artBox.width+1);
    }else{
      expect(copyBox.y).toBeGreaterThanOrEqual(artBox.y+artBox.height-1);
    }
    await expect(page.getByRole('heading', { level: 2, name: 'My journey, still unfolding' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Building now' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Project ecosystem' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Public proof' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'How I build' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Find the lane that matches why you came.' })).toBeVisible();
    await expect(page.getByText('Proof before claim. More intelligence never means more authority.')).toBeVisible();

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://jussray.github.io/jussray/profile/'
    );

    const expectedLinks = [
      'https://www.jussco.company/founder.html',
      'https://www.jussco.company/services.html',
      'https://www.jussco.company/creative-history.html',
      'https://github.com/jussray',
      'https://www.linkedin.com/in/juss-rayy-13ba691a1',
      'https://sekretbip.net',
      'https://foundercontrolroom.org',
      'https://buymeacoffee.com/jussrayy',
      'https://github.com/jussray/Sekret-Bip',
      'https://github.com/jussray/founder-control-room',
      'https://github.com/jussray/chief-ai-machine',
      'https://github.com/jussray/promptos',
      'https://github.com/jussray/StoryEngine',
      'https://github.com/jussray/jussbeautifulhair-site',
      'https://github.com/jussray/THINK-TANK',
      'https://github.com/jussray/solcontinuity',
      'https://github.com/jussray/jussray',
    ];

    for (const href of expectedLinks) {
      await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible();
    }

    const projectNames = [
      'Se’kret Bip',
      'Founder Control Room',
      'Chief AI Machine',
      'PromptOS + Goalfix',
      'StoryEngine / L99',
      'Juss Beautiful Hair + Untold Stories',
      'THINK-TANK',
      'Sol Continuity',
    ];

    for (const name of projectNames) {
      await expect(page.getByRole('heading', { level: 3, name }).first()).toBeVisible();
    }

    const scene = page.locator('.profile-scene');
    const bg = await scene.evaluate(el => getComputedStyle(el).backgroundImage);
    expect(bg).toContain(viewport.width <= 700 ? 'juss-fountain-foreground-portrait.webp' : 'juss-fountain-foreground.webp');
    expect(await scene.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');

    for (const name of ['Journey','Now','Projects','Proof','Connect']) {
      await expect(page.getByRole('navigation',{name:'Primary'}).getByRole('link',{name,exact:true})).toBeVisible();
    }
    const preferencesKey = 'jussray-profile-atmosphere-v1';
    const preferenceStored = () => page.evaluate(key => localStorage.getItem(key), preferencesKey);
    expect(await preferenceStored()).toBeNull();
    await page.getByText('Adaptive atmosphere',{exact:true}).click();
    await page.getByLabel('Daylight',{exact:true}).selectOption('night');
    await page.getByLabel('Season',{exact:true}).selectOption('summer');
    await page.getByLabel('Colour mood',{exact:true}).selectOption('amber');
    await expect(page.locator('html')).toHaveAttribute('data-profile-daypart','night');
    await expect(page.locator('html')).toHaveAttribute('data-profile-season','summer');
    await expect(page.locator('html')).toHaveAttribute('data-profile-mood','amber');
    expect(await preferenceStored()).toBeNull();
    await page.getByLabel('Remember these preferences on this site for 7 days').check();
    expect(JSON.parse(await preferenceStored()).prefs.mood).toBe('amber');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-profile-mood','amber');
    await page.getByText('Adaptive atmosphere',{exact:true}).click();
    await page.getByRole('button',{name:'Reset visual preferences'}).click();
    expect(await preferenceStored()).toBeNull();
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(page.locator('html')).toHaveAttribute('data-profile-motion','reduced');
    expect(await page.locator('html').evaluate(el=>getComputedStyle(el).scrollBehavior)).toBe('auto');
    await page.getByText('Adaptive atmosphere',{exact:true}).click();

    const founder = 'https://www.jussco.company/founder.html';
    await page.route(founder, route => route.fulfill({contentType:'text/html', body:'<h1>Company founder fixture</h1>'}));
    await Promise.all([page.waitForURL(founder), page.getByRole('link', {name:'Company founder page ↗'}).first().click()]);
    await expect(page.getByRole('heading', {name:'Company founder fixture'})).toBeVisible();
    await page.goBack();

    expect(await page.locator('a[href="#"]').count()).toBe(0);
    expect(await page.locator('a[href=""]').count()).toBe(0);

    const bodyText = await page.locator('body').innerText();
    const forbiddenClaims = [
      'ultrathink.solutions',
      'promptos.in',
      'Yuvadi29/PromptOS',
      'storyengine.app',
      'l99market.com',
      'founder@domain.com',
      'HUB_SPOT_API_KEY',
    ];

    for (const claim of forbiddenClaims) {
      expect(bodyText).not.toContain(claim);
    }

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);

    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toBeVisible();
    expect(consoleErrors).toEqual([]);

    await context.close();
  });
}
