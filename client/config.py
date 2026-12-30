from time_utils import parse_iso_datetime


class Config:
    def __init__(self, mode, base_temp, rooms):
        self.mode = mode
        self.base_temp = base_temp
        self.rooms = rooms


def _require_str(value, field):
    if not isinstance(value, str) or not value:
        raise ValueError(f"{field} must be a non-empty string")
    return value


def _require_int(value, field):
    if not isinstance(value, int):
        raise ValueError(f"{field} must be an integer")
    return value


def _convert_offset_to_adjust(value, field):
    offset = _require_int(value, field)
    if -2 <= offset <= 2:
        return offset + 2
    if 0 <= offset <= 4 or offset == 255:
        return offset
    raise ValueError(f"{field} must be -2..2 (or 0..4/255)")


def _convert_adjust_to_offset(adjust):
    """Convert aircon adjust value (0-4 or 255) to server offset (-2..2 or 255)."""
    if adjust == 255:
        return 255
    if 0 <= adjust <= 4:
        return adjust - 2
    raise ValueError(f"adjust must be 0-4 or 255, got {adjust}")


def _parse_config(current):
    """Parse a state API response dict into a Config object."""
    if not isinstance(current, dict):
        raise ValueError("config must be a mapping")

    mode = _require_str(current.get("mode"), "mode")

    base_temp = _require_int(
        current.get("baseTemperature"),
        "baseTemperature",
    )

    raw_offsets = current.get("roomOffsets", {})
    if raw_offsets is None:
        raw_offsets = {}
    if not isinstance(raw_offsets, dict):
        raise ValueError("roomOffsets must be a mapping")

    rooms = {}
    for room_name, offset in raw_offsets.items():
        name = _require_str(room_name, "roomOffsets key")
        rooms[name] = _convert_offset_to_adjust(
            offset,
            f"roomOffsets[{name}]",
        )

    return Config(mode=mode, base_temp=base_temp, rooms=rooms)


def parse_state_data(raw):
    """Parse a /api/state JSON response into (Config, updated_at_epoch).

    Args:
        raw: Parsed JSON dict from the state API response body
             (flat {mode, baseTemperature, roomOffsets, updatedAt}).

    Returns:
        Tuple of (Config, updated_at) where updated_at is Unix epoch seconds.
    """
    config = _parse_config(raw)

    updated_at = 0
    if isinstance(raw, dict):
        updated_at_str = raw.get("updatedAt")
        if updated_at_str:
            try:
                updated_at = parse_iso_datetime(updated_at_str)
            except Exception:
                updated_at = 0

    return config, updated_at


def build_current_settings_dict(mode, base_temp, room_names, room_adjust):
    """Build a settings dict from aircon state for server write-back.

    Args:
        mode: Mode string (e.g. 'heat').
        base_temp: Base temperature integer.
        room_names: List of room name strings.
        room_adjust: List of adjust values (0-4 or 255).

    Returns:
        dict suitable as the PUT /api/state request body.
    """
    offsets = {}
    for i, name in enumerate(room_names):
        if not name:
            continue
        if i >= len(room_adjust):
            continue
        offsets[name] = _convert_adjust_to_offset(room_adjust[i])

    return {
        "mode": mode,
        "baseTemperature": base_temp,
        "roomOffsets": offsets,
    }


def build_current_settings_dict_mode_only(mode, raw_data):
    """Build a settings dict that only updates mode, preserving temps.

    Used when writing power-off state back to the server: mode is set to
    '-' while baseTemperature and roomOffsets are kept from the existing
    state API response.

    Args:
        mode: New mode string (typically '-').
        raw_data: Original raw /api/state response dict (from fetch_config).

    Returns:
        dict suitable as the PUT /api/state request body.
    """
    if not isinstance(raw_data, dict):
        raise ValueError("raw_data must be a mapping")

    return {
        "mode": mode,
        "baseTemperature": raw_data.get("baseTemperature"),
        "roomOffsets": raw_data.get("roomOffsets"),
    }
