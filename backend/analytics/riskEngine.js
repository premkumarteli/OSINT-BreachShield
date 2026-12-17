/**
 * OSINT BreachShield - Exposure Score & Risk Classification Engine
 * Analyzes raw intelligence data and computes a deterministic threat score (0-100)
 */

function analyzeExposure(rawText = '', query = '', aiAnalysis = null) {
  const text = String(rawText || '');
  const hasCatalogMatch = /PUBLIC BREACH CATALOG MATCH|Exposed Categories:/i.test(text);
  if (!text.trim() || (!hasCatalogMatch && /no\s*results?(\s*found)?|no\s*public\s*breach\s*records|scan\s*complete/i.test(text))) {
    return {
      score: 0,
      riskLevel: 'LOW',
      riskColor: '#00ff66',
      breakdown: [],
      factors: {
        phishing_probability: 0.0,
        correlation_score: 0.0,
        source_reliability: 0.0,
        severity: 0.0,
        recency: 0.0
      },
      entities: {
        passwordCount: 0,
        phoneCount: 0,
        emailCount: 0,
        hasDocument: false,
        hasAddress: false,
        hasFatherName: false,
        recordCount: 0,
        correlatedRecordPairs: 0,
        totalRecordPairs: 0,
        sharedFieldTypes: []
      },
      mlRisk: {
        scoringMode: 'CLEAN_NO_BREACH',
        heuristicScore: 0,
        mlScore: 0,
        mlSeverity: 'LOW',
        modelsUsed: [],
        xgboost: null,
        textEnsemble: null
      }
    };
  }

  // 1. Detection Regexes for Real Breach Data
  const passwordRegex = /(?:password|passwd|pwd|hash|md5|sha1|bcrypt|plaintext)[\s:=]+([^\s\n,]+)/gi;
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b\d{10}\b|(?:telephone|mobile|phone)[\s:=*]+`?([0-9+ -]+)`?/gi;
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const docRegex = /(?:document\s*number|aadhaar|aadhar|passport|pan|taxpayer|voter|national\s*id)[\s:=*]+`?([0-9a-zA-Z -]+)`?/gi;
  const addressRegex = /(?:adres|address|street|city|state|pincode|zipcode|location)[\s:=*]+([^\n]+)/gi;
  const fatherRegex = /(?:name\s*of\s*the\s*father|father|father'?s?\s*name)[\s:=*]+([^\n]+)/gi;
  const breachSourceRegex = /\*\*[\s💾]*([a-zA-Z0-9._-]+\.[a-zA-Z]{2,}|[a-zA-Z0-9._ -]+)\*\*/g;

  // 2. Extract Entities
  const passwordsFound = Array.from(text.matchAll(passwordRegex)).map(m => m[1] || m[0]);
  const emailsFound = (text.match(emailRegex) || []).filter(e => e.toLowerCase() !== String(query).toLowerCase());
  const phonesFound = Array.from(text.matchAll(phoneRegex)).map(m => m[1] || m[0]);
  const docsFound = Array.from(text.matchAll(docRegex)).map(m => m[1] || m[0]);
  const addressMatches = Array.from(text.matchAll(addressRegex));
  const fatherMatches = Array.from(text.matchAll(fatherRegex));
  const breachSources = Array.from(text.matchAll(breachSourceRegex)).map(m => m[1].trim());

  // Count record entries
  const recordBlocks = text.split(/(?:\*\*💾|\n\s*\n|[-=_]{5,}|\[\s*RECORD)/i).filter(b => b.trim().length > 25);
  const recordCount = Math.max(1, recordBlocks.length, breachSources.length);

  // 3. Weight Calculation & Factor Attribution
  let rawScore = 0;
  const breakdown = [];

  // PII & Document Leak (+35 max)
  let severityFactor = 0.20;
  if (docsFound.length > 0 || /document\s*number|aadhaar|NATIONAL_ID/i.test(text)) {
    rawScore += 35;
    severityFactor = 0.95;
    breakdown.push({ factor: 'National ID / Document Leak', count: Math.max(1, docsFound.length), points: 35 });
  }

  // Passwords (+30 max)
  const hasCatalogPassword = /Exposed Categories:[^\n]*(PASSWORD|CREDENTIALS)/i.test(text);
  if (passwordsFound.length > 0 || hasCatalogPassword) {
    const pwCount = Math.max(passwordsFound.length, hasCatalogPassword ? 1 : 0);
    const pwPts = Math.min(30, pwCount * 20);
    rawScore += pwPts;
    severityFactor = Math.max(severityFactor, 0.85);
    breakdown.push({ factor: 'Compromised Passwords / Hashes', count: pwCount, points: pwPts });
  }

  // Physical Address (+20 max)
  if (addressMatches.length > 0 || /adres|address|PHYSICAL_ADDRESS/i.test(text)) {
    rawScore += 20;
    breakdown.push({ factor: 'Physical Address / PII Exposed', count: Math.max(1, addressMatches.length), points: 20 });
  }

  // Contact Info (+15 max)
  if (phonesFound.length > 0 || /telephone|mobile|\bPHONE\b/i.test(text)) {
    const phonePts = Math.min(15, Math.max(1, phonesFound.length) * 10);
    rawScore += phonePts;
    breakdown.push({ factor: 'Phone Numbers Linked', count: Math.max(1, phonesFound.length), points: phonePts });
  }

  // Catalog Email Exposure (+15 baseline when no stronger factor already triggered above 20)
  if (rawScore === 0 && hasCatalogMatch) {
    rawScore += 15;
    breakdown.push({ factor: 'Public Breach Catalog Match', count: 1, points: 15 });
  }

  // Multiple Leak Sources (+15 max)
  if (recordCount > 1 || breachSources.length > 1) {
    rawScore += 15;
    breakdown.push({ factor: 'Multiple Leak Sources', count: Math.max(recordCount, breachSources.length), points: 15 });
  }

  // 2b. Cross-Record Entity Correlation
    // Determines how many record pairs share the same identity fields (email/phone/document).
    // A non-zero matched-pair count means the same person's data appears across distinct leaks.
    const blockEntities = recordBlocks.map(block => ({
      emails: new Set((block.match(emailRegex) || []).map(e => e.toLowerCase())),
      phones: new Set(Array.from(block.matchAll(phoneRegex)).map(m => (m[1] || m[0]).replace(/\D/g, ''))),
      docs: new Set(Array.from(block.matchAll(docRegex)).map(m => (m[1] || '').trim().toLowerCase()))
    }));
    let correlatedPairs = 0;
    let totalRecordPairs = 0;
    const sharedFieldTypes = new Set();
    for (let i = 0; i < blockEntities.length; i++) {
      for (let j = i + 1; j < blockEntities.length; j++) {
        totalRecordPairs++;
        const a = blockEntities[i];
        const b = blockEntities[j];
        const sharedEmails = [...a.emails].filter(x => b.emails.has(x)).length > 0;
        const sharedPhones = [...a.phones].filter(x => b.phones.has(x)).length > 0;
        const sharedDocs = [...a.docs].filter(x => b.docs.has(x)).length > 0;
        if (sharedEmails || sharedPhones || sharedDocs) {
          correlatedPairs++;
          if (sharedEmails) sharedFieldTypes.add('email');
          if (sharedPhones) sharedFieldTypes.add('phone');
          if (sharedDocs) sharedFieldTypes.add('document');
        }
      }
    }

    // AI Factors
    let phishingProb = 0.0;
    const correlationScore = totalRecordPairs > 0 ? (correlatedPairs / totalRecordPairs) : 0.0;

    // Cross-Record Entity Correlation — feeds the risk score when the same
    // identity fields recur across distinct leak records.
    if (correlatedPairs > 0) {
      const corrPts = Math.min(15, Math.round(correlatedPairs * 3));
      rawScore += corrPts;
      breakdown.push({ factor: 'Cross-Record Entity Correlation', count: correlatedPairs, points: corrPts });
    }

    if (aiAnalysis) {
      phishingProb = Number(aiAnalysis.max_phishing_probability || 0.0);
      if (phishingProb > 0.40) {
        const phishPts = Math.min(30, Math.round(phishingProb * 30));
        rawScore += phishPts;
        breakdown.push({ factor: 'AI Phishing Probability', count: 1, points: phishPts });
      }
    }

  // Deterministic heuristic base score for confirmed breach
  rawScore = Math.max(20, rawScore);
  const heuristicScore = Math.min(100, Math.round(rawScore));

  // Integrate real ML Risk Score (XGBoost + PyTorch Text CNN/RNN/Transformer + UrlBERT) when available
  const hasMlScore = aiAnalysis && typeof aiAnalysis.ml_risk_score === 'number' && Number.isFinite(aiAnalysis.ml_risk_score);
  const mlScore = hasMlScore ? Math.min(100, Math.max(0, Math.round(aiAnalysis.ml_risk_score * 100) / 100)) : null;

  let score = heuristicScore;
  if (hasMlScore && mlScore > 0) {
    score = Math.min(100, Math.max(20, Math.round(heuristicScore * 0.45 + mlScore * 0.55)));
    severityFactor = Math.max(severityFactor, roundFour(mlScore / 100));
    breakdown.push({
      factor: 'ML Risk Ensemble (XGBoost + Text Models)',
      count: Array.isArray(aiAnalysis.models_used) && aiAnalysis.models_used.length > 0 ? aiAnalysis.models_used.length : 1,
      points: Math.round(mlScore * 0.55)
    });
  }

  const mlRisk = {
    scoringMode: hasMlScore ? 'ML_ENSEMBLE_HYBRID' : 'HEURISTIC_FALLBACK',
    heuristicScore,
    mlScore,
    mlSeverity: aiAnalysis?.ml_severity || null,
    modelsUsed: Array.isArray(aiAnalysis?.models_used) ? aiAnalysis.models_used : [],
    xgboost: aiAnalysis?.xgboost_analysis || null,
    textEnsemble: aiAnalysis?.severity_analysis || null
  };

  // Categorize Risk Level
  let riskLevel = 'LOW';
  let riskColor = '#00ff66';
  if (score >= 80) {
    riskLevel = 'CRITICAL';
    riskColor = '#ff003c';
  } else if (score >= 60) {
    riskLevel = 'HIGH';
    riskColor = '#ff6a00';
  } else if (score >= 30) {
    riskLevel = 'MEDIUM';
    riskColor = '#ffcc00';
  }

  // Dynamic Recency: derived from latest breach year detected in text (decay over time)
  const currentYear = new Date().getFullYear();
  const yearMatches = Array.from(text.matchAll(/\b(20[1-3][0-9])\b/g)).map(m => parseInt(m[1], 10));
  const latestYear = yearMatches.length > 0 ? Math.max(...yearMatches) : currentYear;
  const ageYears = Math.max(0, currentYear - latestYear);
  const recencyFactor = Math.max(0.20, Math.min(1.0, 1.0 - (ageYears * 0.10)));

  // Dynamic Source Reliability: evaluated across recognized source categories
  let reliabilitySum = 0;
  let reliabilityCount = 0;
  if (/public_breach|verified\s*catalog|\*\*[\s💾]*[a-zA-Z0-9._ -]+\*\*/i.test(text)) {
    reliabilitySum += 0.95;
    reliabilityCount++;
  }
  if (/telegram|bot|live_osint_feed/i.test(text)) {
    reliabilitySum += 0.80;
    reliabilityCount++;
  }
  if (/phishing|ioc|threat\s*intel|rule-based/i.test(text)) {
    reliabilitySum += 0.65;
    reliabilityCount++;
  }
  const sourceReliability = reliabilityCount > 0 ? (reliabilitySum / reliabilityCount) : 0.85;

  const factors = {
    phishing_probability: roundFour(phishingProb),
    correlation_score: roundFour(correlationScore),
    source_reliability: roundFour(sourceReliability),
    severity: roundFour(severityFactor),
    recency: roundFour(recencyFactor)
  };

  return {
    score,
    riskLevel,
    riskColor,
    breakdown,
    factors,
    entities: {
      passwordCount: passwordsFound.length,
      phoneCount: phonesFound.length,
      emailCount: emailsFound.length,
      hasDocument: docsFound.length > 0 || /document\s*number/i.test(text),
      hasAddress: addressMatches.length > 0 || /adres/i.test(text),
      hasFatherName: fatherMatches.length > 0 || /father/i.test(text),
      recordCount,
      correlatedRecordPairs: correlatedPairs,
      totalRecordPairs,
      sharedFieldTypes: [...sharedFieldTypes]
    },
    mlRisk
  };
}

function roundFour(val) {
  return Math.round((Number(val) || 0) * 10000) / 10000;
}


function stripEmojis(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}\u{2B50}\u{203C}\u{2049}\u{2122}\u{2139}\u{2194}-\u{2199}\u{21A9}-\u{21AA}\u{231A}-\u{231B}\u{2328}\u{23CF}\u{23E9}-\u{23F3}\u{23F8}-\u{23FA}\u{24C2}\u{25AA}-\u{25AB}\u{25B6}\u{25C0}\u{25FB}-\u{25FE}]/gu, '')
    .replace(/\*\*\s+/g, '**')
    .replace(/^[ \t]+/gm, '')
    .replace(/[ \t]{2,}/g, ' ');
}

/**
 * Redacts plaintext passwords, national IDs, addresses, parent names, and exposed emails
 * from breach text before sending to client, enforcing privacy-preserving data masking by default.
 */
function redactSensitiveData(rawText = '', verifiedTarget = '') {
  if (!rawText || typeof rawText !== 'string') return '';
  const cleanText = stripEmojis(rawText);
  // Data masking can be bypassed explicitly via DISABLE_DATA_MASKING=true
  if (process.env.DISABLE_DATA_MASKING === 'true') {
    return cleanText;
  }

  let sanitized = cleanText;

  // 1. Passwords, hashes, and credentials
  sanitized = sanitized.replace(
    /((?:password|passwd|pwd|pass|hash|md5|sha1|bcrypt|plaintext(?:\s*(?:pass|password|hash))?)[\s:=*]+)`?([^\s\n,`]+)`?/gi,
    (match, prefix) => `${prefix}[REDACTED_CREDENTIAL]`
  );

  // 2. National IDs, Aadhaar, Passport, PAN, Taxpayer/Voter IDs
  sanitized = sanitized.replace(
    /((?:document\s*number|aadhaar|aadhar|passport|pan|taxpayer|voter|national\s*id)[\s:=*]+)`?([0-9a-zA-Z -]{6,})`?/gi,
    (match, prefix, val) => {
      if (!val) return match;
      const cleanVal = val.trim();
      const digits = cleanVal.replace(/\D/g, '');
      if (digits.length < 4) return match;
      const masked = cleanVal.length > 4 ? '*'.repeat(cleanVal.length - 4) + cleanVal.slice(-4) : '****';
      return `${prefix}${masked}`;
    }
  );

  // 3. Physical Addresses (e.g. Adres:, Address:, Delivery Address:, etc.)
  sanitized = sanitized.replace(
    /(^|\n)([ \t]*(?:•[ \t]*)?(?:adres|address|delivery\s*address|residential\s*address)[\s:=]+)([^\n]+)/gi,
    (match, linePrefix, label, val) => {
      const cleanVal = val.trim();
      if (!cleanVal || cleanVal.startsWith('[REDACTED')) return match;
      return `${linePrefix}${label}[REDACTED_ADDRESS]`;
    }
  );

  // 4. Father's / Parent's Name Fields
  sanitized = sanitized.replace(
    /(^|\n)([ \t]*(?:•[ \t]*)?(?:father(?:'s)?(?:\s*name)?|parent(?:'s)?(?:\s*name)?|name\s*of\s*(?:the\s*)?father)[\s:=]+)([^\n]+)/gi,
    (match, linePrefix, label, val) => {
      const cleanVal = val.trim();
      if (!cleanVal || cleanVal.startsWith('[REDACTED')) return match;
      return `${linePrefix}${label}[REDACTED_NAME]`;
    }
  );

  // 5. Email addresses when not the verified user's own target
  const targetLower = String(verifiedTarget || '').trim().toLowerCase();
  sanitized = sanitized.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    (email) => {
      if (targetLower && email.toLowerCase() === targetLower) {
        return email;
      }
      const parts = email.split('@');
      const user = parts[0];
      const domain = parts[1];
      if (user.length <= 2) {
        return `*@${domain}`;
      }
      return `${user[0]}${'*'.repeat(Math.max(1, user.length - 2))}${user[user.length - 1]}@${domain}`;
    }
  );

  return sanitized;
}

module.exports = {
  analyzeExposure,
  redactSensitiveData
};
