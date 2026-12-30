"""Tests for client_log_client module.

All HTTP communication is mocked — no real requests are made.
"""

import json
import pytest
from unittest.mock import patch, MagicMock

from client_log_client import ClientLogClient


def _mock_response(status_code=200):
    resp = MagicMock()
    resp.status_code = status_code
    resp.raise_for_status = MagicMock()
    resp.close = MagicMock()
    return resp


class TestSend:
    @patch("client_log_client.requests")
    def test_sends_level_and_message(self, mock_requests):
        mock_requests.post.return_value = _mock_response()

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.send("info", "hello")

        call_args, call_kwargs = mock_requests.post.call_args
        assert call_args[0] == "https://example.com/api/client-logs?key=abc"
        assert call_kwargs["headers"]["Content-Type"] == "application/json"
        body = json.loads(call_kwargs["data"])
        assert body == {"level": "info", "message": "hello"}

    @patch("client_log_client.requests")
    def test_includes_arbitrary_extra_fields(self, mock_requests):
        mock_requests.post.return_value = _mock_response()

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.send("info", "sync completed", mode="heat", base_temp=22)

        body = json.loads(mock_requests.post.call_args[1]["data"])
        assert body == {
            "level": "info",
            "message": "sync completed",
            "mode": "heat",
            "base_temp": 22,
        }

    @patch("client_log_client.requests")
    def test_key_is_url_encoded(self, mock_requests):
        mock_requests.post.return_value = _mock_response()

        client = ClientLogClient(url="https://example.com/api/client-logs", key="a b/c")
        client.send("info", "hello")

        url = mock_requests.post.call_args[0][0]
        assert url == "https://example.com/api/client-logs?key=a+b%2Fc"

    @patch("client_log_client.requests")
    def test_response_close_called(self, mock_requests):
        resp = _mock_response()
        mock_requests.post.return_value = resp

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.send("info", "hello")

        resp.close.assert_called_once()

    @patch("client_log_client.requests")
    def test_network_error_is_swallowed(self, mock_requests):
        """send() must never raise, even if the request fails."""
        mock_requests.post.side_effect = OSError("network unreachable")

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.send("error", "hello")  # should not raise

    @patch("client_log_client.requests")
    def test_http_error_is_swallowed(self, mock_requests):
        resp = _mock_response()
        resp.raise_for_status.side_effect = Exception("HTTP 500")
        mock_requests.post.return_value = resp

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.send("error", "hello")  # should not raise

        resp.close.assert_called_once()


class TestInfoAndError:
    @patch("client_log_client.requests")
    def test_info_sets_level(self, mock_requests):
        mock_requests.post.return_value = _mock_response()

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.info("hello", foo="bar")

        body = json.loads(mock_requests.post.call_args[1]["data"])
        assert body == {"level": "info", "message": "hello", "foo": "bar"}

    @patch("client_log_client.requests")
    def test_error_sets_level(self, mock_requests):
        mock_requests.post.return_value = _mock_response()

        client = ClientLogClient(url="https://example.com/api/client-logs", key="abc")
        client.error("oops", foo="bar")

        body = json.loads(mock_requests.post.call_args[1]["data"])
        assert body == {"level": "error", "message": "oops", "foo": "bar"}
