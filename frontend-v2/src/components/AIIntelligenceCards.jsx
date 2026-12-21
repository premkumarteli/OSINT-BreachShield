import React, { useState } from 'react';
import api from '../lib/api';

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

  const pct = (v) => (v === null || v === undefined ? '—' : `${(v * 100).toFixed(1)}%`);

  return (
    <section className="block" aria-label="Technical details">
      <h2 className="block-title" style={{ marginBottom: 14 }}>Technical details</h2>

      {mlRisk && (
        <details className="fold surface">
          <summary>
            <span>Model scoring</span>
            <span className="fold-sum">{mlRisk.scoringMode || 'HEURISTIC_FALLBACK'}</span>
          </summary>
          <div className="fold-body">
            <div className="fold-grid">
              <div className="cell">
                <div className="lab">ML ensemble score</div>
                <div className="val">{mlRisk.mlScore !== null && mlRisk.mlScore !== undefined ? `${mlRisk.mlScore}/100` : 'Not available (fallback only)'}</div>
                {mlRisk.mlSeverity && <div className="sub">Severity: {mlRisk.mlSeverity}</div>}
              </div>
              <div className="cell">
                <div className="lab">Rule-based score</div>
                <div className="val">{mlRisk.heuristicScore ?? exposure?.score ?? 0}/100</div>
                <div className="sub">Regex and entity correlation</div>
              </div>
              {xgb?.success && (
                <div className="cell">
                  <div className="lab">XGBoost model</div>
                  <div className="val">{xgb.severity} ({xgb.ml_severity_score}/100)</div>
                  <div className="sub">{xgb.num_features} features, validation accuracy {pct(xgb.val_accuracy)}</div>
                </div>
              )}
              {textEnsemble?.success && (
                <div className="cell">
                  <div className="lab">PyTorch text ensemble</div>
                  <div className="val">{textEnsemble.ensemble?.severity} ({textEnsemble.ml_severity_score ?? '—'}/100)</div>
                  <div className="sub">{Object.keys(textEnsemble.per_model || {}).join(' + ').toUpperCase()}</div>
                </div>
              )}
            </div>
            {Array.isArray(mlRisk.modelsUsed) && mlRisk.modelsUsed.length > 0 && (
              <div className="sub">Active pipelines: {mlRisk.modelsUsed.join(', ')}</div>
            )}
          </div>
        </details>
      )}

      {kAnonymity && (
        <details className="fold surface">
          <summary>
            <span>Private lookup (k-anonymity)</span>
            <span className="fold-sum">{kAnonymity.isPwned ? `Catalog match (${kAnonymity.exposureCount}x)` : 'No catalog match'}</span>
          </summary>
          <div className="fold-body">
            <div className="fold-grid">
              <div className="cell">
                <div className="lab">SHA-256 prefix sent</div>
                <div className="val mono">0x{kAnonymity.prefix}</div>
                <div className="sub">Only 5 hex characters go to the range API</div>
              </div>
              <div className="cell">
                <div className="lab">Bucket candidates</div>
                <div className="val">{kAnonymity.bucketCandidates ?? 0} hashes compared in your browser</div>
                <div className="sub">The rest of the hash stays local</div>
              </div>
              {kAnonymity.isPwned && (
                <div className="cell">
                  <div className="lab">Matched catalog</div>
                  <div className="val">{(kAnonymity.sources || []).join(', ') || 'Local breach corpus'}</div>
                  <div className="sub">{(kAnonymity.dataClasses || []).join(', ')} {kAnonymity.year ? `(${kAnonymity.year})` : ''}</div>
                </div>
              )}
            </div>
          </div>
        </details>
      )}

      {urlAnalyses.length > 0 && (
        <details className="fold surface">
          <summary>
            <span>Phishing URL check</span>
            <span className="fold-sum">{urlAnalyses.length} analyzed</span>
          </summary>
          <div className="fold-body">
            {urlAnalyses.map((u, i) => (
              <div key={i} className="url-row">
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  <div className="mono" style={{ color: 'var(--water)' }}>{u.url}</div>
                  <div className="sub">Model: {u.model || u.model_name} · {u.inference_latency_ms}ms</div>
                </div>
                <span className={`badge ${u.classification}`}>{u.classification} ({((u.confidence || 0) * 100).toFixed(1)}%)</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {auditData && (
        <details className="fold surface">
          <summary>
            <span>Audit ledger</span>
            <span className="fold-sum">{activeTxHash ? `Anchored in block ${activeBlockNumber}` : (auditData.anchorStatus || 'enqueued')}</span>
          </summary>
          <div className="fold-body">
            <div className="sub">Event <span className="mono">{auditData.eventId}</span></div>
            <div className="fold-grid">
              <div className="cell">
                <div className="lab">Canonical SHA-256 hash</div>
                <div className="val mono">{activeHash || 'Pending'}</div>
              </div>
              <div className="cell">
                <div className="lab">Merkle anchor (local ledger)</div>
                <div className="val">{activeTxHash ? `Block #${activeBlockNumber}` : (auditData.anchorStatus || 'enqueued').toUpperCase()}</div>
                {activeMerkleRoot && <div className="sub mono">Root: {activeMerkleRoot}</div>}
                {activeTxHash && <div className="sub mono">Tx: {activeTxHash}</div>}
                <div className="sub">Local network only: not publicly verifiable.</div>
              </div>
            </div>
            <div className="row-actions">
              <button type="button" className="btn glass small" onClick={handleVerifyEvent} disabled={verifying || anchoring}>
                {verifying ? 'Verifying…' : 'Verify SHA-256 & proof'}
              </button>
              <button type="button" className="btn glass small" onClick={handleAnchorNow} disabled={anchoring || verifying}>
                {anchoring ? 'Anchoring…' : 'Anchor Merkle batch'}
              </button>
            </div>
            {verificationResult && (
              <div className={`verdict-line ${verificationResult.verified ? 'ok' : 'err'}`}>
                <strong>[{verificationResult.status}]</strong> {verificationResult.message}
              </div>
            )}
          </div>
        </details>
      )}
    </section>
  );
}
