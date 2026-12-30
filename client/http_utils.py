"""Shared HTTP/JSON helpers used by all API clients."""

import ujson as json


def json_dumps(value):
    try:
        return json.dumps(value, separators=(",", ":"))
    except TypeError:
        # MicroPython's ujson.dumps does not accept separators.
        return json.dumps(value)


def quote_plus(value):
    text = str(value)
    encoded = text.encode("utf-8")
    out = []
    for b in encoded:
        if (
            48 <= b <= 57
            or 65 <= b <= 90
            or 97 <= b <= 122
            or b in (45, 46, 95, 126)
        ):
            out.append(chr(b))
        elif b == 32:
            out.append("+")
        else:
            out.append("%%%02X" % b)
    return "".join(out)


def raise_for_status(response):
    """Raise for HTTP error status.

    urequests responses may not implement raise_for_status(), so fall back
    to checking status_code directly.
    """
    if hasattr(response, "raise_for_status"):
        response.raise_for_status()
        return

    status = getattr(response, "status_code", None)
    if status is not None and status >= 400:
        raise OSError(f"HTTP error: {status}")


def close_response(response):
    """Close the response if it supports close (urequests may not)."""
    close = getattr(response, "close", None)
    if close is not None:
        close()
