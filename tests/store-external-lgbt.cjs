'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
const seed = read('catalog_seed.json');
const catalog = read('live_catalog.json');
const config = read('sync_sources.json');
const name = 'LGBT Unblock';
const url = 'https://milording.github.io/lampa/lgbt.js';
const source = {repo:'Milording/lampa',path:'lgbt.js',ref:'main'};
function cards(data) {
  return data.results.flatMap(group => group.results
    .filter(card => card.name === name)
    .map(card => ({...card, category:group.title})));
}
const original = cards(seed);
const published = cards(catalog);
assert.equal(original.length, 1, 'source card must be in exactly one category');
assert.equal(published.length, 1, 'catalog must contain exactly one plugin card');
assert.equal(original[0].category, 'Системные и ТВ');
assert.equal(published[0].category, 'Системные и ТВ');
assert.equal(original[0].author, 'Milording');
assert.equal(published[0].author, 'Milording');
assert.equal(original[0].link, url);
assert.equal(published[0].link, url, 'original GitHub Pages installer URL must be preserved');
for (const key of ['repo','path','ref']) {
  assert.equal(config.tracked[name][key],source[key]);
  assert.equal(catalog.meta.tracked[name][key],source[key]);
}
assert.equal(config.tracked[name].owned, false, 'external plugin is not first party');
const latest = catalog.meta.tracked[name];
assert.equal(latest.owned, false);
assert.match(latest.sha, /^[a-f0-9]{40}$/);
assert.equal(latest.link, url);
assert.equal(published[0].version, latest.version);
assert.equal(catalog.meta.history[name].at(-1).sha, latest.sha);
assert.equal(catalog.meta.history[name].at(-1).version, latest.version);
console.log('PASS external plugin: original URL, third-party ownership, single system card, SHA history');
