/**
 * Fabricated data and offline mock adapter for the standalone BreachShield v2 UI prototype.
 * Keeps all interactions local in the browser without connecting to any backend server.
 */

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });

const SAMPLE_HASH = '8f4c2b91d0e7a5c3419b72f60e8d1a4c5b2f9e0d3a7c8b1e4f6d2a9c0b3e7f12';
const SAMPLE_MERKLE = '0x4a9b71c2e8f043d519a6b8c7d2e1f093a4b5c6d7e8f90123456789abcdefc712';
const SAMPLE_TX = '0x91e4f7b2c3d8a0561294e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f982a4';

let anchoredState = false;
let currentEventId = 'evt-proto-2026-8841';

function isCleanTarget(query = '') {
  const q = String(query).trim().toLowerCase();
  return q.startsWith('clean@') || q.startsWith('safe@') || q === '0000000000' || q === '+910000000000';
}

function buildEmailReport(target) {
  currentEventId = `evt-proto-${Math.abs(hashString(target)).toString(16).slice(0, 8)}`;
  anchoredState = false;

  return {
    records: [
      {
        id: 'proto-rec-1',
        source: 'NovaCloud Workspace Leak',
        title: 'NovaCloud Enterprise Directory',
        year: '2025',
        category: 'Credential & account dump',
        sourceType: 'LIVE_FEED',
        isSimulated: true,
        dataClasses: ['EMAIL', 'PASSWORD', 'FULL_NAME', 'IP_ADDRESS'],
        details: `Account profile and salted SHA-1 password hash linked to ${target} appeared in a third-party cloud staging archive shared across credential-stuffing forums.`
      },
      {
        id: 'proto-rec-2',
        source: 'FinPulse Ledger Breach',
        title: 'FinPulse Digital Wallet',
        year: '2024',
        category: 'Fintech & KYC exposure',
        sourceType: 'BREACH_CORPUS',
        isSimulated: true,
        dataClasses: ['EMAIL', 'PHONE', 'GOVERNMENT_ID', 'PHYSICAL_ADDRESS'],
        details: `Partial KYC metadata and billing address associated with ${target} surfaced in an exposed partner API snapshot alongside 1.4M customer rows.`
      },
      {
        id: 'proto-rec-3',
        source: 'DevForge Community Forum',
        title: 'DevForge Q&A Database',
        year: '2023',
        category: 'Forum archive',
        sourceType: 'BREACH_CORPUS',
        isSimulated: true,
        dataClasses: ['EMAIL', 'USERNAME', 'PASSWORD'],
        details: `Legacy forum backup containing display handle, registration timestamp, and PBKDF2 credential digest for ${target}.`
      },
      {
        id: 'proto-rec-4',
        source: 'ShopGrid Logistics Sync',
        title: 'ShopGrid Delivery Manifest',
        year: '2022',
        category: 'E-commerce & shipping',
        sourceType: 'THREAT_FEED',
        isSimulated: true,
        dataClasses: ['EMAIL', 'PHONE', 'PHYSICAL_ADDRESS'],
        details: `Courier dispatch manifest linked to ${target} exposed recipient city, delivery phone line, and order reference tags.`
      }
    ],
    packets: [
      {
        page: 1,
        totalPages: 3,
        isSimulated: true,
        name: 'Summary',
        info: `Request: ${target}\nNumber of results: 3\nNumber of leaks: 4\nSearch time: 0.42s`
      },
      {
        page: 2,
        totalPages: 3,
        year: '2025',
        isSimulated: true,
        name: 'NovaCloud Enterprise Directory',
        info: `**NovaCloud Enterprise Directory**\nIn March 2025, an exposed staging bucket for NovaCloud integrations leaked 840,000 workspace profiles.\n\n**Email: **${target}\n**Full Name: **Alex Mercer\n**Telephone: **919876501122\n**Address: **Bengaluru, Karnataka\n**Registration Date: **2023-08-14`
      },
      {
        page: 3,
        totalPages: 3,
        year: '2024',
        isSimulated: true,
        name: 'FinPulse Digital Wallet',
        info: `**FinPulse Digital Wallet**\nPartner KYC onboarding table indexed on Telegram OSINT channels in late 2024.\n\n**Email: **${target}\n**Full Name: **Alex Mercer\n**Document Number: **602882687143\n**Mobile Operator: **Airtel IN\n**Registration Date: **2021-11-02`
      }
    ],
    analytics: {
      exposure: {
        score: 78,
        riskLevel: 'HIGH',
        riskColor: '#ffc266',
        entities: {
          hasDocument: true,
          passwordCount: 2,
          phoneCount: 2,
          recordCount: 4,
          correlatedRecordPairs: 3,
          sharedFieldTypes: ['email', 'phone', 'name']
        },
        breakdown: [
          { factor: 'Passwords & credential hashes exposed (2)', points: 36 },
          { factor: 'National Document / Government ID marker', points: 42 },
          { factor: 'Correlated Record Pairs across sources', points: 28 },
          { factor: 'Phone numbers linked in matched records', points: 24 },
          { factor: 'Recent 2025 breach activity', points: 20 }
        ],
        factors: {
          correlation_score: 0.76,
          phishing_probability: 0.64,
          severity: 0.85,
          recency: 0.88,
          source_reliability: 0.79
        },
        mlRisk: {
          scoringMode: 'HYBRID_ENSEMBLE_V2',
          mlScore: 81,
          mlSeverity: 'HIGH',
          heuristicScore: 76,
          modelsUsed: ['xgboost-tabular-v2', 'pytorch-text-ensemble', 'url-phish-bert'],
          xgboost: {
            success: true,
            severity: 'HIGH',
            ml_severity_score: 82,
            num_features: 24,
            val_accuracy: 0.942
          },
          textEnsemble: {
            success: true,
            ml_severity_score: 79,
            ensemble: { severity: 'HIGH' },
            per_model: { bilstm: 0.78, distilbert: 0.81 }
          }
        }
      },
      timeline: [
        {
          year: '2025',
          source: 'NovaCloud Workspace Leak',
          category: 'Credential & account dump',
          severity: 'HIGH',
          isSimulated: true,
          description: `Workspace profile and credential hash matched ${target} in a 2025 staging snapshot.`
        },
        {
          year: '2024',
          source: 'FinPulse Ledger Breach',
          category: 'Fintech & KYC exposure',
          severity: 'CRITICAL',
          isSimulated: true,
          description: `KYC record with masked government document indicator correlated to ${target}.`
        },
        {
          year: '2023',
          source: 'DevForge Community Forum',
          category: 'Forum archive',
          severity: 'MEDIUM',
          isSimulated: true,
          description: `Forum database export exposed username, email, and legacy password hash.`
        },
        {
          year: '2022',
          source: 'ShopGrid Logistics Sync',
          category: 'E-commerce & shipping',
          severity: 'LOW',
          isSimulated: true,
          description: `Order dispatch manifest containing regional address and contact metadata.`
        }
      ],
      aiAnalysis: {
        url_analyses: [
          {
            url: 'https://novacloud-sso-verify.example.net/auth',
            model: 'url-phish-bert-v2',
            inference_latency_ms: 14,
            classification: 'phishing',
            confidence: 0.934
          },
          {
            url: 'https://status.devforge-archive.example.org',
            model: 'url-phish-bert-v2',
            inference_latency_ms: 11,
            classification: 'benign',
            confidence: 0.972
          }
        ]
      }
    },
    auditLedger: {
      eventId: currentEventId,
      canonicalHash: SAMPLE_HASH,
      anchorStatus: 'enqueued',
      merkleRoot: null,
      anchorTxHash: null,
      anchorBlockNumber: null
    }
  };
}

function buildPhoneReport(target) {
  currentEventId = `evt-proto-${Math.abs(hashString(target)).toString(16).slice(0, 8)}`;
  anchoredState = false;

  return {
    records: [
      {
        id: 'proto-phone-1',
        source: 'CallerPulse India Directory',
        title: 'CallerPulse Contact Index',
        year: '2025',
        category: 'Caller ID & contact record',
        sourceType: 'LIVE_FEED',
        isSimulated: true,
        dataClasses: ['PHONE', 'FULL_NAME', 'PHYSICAL_ADDRESS'],
        details: `Caller ID lookup index exposed display name, telecom circle, and linked city metadata for ${target}.`
      },
      {
        id: 'proto-phone-2',
        source: 'MetroPay Recharge Portal',
        title: 'MetroPay Transaction Cache',
        year: '2024',
        category: 'Payment & KYC exposure',
        sourceType: 'BREACH_CORPUS',
        isSimulated: true,
        dataClasses: ['PHONE', 'GOVERNMENT_ID', 'REGISTRATION_DATE'],
        details: `Mobile recharge gateway snapshot containing subscriber carrier details and redacted KYC identifier linked to ${target}.`
      },
      {
        id: 'proto-phone-3',
        source: 'QuickCart Courier Feed',
        title: 'QuickCart Dispatch Log',
        year: '2023',
        category: 'Delivery metadata',
        sourceType: 'THREAT_FEED',
        isSimulated: true,
        dataClasses: ['PHONE', 'FULL_NAME', 'PHYSICAL_ADDRESS'],
        details: `Last-mile logistics manifest with recipient locality and delivery timestamp notes.`
      }
    ],
    packets: [
      {
        page: 1,
        totalPages: 3,
        isSimulated: true,
        name: 'Summary',
        info: `Request: ${target}\nNumber of results: 2\nNumber of leaks: 3\nSearch time: 0.36s`
      },
      {
        page: 2,
        totalPages: 3,
        year: '2025',
        isSimulated: true,
        name: 'CallerPulse India Directory',
        info: `**CallerPulse India Directory**\nCrowdsourced caller directory mirror indexed in early 2025.\n\n**Telephone: **${target}\n**Full Name: **Rohan Verma\n**Mobile Operator: **Jio Maharashtra\n**Address: **Pune, Maharashtra`
      },
      {
        page: 3,
        totalPages: 3,
        year: '2024',
        isSimulated: true,
        name: 'MetroPay Transaction Cache',
        info: `**MetroPay Transaction Cache**\nMisconfigured Redis cache dump circulated on OSINT channels.\n\n**Telephone: **${target}\n**Document Number: **884122093314\n**Registration Date: **2022-05-19`
      }
    ],
    analytics: {
      exposure: {
        score: 64,
        riskLevel: 'MEDIUM',
        riskColor: '#ffc266',
        entities: {
          hasDocument: true,
          passwordCount: 0,
          phoneCount: 3,
          recordCount: 3,
          correlatedRecordPairs: 2,
          sharedFieldTypes: ['phone', 'name', 'address']
        },
        breakdown: [
          { factor: 'National Document / KYC marker exposed', points: 36 },
          { factor: 'Phone numbers linked in matched records', points: 28 },
          { factor: 'Correlated Record Pairs across sources', points: 22 },
          { factor: 'Recent 2025 directory indexing', points: 18 }
        ],
        factors: {
          correlation_score: 0.68,
          phishing_probability: 0.22,
          severity: 0.71,
          recency: 0.84,
          source_reliability: 0.74
        },
        mlRisk: {
          scoringMode: 'HYBRID_ENSEMBLE_V2',
          mlScore: 67,
          mlSeverity: 'MEDIUM',
          heuristicScore: 64,
          modelsUsed: ['xgboost-tabular-v2', 'pytorch-text-ensemble'],
          xgboost: {
            success: true,
            severity: 'MEDIUM',
            ml_severity_score: 68,
            num_features: 24,
            val_accuracy: 0.942
          },
          textEnsemble: {
            success: true,
            ml_severity_score: 65,
            ensemble: { severity: 'MEDIUM' },
            per_model: { bilstm: 0.64, distilbert: 0.67 }
          }
        }
      },
      timeline: [
        {
          year: '2025',
          source: 'CallerPulse India Directory',
          category: 'Caller ID & contact record',
          severity: 'MEDIUM',
          isSimulated: true,
          description: `Public caller directory mirror linked ${target} to carrier and city metadata.`
        },
        {
          year: '2024',
          source: 'MetroPay Transaction Cache',
          category: 'Payment & KYC exposure',
          severity: 'HIGH',
          isSimulated: true,
          description: `Cached payment onboarding entry containing redacted KYC reference.`
        },
        {
          year: '2023',
          source: 'QuickCart Courier Feed',
          category: 'Delivery metadata',
          severity: 'LOW',
          isSimulated: true,
          description: `Logistics shipping feed exposed recipient name and locality.`
        }
      ],
      aiAnalysis: {
        url_analyses: [
          {
            url: 'https://metropay-kyc-update.example.in/verify',
            model: 'url-phish-bert-v2',
            inference_latency_ms: 16,
            classification: 'phishing',
            confidence: 0.889
          }
        ]
      }
    },
    auditLedger: {
      eventId: currentEventId,
      canonicalHash: SAMPLE_HASH,
      anchorStatus: 'enqueued',
      merkleRoot: null,
      anchorTxHash: null,
      anchorBlockNumber: null
    }
  };
}

function buildCleanReport() {
  currentEventId = 'evt-proto-clean-0001';
  anchoredState = false;
  return {
    records: [],
    packets: [],
    analytics: {
      exposure: {
        score: 0,
        riskLevel: 'LOW',
        riskColor: '#5be3a8',
        entities: {},
        breakdown: []
      },
      timeline: []
    },
    auditLedger: null
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return h >>> 0;
}

function parseBody(data) {
  if (!data) return {};
  if (typeof data === 'string') {
    try { return JSON.parse(data); } catch (_) { return {}; }
  }
  return data;
}

export async function handlePrototypeApiRequest(config) {
  const method = String(config.method || 'get').toUpperCase();
  const url = String(config.url || '');
  const body = parseBody(config.data);

  const respond = (status, data) => ({
    data,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    headers: { 'content-type': 'application/json' },
    config
  });

  const fail = (status, data) => {
    const err = new Error(data?.error || `Request failed with status ${status}`);
    err.response = respond(status, data);
    err.config = config;
    throw err;
  };

  if (method === 'POST' && url.includes('/api/auth/send-otp')) {
    await sleep(450, config.signal);
    return respond(200, {
      success: true,
      message: 'Prototype OTP dispatched (any 6-digit code works).',
      prototypeOtp: '123456'
    });
  }

  if (method === 'POST' && url.includes('/api/auth/verify-otp')) {
    await sleep(400, config.signal);
    const otp = String(body.otp || '').trim();
    if (otp === '000000') {
      fail(400, {
        success: false,
        error: 'Invalid verification code (demo error state for 000000).',
        attemptsRemaining: 2
      });
    }
    if (!/^\d{6}$/.test(otp)) {
      fail(400, { success: false, error: 'Please enter a 6-digit code.' });
    }
    return respond(200, {
      success: true,
      token: `proto-session-${Date.now()}`
    });
  }

  if (method === 'POST' && url.includes('/api/search')) {
    await sleep(2600, config.signal);
    const query = String(body.query || '').trim();
    if (isCleanTarget(query)) {
      return respond(200, { success: true, data: buildCleanReport() });
    }
    const isPhone = body.searchType === 'Phone' || !query.includes('@');
    const report = isPhone ? buildPhoneReport(query) : buildEmailReport(query);
    return respond(200, { success: true, data: report });
  }

  if (method === 'GET' && url.includes('/api/audit/verify/')) {
    await sleep(450, config.signal);
    return respond(200, {
      status: anchoredState ? 'ANCHORED' : 'VERIFIED',
      verified: true,
      message: anchoredState
        ? 'SHA-256 digest and Merkle inclusion proof verified against prototype block #148209.'
        : 'SHA-256 canonical digest matches the local prototype audit ledger entry.',
      loggedHash: SAMPLE_HASH,
      merkleRoot: anchoredState ? SAMPLE_MERKLE : null,
      anchorTxHash: anchoredState ? SAMPLE_TX : null,
      anchorBlockNumber: anchoredState ? 148209 : null
    });
  }

  if (method === 'POST' && url.includes('/api/audit/anchor-now')) {
    await sleep(600, config.signal);
    anchoredState = true;
    return respond(200, {
      success: true,
      verification: {
        status: 'ANCHORED',
        verified: true,
        message: 'Prototype batch anchored to local Merkle ledger (Block #148209).',
        loggedHash: SAMPLE_HASH,
        merkleRoot: SAMPLE_MERKLE,
        anchorTxHash: SAMPLE_TX,
        anchorBlockNumber: 148209
      }
    });
  }

  return respond(404, { success: false, error: `Unmocked prototype route: ${method} ${url}` });
}

export async function getPrototypeRangeResult(prefix, suffix, target) {
  await sleep(250);
  if (isCleanTarget(target)) {
    return {
      success: true,
      prefix,
      count: 42,
      totalCandidates: 42,
      matches: []
    };
  }
  const isPhone = !String(target || '').includes('@');
  return {
    success: true,
    prefix,
    count: 68,
    totalCandidates: 68,
    matches: suffix
      ? [
          {
            suffix,
            count: isPhone ? 3 : 4,
            sources: isPhone
              ? ['CallerPulse India', 'MetroPay Cache']
              : ['NovaCloud Leak', 'FinPulse Breach', 'DevForge Archive'],
            dataClasses: isPhone
              ? ['Phone', 'Full Name', 'KYC Reference']
              : ['Email', 'Password Hash', 'Phone', 'KYC Reference'],
            year: '2025'
          }
        ]
      : []
  };
}

