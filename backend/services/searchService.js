/**
 * @file searchService.js
 * @description Dedicated search orchestration querying the Telegram OSINT live threat scraper feed.
 */

const { normalizeTarget, hashTarget } = require('../ingest/kAnonymityStore');
const { getEnabledSources } = require('../sources/registry');
const { analyzeExposure, redactSensitiveData } = require('../analytics/riskEngine');
const { parseBreachTimeline } = require('../analytics/timelineParser');

/**
 * Executes breach intelligence lookup exclusively against the Telegram OSINT scraper.
 * @param {string} query - Raw target identifier (email or phone)
 * @param {string} verifiedTarget - The verified target from JWT
 * @param {object} [options] - Optional runtime parameters (e.g. pythonServiceUrl)
 */
async function executeSearch(query, verifiedTarget, options = {}) {
  const normalizedQuery = normalizeTarget(query);
  const normalizedVerified = normalizeTarget(verifiedTarget);

  if (!normalizedQuery || normalizedQuery !== normalizedVerified) {
    const err = new Error('You can only search the email/phone you verified.');
    err.status = 403;
    throw err;
  }

  const targetHash = hashTarget(normalizedQuery);
  const packets = [];
  let pagination = null;

  const pythonServiceUrl = options.pythonServiceUrl || process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8001/query';

  // Query all active real sources: Telegram OSINT scraper + local k-Anonymity breach store
  const sources = getEnabledSources({ pythonServiceUrl });
  const results = await Promise.allSettled(sources.map(s => s.search(normalizedQuery, targetHash)));

  const liveHits = [];

  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      const { hits = [], packets: srcPackets = [], pagination: srcPag } = result.value;
      if (hits.length > 0) liveHits.push(...hits);
      if (srcPackets.length > 0) packets.push(...srcPackets);
      if (srcPag) pagination = srcPag;
    }
  }

  if (packets.length === 0) {
    packets.push({ query, info: 'Scan complete. No threat records detected in Telegram OSINT feeds.' });
  }

  // Run Analytics & Timeline Parsers on multi-source threat intelligence text
  // Exclude empty "no results" sentinel packets from other sources whenever real hits exist
  const isCleanSentinel = (txt = '') => /no\s*results?(\s*found)?|no\s*public\s*breach\s*records|no\s*threat\s*records\s*detected|demo\s*mode\s*-\s*no\s*live\s*data|simulated\s*data\s*for\s*demonstration/i.test(String(txt));
  const analysisPackets = liveHits.length > 0
    ? packets.filter(p => !isCleanSentinel(p.info || '') || /PUBLIC BREACH CATALOG MATCH|Exposed Categories:|RECORD #|Password|Telephone|Document number/i.test(p.info || ''))
    : packets;
  const fullText = (analysisPackets.length > 0 ? analysisPackets : packets).map(p => p.info || '').join('\n\n');
  const aggregatedDataClasses = Array.from(new Set(
    liveHits.flatMap(h => Array.isArray(h.dataClasses) ? h.dataClasses : [])
  ));

  // Query AI Threat Analysis & ML Risk Scoring Microservice
  let aiAnalysis = null;
  try {
    const fetchFn = globalThis.fetch || require('node-fetch');
    const controller = new AbortController();
    const aiTimeout = setTimeout(() => controller.abort(), 25000);
    const aiResp = await fetchFn(`${pythonServiceUrl.replace(/\/query\/?$/, '')}/api/ai/analyze-threat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: fullText,
        query: targetHash,
        data_classes: aggregatedDataClasses,
        record_count: Math.max(1, liveHits.length, packets.length)
      }),
      signal: controller.signal
    });
    clearTimeout(aiTimeout);
    if (aiResp.ok) {
      aiAnalysis = await aiResp.json();
    }
  } catch (aiErr) {
    console.warn('[SearchService AI warning] Could not fetch AI analysis:', aiErr.message);
  }

  const exposure = analyzeExposure(fullText, query, aiAnalysis);
  const timeline = parseBreachTimeline(fullText);

  // Auto-log hashed Event to Blockchain Audit Ledger (zero plaintext PII persisted)
  let auditRecord = null;
  try {
    const { logThreatEvent } = require('../blockchain/auditLogger');
    const activeSourceLabel = liveHits.length > 0
      ? Array.from(new Set(liveHits.map(h => h.source || 'OSINT_FEED'))).join('+')
      : 'Telegram_OSINT_Feed';
    auditRecord = await logThreatEvent({
      eventId: `search_${targetHash.substring(0, 12)}_${Date.now()}`,
      eventType: 'OSINT_BREACH_SEARCH',
      query: targetHash,
      riskScore: exposure.score,
      riskLevel: exposure.riskLevel,
      sourceName: activeSourceLabel
    });
  } catch (blockchainErr) {
    console.warn('[SearchService Blockchain warning] Audit logging failed:', blockchainErr.message);
  }

  // Sanitize and redact sensitive credentials before delivering to client
  const sanitizedPackets = packets.map(p => ({
    ...p,
    info: redactSensitiveData(p.info || '', normalizedVerified || query)
  }));

  // Build structured records for frontend cards
  const records = liveHits.map((hit, idx) => ({
    id: idx + 1,
    source: hit.source || 'Telegram OSINT Feed',
    title: hit.title || `${hit.source || 'Telegram OSINT'} Threat Intelligence Spill`,
    year: hit.year || new Date().getFullYear().toString(),
    category: hit.sourceType === 'CATALOG' ? 'k-Anonymity Breach Catalog' : 'Telegram Intelligence',
    sourceType: hit.sourceType || 'LIVE_SCRAPER',
    isSimulated: Boolean(hit.isSimulated),
    dataClasses: Array.isArray(hit.dataClasses) && hit.dataClasses.length ? hit.dataClasses : ['IDENTITY'],
    details: hit.isSimulated
      ? 'Upstream Telegram scraper stream for target.'
      : (hit.sourceType === 'CATALOG'
        ? 'Matched SHA-256 suffix in local k-Anonymity breach catalog.'
        : 'Real-time threat spill captured from Telegram OSINT scraper.')
  }));

  if (records.length === 0 && sanitizedPackets.length > 0) {
    const validPackets = sanitizedPackets.filter(p => p.info && !/no\s*threat\s*records\s*detected/i.test(p.info) && !/no\s*results?\s*found/i.test(p.info));
    if (validPackets.length > 0) {
      records.push(...validPackets.map((pkt, idx) => ({
        id: idx + 1,
        source: 'Telegram OSINT Feed',
        title: `Telegram OSINT Threat Incident #${idx + 1}`,
        year: new Date().getFullYear().toString(),
        category: 'Telegram Intelligence',
        sourceType: 'LIVE_SCRAPER',
        isSimulated: Boolean(pkt.isSimulated),
        dataClasses: ['IDENTITY', 'CREDENTIALS'],
        details: (pkt.info || '').split('\n').filter(Boolean).slice(0, 3).join(' • ') || 'Compromised record identified in Telegram feed.'
      })));
    }
  }

  // If specific databases/leaks were detected in the timeline across pages,
  // enrich records with dedicated incident cards for each discovered database
  if (Array.isArray(timeline) && timeline.length > 0) {
    const existingTitles = new Set(records.map(r => (r.title || '').toLowerCase()));
    timeline.forEach((evt, idx) => {
      const cardTitle = evt.source ? `${evt.source} Leak Incident` : `Threat Incident #${records.length + idx + 1}`;
      if (!existingTitles.has(cardTitle.toLowerCase()) && !existingTitles.has((evt.source || '').toLowerCase())) {
        existingTitles.add(cardTitle.toLowerCase());
        records.push({
          id: records.length + 1,
          source: evt.source || 'Telegram OSINT Feed',
          title: cardTitle,
          year: String(evt.year || new Date().getFullYear()),
          category: evt.category || 'Compromised Database',
          sourceType: 'LIVE_SCRAPER',
          isSimulated: liveHits.some(h => h.isSimulated),
          dataClasses: ['IDENTITY', 'CREDENTIALS'],
          details: evt.description || `Exposed records identified in ${evt.source} breach archive.`
        });
      }
    });
  }

  return {
    packets: sanitizedPackets,
    records,
    pagination,
    analytics: {
      exposure,
      timeline,
      aiAnalysis
    },
    auditLedger: auditRecord,
    blockchainAudit: auditRecord
  };
}

module.exports = {
  executeSearch
};

