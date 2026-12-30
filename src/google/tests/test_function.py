import importlib

from sentry_sdk import get_client
from sentry_sdk.integrations.gcp import GcpIntegration
from sentry_sdk.integrations.logging import LoggingIntegration

import function


def test_sentry_initialized_from_dsn(monkeypatch):
    dsn = "https://public@example.ingest.sentry.io/1"
    monkeypatch.setenv("SENTRY_DSN", dsn)
    try:
        importlib.reload(function)
        client = get_client()
        assert str(client.options["dsn"]) == dsn
        assert client.options["send_default_pii"] is True
        assert client.options["enable_logs"] is True
        assert any(isinstance(i, GcpIntegration) for i in client.integrations.values())
        assert any(isinstance(i, LoggingIntegration) for i in client.integrations.values())
    finally:
        monkeypatch.delenv("SENTRY_DSN")
        importlib.reload(function)
