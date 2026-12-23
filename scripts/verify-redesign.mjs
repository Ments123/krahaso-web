import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const readBytes = (path) => readFile(new URL(`../${path}`, import.meta.url));
const exists = (path) => stat(new URL(`../${path}`, import.meta.url)).then(() => true, () => false);

test('keeps the Vite production foundation and real brand assets', async () => {
  const screenshotPaths = [
    'public/app/krahaso-home.webp',
    'public/app/krahaso-home-feed.webp',
    'public/app/krahaso-offers.webp',
    'public/app/krahaso-scanner.webp',
    'public/app/krahaso-basket.webp',
    'public/app/krahaso-rewards.webp',
  ];
  const [pkgRaw, vite, main, screenshots, social, favicon] = await Promise.all([
    read('package.json'),
    read('vite.config.ts'),
    read('src/main.tsx'),
    Promise.all(screenshotPaths.map(readBytes)),
    readBytes('public/krahaso-social.webp'),
    readBytes('public/favicon.png'),
  ]);
  const pkg = JSON.parse(pkgRaw);

  assert.equal(pkg.scripts.dev, 'vite');
  assert.equal(
    pkg.scripts.build,
    'tsc -b && vite build && node --import tsx scripts/prerender.tsx && npm run verify:bundle',
  );
  assert.ok(pkg.dependencies.react);
  assert.ok(pkg.dependencies.gsap);
  assert.equal(pkg.dependencies.lenis, undefined);
  assert.equal(pkg.dependencies.three, undefined);
  assert.match(vite, /react\(\)/);
  assert.match(main, /createRoot/);
  for (const screenshot of screenshots) {
    assert.equal(screenshot.subarray(0, 4).toString('ascii'), 'RIFF');
  }
  assert.equal(social.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(favicon.subarray(1, 4).toString('ascii'), 'PNG');

  const imageCheck = spawnSync(
    'python3',
    ['scripts/optimise-web-images.py', '--check'],
    { cwd: new URL('..', import.meta.url), encoding: 'utf8' },
  );
  assert.equal(imageCheck.status, 0, imageCheck.stderr || imageCheck.stdout);
});

test('ships semantic metadata, app structured data and crawler infrastructure', async () => {
  const [html, robots, sitemap, vercelSource] = await Promise.all([
    read('index.html'),
    read('public/robots.txt'),
    read('public/sitemap.xml'),
    read('vercel.json'),
  ]);
  const vercel = JSON.parse(vercelSource);

  assert.match(html, /<html lang="sq">/);
  assert.match(html, /<title>Krahaso \| Krahaso çmimet e marketeve në Ballkan<\/title>/);
  assert.match(
    html,
    /content="Krahaso çmimet në Kosovë, Shqipëri, Maqedoninë e Veriut, Mal të Zi dhe Bosnjë e Hercegovinë. Gjej oferta, skano barkode dhe krahaso shportën\."/,
  );
  assert.match(html, /rel="canonical" href="https:\/\/krahaso\.app\/"/);
  assert.match(
    html,
    /rel="preload"[^>]+href="\/app\/krahaso-home\.webp"[^>]+fetchpriority="high"/,
  );
  assert.match(html, /property="og:image" content="https:\/\/krahaso\.app\/krahaso-social\.webp\?v=2"/);
  assert.match(html, /"@type":\s*"Organization"/);
  const structuredDataSource = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  )?.[1];
  assert.ok(structuredDataSource, 'missing JSON-LD graph');
  const structuredData = JSON.parse(structuredDataSource);
  const application = structuredData['@graph'].find(
    (entry) => entry['@type'] === 'MobileApplication',
  );
  assert.deepEqual(application, {
    '@type': 'MobileApplication',
    '@id': 'https://krahaso.app/#android-app',
    name: 'Krahaso: Çmimet e marketeve',
    operatingSystem: 'Android',
    applicationCategory: 'ShoppingApplication',
    installUrl: 'https://play.google.com/store/apps/details?id=com.krahaso.app',
    url: 'https://krahaso.app/',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  });
  const iosApplication = structuredData['@graph'].find(
    (entry) => entry['@id'] === 'https://krahaso.app/#ios-app',
  );
  assert.deepEqual(iosApplication, {
    '@type': 'MobileApplication',
    '@id': 'https://krahaso.app/#ios-app',
    name: 'Krahaso: Çmimet e marketeve',
    operatingSystem: 'iOS',
    applicationCategory: 'ShoppingApplication',
    installUrl: 'https://apps.apple.com/us/app/krahaso/id6806572228',
    url: 'https://krahaso.app/',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  });
  assert.doesNotMatch(html, /fonts\.googleapis|onlinewebfonts|cloudfront/);
  assert.match(robots, /Sitemap:\s*https:\/\/krahaso\.app\/sitemap\.xml/);
  assert.match(sitemap, /<loc>https:\/\/krahaso\.app\/<\/loc>/);
  assert.equal(vercel.framework, 'vite');
  assert.ok(vercel.redirects.some(({ destination }) => destination === 'https://krahaso.app/$1'));

  const headersFor = (source) =>
    new Map(
      vercel.headers
        .find((rule) => rule.source === source)
        ?.headers.map(({ key, value }) => [key, value]) ?? [],
    );
  const globalHeaders = headersFor('/(.*)');
  assert.equal(globalHeaders.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(globalHeaders.get('X-Frame-Options'), 'DENY');
  assert.equal(globalHeaders.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(
    globalHeaders.get('Permissions-Policy'),
    'camera=(), microphone=(), geolocation=()',
  );
  assert.equal(
    headersFor('/assets/(.*)').get('Cache-Control'),
    'public, max-age=31536000, immutable',
  );
  for (const source of ['/app/(.*)', '/products/(.*)', '/logos/(.*)']) {
    assert.equal(
      headersFor(source).get('Cache-Control'),
      'public, max-age=86400, stale-while-revalidate=604800',
    );
  }
});

test('uses explicit ScrollTrigger choreography with progressive fallbacks', async () => {
  const [universe, features, progress, css] = await Promise.all([
    read('src/components/VisualUniverse.tsx'),
    read('src/components/FeatureStory.tsx'),
    read('src/motion/progress.ts'),
    read('src/index.css'),
  ]);

  assert.match(universe, /ScrollTrigger\.create/);
  assert.match(universe, /pin:\s*stage/);
  assert.match(universe, /pinSpacing:\s*false/);
  assert.match(universe, /getUniverseState\(progress, mode\)/);
  assert.match(universe, /gsap\.matchMedia\(\)/);
  assert.match(universe, /classList\.add\('motion-ready'\)/);
  assert.match(universe, /media\.add\('\(max-width: 899px\)'/);
  assert.ok(
    universe.indexOf("classList.add('motion-ready')") >
      universe.indexOf("media.add('(max-width: 899px)'"),
    'motion-ready must only be added after both responsive branches initialise',
  );
  assert.match(universe, /catch\s*\{\s*cleanupInstance\(\);\s*resetFallback\(\);/);
  assert.match(universe, /addEventListener\('change'/);
  assert.match(universe, /removeEventListener\('change'/);
  assert.doesNotMatch(universe, /window\.innerWidth < 900/);
  assert.match(features, /pin:\s*visual/);
  assert.match(features, /gsap\.matchMedia\(\)/);
  assert.match(features, /media\.add\('\(max-width: 899px\)'/);
  assert.match(features, /addEventListener\('change'/);
  assert.match(features, /removeEventListener\('change'/);
  assert.match(features, /scrub:\s*0\.35/);
  assert.match(features, /scale:\s*0\.97/);
  assert.doesNotMatch(features, /window\.innerWidth < 900/);
  const mobileFeatureBranch = features.slice(
    features.indexOf("media.add('(max-width: 899px)'")
  );
  assert.doesNotMatch(mobileFeatureBranch, /pin:/);
  assert.match(progress, /clamp/);
  assert.match(css, /\.visual-universe\.motion-ready\s*\{[^}]*height:\s*290svh/);
  assert.match(
    css,
    /@media \(max-width: 899px\)[\s\S]*?\.visual-universe\.motion-ready\s*\{[^}]*height:\s*230svh/,
  );
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.visual-universe\.motion-ready\s*\{[^}]*height:\s*auto/,
  );
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.hero-phone\s*\{[^}]*animation:\s*none\s*!important/,
  );
  assert.match(css, /@media \(max-width: 899px\)/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /\.story-intro\s*\{[^}]*min-height:\s*50svh/);
  assert.match(css, /\.feature-chapter\s*\{[^}]*min-height:\s*68svh/);
  assert.match(css, /\.feature-chapter-inner\s*\{[^}]*min-height:\s*62svh/);
  assert.match(css, /\.feature-visual\s*\{[^}]*min-height:\s*58svh/);
  assert.match(css, /@keyframes hero-phone-drift/);
});

test('uses genuine product proof and avoids fabricated comparison claims', async () => {
  const paths = [
    'src/App.tsx',
    'src/content/landing.ts',
    'src/components/HeroSection.tsx',
    'src/components/AppProof.tsx',
    'src/components/PhoneFrame.tsx',
    'src/components/FeatureStory.tsx',
    'src/components/OfferProof.tsx',
    'src/components/FinalDownload.tsx',
    'src/components/SiteFooter.tsx',
  ];
  const sources = (await Promise.all(paths.map(read))).join('\n');

  for (const screenshot of [
    'krahaso-home.webp',
    'krahaso-home-feed.webp',
    'krahaso-offers.webp',
    'krahaso-scanner.webp',
    'krahaso-basket.webp',
    'krahaso-rewards.webp',
  ]) {
    assert.match(sources, new RegExp(`/app/${screenshot.replaceAll('.', '\\.')}`));
  }
  assert.doesNotMatch(sources, /\/app\/krahaso-(?:home|home-feed|offers|scanner|basket|rewards)\.jpg/);
  assert.match(sources, /fito pikë kur pranohet/i);
  assert.doesNotMatch(sources, /€22\.45|€23\.30|€24\.10|€25\.05|7,000|milion|rating|partner zyrtar/i);
  assert.doesNotMatch(sources, /<video|cloudfront/i);
  assert.equal(await exists('src/motion/gsap.ts'), true);
});

test('counts the visits and the order-email taps of the pages that sell', async () => {
  const script = await read('src/data-page.ts');
  assert.match(script, /^trackPageView\(\);$/m);
  assert.match(script, /mailto:[\s\S]{0,120}trackPageStep\('mail'\)/);
  // An email link does nothing inside some apps' own browsers: the tap writes the address too.
  assert.match(script, /mailNote\.replaceChildren\([\s\S]{0,260}append\(mailNote\)/);
  for (const page of ['reklamo/index.html', 'en/ads/index.html', 'en/data/index.html']) {
    assert.match(await read(page), /<script type="module" src="\/src\/data-page\.ts"><\/script>/);
  }
});

test('keeps acquisition analytics, destinations, and utility links intact', async () => {
  const [cta, analytics, footer] = await Promise.all([
    read('src/components/AppAcquisitionCta.tsx'),
    read('src/lib/analytics.ts'),
    read('src/components/SiteFooter.tsx'),
  ]);

  assert.match(cta, /https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.krahaso\.app/);
  assert.match(cta, /https:\/\/apps\.apple\.com\/us\/app\/krahaso\/id6806572228/);
  assert.match(cta, /preserveUtm/);
  assert.match(cta, /trackEvent/);
  assert.match(cta, /data-acquisition-placement=\{placement\}/);
  assert.match(analytics, /dataLayer/);
  assert.match(analytics, /utm_/);
  assert.match(footer, /<AppAcquisitionCta placement="footer"/);
  assert.match(footer, /https:\/\/api\.krahaso\.app\/privacy/);
  assert.match(footer, /https:\/\/api\.krahaso\.app\/account-deletion/);
  assert.match(footer, /mailto:privacy@krahaso\.app/);
  assert.match(footer, /<a href="\/reklamo\/">Reklamo<\/a>/);
  assert.match(footer, /https:\/\/admin\.krahaso\.app/);
});

test('keeps performance and rendered QA reproducible on a clean checkout', async () => {
  const [pkgSource, bundleGuard, browserAudit, requirements] = await Promise.all([
    read('package.json'),
    read('scripts/check-bundle-budgets.mjs'),
    read('scripts/browser-audit.mjs'),
    read('requirements-dev.txt'),
  ]);
  const pkg = JSON.parse(pkgSource);

  assert.match(pkg.scripts.build, /npm run verify:bundle/);
  assert.equal(pkg.scripts['verify:bundle'], 'node scripts/check-bundle-budgets.mjs');
  assert.equal(pkg.scripts['qa:browser'], 'node scripts/browser-audit.mjs');
  assert.match(bundleGuard, /55_000/);
  assert.match(bundleGuard, /48_000/);
  assert.match(browserAudit, /KRAHASO_PLAYWRIGHT/);
  assert.match(browserAudit, /KRAHASO_CHROMIUM/);
  assert.match(browserAudit, /desktop-1440x900/);
  assert.match(browserAudit, /mobile-390x844/);
  assert.match(browserAudit, /prefers-reduced-motion/);
  assert.match(browserAudit, /motionPreferenceChanges/);
  assert.match(browserAudit, /emulateMedia\(\{ reducedMotion: 'reduce' \}\)/);
  assert.match(browserAudit, /data-acquisition-placement/);
  assert.match(browserAudit, /headerClearance/);
  assert.match(browserAudit, /clippedText/);
  assert.match(requirements, /^Pillow==\d+\.\d+\.\d+$/m);
});

test('describes licensed API access and shows a limited preview without linking public data exports', async () => {
  const [html, sitemap, config, discovery, dataScript] = await Promise.all([
    read('en/data/index.html'),
    read('public/sitemap.xml'),
    read('vercel.json'),
    read('public/llms.txt'),
    read('src/data-page.ts'),
  ]);
  assert.ok(html.includes('<html lang="en">'));
  assert.ok(html.includes('rel="canonical" href="https://krahaso.app/en/data/"'));
  assert.doesNotMatch(html, /hreflang="sq"/);
  assert.ok(sitemap.includes('<loc>https://krahaso.app/en/data/</loc>'));
  assert.ok(!sitemap.includes('<loc>https://krahaso.app/data/</loc>'));
  assert.deepEqual(JSON.parse(config).redirects.find(({ source }) => source === '/data/'), {
    source: '/data/',
    destination: '/en/data/',
    permanent: true,
  });
  assert.equal((html.match(/<h1>/g) ?? []).length, 1);
  assert.match(html, /Grocery basket preview/);
  assert.match(html, /Weekly index · 20 October to 17 November 2026/);
  const marketCodes = [...html.matchAll(/<li data-market="([A-Z]{2})"/g)].map((match) => match[1]).sort();
  assert.deepEqual(marketCodes, ['AL', 'BA', 'BG', 'GR', 'HR', 'ME', 'MK', 'RO', 'RS', 'SI', 'XK']);
  assert.equal((html.match(/class="sample-line series-[a-z]+"/g) ?? []).length, 5);
  assert.match(html, /Prices in one day's files<\/dt><dd>1\.49M<\/dd>/);
  assert.match(html, /Counted in the files of 22 December 2026/);
  const holds = [...html.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([\d,]+)<\/td><td>(\d+)<\/td>/g)].map(([, name, prices, chains]) => [name, Number(prices.replaceAll(',', '')), Number(chains)]);
  assert.equal(holds.length, 11);
  assert.equal(holds.reduce((sum, [, prices]) => sum + prices, 0), 1489261);
  assert.equal(holds.reduce((sum, [, , chains]) => sum + chains, 0), 216);
  for (const [name, prices] of holds) assert.ok(html.includes(`<span>${name}</span>`) && html.includes(`>${Math.round(prices / 1000)}K</data>`), name);
  assert.match(html, /Bosnia and Herzegovina has three online shops so far/);
  assert.doesNotMatch(html + discovery, /How Krahaso records prices|retailer price lists|online catalogues|promotional leaflets/i);
  assert.match(html, /Request a licence quote/);
  assert.match(html, /mailto:partneret@krahaso\.app\?subject=Krahaso%20Data%20API%20access/);
  assert.match(html, /https:\/\/stats\.krahaso\.app\/login/);

  const source = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const graph = JSON.parse(source)['@graph'];
  const datasets = graph.filter((entry) => entry['@type'] === 'Dataset');
  assert.equal(datasets.length, 1);
  const [licensedData] = datasets;
  assert.equal(licensedData['@id'], 'https://krahaso.app/en/data/#dataset');
  assert.equal(licensedData.isAccessibleForFree, false);
  assert.deepEqual(licensedData.offers.map((offer) => [offer.name, offer.price, offer.priceSpecification.unitText]), [['One country', '150', 'month'], ['All 11 countries', '500', 'month']]);
  assert.match(html, /<strong>€150<\/strong> a month/);
  assert.match(html, /<strong>€500<\/strong> a month/);
  assert.equal((html.match(/mailto:partneret@krahaso\.app\?subject=Order%3A/g) ?? []).length, 2);
  assert.match(discovery, /150 EUR a month for one country, 500 EUR a month for all 11/);
  assert.deepEqual(licensedData.spatialCoverage.map((place) => place.name).sort(), holds.map(([name]) => name).sort());
  for (const [name] of holds) assert.ok(licensedData.description.includes(name), name);
  assert.equal(licensedData.distribution, undefined);
  assert.doesNotMatch(html + discovery + dataScript, /stats\.krahaso\.app\/(?:pub\/|balkan\b)|basket-index\.(?:csv|json)|\bfetch\s*\(/);
});

test('the ad pages promise the same in both languages, name no supermarket and count views, never people', async () => {
  const [sq, en, sitemap, config] = await Promise.all([
    read('reklamo/index.html'),
    read('en/ads/index.html'),
    read('public/sitemap.xml'),
    read('vite.config.ts'),
  ]);
  const videos = (html) => [...html.matchAll(/tiktok\.com\/@[\w.]+\/video\/(\d+)/g)].map((match) => match[1]);
  assert.equal(videos(sq).length, 6);
  assert.deepEqual(videos(sq), videos(en));
  assert.ok(sq.includes('<html lang="sq">') && en.includes('<html lang="en">'));
  assert.ok(sq.includes('hreflang="en" href="https://krahaso.app/en/ads/"') && en.includes('hreflang="sq" href="https://krahaso.app/reklamo/"'));
  for (const [html, price, views] of [[sq, '150 €', '10 mijë shikime'], [en, '€150', '10,000 views']]) {
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.ok(html.includes(price) && html.includes(views));
    assert.match(html, /mailto:partneret@krahaso\.app\?subject=/);
    assert.doesNotMatch(html, /viva|interex|meridian|maxi\b|spar\b|conad|big market|kipper|vero\b|ramstore|reptil/i);
    assert.doesNotMatch(html, /\bfalas\b|\bfree\b|tel:|shoppers|blerës|përdorues|\busers\b/i);
    const [, source] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const [service] = JSON.parse(source)['@graph'];
    assert.equal(service.offers.price, '150');
    assert.equal(service.offers.priceCurrency, 'EUR');
  }
  for (const path of ['reklamo', 'en/ads']) {
    assert.ok(sitemap.includes(`<loc>https://krahaso.app/${path}/</loc>`));
    assert.ok(config.includes(`./${path}/index.html`));
  }
});
