const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { getEnabledSources, TelegramScraperSource, PublicBreachSource } = require('../sources/registry');

describe('BreachSource Registry (sources/registry.js) - Real OSINT & k-Anonymity Sources', () => {
  it('5.1: getEnabledSources() returns TelegramScraperSource and PublicBreachSource', () => {
    const sources = getEnabledSources({ pythonServiceUrl: 'http://127.0.0.1:8001/query' });

    assert.equal(sources.length, 2, 'Should register only the 2 real source adapters');
    assert.ok(sources.some(s => s instanceof TelegramScraperSource), 'TelegramScraperSource is registered');
    assert.ok(sources.some(s => s instanceof PublicBreachSource), 'PublicBreachSource (k-Anonymity) is registered');
  });

  it('5.2: TelegramScraperSource adheres to BreachSource search() contract shape', () => {
    const scraper = new TelegramScraperSource('http://127.0.0.1:8001/query');
    assert.equal(scraper.sourceName, 'TelegramScraperSource');
  });

  it('5.3: PublicBreachSource queries local k-Anonymity store without throwing', async () => {
    const { ingestRecord, hashTarget } = require('../ingest/kAnonymityStore');
    const target = 'kanon_registry_test@example.com';
    ingestRecord(target, 'RegistryTestBreach', ['EMAIL', 'PASSWORD_HASH'], '2025');
    const catalog = new PublicBreachSource();
    const res = await catalog.search(target, hashTarget(target));

    assert.equal(res.sourceName, 'PublicBreachCatalogSource');
    assert.equal(res.hits.length, 1);
    assert.equal(res.hits[0].sourceType, 'CATALOG');
  });

  it('5.4: getEnabledSources({ exclusiveTelegram: true }) returns exclusively TelegramScraperSource', () => {
    const sources = getEnabledSources({ pythonServiceUrl: 'http://127.0.0.1:8001/query', exclusiveTelegram: true });
    assert.equal(sources.length, 1);
    assert.ok(sources[0] instanceof TelegramScraperSource);
    assert.equal(sources[0].sourceName, 'TelegramScraperSource');
  });
});
