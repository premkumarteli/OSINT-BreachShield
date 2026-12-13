"""
BreachShield AI Threat Analysis & ML Risk Scoring Module
Heavy ML imports are lazy to avoid blocking startup.
"""


class _LazyImport:
    """Defers import until attribute access."""

    def __init__(self, module_path, attr_name):
        self._module_path = module_path
        self._attr_name = attr_name
        self._obj = None

    def _load(self):
        if self._obj is None:
            import importlib
            mod = importlib.import_module(self._module_path, package="ai")
            self._obj = getattr(mod, self._attr_name)
        return self._obj

    def __call__(self, *args, **kwargs):
        return self._load()(*args, **kwargs)

    def __getattr__(self, name):
        return getattr(self._load(), name)


# Lightweight core modules (import immediately)
from .feature_extractor import URLFeatureExtractor
from .phishing_classifier import PhishingURLClassifier
from .threat_analyzer import OSINTThreatAnalyzer

# Lazy heavy imports (sentence-transformers, torch, xgboost)
EntityCorrelator = _LazyImport(".entity_correlator", "EntityCorrelator")
SeverityClassifier = _LazyImport(".severity_classifier", "SeverityClassifier")
BreachSeverityXGBoost = _LazyImport(".breach_xgboost", "BreachSeverityXGBoost")

_MODELS_AVAILABLE = True

__all__ = [
    "URLFeatureExtractor",
    "PhishingURLClassifier",
    "OSINTThreatAnalyzer",
    "EntityCorrelator",
    "SeverityClassifier",
    "BreachSeverityXGBoost",
]
