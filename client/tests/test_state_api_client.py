"""Tests for state_api_client module.

All HTTP communication is mocked — no real network calls are made.
"""

import json
import pytest
from unittest.mock import patch, MagicMock

from http_utils import json_dumps as _json_dumps
from state_api_client import (
    StateApiClient,
    StateResult,
    _decode_text,
    _get_date_header,
)


# ---------------------------------------------------------------------------
# Pure helper functions
# ---------------------------------------------------------------------------

class TestDecodeText:
    def test_bytes(self):
        assert _decode_text(b"hello") == "hello"

    def test_str(self):
        assert _decode_text("hello") == "hello"

    def test_int(self):
        assert _decode_text(123) == "123"


class TestGetDateHeader:
    def test_with_date_header(self):
        resp = MagicMock()
        resp.headers = {"Date": "Thu, 27 Feb 2026 12:00:00 GMT"}
        result = _get_date_header(resp)
        assert result == 1772193600

    def test_lowercase_date_header(self):
        resp = MagicMock()
        resp.headers = {"date": "Thu, 27 Feb 2026 12:00:00 GMT"}
        result = _get_date_header(resp)
        assert result == 1772193600

    def test_no_headers(self):
        resp = MagicMock()
        resp.headers = None
        assert _get_date_header(resp) == 0

    def test_no_date_field(self):
        resp = MagicMock()
        resp.headers = {"Content-Type": "application/json"}
        assert _get_date_header(resp) == 0

    def test_malformed_date(self):
        resp = MagicMock()
        resp.headers = {"Date": "not-a-date"}
        assert _get_date_header(resp) == 0


class TestJsonDumps:
    def test_dict(self):
        result = _json_dumps({"a": 1})
        parsed = json.loads(result)
        assert parsed == {"a": 1}


# ---------------------------------------------------------------------------
# StateApiClient.fetch_config (mocked HTTP)
# ---------------------------------------------------------------------------

class TestFetchConfig:
    """Test StateApiClient.fetch_config with mocked urequests."""

    def _mock_response(self, json_data, status_code=200, date_header=None):
        resp = MagicMock()
        resp.status_code = status_code
        resp.json.return_value = json_data
        resp.raise_for_status = MagicMock()
        resp.close = MagicMock()
        headers = {}
        if date_header:
            headers["Date"] = date_header
        resp.headers = headers
        return resp

    def _make_client(self):
        return StateApiClient(
            url="https://example.com/api/state",
            access_secret="token",
        )

    @patch("state_api_client.requests")
    def test_basic_fetch(self, mock_requests):
        state_data = {
            "mode": "heat",
            "baseTemperature": 22,
            "roomOffsets": {"LDK": 0},
            "updatedAt": "2026-02-25T11:04:41.596Z",
        }
        mock_requests.get.return_value = self._mock_response(
            state_data, date_header="Thu, 27 Feb 2026 12:00:00 GMT"
        )

        client = self._make_client()
        result = client.fetch_config()

        assert isinstance(result, StateResult)
        assert result.config.mode == "heat"
        assert result.config.base_temp == 22
        assert result.updated_at == 1772017481
        assert result.revision == "2026-02-25T11:04:41.596Z"
        assert result.process_time == 1772193600
        assert result.raw_data == state_data

    @patch("state_api_client.requests")
    def test_auth_header_sent(self, mock_requests):
        state_data = {
            "mode": "heat",
            "baseTemperature": 20,
            "roomOffsets": {},
        }
        mock_requests.get.return_value = self._mock_response(state_data)

        client = StateApiClient(
            url="https://example.com/api/state",
            access_secret="my-secret-token",
        )
        client.fetch_config()

        call_kwargs = mock_requests.get.call_args
        headers = call_kwargs[1]["headers"] if "headers" in call_kwargs[1] else call_kwargs[1].get("headers")
        assert headers["Authorization"] == "Bearer my-secret-token"

    @patch("state_api_client.requests")
    def test_request_url(self, mock_requests):
        state_data = {"mode": "heat", "baseTemperature": 20, "roomOffsets": {}}
        mock_requests.get.return_value = self._mock_response(state_data)

        client = self._make_client()
        client.fetch_config()

        call_args = mock_requests.get.call_args
        assert call_args[0][0] == "https://example.com/api/state"

    @patch("state_api_client.requests")
    def test_response_close_called(self, mock_requests):
        state_data = {"mode": "heat", "baseTemperature": 20, "roomOffsets": {}}
        resp = self._mock_response(state_data)
        mock_requests.get.return_value = resp

        client = self._make_client()
        client.fetch_config()
        resp.close.assert_called_once()

    def test_missing_url_raises(self):
        with pytest.raises(ValueError):
            StateApiClient(url="", access_secret="tok")

    def test_missing_access_secret_raises(self):
        with pytest.raises(ValueError):
            StateApiClient(url="https://example.com/api/state", access_secret="")


# ---------------------------------------------------------------------------
# StateApiClient.update_current_settings (mocked HTTP)
# ---------------------------------------------------------------------------

class TestUpdateCurrentSettings:
    """Test StateApiClient.update_current_settings with mocked urequests."""

    def _mock_response(self, status_code=200, json_data=None):
        resp = MagicMock()
        resp.status_code = status_code
        resp.json.return_value = json_data or {
            "updatedAt": "2026-02-25T11:05:00.000Z",
        }
        resp.raise_for_status = MagicMock()
        resp.close = MagicMock()
        return resp

    def _make_client(self):
        return StateApiClient(
            url="https://example.com/api/state",
            access_secret="tok",
        )

    @patch("state_api_client.requests")
    def test_basic_update(self, mock_requests):
        mock_requests.put.return_value = self._mock_response()

        raw_data = {
            "mode": "heat",
            "baseTemperature": 22,
            "roomOffsets": {"Room1": 0},
        }
        current_state = {
            "mode": "auto-save",
            "base_temp": 24,
            "room_names": ["Room1"],
            "room_adjust": [3],
        }

        client = self._make_client()
        client.update_current_settings(
            raw_data=raw_data,
            current_state=current_state,
        )

        mock_requests.put.assert_called_once()
        call_args = mock_requests.put.call_args
        assert call_args[0][0] == "https://example.com/api/state"
        call_kwargs = call_args[1]
        assert call_kwargs["headers"]["Content-Type"] == "application/json"
        assert call_kwargs["headers"]["Authorization"] == "Bearer tok"
        # Body is flat: no currentSettings wrapper, no updatedAt.
        body = call_kwargs["data"]
        parsed = json.loads(body)
        assert parsed == {
            "mode": "auto-save",
            "baseTemperature": 24,
            "roomOffsets": {"Room1": 3 - 2},
        }
        assert "currentSettings" not in parsed
        assert "updatedAt" not in parsed

    @patch("state_api_client.requests")
    def test_mode_only_update(self, mock_requests):
        mock_requests.put.return_value = self._mock_response()

        raw_data = {
            "mode": "heat",
            "baseTemperature": 22,
            "roomOffsets": {"Room1": 0},
        }
        current_state = {"mode": "-"}

        client = self._make_client()
        client.update_current_settings(
            raw_data=raw_data,
            current_state=current_state,
            mode_only=True,
        )

        body = mock_requests.put.call_args[1]["data"]
        parsed = json.loads(body)
        # Mode updated, temps preserved from raw_data (no updatedAt sent).
        assert parsed == {
            "mode": "-",
            "baseTemperature": 22,
            "roomOffsets": {"Room1": 0},
        }

    @patch("state_api_client.requests")
    def test_response_close_called(self, mock_requests):
        resp = self._mock_response()
        mock_requests.put.return_value = resp

        client = self._make_client()
        client.update_current_settings(
            raw_data={"mode": "heat", "baseTemperature": 20, "roomOffsets": {}},
            current_state={
                "mode": "heat", "base_temp": 20,
                "room_names": [], "room_adjust": [],
            },
        )
        resp.close.assert_called_once()

    @patch("state_api_client.requests")
    def test_multibyte_content_length(self, mock_requests):
        """Content-Length must be byte length, not character length."""
        mock_requests.put.return_value = self._mock_response()

        client = self._make_client()
        client.update_current_settings(
            raw_data={
                "mode": "heat",
                "baseTemperature": 20,
                "roomOffsets": {"部屋1": 0},  # multi-byte chars
            },
            current_state={
                "mode": "heat", "base_temp": 20,
                "room_names": ["部屋1"], "room_adjust": [2],
            },
        )

        call_kwargs = mock_requests.put.call_args[1]
        content_length = int(call_kwargs["headers"]["Content-Length"])
        body_bytes = call_kwargs["data"]
        assert content_length == len(body_bytes)

    def _update(self, raw_data, **kwargs):
        return self._make_client().update_current_settings(
            raw_data=raw_data,
            current_state={
                "mode": "heat", "base_temp": 20,
                "room_names": [], "room_adjust": [],
            },
            **kwargs
        )

    @pytest.mark.parametrize("mode_only", [False, True])
    @patch("state_api_client.requests")
    def test_sends_fetched_updated_at_as_expected(self, mock_requests, mode_only):
        mock_requests.put.return_value = self._mock_response()

        self._update(
            {
                "mode": "heat", "baseTemperature": 20, "roomOffsets": {},
                "updatedAt": "2026-02-25T11:04:41.596Z",
            },
            mode_only=mode_only,
        )

        parsed = json.loads(mock_requests.put.call_args[1]["data"])
        assert parsed["expectedUpdatedAt"] == "2026-02-25T11:04:41.596Z"

    @patch("state_api_client.requests")
    def test_returns_revision_saved_by_server(self, mock_requests):
        mock_requests.put.return_value = self._mock_response(
            json_data={"updatedAt": "2026-02-25T11:05:00.123Z"},
        )
        assert self._update({}) == "2026-02-25T11:05:00.123Z"

    @patch("state_api_client.requests")
    def test_conflict_returns_none_without_raising(self, mock_requests):
        resp = self._mock_response(status_code=409)
        resp.raise_for_status.side_effect = OSError("HTTP error: 409")
        mock_requests.put.return_value = resp

        assert self._update({}) is None
        resp.close.assert_called_once()

    @patch("state_api_client.requests")
    def test_other_http_errors_still_raise(self, mock_requests):
        resp = self._mock_response(status_code=500)
        resp.raise_for_status.side_effect = OSError("HTTP error: 500")
        mock_requests.put.return_value = resp

        with pytest.raises(OSError):
            self._update({})
