import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import PageShell from '../components/PageShell';
import BreachTimeline from '../components/BreachTimeline';
import AIIntelligenceCards from '../components/AIIntelligenceCards';
import { checkProtectedGuard } from '../lib/authGuards';
import { maskIdentifier } from '../lib/maskIdentifier';
import { sanitizeRecordContent } from '../lib/sanitizeRecordContent';
import { parseTelegramPage, formatCleanTelegramText } from '../lib/parseTelegramData';

function formatFactorLabel(label = '') {
  if (!label || typeof label !== 'string') return '';
  if (/Phone.*Linked/i.test(label)) return 'Phone numbers found in matched records';
  if (/Correlated Record Pair|Cross-Record Correlation/i.test(label)) return 'Records sharing fields';
  if (/AI Phishing Probability/i.test(label)) return 'Phishing-link heuristic (URL check)';
  return label;
}


const SENSITIVE = /PASSWORD|CREDENTIAL|GOVERNMENT|DOCUMENT|AADHAAR|FINANC|CARD|BANK|SSN/i;

function Tags({ classes }) {
  if (!classes || classes.length === 0) return <span />;
  return (
    <div className="tags">
      {classes.map((dc, i) => (
        <span key={i} className={`tag ${SENSITIVE.test(dc) ? 'hot' : ''}`}>{String(dc).replace(/_/g, ' ').toLowerCase()}</span>
      ))}
    </div>
  );
}

// One line per breach; the description opens on demand (summary first, detail one layer down).
function BreachRow({ rec }) {
  return (
    <details className="row">
      <summary>
        <span className="year">{rec.year}</span>
        <span>
          <h3>{rec.title}</h3>
          <span className="cat">{rec.category || 'Breach record'}{rec.isSimulated ? ' ' : ''}{rec.isSimulated && <span className="sim">SIMULATED</span>}</span>
        </span>
        <Tags classes={rec.dataClasses} />
      </summary>
      <p className="row-body">{rec.details}</p>
    </details>
  );
}

function BreachCard({ rec }) {
  return (
    <article className="breach surface">
      <div className="breach-top">
        <div>
          <h3>{rec.title}</h3>
          <div className="hint">{rec.category || 'Breach record'}</div>
        </div>
        <span className="year">{rec.year}</span>
      </div>
      {rec.isSimulated && <span className="sim">SIMULATED</span>}
      <Tags classes={rec.dataClasses} />
      <p className="detail">{rec.details}</p>
    </article>
  );
}

function CleanState() {
  return (
    <div className="empty surface">
      <h3>No matching records</h3>
      <p>Nothing matched in the sources that were checked. This is not proof that the target was never exposed.</p>
    </div>
  );
}

function PacketBlock({ pkt, index, total, format, showDivider }) {
  const parsed = parseTelegramPage(pkt?.info || '');
  const structured = format === 'structured' && parsed && (parsed.title || parsed.fields.length > 0);
  return (
    <div className="raw-block surface">
      {showDivider && <div className="raw-divider">Page {pkt?.page || index + 1} of {pkt?.totalPages || total}</div>}
      {structured ? (
        <>
          {parsed.title && <h3>{parsed.title}</h3>}
          {parsed.description && <p className="detail">{parsed.description}</p>}
          {parsed.fields.length > 0 && (
            <div className="kv">
              {parsed.fields.map((f, i) => (
                <div key={i}><span className="k">{f.key}</span><span className="v">{f.value}</span></div>
              ))}
            </div>
          )}
        </>
      ) : (
        <pre>
          {pkt?.isSimulated && <span className="sim">SIMULATED</span>}
          {formatCleanTelegramText(pkt?.info || '') || 'No breach details available for this page.'}
        </pre>
      )}
    </div>
  );
}

// General, honest advice keyed to the kinds of data in the matched records.
function buildActions(records, exposure) {
  const e = exposure?.entities || {};
  const classes = records.flatMap((r) => r.dataClasses || []).map((c) => String(c).toUpperCase());
  const has = (re) => classes.some((c) => re.test(c));
  const out = [];
  if (e.passwordCount > 0 || has(/PASSWORD|CREDENTIAL/)) {
    out.push({ title: 'Change the password, then turn on two-step verification', body: 'Start with the leaked account, then change it on any other account that used the same password.' });
  }
  if (e.hasDocument || has(/GOVERNMENT|DOCUMENT|AADHAAR|PASSPORT/)) {
    out.push({ title: 'Treat your ID number as exposed', body: 'Lock your Aadhaar biometrics in the mAadhaar app and watch for loans or SIM cards opened in your name. If you see fraud, report it at cybercrime.gov.in or call 1930.' });
  }
  if (e.phoneCount > 0 || has(/PHONE/)) {
    out.push({ title: 'Expect scam calls and texts', body: 'Never share a one-time code with a caller. Ask your mobile carrier about protection against SIM swaps.' });
  }
  out.push({ title: 'Be careful with messages that mention this breach', body: 'Scammers reuse leaked details to sound convincing. Do not click links or share codes, even if the sender knows your name.' });
  return out.slice(0, 4);
}

function yearSpan(records) {
  const ys = records.map((r) => parseInt(r.year, 10)).filter((y) => Number.isFinite(y));
  if (!ys.length) return 'No dates were recorded for these records.';
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  return lo === hi ? `Records are dated ${lo}.` : `Records are dated ${lo} to ${hi}.`;
}

export default function ResultsPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [viewMode, setViewMode] = useState('overview');
  const [copied, setCopied] = useState(false);
  const [selectedPageIndex, setSelectedPageIndex] = useState('all');
  const [terminalFormat, setTerminalFormat] = useState('structured');

  // Explicitly ensure page scrolling is unblocked on mount
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflowY;
    const prevBodyHeight = document.body.style.height;
    const prevHtmlOverflow = document.documentElement.style.overflowY;
    const prevHtmlHeight = document.documentElement.style.height;

    document.body.style.overflowY = 'auto';
    document.body.style.height = 'auto';
    document.documentElement.style.overflowY = 'auto';
    document.documentElement.style.height = 'auto';

    return () => {
      document.body.style.overflowY = prevBodyOverflow;
      document.body.style.height = prevBodyHeight;
      document.documentElement.style.overflowY = prevHtmlOverflow;
      document.documentElement.style.height = prevHtmlHeight;
    };
  }, []);

  // Guard check: ensures valid session credentials exist
  const guard = checkProtectedGuard();
  if (!guard.allow) {
    return <Navigate to={guard.redirectTo || '/search'} replace />;
  }

  // If state is missing (refresh), redirect to /scanning (replace) to refetch.
  // Do NOT store breach results in sessionStorage/localStorage.
  const resultData = location.state?.result;
  if (!resultData) {
    return <Navigate to="/scanning" replace />;
  }

  const verifiedTarget = sessionStorage.getItem('osint_verified_email') || '';
  const targetType = sessionStorage.getItem('osint_target_type') || (verifiedTarget.includes('@') ? 'email' : 'phone');
  const maskedTarget = maskIdentifier(verifiedTarget, targetType);

  const handleNewSearch = () => {
    sessionStorage.removeItem('osint_verified_email');
    sessionStorage.removeItem('osint_target_email');
    sessionStorage.removeItem('osint_target_type');
    sessionStorage.removeItem('osint_token');
    navigate('/search');
  };

  const data = resultData || {};
  const exposure = data?.analytics?.exposure || { score: 0, riskLevel: 'LOW', riskColor: '#00f0ff', breakdown: [], entities: {} };
  const rawTimelineEvents = data?.analytics?.timeline || [];
  const timelineEvents = rawTimelineEvents.map((evt) => ({
    ...evt,
    source: sanitizeRecordContent(evt.source || '', verifiedTarget, maskedTarget),
    description: sanitizeRecordContent(evt.description || '', verifiedTarget, maskedTarget)
  }));
  const rawPackets = data?.packets || [];
  const auditData = data?.auditLedger || data?.blockchainAudit || null;
  const kAnonymity = data?.kAnonymity || null;
  const sessionToken = sessionStorage.getItem('osint_token') || '';

  // Sanitize all packet info strings
  const packets = rawPackets.map((pkt) => ({
    ...pkt,
    info: sanitizeRecordContent(pkt.info || '', verifiedTarget, maskedTarget)
  }));

  // Synthesize structured breach records from timeline or packets if records is empty
  let rawRecords = Array.isArray(data?.records) && data.records.length > 0 ? [...data.records] : [];
  if (rawRecords.length === 0 && timelineEvents.length > 0) {
    rawRecords = timelineEvents.map((evt, idx) => ({
      id: `derived-tl-${idx + 1}`,
      source: evt.source || 'Unnamed source',
      title: evt.source ? `${evt.source}` : `Threat Incident #${idx + 1}`,
      year: evt.year || 'Year unknown',
      category: evt.category || 'Breach record',
      sourceType: 'THREAT_FEED',
      isSimulated: Boolean(evt.isSimulated),
      // Only show data classes the record actually carries; never infer them from severity.
      dataClasses: Array.isArray(evt.dataClasses) ? evt.dataClasses : [],
      details: evt.description || 'No further detail was recorded for this event.'
    }));
  } else if (rawRecords.length === 0 && packets.length > 0) {
    const validPackets = packets.filter(p => p.info && !p.info.includes('No threat records detected'));
    if (validPackets.length > 0) {
      rawRecords = validPackets
        .map((pkt, idx) => {
          const parsed = parseTelegramPage(pkt.info || '');
          if (parsed.isSummary) return null; // Skip page 1 query overview from card list

          const dataClasses = [];
          if (parsed.fields.some(f => f.type === 'phone')) dataClasses.push('PHONE');
          if (parsed.fields.some(f => f.type === 'document')) dataClasses.push('GOVERNMENT_ID');
          if (parsed.fields.some(f => f.type === 'name')) dataClasses.push('FULL_NAME');
          if (parsed.fields.some(f => f.type === 'address')) dataClasses.push('PHYSICAL_ADDRESS');
          if (parsed.fields.some(f => f.type === 'date')) dataClasses.push('REGISTRATION_DATE');

          const yearMatch = (parsed.description || '').match(/\b(20[12]\d)\b/);
          const year = yearMatch ? yearMatch[1] : (pkt.year || 'Year unknown');
          const displayTitle = parsed.title || (pkt.name ? `Identity Exposure: ${pkt.name}` : `Telegram Leak Record #${idx + 1}`);

          return {
            id: `derived-pkt-${idx + 1}`,
            source: parsed.title ? `Telegram OSINT: ${parsed.title}` : 'Telegram OSINT Feed',
            title: displayTitle,
            year,
            category: parsed.title && parsed.title.toLowerCase().includes('caller') ? 'Caller ID & contact record' : 'Telegram record',
            sourceType: 'LIVE_FEED',
            isSimulated: Boolean(pkt.isSimulated),
            dataClasses,
            details: parsed.description || (parsed.fields.map(f => `${f.key}: ${f.value}`).slice(0, 3).join(' • ')) || 'Compromised record identified in Telegram packet stream.'
          };
        })
        .filter(Boolean);

      // Fallback if only summary packet existed
      if (rawRecords.length === 0 && validPackets.length > 0) {
        rawRecords = [{
          id: 'derived-pkt-1',
          source: 'Telegram OSINT Feed',
          title: 'Telegram Intelligence Stream',
          year: 'Year unknown',
          category: 'Search overview',
          sourceType: 'LIVE_FEED',
          isSimulated: Boolean(validPackets[0]?.isSimulated),
          dataClasses: [],
          details: 'The source returned results, but no individual records could be read.'
        }];
      }
    }
  }

  // Sanitize all record fields so full identifier and phone numbers never appear
  const records = rawRecords.map((rec) => ({
    ...rec,
    source: sanitizeRecordContent(rec.source || '', verifiedTarget, maskedTarget),
    title: sanitizeRecordContent(rec.title || '', verifiedTarget, maskedTarget),
    details: sanitizeRecordContent(rec.details || '', verifiedTarget, maskedTarget)
  }));

  const handleCopyTerminal = () => {
    let textToCopy = '';
    if (selectedPageIndex === 'all') {
      textToCopy = packets.map((p, idx) => `=== [ PAGE ${p.page || idx + 1} OF ${p.totalPages || packets.length} ] ===\n${formatCleanTelegramText(p.info || '')}`).join('\n\n');
    } else {
      const pkt = packets[selectedPageIndex];
      textToCopy = pkt ? formatCleanTelegramText(pkt.info || '') : '';
    }
    const text = sanitizeRecordContent(textToCopy, verifiedTarget, maskedTarget);
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const noResults = records.length === 0 && packets.length === 0;
  const actions = buildActions(records, exposure);
  const level = String(exposure.riskLevel || '').toUpperCase();
  const score = Math.max(0, Math.min(100, Number(exposure.score) || 0));

  const attribution = exposure.factors ? [
    {
      key: 'correlation_score',
      label: 'Entity Correlation',
      value: exposure.factors.correlation_score || 0,
      hint: exposure.entities?.correlatedRecordPairs > 0
        ? `${exposure.entities.correlatedRecordPairs} record pair(s) share identity fields (${(exposure.entities.sharedFieldTypes || []).join(', ') || 'n/a'})`
        : 'No shared identity fields across leaks'
    },
    { key: 'phishing_probability', label: 'Phishing-link heuristic (URL check)', value: exposure.factors.phishing_probability || 0, hint: 'Phishing likelihood of URLs found in the records' },
    { key: 'severity', label: 'Severity', value: exposure.factors.severity || 0, hint: 'Sensitivity of the exposed data classes' },
    { key: 'recency', label: 'Recency', value: exposure.factors.recency || 0, hint: 'How recent the matched records are' },
    { key: 'source_reliability', label: 'Source Reliability', value: exposure.factors.source_reliability || 0, hint: 'Confidence in the source of each record' }
  ] : null;

  const TABS = [
    { id: 'overview', label: 'Breaches', aria: 'Breaches view' },
    { id: 'cards', label: 'Cards', aria: 'Cards view' },
    { id: 'timeline', label: 'Timeline', aria: 'Timeline view' },
    { id: 'terminal', label: `Raw data${packets.length > 1 ? ` (${packets.length})` : ''}`, aria: 'Raw data view' }
  ];

  if (noResults) {
    return (
      <PageShell wide>
        <div className="empty surface no-breaches-card">
          <h2>No match in the sources we check</h2>
          <p>Nothing matched <strong>{maskedTarget}</strong> in the sources that were checked. That does not prove it has never been in a breach: the catalog is small and only some sources are live.</p>
          <button className="btn" onClick={handleNewSearch}>Search again</button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell wide>
      <div className="report">
        <div>
          <header className="answer">
            <div className="target">Report for <strong>{maskedTarget}</strong></div>
            <h1 className="h1">Found in {records.length} {records.length === 1 ? 'breach' : 'breaches'}</h1>
            <p className="sub">{yearSpan(records)}</p>
            {records.some((r) => r.isSimulated) && <span className="sim">SIMULATED</span>}
          </header>

          <section aria-labelledby="todo-title">
            <h2 id="todo-title" className="block-title">What to do now</h2>
            <p className="block-note">General advice based on the kinds of data in the matched records.</p>
            <ol className="actions">
              {actions.map((a) => (
                <li key={a.title}><h3>{a.title}</h3><p>{a.body}</p></li>
              ))}
            </ol>
          </section>

          <div className="tabs glass" role="group" aria-label="Report views">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tab ${viewMode === t.id ? 'active' : ''}`}
                aria-pressed={viewMode === t.id}
                aria-label={t.aria}
                onClick={() => setViewMode(t.id)}
              >
                {t.label}
              </button>
            ))}
            <button type="button" className="tab out" onClick={handleNewSearch}>Search again</button>
          </div>

          {viewMode === 'overview' && (
            records.length > 0
              ? <div className="ledger surface">{records.map((rec, i) => <BreachRow key={rec.id || `rec-${i}`} rec={rec} />)}</div>
              : <CleanState />
          )}

          {viewMode === 'cards' && (
            records.length > 0
              ? <div className="cards">{records.map((rec, i) => <BreachCard key={rec.id || `rec-${i}`} rec={rec} />)}</div>
              : <CleanState />
          )}

          {viewMode === 'timeline' && <BreachTimeline events={timelineEvents} />}

          {viewMode === 'terminal' && (
            <section>
              <div className="raw-bar">
                <div className="raw-pages">
                  {packets.length > 1 && (
                    <>
                      <button className={`raw-page ${selectedPageIndex === 'all' ? 'active' : ''}`} onClick={() => setSelectedPageIndex('all')}>
                        All pages ({packets.length})
                      </button>
                      {packets.map((pkt, idx) => (
                        <button key={idx} className={`raw-page ${selectedPageIndex === idx ? 'active' : ''}`} onClick={() => setSelectedPageIndex(idx)}>
                          Page {pkt.page || idx + 1}
                        </button>
                      ))}
                    </>
                  )}
                </div>
                <div className="raw-actions">
                  <button type="button" className={`raw-page ${terminalFormat === 'structured' ? 'active' : ''}`} onClick={() => setTerminalFormat('structured')}>Fields</button>
                  <button type="button" className={`raw-page ${terminalFormat === 'clean_text' ? 'active' : ''}`} onClick={() => setTerminalFormat('clean_text')}>Text</button>
                  <button type="button" className="btn glass small" onClick={handleCopyTerminal}>
                    {copied ? 'Copied' : (selectedPageIndex === 'all' ? 'Copy All' : 'Copy Page')}
                  </button>
                </div>
              </div>

              {selectedPageIndex === 'all'
                ? packets.map((pkt, i) => (
                    <PacketBlock key={i} pkt={pkt} index={i} total={packets.length} format={terminalFormat} showDivider={packets.length > 1} />
                  ))
                : <PacketBlock pkt={packets[selectedPageIndex]} index={selectedPageIndex} total={packets.length} format={terminalFormat} showDivider />}
            </section>
          )}

          <section className="block" aria-label="How the score was built">
            <h2 className="block-title">How the score was built</h2>
            {exposure.breakdown && exposure.breakdown.length > 0 && (
              <div className="factors-grid">
                {exposure.breakdown.map((item, idx) => (
                  <div key={idx} className="factor">
                    <div className="factor-bar" style={{ width: `${Math.min(100, item.points * 2)}%` }} />
                    <div className="factor-body"><span>{formatFactorLabel(item.factor)}</span></div>
                  </div>
                ))}
              </div>
            )}
            {attribution && (
              <div className="factor-attribution" style={{ marginTop: 28 }}>
                <h3 className="block-title" style={{ fontSize: '1.0625rem' }}>Risk Factor Attribution</h3>
                <p className="block-note">How each normalized factor feeds the indicative score.</p>
                <div className="factors-grid">
                  {attribution.map((f) => (
                    <div key={f.key} className="factor">
                      <div className="factor-bar" style={{ width: `${Math.min(100, Math.round((f.value || 0) * 100))}%` }} />
                      <div className="factor-body">
                        <span>{f.label}: {(f.value * 100).toFixed(0)}%</span>
                        <span className="factor-hint">{f.hint}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <AIIntelligenceCards
            analytics={data?.analytics}
            auditLedger={auditData}
            kAnonymity={kAnonymity}
            token={sessionToken}
          />
        </div>

        <aside className="aside surface" data-level={level} aria-label="Score summary">
          <div className="risk-score-ring" style={{ '--score': score }}>
            <span className="risk-icon"><span hidden aria-hidden="true">🛡️</span></span>
            <span className="risk-score-num">{exposure.score}</span>
            <span className="risk-score-max">/100</span>
          </div>
          <div>
            <div className="level">EXPOSURE LEVEL: {exposure.riskLevel}</div>
            <div className="risk-subtitle hint">Exposure for <strong>{maskedTarget}</strong></div>
          </div>
          <div>
            <div className="risk-score-title">Indicative score</div>
            <p className="note">Heuristic estimate from matched records; not a verified assessment.</p>
          </div>
          <div className="chips">
            {exposure.entities?.hasDocument && <span className="chip">National Document / Aadhaar Exposed</span>}
            {exposure.entities?.passwordCount > 0 && <span className="chip">{exposure.entities.passwordCount} Password(s) Leaked</span>}
            {exposure.entities?.phoneCount > 0 && <span className="chip">{exposure.entities.phoneCount} Phone numbers found in matched records</span>}
            {exposure.entities?.recordCount > 0 && <span className="chip">{exposure.entities.recordCount} Record(s) Found</span>}
            {exposure.entities?.correlatedRecordPairs > 0 && (
              <span className="chip">
                {exposure.entities.correlatedRecordPairs} Records sharing fields:{' '}
                {(exposure.entities.sharedFieldTypes || []).map((f) => f.charAt(0).toUpperCase() + f.slice(1)).join(', ')}
              </span>
            )}
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
