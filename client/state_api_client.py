import ujson as json
import urequests as requests

from config import (
    build_current_settings_dict,
    build_current_settings_dict_mode_only,
    parse_state_data,
    _require_str,
)
from http_utils import json_dumps, raise_for_status, close_response
from time_utils import parse_http_date

HTTP_CONFLICT = 409


class StateResult:
    """Result of fetching config from the server's state API."""

    def __init__(self, config, updated_at, process_time, raw_data, revision):
        self.config = config          # Config object
        self.updated_at = updated_at  # Unix epoch seconds from updatedAt field
        self.process_time = process_time  # Unix epoch seconds from Date header
        self.raw_data = raw_data      # Original raw dict for write-back
        self.revision = revision      # Raw updatedAt string, compared as-is


def _decode_text(payload):
    if isinstance(payload, bytes):
        return payload.decode("utf-8")
    return str(payload)


def _decode_response_payload(response):
    json_func = getattr(response, "json", None)
    if json_func is not None:
        try:
            return json_func()
        except Exception:
            pass

    raw_text = getattr(response, "text", None)
    if raw_text is None:
        raw_text = getattr(response, "content", b"")
    return json.loads(_decode_text(raw_text))


def _get_date_header(response):
    """Extract Date header from HTTP response and parse to epoch seconds."""
    headers = getattr(response, "headers", None)
    if headers is None:
        return 0
    date_str = headers.get("Date") or headers.get("date")
    if not date_str:
        return 0
    try:
        return parse_http_date(date_str)
    except Exception:
        return 0


class StateApiClient:
    """Client for the server's /api/state endpoint.

    Provides methods to fetch and update the air conditioner's current
    settings via the server's Bearer-token-authenticated HTTP API.

    Args:
        url: Full /api/state endpoint URL.
        access_secret: Bearer token sent as the Authorization header.
        timeout: HTTP timeout in seconds.
    """

    def __init__(self, url, access_secret, timeout=10):
        self.url = _require_str(url, "url")
        self.access_secret = _require_str(access_secret, "access_secret")
        self.timeout = timeout

    def fetch_config(self):
        """Fetch current settings from the server.

        Returns:
            StateResult with config, updated_at, process_time, and raw_data.
        """
        response = requests.get(
            self.url,
            headers={"Authorization": "Bearer " + self.access_secret},
            timeout=self.timeout,
        )
        try:
            raise_for_status(response)
            process_time = _get_date_header(response)
            raw = _decode_response_payload(response)
        finally:
            close_response(response)

        config, updated_at = parse_state_data(raw)
        return StateResult(
            config=config,
            updated_at=updated_at,
            process_time=process_time,
            raw_data=raw,
            revision=raw.get("updatedAt"),
        )

    def update_current_settings(
        self, raw_data, current_state, mode_only=False,
    ):
        """Write aircon settings back to the server.

        The server only saves if its settings are still the ones in raw_data,
        so a change made since fetch_config() is never overwritten.

        Uses byte-length for Content-Length to handle multi-byte characters.

        Args:
            raw_data: Original raw state API response dict (from
                      fetch_config), used for its updatedAt and to
                      preserve fields when mode_only=True.
            current_state: Aircon state dict with mode, base_temp,
                           room_names, room_adjust.
            mode_only: If True, only update mode and preserve existing
                       baseTemperature and roomOffsets from raw_data.

        Returns:
            The new server updatedAt string, or None if the server settings
            changed since raw_data was fetched and nothing was saved.
        """
        if mode_only:
            body = build_current_settings_dict_mode_only(
                mode=current_state["mode"],
                raw_data=raw_data,
            )
        else:
            body = build_current_settings_dict(
                mode=current_state["mode"],
                base_temp=current_state["base_temp"],
                room_names=current_state["room_names"],
                room_adjust=current_state["room_adjust"],
            )

        expected_updated_at = raw_data.get("updatedAt")
        if expected_updated_at:
            body["expectedUpdatedAt"] = expected_updated_at

        body_str = json_dumps(body)
        body_bytes = body_str.encode("utf-8")

        response = requests.put(
            self.url,
            headers={
                "Authorization": "Bearer " + self.access_secret,
                "Content-Type": "application/json",
                "Content-Length": str(len(body_bytes)),
            },
            data=body_bytes,
            timeout=self.timeout,
        )
        try:
            if response.status_code == HTTP_CONFLICT:
                return None
            raise_for_status(response)
            return _decode_response_payload(response).get("updatedAt")
        finally:
            close_response(response)
