"""Sync loop logic: aircon <-> server state API synchronisation."""


MODE_POWER_OFF = "-"


def is_power_off(mode):
    """Return True if *mode* represents power-off."""
    return mode == MODE_POWER_OFF


def _feed_watchdog(feed_wdt):
    if feed_wdt is not None:
        feed_wdt()


def _build_name_index(room_names):
    """Map non-empty room names to their index in the aircon arrays."""
    return {name: idx for idx, name in enumerate(room_names) if name}


_MODE_SETTERS = {
    "heat": "set_heat",
    "cool": "set_cool",
    "auto-save": "set_auto_save",
}


def _set_mode(client, target_mode, feed_wdt=None):
    """Call the client method for *target_mode*.  Returns True if set."""
    setter_name = _MODE_SETTERS.get(target_mode)
    if setter_name is None:
        return False
    _feed_watchdog(feed_wdt)
    getattr(client, setter_name)()
    return True


# ---------------------------------------------------------------------------
# Settings comparison
# ---------------------------------------------------------------------------

def settings_differ(current, config):
    """Check if aircon current state differs from server config.

    When the aircon is powered off, only mode is compared;
    base_temp and room offsets are ignored.
    Fields where the aircon returns None are skipped.
    """
    if current["mode"] is not None and current["mode"] != config.mode:
        return True

    if is_power_off(current["mode"]):
        return False

    if current["base_temp"] is not None and current["base_temp"] != config.base_temp:
        return True

    room_adjust = current["room_adjust"]
    name_index = _build_name_index(current["room_names"])

    for room_name, desired in config.rooms.items():
        idx = name_index.get(room_name)
        if idx is None or idx >= len(room_adjust):
            continue
        if room_adjust[idx] != desired:
            return True

    return False


# ---------------------------------------------------------------------------
# Room offset helpers
# ---------------------------------------------------------------------------

def find_changed_rooms(room_names, room_adjust, desired_rooms):
    """Return list of room names whose adjust value differs from desired."""
    name_index = _build_name_index(room_names)
    changed = []

    for room_name, desired_value in desired_rooms.items():
        idx = name_index.get(room_name)
        if idx is None or idx >= len(room_adjust):
            changed.append(room_name)
            continue
        if room_adjust[idx] != desired_value:
            changed.append(room_name)

    return changed


def build_adjust_from_current(current, updates):
    """Build a full adjust array by merging *updates* into *current* state."""
    name_index = _build_name_index(current["room_names"])
    adjusted = list(current["room_adjust"])

    for room_name, value in updates.items():
        idx = name_index.get(room_name)
        if idx is None:
            raise ValueError(f"room name not found: {room_name}")
        if idx >= len(adjusted):
            raise ValueError(f"room index out of range for: {room_name}")
        adjusted[idx] = value

    return adjusted


def _room_adjust_request_kwargs(current_mode, target_mode, current):
    """Build keyword args for room adjust requests."""
    kwargs = {"mode": target_mode}
    if (
        current_mode == "auto-save"
        and target_mode == "auto-save"
        and current.get("cool_flg") in (0, 1)
    ):
        kwargs["current_cool_flg"] = current["cool_flg"]
    return kwargs


# ---------------------------------------------------------------------------
# Apply server config -> Aircon
# ---------------------------------------------------------------------------

def _apply_power_off(power_client, current_mode, feed_wdt=None):
    """Turn off aircon power.  Skips if already off or mode unknown."""
    if current_mode is None:
        print("power off skipped: current mode unknown")
        return
    if is_power_off(current_mode):
        print("power already off")
        return
    _feed_watchdog(feed_wdt)
    power_client.power_off()
    print("power off executed")


def _apply_power_on_and_settings(client, power_client, current, config, feed_wdt=None):
    """Turn on aircon power then unconditionally apply all server settings."""
    _feed_watchdog(feed_wdt)
    power_client.power_on()
    print("power on executed")

    target_mode = config.mode
    if _set_mode(client, target_mode, feed_wdt=feed_wdt):
        print(f"mode set -> {target_mode}")

    _feed_watchdog(feed_wdt)
    client.set_base_temp(config.base_temp)
    print(f"base temp set -> {config.base_temp}")

    if config.rooms:
        new_adjust = build_adjust_from_current(current, config.rooms)
        _feed_watchdog(feed_wdt)
        client.set_room_adjust(
            new_adjust,
            **_room_adjust_request_kwargs(current["mode"], target_mode, current),
        )
        print("room offsets set")


def _apply_mode_and_temps(client, current, config, feed_wdt=None):
    """Apply mode / base-temp / room-offset changes (both sides powered on)."""
    current_mode = current["mode"]
    current_base_temp = current["base_temp"]
    target_mode = config.mode

    # Mode -----------------------------------------------------------------
    if current_mode is None:
        print("mode unchanged (current mode unknown, skipped)")
    elif current_mode != target_mode:
        if _set_mode(client, target_mode, feed_wdt=feed_wdt):
            print(f"mode changed -> {target_mode}")
    else:
        print("mode unchanged")

    # Base temperature -----------------------------------------------------
    if current_base_temp is None:
        print("base temp unchanged (current temp unknown, skipped)")
    elif current_base_temp != config.base_temp:
        _feed_watchdog(feed_wdt)
        client.set_base_temp(config.base_temp)
        print(f"base temp changed -> {config.base_temp}")
    else:
        print("base temp unchanged")

    # Room offsets ---------------------------------------------------------
    if config.rooms:
        changed_rooms = find_changed_rooms(
            current["room_names"],
            current["room_adjust"],
            config.rooms,
        )
        if changed_rooms:
            print("changed rooms: " + ", ".join(changed_rooms))
            new_adjust = build_adjust_from_current(current, config.rooms)
            _feed_watchdog(feed_wdt)
            client.set_room_adjust(
                new_adjust,
                **_room_adjust_request_kwargs(current_mode, target_mode, current),
            )
            print("room offsets changed")
        else:
            print("room offsets unchanged")


def apply_config_to_aircon(client, power_client, current, config, feed_wdt=None):
    """Apply server config to aircon (power, mode, base_temp, room offsets).

    * Power off  -> just turn off; skip base_temp / rooms.
    * Power on   -> turn on first, then set mode + base_temp + rooms.
    * Otherwise  -> normal mode / temp / room update.
    """
    current_mode = current["mode"]
    target_mode = config.mode

    if is_power_off(target_mode):
        _apply_power_off(power_client, current_mode, feed_wdt=feed_wdt)
        return

    if current_mode is not None and is_power_off(current_mode):
        _apply_power_on_and_settings(
            client, power_client, current, config, feed_wdt=feed_wdt
        )
        return

    _apply_mode_and_temps(client, current, config, feed_wdt=feed_wdt)


# ---------------------------------------------------------------------------
# Update Aircon -> server
# ---------------------------------------------------------------------------

def _update_server_from_aircon(state_result, current, state_client, feed_wdt=None):
    """Write current aircon state back to the server.

    When the aircon is powered off, only mode is written;
    base_temp and room offsets on the server are preserved.

    Returns the server revision the aircon is now in sync with, or None if
    the server settings changed in the meantime and nothing was written.
    """
    current_mode = current["mode"]

    if current_mode is None:
        print("server update skipped: aircon mode unknown")
        return state_result.revision

    if is_power_off(current_mode):
        _feed_watchdog(feed_wdt)
        revision = state_client.update_current_settings(
            raw_data=state_result.raw_data,
            current_state=current,
            mode_only=True,
        )
        if revision is not None:
            print("server updated with power-off mode (temps preserved)")
        return revision

    if current["base_temp"] is None:
        print("server update skipped: aircon base temp unknown")
        return state_result.revision

    _feed_watchdog(feed_wdt)
    revision = state_client.update_current_settings(
        raw_data=state_result.raw_data,
        current_state=current,
    )
    if revision is not None:
        print("server updated with aircon settings")
    return revision


# ---------------------------------------------------------------------------
# Single sync iteration
# ---------------------------------------------------------------------------

def run_once(state, client, power_client, state_client, log_client=None, feed_wdt=None):
    """Execute one sync iteration."""
    _feed_watchdog(feed_wdt)
    current = client.get_current_state()
    print(
        f"aircon state: mode={current['mode']}"
        f" base_temp={current['base_temp']}"
    )

    _feed_watchdog(feed_wdt)
    state_result = state_client.fetch_config()
    process_time = state_result.process_time
    config = state_result.config
    print(f"server config: mode={config.mode} base_temp={config.base_temp}")

    # Compare revisions instead of clocks: our own write-back also advances
    # updatedAt, so "newer than the last sync" does not mean "changed by
    # someone else". An epoch updatedAt means nothing was ever saved on the
    # server, and its defaults must not be pushed to the aircon.
    revision = state_result.revision
    server_changed = (
        state_result.updated_at > 0 and revision != state.last_revision
    )

    if settings_differ(current, config):
        if server_changed:
            print(
                f"settings differ: server changed "
                f"({state.last_revision} -> {revision})"
            )
            apply_config_to_aircon(
                client, power_client, current, config, feed_wdt=feed_wdt
            )
            sync_message = "sync completed: applied server settings to aircon"
        else:
            print(f"settings differ: aircon changed (server={revision})")
            revision = _update_server_from_aircon(
                state_result, current, state_client, feed_wdt=feed_wdt
            )
            if revision is None:
                # Keep the old revision so the next sync applies the
                # server's change to the aircon.
                print("server update rejected: server settings changed")
                revision = state.last_revision
                sync_message = "sync deferred: server settings changed"
            else:
                sync_message = "sync completed: updated server with aircon settings"
    else:
        print("settings unchanged")
        sync_message = "sync completed: no changes"

    state.update(revision)

    if log_client is not None:
        _feed_watchdog(feed_wdt)
        log_client.info(
            sync_message,
            aircon_mode=current["mode"],
            aircon_base_temp=current["base_temp"],
            server_mode=config.mode,
            server_base_temp=config.base_temp,
            process_time=process_time,
        )

    print(f"sync done (process_time={process_time})")
