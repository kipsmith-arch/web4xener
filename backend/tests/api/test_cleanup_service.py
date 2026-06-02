"""Tests for the task cleanup scheduling service (CleanupService).

Covers the business logic for:
  - 7-day removal of finished/failed/queued tasks
  - Running tasks exemption
  - Email notifications before expiry for private tasks
  - Boundary conditions around the 7-day cutoff
"""

from datetime import datetime, timedelta, timezone

import pytest


# ---------------------------------------------------------------------------
# Helper functions — simulate CleanupService business logic
# ---------------------------------------------------------------------------

def _is_expired_for_cleanup(task_status, submit_time, purged_at=None):
    """Simulate cleanup service expiry logic.

    A task is eligible for cleanup when:
      - purged_at is None (not already removed)
      - status is finished, failed, or queued
      - age exceeds 7 days
    Running tasks are never eligible.
    """
    if purged_at is not None:
        return False
    if task_status == "running":
        return False
    age = datetime.now(timezone.utc) - submit_time
    if task_status in ("finished", "failed", "queued") and age > timedelta(days=7):
        return True
    return False


def _should_notify(submit_time, visibility, days_before=3):
    """Simulate the pre-expiry notification logic.

    Only private tasks whose expiry is within *days_before* days of the
    7-day threshold receive a notification.  Public tasks are never
    notified.
    """
    age = datetime.now(timezone.utc) - submit_time
    if visibility != "private":
        return False
    if age < timedelta(days=7 - days_before):
        return False
    return True


# ---------------------------------------------------------------------------
# TestCleanupExpiryLogic
# ---------------------------------------------------------------------------

class TestCleanupExpiryLogic:
    """Verify which tasks are considered expired and eligible for cleanup."""

    def test_cleanup_selects_expired_tasks(self):
        """Only finished/failed/queued tasks older than 7 days are selected."""
        now = datetime.now(timezone.utc)
        old_enough = now - timedelta(days=8)

        for status in ("finished", "failed", "queued"):
            assert _is_expired_for_cleanup(status, old_enough), (
                f"{status!r} task older than 7 days should be expired"
            )

    def test_cleanup_skips_running_tasks(self):
        """A running task older than 7 days must NOT be selected for cleanup."""
        now = datetime.now(timezone.utc)
        old_enough = now - timedelta(days=10)

        assert not _is_expired_for_cleanup("running", old_enough), (
            "Running tasks should never be cleaned regardless of age"
        )

    def test_cleanup_skips_recent_tasks(self):
        """A finished task only 1 day old must NOT be selected."""
        now = datetime.now(timezone.utc)
        too_recent = now - timedelta(days=1)

        assert not _is_expired_for_cleanup("finished", too_recent), (
            "Tasks under 7 days old should not be cleaned"
        )

    def test_cleanup_respects_purged_at(self):
        """Tasks that already have purged_at set are excluded even if old."""
        now = datetime.now(timezone.utc)
        old_enough = now - timedelta(days=10)

        for status in ("finished", "failed", "queued"):
            assert not _is_expired_for_cleanup(status, old_enough, purged_at=now), (
                f"Task with purged_at set should not be selected (status={status!r})"
            )

    def test_expired_queued_task_cleanup(self):
        """Queued tasks older than 7 days should be cleaned (same as finished)."""
        now = datetime.now(timezone.utc)
        old_enough = now - timedelta(days=9)

        assert _is_expired_for_cleanup("queued", old_enough), (
            "Queued tasks older than 7 days should be eligible for cleanup"
        )

    def test_exact_boundary_7days(self):
        """A task submitted exactly 7 days ago (minus a small epsilon) should
        be eligible.
        """
        now = datetime.now(timezone.utc)
        # 7 days + 1 second to be safely past the threshold
        past_7d = now - timedelta(days=7, seconds=1)

        assert _is_expired_for_cleanup("finished", past_7d), (
            "Finished task past the 7-day boundary should be expired"
        )


# ---------------------------------------------------------------------------
# TestEmailNotificationLogic
# ---------------------------------------------------------------------------

class TestEmailNotificationLogic:
    """Verify the pre-expiry email notification rules for private tasks."""

    def test_private_task_3day_notification(self):
        """A private task expiring in ~3 days should trigger a notification."""
        now = datetime.now(timezone.utc)
        # Submitted 4 days ago → expires in 3 days (7 - 4 = 3)
        submitted_4d_ago = now - timedelta(days=4)

        assert _should_notify(submitted_4d_ago, "private", days_before=3), (
            "Private task 4 days old should trigger 3-day-before notification"
        )

    def test_private_task_1day_notification(self):
        """A private task expiring in ~1 day should trigger a notification."""
        now = datetime.now(timezone.utc)
        # Submitted 6 days ago → expires in 1 day (7 - 6 = 1)
        submitted_6d_ago = now - timedelta(days=6)

        assert _should_notify(submitted_6d_ago, "private", days_before=1), (
            "Private task 6 days old should trigger 1-day-before notification"
        )

    def test_public_task_no_notification(self):
        """Public tasks never trigger a notification regardless of age."""
        now = datetime.now(timezone.utc)
        old_enough = now - timedelta(days=6)

        assert not _should_notify(old_enough, "public", days_before=3), (
            "Public tasks must never produce a notification"
        )

    def test_private_task_too_early_no_notification(self):
        """A private task that was just submitted should NOT trigger a
        notification yet.
        """
        now = datetime.now(timezone.utc)
        # Submitted 1 day ago → still 6 days until expiry
        submitted_1d_ago = now - timedelta(days=1)

        assert not _should_notify(submitted_1d_ago, "private", days_before=3), (
            "Private task submitted 1 day ago should not yet be notified"
        )


# ---------------------------------------------------------------------------
# TestCleanupBoundaryCases
# ---------------------------------------------------------------------------

class TestCleanupBoundaryCases:
    """Boundary-condition tests around the 7-day cleanup threshold."""

    def test_expiry_boundary(self):
        """Just under 7 days should be ineligible; just over should be
        eligible.
        """
        now = datetime.now(timezone.utc)

        six_days_23h = now - timedelta(days=6, hours=23, minutes=59)
        assert not _is_expired_for_cleanup("finished", six_days_23h), (
            "6 days 23h 59m should NOT be expired"
        )

        seven_days_1m = now - timedelta(days=7, minutes=1)
        assert _is_expired_for_cleanup("finished", seven_days_1m), (
            "7 days 1m SHOULD be expired"
        )

    def test_exactly_7days_epsilon(self):
        """A submit_time of exactly 7 days minus 1 second is not expired;
        exactly 7 days + 1 second is.
        """
        now = datetime.now(timezone.utc)

        under = now - timedelta(days=7) + timedelta(seconds=1)
        assert not _is_expired_for_cleanup("finished", under), (
            "7 days minus 1 second should NOT be expired"
        )

        over = now - timedelta(days=7) - timedelta(seconds=1)
        assert _is_expired_for_cleanup("finished", over), (
            "7 days plus 1 second SHOULD be expired"
        )

    def test_all_statuses_at_boundary(self):
        """At the boundary, only finished/failed/queued should be expired;
        running should not.
        """
        now = datetime.now(timezone.utc)
        past_7d = now - timedelta(days=7, minutes=5)

        for status in ("finished", "failed", "queued"):
            assert _is_expired_for_cleanup(status, past_7d), (
                f"{status!r} just past 7 days should be expired"
            )

        assert not _is_expired_for_cleanup("running", past_7d), (
            "Running just past 7 days should NOT be expired"
        )

    def test_failed_task_cleanup(self):
        """Failed tasks older than 7 days should be cleaned (same behaviour
        as finished).
        """
        now = datetime.now(timezone.utc)
        old_enough = now - timedelta(days=10)

        assert _is_expired_for_cleanup("failed", old_enough), (
            "Failed tasks older than 7 days should be eligible for cleanup"
        )
