"""Stand-in for the client of the air conditioning controller.

The communication with the controller is not included. Implement these
methods for your own device.
"""

DEFAULT_MANUAL_CTRL_ID = 0


def _skeleton_only(name):
    raise NotImplementedError(f"{name} is not included: implement it for your device")


class AcHttpClient:
    """Reads the state of the air conditioner and sends commands to it."""

    def __init__(
        self,
        base_url,
        room_id,
        room_info_id,
        timeout=10,
        manual_ctrl_id=DEFAULT_MANUAL_CTRL_ID,
    ):
        self.base_url = base_url.rstrip("/")
        self.room_id = room_id
        self.room_info_id = room_info_id
        self.timeout = timeout
        self.manual_ctrl_id = manual_ctrl_id

    def set_base_temp(self, temp):
        """Set the base temperature of the whole house."""
        _skeleton_only("set_base_temp")

    def set_heat(self):
        """Switch to heating."""
        _skeleton_only("set_heat")

    def set_cool(self):
        """Switch to cooling."""
        _skeleton_only("set_cool")

    def set_auto_save(self):
        """Switch to the automatic energy saving mode."""
        _skeleton_only("set_auto_save")

    def set_room_adjust(self, adjust, mode=None, current_cool_flg=None):
        """Set the offsets of all rooms.

        adjust: one value per room, in the order of room_names: 0-4 for
        -2 to +2, or 255 for none.
        """
        _skeleton_only("set_room_adjust")

    def get_current_state(self):
        """Return the state of the air conditioner as a dict.

        mode: "-" (off), "auto-save", "heat", "cool" or None if unknown
        base_temp: int or None
        room_names: list of str
        room_adjust: list of int, as in set_room_adjust
        cool_flg: 0 (heating), 1 (cooling) or None
        """
        _skeleton_only("get_current_state")
