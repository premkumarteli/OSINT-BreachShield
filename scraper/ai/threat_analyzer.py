import re
import time

SEVERITY_SCORE_WEIGHTS = {
    "LOW": 15.0,
    "MEDIUM": 42.0,
    "HIGH": 72.0,
    "CRITICAL": 95.0,
}

NO_RESULT_PATTERN = re.compile(
    r"no\s*results?(\s*found)?|no\s*public\s*breach\s*records|no\s*threat\s*records\s*detected|"
    r"scan\s*complete.*no\s*threat|demo\s*mode\s*-\s*no\s*live\s*data|simulated\s*data\s*for\s*demonstration",
    re.IGNORECASE | re.DOTALL,
)


def _probabilities_to_score(probs: dict) -> float:
    return sum(float(probs.get(lbl, 0.0)) * w for lbl, w in SEVERITY_SCORE_WEIGHTS.items())


def _score_to_severity(score: float) -> str:
    if score >= 80:
        return "CRITICAL"
    if score >= 60:
        return "HIGH"
    if score >= 30:
        return "MEDIUM"
    return "LOW"


class OSINTThreatAnalyzer:
    """
    Unified AI Threat Intelligence & ML Risk Scoring Engine.
    Runs only real, trained/pretrained models:
      1. PhishingURLClassifier (CrabInHoney/urlbert-tiny-v4-phishing-classifier)
      2. EntityCorrelator (sentence-transformers/all-MiniLM-L6-v2 + structured PII extraction)
      3. SeverityClassifier (trained PyTorch TextCNN + BiLSTM + TextTransformer checkpoints)
      4. BreachSeverityXGBoost (trained 165-feature HIBP XGBoost model)
    """

    def __init__(self):
        self._phishing_classifier = None
        self._entity_correlator = None
        self._severity_classifier = None
        self._xgb_classifier = None

    @property
    def phishing_classifier(self):
        if self._phishing_classifier is None:
            from .phishing_classifier import PhishingURLClassifier
            self._phishing_classifier = PhishingURLClassifier()
        return self._phishing_classifier

    @property
    def entity_correlator(self):
        if self._entity_correlator is None:
            from .entity_correlator import EntityCorrelator
            self._entity_correlator = EntityCorrelator()
        return self._entity_correlator

    @property
    def severity_classifier(self):
        if self._severity_classifier is None:
            from .severity_classifier import SeverityClassifier
            self._severity_classifier = SeverityClassifier()
        return self._severity_classifier

    @property
    def xgb_classifier(self):
        if self._xgb_classifier is None:
            from .breach_xgboost import BreachSeverityXGBoost
            self._xgb_classifier = BreachSeverityXGBoost()
        return self._xgb_classifier

    def get_models_status(self) -> dict:
        return {
            "phishing_urlbert": {
                "repo": "CrabInHoney/urlbert-tiny-v4-phishing-classifier",
                "type": "Transformer Sequence Classifier",
            },
            "entity_correlator": {
                "repo": "sentence-transformers/all-MiniLM-L6-v2",
                "type": "Dense Semantic Embedding + PII Extractor",
            },
            "text_severity_ensemble": {
                "checkpoints": ["cnn_best.pt", "rnn_fixed_best.pt", "transformer_best.pt"],
                "type": "PyTorch TextCNN + BiLSTM + TextTransformer",
            },
            "tabular_xgboost": {
                "checkpoint": "data/processed/xgboost_model.json",
                "num_features": 165,
                "val_accuracy": 0.8636,
                "type": "HIBP Multi-Class XGBoost",
            },
        }

    def analyze_threat_payload(
        self,
        text: str,
        query: str = "",
        data_classes: list[str] | None = None,
        record_count: int = 1,
    ) -> dict:
        """Process raw OSINT text and produce AI threat intelligence + ML risk score."""
        start_t = time.perf_counter()

        clean_text = (text or "").strip()
        is_catalog_match = bool(re.search(r"PUBLIC BREACH CATALOG MATCH|Exposed Categories:", clean_text, re.IGNORECASE))
        is_clean_or_demo = (not clean_text and not data_classes) or (
            bool(NO_RESULT_PATTERN.search(clean_text)) and not is_catalog_match and not data_classes
        )

        url_analyses = self.phishing_classifier.analyze_message_urls(clean_text)
        valid_probs = [u["phishing_probability"] for u in url_analyses if u.get("phishing_probability") is not None]
        max_phish_prob = max(valid_probs, default=0.0)
        has_phishing_url = any(u.get("classification") in ["PHISHING", "SUSPICIOUS"] for u in url_analyses)

        entities = self.entity_correlator.extract_entities(clean_text)

        if is_clean_or_demo:
            latency_ms = int((time.perf_counter() - start_t) * 1000)
            return {
                "query": query,
                "url_analyses": url_analyses,
                "max_phishing_probability": round(float(max_phish_prob), 4),
                "has_phishing_url": has_phishing_url,
                "extracted_entities": entities,
                "severity_analysis": None,
                "xgboost_analysis": None,
                "ml_risk_score": 0.0,
                "ml_severity": "LOW",
                "models_used": ["CrabInHoney/urlbert-tiny-v4-phishing-classifier"] if url_analyses else [],
                "inference_latency_ms": max(1, latency_ms),
            }

        severity = self.severity_classifier.classify(clean_text, query=query)
        severity_analysis = severity if severity.get("success") else None

        xgb_res = self.xgb_classifier.predict(
            clean_text,
            data_classes=data_classes,
            record_count=record_count,
            is_verified=True,
        )
        xgboost_analysis = xgb_res if xgb_res.get("success") else None

        # Combine active ML signals into a unified 0-100 ML risk score
        weighted_sum = 0.0
        total_weight = 0.0
        models_used = []

        if xgboost_analysis:
            xgb_score = float(xgboost_analysis.get("ml_severity_score", 0.0))
            weighted_sum += xgb_score * 0.50
            total_weight += 0.50
            models_used.append("XGBoost-HIBP-Severity")

        if severity_analysis:
            per_model = severity_analysis.get("per_model", {})
            model_scores = [_probabilities_to_score(m.get("probabilities", {})) for m in per_model.values()]
            if model_scores:
                text_score = sum(model_scores) / len(model_scores)
                severity_analysis["ml_severity_score"] = round(text_score, 2)
                weighted_sum += text_score * 0.35
                total_weight += 0.35
                models_used.extend([f"Text-{k.upper()}" for k in per_model.keys()])

        if url_analyses:
            weighted_sum += (float(max_phish_prob) * 100.0) * 0.15
            total_weight += 0.15
            models_used.append("UrlBERT-Phishing")

        ml_risk_score = round(min(100.0, max(0.0, weighted_sum / total_weight)), 2) if total_weight > 0 else None
        ml_severity = _score_to_severity(ml_risk_score) if ml_risk_score is not None else None

        latency_ms = int((time.perf_counter() - start_t) * 1000)

        return {
            "query": query,
            "url_analyses": url_analyses,
            "max_phishing_probability": round(float(max_phish_prob), 4),
            "has_phishing_url": has_phishing_url,
            "extracted_entities": entities,
            "severity_analysis": severity_analysis,
            "xgboost_analysis": xgboost_analysis,
            "ml_risk_score": ml_risk_score,
            "ml_severity": ml_severity,
            "models_used": models_used,
            "inference_latency_ms": max(1, latency_ms),
        }
