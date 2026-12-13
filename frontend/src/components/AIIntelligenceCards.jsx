import React, { useState } from 'react';
import api from '../lib/api';

const cardStyle = {
  background: 'rgba(11, 15, 25, 0.85)',
  border: '1px solid rgba(34, 211, 238, 0.22)',
  borderRadius: '12px',
  padding: '20px',
  backdropFilter: 'blur(12px)'
};

const subPanelStyle = {
  background: 'rgba(3, 7, 18, 0.85)',
  padding: '14px',
  borderRadius: '8px',
  border: '1px solid rgba(255, 255, 255, 0.06)'
};

export default function AIIntelligenceCards({ analytics, auditLedger, blockchainAudit, kAnonymity, token }) {
  const [verificationResult, setVerificationResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [anchoring, setAnchoring] = useState(false);

  const exposure = analytics?.exposure || null;
  const mlRisk = exposure?.mlRisk || null;
  const aiAnalysis = analytics?.aiAnalysis || null;
  const urlAnalyses = aiAnalysis?.url_analyses || [];
  const xgb = mlRisk?.xgboost || aiAnalysis?.xgboost_analysis || null;
  const textEnsemble = mlRisk?.textEnsemble || aiAnalysis?.severity_analysis || null;
  const auditData = auditLedger || blockchainAudit || null;

  const activeHash = verificationResult?.loggedHash || auditData?.canonicalHash || auditData?.eventHash || null;
  const activeMerkleRoot = verificationResult?.merkleRoot || auditData?.merkleRoot || null;
  const activeTxHash = verificationResult?.anchorTxHash || auditData?.anchorTxHash || null;
  const activeBlockNumber = verificationResult?.anchorBlockNumber || auditData?.anchorBlockNumber || null;

  const authConfig = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  const handleVerifyEvent = async () => {
    if (!auditData?.eventId) return;
    setVerifying(true);
    try {
      const resp = await api.get(`/api/audit/verify/${encodeURIComponent(auditData.eventId)}`, authConfig);
      setVerificationResult(resp.data);
    } catch (err) {
      setVerificationResult({
        status: 'ERROR',
        verified: false,
        message: err.response?.data?.error || err.message
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleAnchorNow = async () => {
    if (!auditData?.eventId) return;
    setAnchoring(true);
    try {
      const resp = await api.post('/api/audit/anchor-now', { eventId: auditData.eventId }, authConfig);
      if (resp.data?.verification) {
        setVerificationResult(resp.data.verification);
      } else {
        await handleVerifyEvent();
      }
    } catch (err) {
      setVerificationResult({
        status: 'ERROR',
        verified: false,
        message: err.response?.data?.error || err.message
      });
    } finally {
      setAnchoring(false);
    }
  };

  if (!mlRisk && !kAnonymity && !auditData && urlAnalyses.length === 0) {
    return null;
  }

  return (
    <div className="ai-intelligence-container" style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* 1. ML-Based Risk Score Breakdown */}
      {mlRisk && (
        <div className="ai-card" style={{ ...cardStyle, borderColor: 'rgba(168, 85, 247, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <h3 style={{ color: '#c084fc', margin: 0, fontSize: '16px' }}>
              ML Risk Scoring &amp; Model Attribution
            </h3>
            <span style={{
              fontSize: '11px',
              padding: '3px 10px',
              borderRadius: '999px',
              background: mlRisk.scoringMode === 'ML_ENSEMBLE_HYBRID' ? 'rgba(168, 85, 247, 0.18)' : 'rgba(148, 163, 184, 0.15)',
              color: mlRisk.scoringMode === 'ML_ENSEMBLE_HYBRID' ? '#d8b4fe' : '#94a3b8',
              border: '1px solid rgba(168, 85, 247, 0.3)'
            }}>
              {mlRisk.scoringMode || 'HEURISTIC_FALLBACK'}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '12px' }}>
            <div style={subPanelStyle}>
              <div style={{ color: '#94a3b8', fontSize: '11px' }}>ML ENSEMBLE SCORE</div>
              <div style={{ color: '#c084fc', fontSize: '20px', fontWeight: 'bold', marginTop: '4px' }}>
                {mlRisk.mlScore !== null && mlRisk.mlScore !== undefined ? `${mlRisk.mlScore}/100` : 'Fallback Only'}
              </div>
              {mlRisk.mlSeverity && (
                <div style={{ color: '#cbd5e1', fontSize: '11px', marginTop: '2px' }}>Severity: {mlRisk.mlSeverity}</div>
              )}
            </div>
            <div style={subPanelStyle}>
              <div style={{ color: '#94a3b8', fontSize: '11px' }}>DETERMINISTIC PII SCORE</div>
              <div style={{ color: '#38bdf8', fontSize: '20px', fontWeight: 'bold', marginTop: '4px' }}>
                {mlRisk.heuristicScore ?? exposure?.score ?? 0}/100
              </div>
              <div style={{ color: '#cbd5e1', fontSize: '11px', marginTop: '2px' }}>Regex + Entity Correlation</div>
            </div>
            {xgb?.success && (
              <div style={subPanelStyle}>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>XGBOOST HIBP MODEL</div>
                <div style={{ color: '#22d3ee', fontSize: '16px', fontWeight: 'bold', marginTop: '4px' }}>
                  {xgb.severity} ({xgb.ml_severity_score}/100)
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                  {xgb.num_features} features • val acc {(xgb.val_accuracy * 100).toFixed(1)}%
                </div>
              </div>
            )}
            {textEnsemble?.success && (
              <div style={subPanelStyle}>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>PYTORCH TEXT ENSEMBLE</div>
                <div style={{ color: '#34d399', fontSize: '16px', fontWeight: 'bold', marginTop: '4px' }}>
                  {textEnsemble.ensemble?.severity} ({textEnsemble.ml_severity_score ?? '—'}/100)
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                  {Object.keys(textEnsemble.per_model || {}).join(' + ').toUpperCase()}
                </div>
              </div>
            )}
          </div>

          {Array.isArray(mlRisk.modelsUsed) && mlRisk.modelsUsed.length > 0 && (
            <div style={{ color: '#94a3b8', fontSize: '12px' }}>
              Active ML pipelines: <strong style={{ color: '#e2e8f0' }}>{mlRisk.modelsUsed.join(', ')}</strong>
            </div>
          )}
        </div>
      )}

      {/* 2. k-Anonymity Zero-Knowledge Check */}
      {kAnonymity && (
        <div className="ai-card" style={{ ...cardStyle, borderColor: 'rgba(34, 211, 238, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <h3 style={{ color: '#22d3ee', margin: 0, fontSize: '16px' }}>
              k-Anonymity Zero-Knowledge Range Proof
            </h3>
            <span style={{
              fontSize: '11px',
              padding: '3px 10px',
              borderRadius: '999px',
              background: kAnonymity.isPwned ? 'rgba(255, 0, 60, 0.16)' : 'rgba(16, 185, 129, 0.16)',
              color: kAnonymity.isPwned ? '#fb7185' : '#34d399',
              border: `1px solid ${kAnonymity.isPwned ? 'rgba(251, 113, 133, 0.35)' : 'rgba(52, 211, 153, 0.35)'}`
            }}>
              {kAnonymity.isPwned ? `CATALOG MATCH (${kAnonymity.exposureCount}x)` : 'ZERO CATALOG HITS'}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div style={subPanelStyle}>
              <div style={{ color: '#94a3b8', fontSize: '11px' }}>SENT SHA-256 PREFIX</div>
              <div style={{ color: '#22d3ee', fontFamily: 'monospace', fontSize: '15px', fontWeight: 'bold', marginTop: '4px' }}>
                0x{kAnonymity.prefix}
              </div>
              <div style={{ color: '#64748b', fontSize: '11px', marginTop: '2px' }}>Only 5 hex chars sent to range API</div>
            </div>
            <div style={subPanelStyle}>
              <div style={{ color: '#94a3b8', fontSize: '11px' }}>LOCAL BUCKET CANDIDATES</div>
              <div style={{ color: '#e2e8f0', fontSize: '15px', fontWeight: 'bold', marginTop: '4px' }}>
                {kAnonymity.bucketCandidates ?? 0} hashes compared locally
              </div>
              <div style={{ color: '#64748b', fontSize: '11px', marginTop: '2px' }}>Suffix never leaves browser</div>
            </div>
            {kAnonymity.isPwned && (
              <div style={subPanelStyle}>
                <div style={{ color: '#94a3b8', fontSize: '11px' }}>MATCHED BREACH CATALOG</div>
                <div style={{ color: '#f8fafc', fontSize: '13px', fontWeight: 'bold', marginTop: '4px' }}>
                  {(kAnonymity.sources || []).join(', ') || 'Local Breach Corpus'}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>
                  {(kAnonymity.dataClasses || []).join(', ')} {kAnonymity.year ? `(${kAnonymity.year})` : ''}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. AI Phishing URL Detection (HuggingFace UrlBERT) */}
      {urlAnalyses.length > 0 && (
        <div className="ai-card" style={{ ...cardStyle, borderColor: 'rgba(255, 0, 60, 0.3)' }}>
          <h3 style={{ color: '#fb7185', marginTop: 0, fontSize: '16px' }}>
            AI Phishing URL Detection ({urlAnalyses.length} Analyzed)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
            {urlAnalyses.map((u, i) => (
              <div key={i} style={{ ...subPanelStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  <div style={{ color: '#00f3ff', fontFamily: 'monospace', wordBreak: 'break-all', fontSize: '13px' }}>{u.url}</div>
                  <div style={{ color: '#64748b', fontSize: '11px', marginTop: '4px' }}>
                    Model: <strong>{u.model || u.model_name}</strong> | Latency: <strong>{u.inference_latency_ms}ms</strong>
                  </div>
                </div>
                <span style={{
                  padding: '4px 10px',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  background: u.classification === 'PHISHING' ? 'rgba(255,0,60,0.2)' : (u.classification === 'SUSPICIOUS' ? 'rgba(255,204,0,0.2)' : 'rgba(0,255,102,0.2)'),
                  color: u.classification === 'PHISHING' ? '#fb7185' : (u.classification === 'SUSPICIOUS' ? '#ffcc00' : '#34d399'),
                  border: `1px solid ${u.classification === 'PHISHING' ? '#fb7185' : (u.classification === 'SUSPICIOUS' ? '#ffcc00' : '#34d399')}`
                }}>
                  {u.classification} ({((u.confidence || 0) * 100).toFixed(1)}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Blockchain Merkle Audit & On-Chain Verification */}
      {auditData && (
        <div className="ai-card" style={{ ...cardStyle, borderColor: 'rgba(16, 185, 129, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ color: '#34d399', margin: 0, fontSize: '16px' }}>
                Blockchain Audit &amp; Merkle Proof Verification
              </h3>
              <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '3px' }}>
                Event ID: <span style={{ fontFamily: 'monospace', color: '#e2e8f0' }}>{auditData.eventId}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleVerifyEvent}
                disabled={verifying || anchoring}
                style={{
                  background: 'rgba(16, 185, 129, 0.16)',
                  color: '#34d399',
                  border: '1px solid rgba(52, 211, 153, 0.5)',
                  padding: '8px 14px',
                  borderRadius: '6px',
                  cursor: verifying ? 'not-allowed' : 'pointer',
                  fontWeight: 'bold',
                  fontSize: '12px'
                }}
              >
                {verifying ? 'Verifying...' : 'Verify SHA-256 & Proof'}
              </button>
              <button
                type="button"
                onClick={handleAnchorNow}
                disabled={anchoring || verifying}
                style={{
                  background: 'rgba(34, 211, 238, 0.16)',
                  color: '#22d3ee',
                  border: '1px solid rgba(34, 211, 238, 0.5)',
                  padding: '8px 14px',
                  borderRadius: '6px',
                  cursor: anchoring ? 'not-allowed' : 'pointer',
                  fontWeight: 'bold',
                  fontSize: '12px'
                }}
              >
                {anchoring ? 'Anchoring...' : 'Anchor Merkle Batch'}
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <div style={subPanelStyle}>
              <div style={{ color: '#94a3b8', fontSize: '11px' }}>CANONICAL SHA-256 HASH</div>
              <div style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '11px', wordBreak: 'break-all', marginTop: '4px' }}>
                {activeHash || 'Pending'}
              </div>
            </div>
            <div style={subPanelStyle}>
              <div style={{ color: '#94a3b8', fontSize: '11px' }}>ON-CHAIN MERKLE ANCHOR</div>
              <div style={{ color: activeTxHash ? '#34d399' : '#fbbf24', fontSize: '12px', fontWeight: 'bold', marginTop: '4px' }}>
                {activeTxHash ? `Block #${activeBlockNumber}` : (auditData.anchorStatus || 'enqueued').toUpperCase()}
              </div>
              {activeMerkleRoot && (
                <div style={{ color: '#94a3b8', fontFamily: 'monospace', fontSize: '10px', wordBreak: 'break-all', marginTop: '3px' }}>
                  Root: {activeMerkleRoot}
                </div>
              )}
              {activeTxHash && (
                <div style={{ color: '#64748b', fontFamily: 'monospace', fontSize: '10px', wordBreak: 'break-all', marginTop: '2px' }}>
                  Tx: {activeTxHash}
                </div>
              )}
            </div>
          </div>

          {verificationResult && (
            <div style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '8px',
              fontSize: '12px',
              background: verificationResult.verified ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)',
              border: `1px solid ${verificationResult.verified ? 'rgba(52, 211, 153, 0.4)' : 'rgba(251, 113, 133, 0.4)'}`,
              color: verificationResult.verified ? '#6ee7b7' : '#fda4af'
            }}>
              <strong>[{verificationResult.status}]</strong> {verificationResult.message}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
