const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { analyzeExposure } = require('../analytics/riskEngine');

describe('Risk Engine - Cross-Record Entity Correlation', () => {
  it('8.1: reports zero correlation when a single record is present', () => {
    const result = analyzeExposure('Password: secret123\ndocument number: AADHAAR-1234-5678', 'victim@example.com');
    assert.equal(result.entities.correlatedRecordPairs, 0);
    assert.equal(result.factors.correlation_score, 0);
    assert.ok(!result.breakdown.some(f => f.factor === 'Cross-Record Entity Correlation'));
  });

  it('8.2: detects shared identity fields across two records and adds correlation points', () => {
    const text = [
      '**💾 Canva**',
      'email: victim@example.com',
      'password: abc123',
      '',
      '**💾 Dominos**',
      'email: victim@example.com',
      'password: xyz789'
    ].join('\n');

    const result = analyzeExposure(text, 'victim@example.com');
    assert.equal(result.entities.correlatedRecordPairs, 1);
    assert.equal(result.entities.totalRecordPairs, 1);
    assert.ok(result.entities.sharedFieldTypes.includes('email'));
    assert.equal(result.factors.correlation_score, 1);

    const factor = result.breakdown.find(f => f.factor === 'Cross-Record Entity Correlation');
    assert.ok(factor, 'breakdown must include Cross-Record Entity Correlation factor');
    assert.ok(factor.points >= 1, 'correlation factor contributes risk points');
  });

  it('8.3: distinguishes independent (non-sharing) records from correlated ones', () => {
    const text = [
      '**💾 Canva**',
      'email: alice@example.com',
      'password: abc123',
      '',
      '**💾 Dominos**',
      'email: bob@example.com',
      'password: xyz789'
    ].join('\n');

    const result = analyzeExposure(text, 'alice@example.com');
    assert.equal(result.entities.correlatedRecordPairs, 0);
    assert.equal(result.factors.correlation_score, 0);
    assert.ok(!result.breakdown.some(f => f.factor === 'Cross-Record Entity Correlation'));
  });

  it('8.4: clean / no-results response keeps consistent correlation shape', () => {
    const result = analyzeExposure('No results found for target query.', 'victim@example.com');
    assert.equal(result.entities.correlatedRecordPairs, 0);
    assert.equal(result.entities.totalRecordPairs, 0);
    assert.deepEqual(result.entities.sharedFieldTypes, []);
    assert.equal(result.factors.correlation_score, 0);
    assert.equal(result.mlRisk.scoringMode, 'CLEAN_NO_BREACH');
  });

  it('8.5: blends real ML ensemble risk score when aiAnalysis provides ml_risk_score', () => {
    const text = 'Email: victim@example.com\nPassword: secret123\nPhone: +919876543210';
    const aiAnalysis = {
      ml_risk_score: 88.5,
      ml_severity: 'CRITICAL',
      max_phishing_probability: 0.12,
      models_used: ['XGBoost-HIBP-Severity', 'Text-CNN'],
      xgboost_analysis: { success: true, severity: 'CRITICAL', ml_severity_score: 91.0 },
    };
    const result = analyzeExposure(text, 'victim@example.com', aiAnalysis);
    assert.equal(result.mlRisk.scoringMode, 'ML_ENSEMBLE_HYBRID');
    assert.equal(result.mlRisk.mlScore, 88.5);
    assert.ok(result.score > 50, 'blended score reflects ML + PII risk');
    assert.ok(result.breakdown.some(f => f.factor.includes('ML Risk Ensemble')));
  });

  it('8.6: scores k-Anonymity PUBLIC BREACH CATALOG MATCH with Exposed Categories and ML ensemble', () => {
    const text = [
      '[PUBLIC BREACH CATALOG MATCH]',
      'Sources: RegistryTestBreach',
      'Discovered Year: 2025',
      'Exposed Categories: EMAIL, PASSWORD_HASH'
    ].join('\n');
    const aiAnalysis = {
      ml_risk_score: 68.0,
      ml_severity: 'HIGH',
      max_phishing_probability: 0.0,
      models_used: ['XGBoost-HIBP-Severity', 'Text-CNN'],
      xgboost_analysis: { success: true, severity: 'HIGH', ml_severity_score: 72.0 },
    };
    const result = analyzeExposure(text, 'kanon@example.com', aiAnalysis);
    assert.equal(result.mlRisk.scoringMode, 'ML_ENSEMBLE_HYBRID');
    assert.ok(result.score >= 40, 'catalog password exposure + ML score produces non-zero score');
    assert.ok(result.breakdown.some(f => f.factor.includes('Compromised Passwords')));
  });
});