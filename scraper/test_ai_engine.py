from ai.feature_extractor import URLFeatureExtractor
from ai.phishing_classifier import PhishingURLClassifier
from ai.entity_correlator import EntityCorrelator
from ai.breach_xgboost import BreachSeverityXGBoost
from ai.threat_analyzer import OSINTThreatAnalyzer


def test_url_feature_extractor():
    url = "http://paypal-verify-login.xyz/auth?user=test"
    norm = URLFeatureExtractor.normalize_url(url)
    assert norm.startswith("http://")

    feats = URLFeatureExtractor.extract_lexical_features(url)
    assert feats["has_suspicious_tld"] == 1.0
    assert feats["keyword_hits"] >= 2

    vec = URLFeatureExtractor.get_feature_vector(url)
    assert len(vec) == 17

    seq = URLFeatureExtractor.encode_char_sequence(url, max_len=128)
    assert len(seq) == 128


def test_phishing_url_classifier_real_model():
    clf = PhishingURLClassifier()
    clf._ensure_loaded()
    assert clf.hf_model is not None, "Real Hugging Face model must be loaded"

    res_safe = clf.analyze_url("https://www.google.com")
    assert res_safe["classification"] == "SAFE"
    assert res_safe["phishing_probability"] < 0.40

    res_phish = clf.analyze_url("http://paypa1-secure-login.tk/verify-account")
    assert res_phish["classification"] == "PHISHING"
    assert res_phish["phishing_probability"] > 0.65


def test_entity_correlator():
    correlator = EntityCorrelator()
    rec_a = {"text": "Target email: victim@example.com, Phone: +919876543210, Breach: Canva"}
    rec_b = {"text": "Victim email: victim@example.com, Phone: +919876543210, Breach: Dominos"}

    res = correlator.correlate_records(rec_a, rec_b)
    assert res["correlation_level"] in ["RELATED", "POSSIBLY_RELATED", "UNRELATED"]
    assert res["correlation_score"] >= 0.50
    assert len(res["matched_fields"]) >= 1


def test_breach_severity_xgboost_real_checkpoint():
    xgb_clf = BreachSeverityXGBoost()
    res = xgb_clf.predict(
        "Email: victim@example.com, Password: secret123, Document number: AADHAAR-9999",
        data_classes=["EMAIL", "PASSWORD_HASH", "NATIONAL_ID"],
        record_count=3,
    )
    assert res["success"] is True
    assert res["model"] == "XGBoost-HIBP-Severity"
    assert res["num_features"] == 165
    assert res["severity"] in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    assert 0 <= res["ml_severity_score"] <= 100
    assert "Passwords" in res["matched_features"]


def test_threat_analyzer():
    analyzer = OSINTThreatAnalyzer()
    res = analyzer.analyze_threat_payload(
        "Phishing link detected: http://paypa1-secure-login.tk/verify-account for victim user@example.com Password: leaked",
        query="user@example.com",
    )
    assert res["has_phishing_url"] is True
    assert res["max_phishing_probability"] > 0.65
    assert len(res["url_analyses"]) >= 1
    assert res["ml_risk_score"] is not None
    assert 0 <= res["ml_risk_score"] <= 100
