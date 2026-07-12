"""
Rule Engine Metrics Singleton
──────────────────────────────
Defines and exports a global instance of MetricsCollector to avoid multiple
instantiations across rule engines and servers.
"""

from __future__ import annotations

from .collector import MetricsCollector

# Global singleton
collector = MetricsCollector()
