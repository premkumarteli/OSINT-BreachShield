"""
Production XGBoost breach severity classifier backed by the real trained
HIBP model checkpoint (`data/processed/xgboost_model.json`).

Uses the exact 165-feature schema from `data/processed/xgboost_metadata.json`:
163 HIBP DataClasses (multi-hot) + `log_pwn_count` + `is_verified`.
"""

import json
import math
import re
import threading
import time
from pathlib import Path

LABEL_NAMES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
SEVERITY_SCORE_WEIGHTS = [15.0, 42.0, 72.0, 95.0]

# Maps normalized internal data-class tokens and text patterns to official HIBP DataClass names
DATACLASS_PATTERNS = {
    "Email addresses": [r"\bemail\b", r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"],
    "Passwords": [r"\bpassword", r"\bpasswd\b", r"\bpwd\b", r"\bpass\b", r"password_hash", r"plaintext"],
    "Phone numbers": [r"\bphone\b", r"\bmobile\b", r"\btelephone\b", r"\b(?:\+?\d{1,3}[-.\s]?)?\d{10}\b"],
    "Physical addresses": [r"\badres\b", r"\baddress\b", r"\bpincode\b", r"\bzipcode\b", r"\bstreet\b", r"physical_address"],
    "Government issued IDs": [r"\baadhaar\b", r"\baadhar\b", r"\bpan\b", r"\bvoter\b", r"document\s*number", r"national_id", r"government_id"],
    "Passport numbers": [r"\bpassport\b"],
    "Driver's licenses": [r"driver'?s?\s*licen[sc]e", r"\bdl\d+"],
    "Social security numbers": [r"\bssn\b", r"social\s*security"],
    "Dates of birth": [r"\bdob\b", r"date\s*of\s*birth", r"birth\s*date", r"registration_date"],
    "Names": [r"full\s*name", r"full_name", r"father'?s?\s*name", r"\bname\b"],
    "IP addresses": [r"\bip\s*address", r"\b(?:\d{1,3}\.){3}\d{1,3}\b"],
    "Usernames": [r"\busername\b", r"\buser\s*name\b", r"\bnickname\b"],
    "Auth tokens": [r"auth\s*token", r"\bjwt\b", r"\bsession\s*token", r"\boauth\b"],
    "Bank account numbers": [r"bank\s*account", r"\biban\b", r"\bifsc\b", r"account\s*number"],
    "Credit cards": [r"credit\s*card", r"\bdebit\s*card", r"\bcard\s*number"],
    "Credit card CVV": [r"\bcvv\b", r"\bcvc\b"],
    "Encrypted keys": [r"encrypted\s*key", r"\bprivate\s*key", r"\bpgp\b"],
    "Mnemonic phrases": [r"mnemonic", r"seed\s*phrase", r"recovery\s*phrase"],
    "Security questions and answers": [r"security\s*question"],
    "Personal health data": [r"\bhealth\b", r"\bmedical\b", r"\bpatient\b"],
    "Geographic locations": [r"\bregion\b", r"\bcity\b", r"\bstate\b", r"\blocation\b"],
    "Taxation records": [r"\btax\b", r"\btaxpayer\b"],
    "SMS messages": [r"\bsms\b"],
    "Chat logs": [r"\bchat\s*log", r"\btelegram\b"],
    "Telecommunications carrier": [r"\boperator\b", r"\bcarrier\b", r"\btelecom\b"],
    "Email messages": [r"email\s*message"],
    "Employers": [r"\bemployer\b", r"\bcompany\b"],
    "Job titles": [r"job\s*title", r"\boccupation\b"],
    "Genders": [r"\bgender\b", r"\bsex\b"],
    "IMEI numbers": [r"\bimei\b"],
    "IMSI numbers": [r"\bimsi\b"],
    "Cryptocurrency wallet addresses": [r"wallet\s*address", r"\bbtc\b", r"\beth\b", r"crypto"],
}


class BreachSeverityXGBoost:
    """
    Loads the trained 165-feature HIBP XGBoost severity model and scores
    extracted breach telemetry (LOW / MEDIUM / HIGH / CRITICAL + 0-100 score).
    """

    def __init__(self):
        root = Path(__file__).resolve().parents[2]
        self._model_path = root / "data" / "processed" / "xgboost_model.json"
        self._meta_path = root / "data" / "processed" / "xgboost_metadata.json"
        self._booster = None
        self._xgb = None
        self._np = None
        self._features = []
        self._val_accuracy = 0.8636
        self._loaded = False
        self._load_lock = threading.Lock()

    def _ensure_loaded(self):
        if self._loaded:
            return
        with self._load_lock:
            if self._loaded:
                return
            try:
                import numpy as np
                import xgboost as xgb
                self._np = np
                self._xgb = xgb
                if self._model_path.exists() and self._meta_path.exists():
                    with open(self._meta_path, "r", encoding="utf-8") as f:
                        meta = json.load(f)
                    self._features = meta.get("features", [])
                    self._val_accuracy = float(meta.get("val_accuracy", 0.8636))

                    booster = self._xgb.Booster()
                    booster.load_model(str(self._model_path))
                    self._booster = booster
            except Exception:
                self._booster = None
            finally:
                self._loaded = True

    def _extract_feature_vector(
        self,
        text: str,
        data_classes: list[str] | None = None,
        record_count: int = 1,
        is_verified: bool = True,
    ) -> tuple[list[float], list[str]]:
        combined = text or ""
        if data_classes:
            combined = combined + "\n" + " ".join(str(dc) for dc in data_classes)

        matched = []
        feature_map = {}

        for hibp_name, patterns in DATACLASS_PATTERNS.items():
            if any(re.search(pat, combined, re.IGNORECASE) for pat in patterns):
                feature_map[hibp_name] = 1.0
                matched.append(hibp_name)

        # Direct exact match against any of the 163 HIBP data classes
        lowered_combined = combined.lower()
        for feat in self._features:
            if feat in ("log_pwn_count", "is_verified"):
                continue
            if feat not in feature_map and feat.lower() in lowered_combined:
                feature_map[feat] = 1.0
                matched.append(feat)

        # Estimate log_pwn_count from explicit counts in text or fallback to record_count scale
        pwn_count = max(1, int(record_count or 1))
        count_match = re.search(r"(?:leaks|results|records|pwned|count)\s*[:=]\s*(\d+)", combined, re.IGNORECASE)
        if count_match:
            pwn_count = max(pwn_count, int(count_match.group(1)))

        # Scale single-user breach hits modestly so log_pwn_count aligns with HIBP feature range
        effective_pwn = max(100, pwn_count * 1000) if matched else max(1, pwn_count)
        feature_map["log_pwn_count"] = math.log1p(effective_pwn)
        feature_map["is_verified"] = 1.0 if is_verified else 0.0

        vector = [float(feature_map.get(feat, 0.0)) for feat in self._features]
        return vector, sorted(set(matched))

    def predict(
        self,
        text: str,
        data_classes: list[str] | None = None,
        record_count: int = 1,
        is_verified: bool = True,
    ) -> dict:
        self._ensure_loaded()
        if self._booster is None or not self._features:
            return {
                "success": False,
                "available": False,
                "reason": "Trained XGBoost model checkpoint unavailable",
            }

        start_t = time.perf_counter()
        vector, matched_features = self._extract_feature_vector(
            text=text,
            data_classes=data_classes,
            record_count=record_count,
            is_verified=is_verified,
        )

        arr = self._np.array([vector], dtype=self._np.float32)
        dmatrix = self._xgb.DMatrix(arr)
        probs = self._booster.predict(dmatrix)[0]
        probs_list = [float(p) for p in probs]

        pred_idx = max(range(len(probs_list)), key=lambda i: probs_list[i])
        ml_severity_score = sum(p * w for p, w in zip(probs_list, SEVERITY_SCORE_WEIGHTS))
        latency_ms = int((time.perf_counter() - start_t) * 1000)

        return {
            "success": True,
            "available": True,
            "model": "XGBoost-HIBP-Severity",
            "val_accuracy": round(self._val_accuracy, 4),
            "num_features": len(self._features),
            "severity": LABEL_NAMES[pred_idx],
            "probabilities": {
                LABEL_NAMES[i]: round(probs_list[i], 4) for i in range(len(LABEL_NAMES))
            },
            "ml_severity_score": round(ml_severity_score, 2),
            "matched_features": matched_features,
            "inference_latency_ms": max(1, latency_ms),
        }
