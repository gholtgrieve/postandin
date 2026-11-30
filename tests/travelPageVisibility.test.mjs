import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const travelPage = fs.readFileSync('mets-16aa-travel/index.html', 'utf8');
const socialPreview = fs.readFileSync('mets-16aa-travel/social-preview.png');
const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
const robots = fs.readFileSync('robots.txt', 'utf8');
const headers = fs.readFileSync('_headers', 'utf8');
const publicPagePaths = [
  'index.html',
  '404.html',
  'stick-and-puck/index.html',
  'drop-in-hockey/index.html',
  'public-skate/index.html',
  'coaches/index.html',
  'functions/coaches/[slug].js',
];

test('travel page remains direct-link and non-indexed', () => {
  assert.match(travelPage, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(sitemap, /mets-16aa-travel/);
  assert.doesNotMatch(robots, /Disallow:\s*\/mets-16aa-travel\//);

  const travelHeaders = headers.match(/^\/mets-16aa-travel\/\*(?:\n[ \t]+[^\n]+)*/m)?.[0] ?? '';
  assert.match(travelHeaders, /X-Robots-Tag: noindex, nofollow/);
  assert.match(travelHeaders, /Cache-Control: no-cache/);

  for (const path of publicPagePaths) {
    const publicPage = fs.readFileSync(path, 'utf8');
    assert.doesNotMatch(publicPage, /href="\/mets-16aa-travel(?:["/?#])/, path);
  }
});

test('every trip with published game times includes the warmup reminder', () => {
  const trips = [...travelPage.matchAll(/<article class="trip(?: priority)?" id="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.ok(trips.length > 0);

  for (const [, id, content] of trips) {
    const hasPublishedTime = /<time datetime=/.test(content);
    const hasReminder = /class="game-arrival-note"/.test(content);
    assert.equal(hasReminder, hasPublishedTime, id);
  }
});

test('trips with one rink show it once above the games, while multi-rink trips keep game labels', () => {
  const trips = [...travelPage.matchAll(/<article class="trip(?: priority)?" id="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.ok(trips.some(([, id]) => id === 'tacoma'), 'Tacoma should be checked as the multi-rink trip');

  for (const [, id, trip] of trips) {
    const venues = [...trip.matchAll(/<span class="venue">([^<]+)<\/span>/g)].map(match => match[1]);
    if (!venues.length) continue;
    const sharedVenue = /class="games games-shared-venue"/.test(trip);
    assert.equal(sharedVenue, new Set(venues).size === 1, `${id}: only single-rink trips may hide game labels`);
    if (sharedVenue) {
      assert.match(trip, /<p class="muted"[^>]*>(?:All|Both|Two) games [^<]+<\/p>\s*<div class="games games-shared-venue">/, id);
    }
  }
  assert.match(travelPage, /\.games-shared-venue \.venue \{ display: none; \}/);
});

test('archived Spokane retains arrival options without expired booking actions', () => {
  const spokane = travelPage.match(/<article class="trip" id="spokane">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(spokane, /<span class="fact-label">Arrive<\/span><span class="fact-value arrival-options">Thursday <span class="arrival-alternative">or Friday<\/span>/);
  assert.doesNotMatch(spokane, /Room block: October 29–November 1|A Friday–Sunday stay is also available|You can update your hotel reservation until October 29\.|class="action-link primary"|mailto:|tel:|hotelCode=SKASH/);
  assert.doesNotMatch(spokane, /group-rate booking deadline was September 29/);
});

test('Spokane trip notes include parking, mini golf, and the EWU Q&A', () => {
  const spokane = travelPage.match(/<article class="trip" id="spokane">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(spokane, /EWU parking &amp; drop-off/);
  assert.match(spokane, /Cedar Street by the garage entrance/);
  assert.match(spokane, /Wonderland Family Fun Center/);
  assert.match(spokane, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=Wonderland\+Family\+Fun\+Center\+Spokane\+WA"[^>]*>Mini golf directions<\/a>/);
  assert.match(spokane, /October 30, 6:30 PM/);
  assert.match(spokane, /\$15\.62 per player, including tax/);
  assert.match(spokane, /Curfew: 10:30 PM/);
  assert.match(spokane, /October 31, about 10:30 AM/);
  assert.match(spokane, /Joey Porco/);
  assert.match(spokane, /former Roost space/);
  const notes = spokane.match(/<div class="trip-notes">([\s\S]*?)<footer class="trip-footer">/);
  assert.ok(notes, 'Spokane trip notes should appear before the trip footer');
  assert.doesNotMatch(notes[1], /<(?:img|iframe)\b/);
});

test('Tri-Cities trip notes include the team lunch and WHL game', () => {
  const triCities = travelPage.match(/<article class="trip" id="tri-cities">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(triCities, /Saturday · Team lunch/);
  assert.match(triCities, /November 14, 12:30–1:30 PM/);
  assert.doesNotMatch(triCities, /Friday · Team lunch|November 13, 12:30–1:30 PM/);
  assert.match(triCities, /Summer’s HUB Food Trucks/);
  assert.match(triCities, /6481 W Skagit Avenue/);
  assert.match(triCities, /thehubkennewick\.com/);
  assert.match(triCities, /Saturday · WHL hockey/);
  assert.match(triCities, /November 14, 6:05 PM/);
  assert.match(triCities, /Tri-City Americans vs\. Everett Silvertips/);
  assert.match(triCities, /href="https:\/\/chl\.ca\/whl-americans\/gamecentre\/1023303\/" target="_blank" rel="noopener"/);
  assert.match(triCities, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=Toyota\+Center\+Kennewick\+WA" target="_blank" rel="noopener">Toyota Center directions/);
  assert.doesNotMatch(triCities, /Book by Oct(?:ober|\.) 30|groupCode=111226SEA/);
  assert.doesNotMatch(triCities, /Room block: November 12–15|tel:\+15097363656/);
  const notes = triCities.match(/<div class="trip-notes two-up">([\s\S]*?)<footer class="trip-footer">/);
  assert.ok(notes, 'Tri-Cities trip notes should appear before the trip footer');
  assert.doesNotMatch(notes[1], /<(?:img|iframe)\b/);
});

test('Portland shows both Beaverton games and the Tigard room block', () => {
  const glance = travelPage.match(/<a class="glance-link" href="#portland">([\s\S]*?)<\/a>/)?.[1] ?? '';
  const portland = travelPage.match(/<article class="trip" id="portland">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(glance, /Jan\. 9–10 · Arrive Saturday/);
  assert.match(glance, /Book by Dec\. 26/);
  assert.match(portland, /<span class="fact-label">Arrive<\/span><span class="fact-value">Saturday<\/span>/);
  assert.match(portland, /<span class="fact-label">Depart<\/span><span class="fact-value">Sunday<\/span>/);
  assert.doesNotMatch(portland, /Travel timing TBD/);
  assert.match(portland, /Hampton Inn &amp; Suites Portland-Tigard/);
  assert.match(portland, /\$119 per night/);
  assert.match(portland, /Book by December 26 for the group rate/);
  assert.match(portland, /hilton\.com\/en\/attend-my-event\/seattlejuniormets2027\//);
  assert.match(portland, /<time datetime="2027-01-09T18:30">6:30–8:00 PM<\/time>/);
  assert.match(portland, /<time datetime="2027-01-10T09:00">9:00–10:30 AM<\/time>/);
  assert.equal((portland.match(/Winterhawks Skating Center · Beaverton/g) ?? []).length, 2);
  assert.match(portland, /class="game-arrival-note"/);
});

test('Albuquerque shows the expired group deadline without implying the rate is still available', () => {
  const glance = travelPage.match(/<a class="glance-link" href="#new-mexico">([\s\S]*?)<\/a>/)?.[1] ?? '';
  const albuquerque = travelPage.match(/<article class="trip(?: priority)?" id="new-mexico">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(travelPage, /Last updated: November 30, 2026/);
  assert.match(glance, /<span class="status">Group deadline passed<\/span>/);
  assert.doesNotMatch(glance, /Book by Nov\. 3/);
  assert.match(albuquerque, /The group-rate deadline was November 3\. Check the booking link or call the hotel for current availability and rates\./);
  assert.doesNotMatch(albuquerque, /Plan to book by November 3, 2026/);
});

test('Albuquerque team events use confirmed New Mexico local times', () => {
  const albuquerque = travelPage.match(/<article class="trip(?: priority)?" id="new-mexico">([\s\S]*?)<\/article>/)?.[1] ?? '';
  const notes = albuquerque.match(/<div class="trip-notes two-up">([\s\S]*?)<footer class="trip-footer">/)?.[1] ?? '';
  assert.match(notes, /Friday · Meow Wolf<\/h3>\s*<p>Dec\. 4, 6–8 PM MST\. Arrive by 5:45 PM/);
  assert.match(notes, /Saturday · Lunch at Tin Can Alley<\/h3>\s*<p>Dec\. 5, 11:30 AM–12:30 PM MST/);
});

test('Medford shows the verified Homewood Suites room block', () => {
  const glance = travelPage.match(/<a class="glance-link" href="#medford">([\s\S]*?)<\/a>/)?.[1] ?? '';
  const medford = travelPage.match(/<article class="trip" id="medford">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(glance, /Jan\. 30–31 · Arrive Saturday/);
  assert.match(glance, /Book by Dec\. 30/);
  assert.match(medford, /Homewood Suites by Hilton Medford/);
  assert.match(medford, /2010 Hospitality Way, Medford, OR 97504/);
  assert.match(medford, /<p class="rate">One-bedroom two-queen suite: \$129 per night<\/p>\s*<p class="muted">One-bedroom king suite: \$119 per night<\/p>/);
  assert.match(medford, /Room block: January 29–31/);
  assert.match(medford, /One- or two-night stays are available/);
  assert.match(medford, /Book by December 30 for the group rate/);
  assert.match(medford, /hilton\.com\/en\/attend-my-event\/mfrhwhw-sea-4c346d92-390f-458d-9853-2284b4775685\//);
  assert.doesNotMatch(medford, /Hotel TBD/);
});

test('Washington, DC explains when schedule, rink, and hotel details are expected', () => {
  const glance = travelPage.match(/<a class="glance-link" href="#congressional-cup">([\s\S]*?)<\/a>/)?.[1] ?? '';
  const washington = travelPage.match(/<article class="trip" id="congressional-cup">([\s\S]*?)<\/article>/)?.[1] ?? '';
  assert.match(glance, /Expected 2–3 weeks out/);
  assert.match(washington, /<div class="trip-notes one-up">/);
  assert.match(washington, /Details expected 2–3 weeks before the event/);
  assert.match(washington, /Game schedule, rink, and team hotel information will be posted here when received/);
  assert.match(washington, /Congressional Cup details/);
  assert.doesNotMatch(washington, /Hotel TBD|Airport guidance TBD|Schedule and rink TBD/);
});

test('completed trips are collapsed after upcoming trips without expired booking actions', () => {
  const glance = travelPage.match(/<nav id="trips"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const archiveStart = travelPage.indexOf('<section class="past-trips"');
  assert.doesNotMatch(glance, /href="#spokane"/);
  assert.doesNotMatch(glance, /href="#tacoma"/);
  assert.doesNotMatch(glance, /href="#tri-cities"/);
  assert.doesNotMatch(glance, /href="#tri-cities-october"/);
  assert.deepEqual([...travelPage.matchAll(/<article class="trip priority" id="([^"]+)">/g)].map(match => match[1]), ['new-mexico']);
  assert.match(travelPage, /<article class="trip priority" id="new-mexico">\s*<header class="trip-heading"><p class="eyebrow">Next trip<\/p>/);
  assert.doesNotMatch(travelPage, /Book by October 30 for the group rate|groupCode=111226SEA/);
  assert.ok(archiveStart > travelPage.indexOf('<article class="trip" id="gopher-state">'));
  assert.match(travelPage.slice(archiveStart), /<details>\s*<summary>Tri-Cities · November 12–15, 2026<\/summary>\s*<article class="trip" id="tri-cities">/);
  assert.match(travelPage.slice(archiveStart), /<details>\s*<summary>Spokane · October 29–November 1, 2026<\/summary>\s*<article class="trip" id="spokane">/);
  assert.match(travelPage.slice(archiveStart), /<details>\s*<summary>Tri-Cities · October 3–4, 2026<\/summary>\s*<article class="trip" id="tri-cities-october">/);
  assert.match(travelPage.slice(archiveStart), /<details>\s*<summary>Tacoma · September 25–27, 2026<\/summary>\s*<article class="trip" id="tacoma">/);
  assert.ok(travelPage.indexOf('<article class="trip" id="tri-cities">') < travelPage.indexOf('<article class="trip" id="spokane">'));
  assert.ok(travelPage.indexOf('<article class="trip" id="spokane">') < travelPage.indexOf('<article class="trip" id="tri-cities-october">'));
  assert.ok(travelPage.indexOf('<article class="trip" id="tri-cities-october">') < travelPage.indexOf('<article class="trip" id="tacoma">'));
  assert.doesNotMatch(travelPage, /groupCode=100326SEA|Book by September 30 for the group rate/);
  assert.doesNotMatch(travelPage.slice(archiveStart), /ctyhocn=SEADPHX/);
});

test('travel page provides a complete large-image social preview', () => {
  assert.match(travelPage, /<meta property="og:type" content="website">/);
  assert.match(travelPage, /<meta property="og:title" content="Seattle Junior Mets 16U AA Travel Information">/);
  assert.match(travelPage, /<meta property="og:description" content="[^"]+">/);
  assert.match(travelPage, /<meta property="og:url" content="https:\/\/postandin\.com\/mets-16aa-travel\/">/);
  assert.match(travelPage, /<meta property="og:image" content="https:\/\/postandin\.com\/mets-16aa-travel\/social-preview\.png">/);
  assert.match(travelPage, /<meta property="og:image:width" content="1200">/);
  assert.match(travelPage, /<meta property="og:image:height" content="630">/);
  assert.match(travelPage, /<meta property="og:image:alt" content="[^"]+">/);
  assert.match(travelPage, /<meta name="twitter:card" content="summary_large_image">/);
  assert.ok(socialPreview.length > 10_000);
  assert.deepEqual(
    [...socialPreview.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  );
  assert.equal(socialPreview.toString('ascii', 12, 16), 'IHDR');
  assert.equal(socialPreview.readUInt32BE(16), 1200);
  assert.equal(socialPreview.readUInt32BE(20), 630);
});
