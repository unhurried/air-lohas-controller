"""Tests for state module."""

from state import LoopState


class TestLoopState:
    """Tests for LoopState."""

    def test_initial_revision_is_unknown(self):
        assert LoopState().last_revision is None

    def test_update_remembers_latest_revision(self):
        s = LoopState()
        s.update("2026-01-01T00:00:00.000Z")
        s.update("2026-01-01T00:00:01.000Z")
        assert s.last_revision == "2026-01-01T00:00:01.000Z"
