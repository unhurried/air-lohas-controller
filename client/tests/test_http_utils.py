"""Tests for http_utils module, particularly raise_for_status.

urequests responses do not implement raise_for_status(), unlike the
requests-like mocks used elsewhere in this test suite. MagicMock would
auto-vivify a raise_for_status attribute even when the real object has
none, hiding that gap. Plain stub classes are used here instead so the
tests actually exercise the status_code fallback path.
"""

import pytest

from http_utils import raise_for_status


class _ResponseWithRaiseForStatus:
    """Mimics a requests-like response that implements raise_for_status."""

    def __init__(self, status_code):
        self.status_code = status_code
        self.called = False

    def raise_for_status(self):
        self.called = True
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP error: {self.status_code}")


class _UrequestsLikeResponse:
    """Mimics urequests.Response: no raise_for_status method at all."""

    def __init__(self, status_code):
        self.status_code = status_code


class _NoStatusResponse:
    """A response object exposing neither raise_for_status nor status_code."""


class TestRaiseForStatus:
    def test_delegates_to_raise_for_status_method_on_error(self):
        resp = _ResponseWithRaiseForStatus(500)
        with pytest.raises(RuntimeError):
            raise_for_status(resp)
        assert resp.called

    def test_delegates_to_raise_for_status_method_on_success(self):
        resp = _ResponseWithRaiseForStatus(200)
        raise_for_status(resp)  # should not raise
        assert resp.called

    def test_urequests_like_error_status_raises(self):
        resp = _UrequestsLikeResponse(401)
        with pytest.raises(Exception):
            raise_for_status(resp)

    def test_urequests_like_server_error_raises(self):
        resp = _UrequestsLikeResponse(500)
        with pytest.raises(Exception):
            raise_for_status(resp)

    def test_urequests_like_success_status_does_not_raise(self):
        resp = _UrequestsLikeResponse(200)
        raise_for_status(resp)  # should not raise

    def test_no_status_code_does_not_raise(self):
        resp = _NoStatusResponse()
        raise_for_status(resp)  # cannot determine, should not raise
