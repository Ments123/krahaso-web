import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.krahaso.app';
const APP_STORE_URL = 'https://apps.apple.com/us/app/krahaso/id6806572228';

test('renders without React DOM attribute warnings', () => {
  const errors: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => errors.push(args.map(String).join(' '));

  try {
    renderToStaticMarkup(<App />);
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(errors, []);
});

test('routes every primary download action to both verified app stores', () => {
  const html = renderToStaticMarkup(<App />);
  const escapedUrl = PLAY_STORE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedAppStoreUrl = APP_STORE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';

  assert.match(header, new RegExp(`href="${escapedUrl}"`));
  assert.match(header, new RegExp(`href="${escapedAppStoreUrl}"`));
  assert.equal(
    (html.match(new RegExp(escapedUrl, 'g')) ?? []).length,
    4,
    'nav, hero, final download and footer actions should link to Google Play',
  );
  assert.equal(
    (html.match(new RegExp(escapedAppStoreUrl, 'g')) ?? []).length,
    4,
    'nav, hero, final download and footer actions should link to the App Store',
  );
  for (const placement of ['nav', 'hero', 'download', 'footer']) {
    assert.match(
      html,
      new RegExp(`data-acquisition-placement="${placement}"`),
      `missing acquisition attribution for ${placement}`,
    );
  }
  assert.doesNotMatch(html, /iOS — së shpejti/);
});

test('uses the approved barcode-first hero copy and free badge', () => {
  const html = renderToStaticMarkup(<App />);

  assert.match(
    html,
    /Skano ose kërko produktin dhe krahaso çmimet e marketeve në qytetin tënd\./,
  );
  assert.match(html, />Falas<\/span>/);
  assert.doesNotMatch(html, /Falë pagesë/);
});

test('provides a keyboard skip link to the main content', () => {
  const html = renderToStaticMarkup(<App />);

  assert.match(html, /<a class="skip-link" href="#main-content">Kalo te përmbajtja<\/a>/);
  assert.match(html, /<main id="main-content" tabindex="-1">/);
});

test('names the live app markets in the hero separately from the Balkan expansion', () => {
  const hero = renderToStaticMarkup(<App />).match(/<section id="fillimi"[\s\S]*?<\/section>/)?.[0] ?? '';
  const list = hero.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/)?.[1] ?? '';
  const countries = [...list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)]
    .map(([, name]) => name.replace(/<[^>]+>/g, '').trim());
  assert.deepEqual(countries, ['Kosovë', 'Shqipëri', 'Maqedoni e Veriut', 'Mal i Zi', 'Bosnjë e Hercegovinë']);
  assert.match(hero.slice(hero.indexOf('</ul>')), /Së shpejti në gjithë Ballkanin\./);
});

test('shows the genuine Viva Fresh mark once per retailer display and never shows Super Viva', () => {
  const html = renderToStaticMarkup(<App />);
  assert.ok(!/super\s?viva/i.test(html), 'the retired Super Viva tile is still on the page');
  for (const id of ['universi', 'ofertat']) {
    const section = html.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`))?.[0] ?? '';
    assert.equal((section.match(/src="\/logos\/viva\.png"/g) ?? []).length, 1, id);
    assert.match(section, /src="\/logos\/interex\.png"/);
    if (id === 'ofertat') assert.match(section, /src="\/logos\/maxi\.png"/);
  }
  assert.match(html, /src="\/logos\/viva\.png" alt="Viva Fresh Store"/);
});

test('renders one clear product story with stable download actions', () => {
  const html = renderToStaticMarkup(<App />);

  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '';
  assert.equal(heading.replace(/<[^>]+>/g, ''), 'Krahaso para se të blesh.');

  for (const id of ['fillimi', 'universi', 'veçorite', 'ofertat', 'shkarko']) {
    assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
  }

  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual(duplicates, []);

  assert.match(html, /\/app\/krahaso-home\.webp/);
  assert.match(
    html,
    /<img[^>]+src="\/app\/krahaso-home\.webp"[^>]+fetchpriority="high"/,
  );
  assert.match(html, /https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.krahaso\.app/);
  assert.match(html, /https:\/\/apps\.apple\.com\/us\/app\/krahaso\/id6806572228/);
});

test('maps the six supplied current screenshots to their matching product scenes', () => {
  const html = renderToStaticMarkup(<App />);
  const expectedScreens = [
    '/app/krahaso-home.webp',
    '/app/krahaso-home-feed.webp',
    '/app/krahaso-offers.webp',
    '/app/krahaso-scanner.webp',
    '/app/krahaso-basket.webp',
    '/app/krahaso-rewards.webp',
  ];

  for (const screen of expectedScreens) {
    assert.match(html, new RegExp(screen.replaceAll('.', '\\.')));
  }

  const featureScreen = (id: string) =>
    html.match(
      new RegExp(
        `<article[^>]*feature-chapter-${id}[^>]*>[\\s\\S]*?<\\/article>`,
      ),
    )?.[0] ?? '';

  assert.match(featureScreen('kerko'), /\/app\/krahaso-home\.webp/);
  assert.match(featureScreen('ofertat'), /\/app\/krahaso-offers\.webp/);
  assert.match(featureScreen('skano'), /\/app\/krahaso-scanner\.webp/);
  assert.match(featureScreen('shporta'), /\/app\/krahaso-basket\.webp/);
  assert.match(featureScreen('fito'), /\/app\/krahaso-rewards\.webp/);
  assert.doesNotMatch(
    html,
    /\/app\/krahaso-(?:home|home-feed|offers|scanner|basket|rewards)\.jpg/,
  );

  for (const product of ['coffee', 'oil', 'eggs', 'detergent']) {
    assert.match(html, new RegExp(`/products/${product}\\.webp`));
  }
});

test('explains the real app journey in the approved order', () => {
  const html = renderToStaticMarkup(<App />);
  const featureStory = html.match(/<section id="veçorite"[\s\S]*?<\/section>/)?.[0] ?? '';
  const positions = ['Kërko', 'Ofertat', 'Skano', 'Shporta', 'Fito'].map((label) =>
    featureStory.indexOf(label),
  );

  assert.ok(positions.every((position) => position >= 0), 'one or more feature chapters are missing');
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(html, /fito pikë kur pranohet/i);
  assert.doesNotMatch(html, /çdo kupon[^<]*pikë/i);
});

test('uses a genuine offers proof instead of illustrative price comparisons', () => {
  const html = renderToStaticMarkup(<App />);

  assert.match(html, /Ofertat e marketeve, në një vend\./);
  assert.doesNotMatch(html, /€22\.45|€23\.30|€24\.10|€25\.05|€2\.60/);
  assert.doesNotMatch(html, /price-deck-card/);
});

test('keeps verified utility destinations in the minimal footer', () => {
  const html = renderToStaticMarkup(<App />);

  assert.match(html, /https:\/\/api\.krahaso\.app\/privacy/);
  assert.match(html, /https:\/\/api\.krahaso\.app\/account-deletion/);
  assert.match(html, /mailto:privacy@krahaso\.app/);
  assert.match(html, /<a href="\/reklamo\/">Reklamo<\/a>/);
  assert.match(html, /https:\/\/admin\.krahaso\.app/);
});

test('maps Visual Universe progress deterministically across viewports', async () => {
  const { getUniverseState } = await import('../src/motion/progress');

  assert.deepEqual(getUniverseState(0), {
    galleryScale: 1,
    mediaScale: 1.18,
    phoneOpacity: 0,
    phoneScale: 0.92,
  });
  assert.deepEqual(getUniverseState(0.68), {
    galleryScale: 0.78,
    mediaScale: 1,
    phoneOpacity: 1,
    phoneScale: 1,
  });
  assert.deepEqual(getUniverseState(0, 'mobile'), {
    galleryScale: 0.96,
    mediaScale: 1.08,
    phoneOpacity: 0,
    phoneScale: 0.92,
  });
  assert.deepEqual(getUniverseState(0.6, 'mobile'), {
    galleryScale: 0.74,
    mediaScale: 0.96,
    phoneOpacity: 1,
    phoneScale: 1,
  });
  assert.deepEqual(getUniverseState(2), getUniverseState(1));
  assert.deepEqual(getUniverseState(-1), getUniverseState(0));
});
