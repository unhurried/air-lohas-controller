class LoopState:
    """In-memory state tracked across loop iterations."""

    def __init__(self):
        # updatedAt of the server settings as of the last completed sync.
        # None until the first sync after boot completes.
        self.last_revision = None

    def update(self, revision):
        """Update state after a loop iteration.

        Args:
            revision: Server updatedAt string the aircon is now in sync with.
        """
        self.last_revision = revision
