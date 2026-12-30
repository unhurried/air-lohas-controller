import urequests as requests

from http_utils import (
    json_dumps,
    quote_plus,
    raise_for_status,
    close_response,
)


class ClientLogClient:
    """Client for sending processing logs to the client-logs API.

    Log delivery is best-effort: send() catches and prints any error
    instead of raising, so a logging failure can never disrupt the
    sync loop.

    Args:
        url: client-logs API endpoint
             (e.g. https://YOUR_WORKER_URL/api/client-logs).
        key: API key sent as the `key` query parameter.
        timeout: HTTP timeout in seconds.
    """

    def __init__(self, url, key, timeout=10):
        self.url = url
        self.key = key
        self.timeout = timeout

    def send(self, level, message, **fields):
        """Send a single log entry.

        Args:
            level: Log level string (e.g. "info", "error").
            message: Log message string.
            **fields: Arbitrary extra properties included in the payload.
        """
        payload = {"level": level, "message": message}
        payload.update(fields)

        url = f"{self.url}?key={quote_plus(self.key)}"
        try:
            response = requests.post(
                url,
                headers={"Content-Type": "application/json"},
                data=json_dumps(payload),
                timeout=self.timeout,
            )
            try:
                raise_for_status(response)
            finally:
                close_response(response)
        except Exception as exc:
            print(f"client log send failed: {exc}")

    def info(self, message, **fields):
        self.send("info", message, **fields)

    def error(self, message, **fields):
        self.send("error", message, **fields)
