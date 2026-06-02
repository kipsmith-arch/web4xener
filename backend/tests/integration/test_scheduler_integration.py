"""Integration tests for CleanupService scheduler lifecycle (12.7-AC6).

Tests the start/stop mechanism. The run_once business logic
(expiry detection, file cleanup, notifications) is thoroughly covered
by unit tests in test_cleanup_service.py — this file validates that the
scheduler can be started and stopped cleanly against a real event loop.
"""

import pytest


class TestSchedulerLifecycle:
    """Verify CleanupService start/stop behavior (12.7-AC6)."""

    @pytest.mark.asyncio
    async def test_cleanup_service_start_stop(self, init_backend):
        """12.7-AC6: CleanupService can be started and stopped cleanly."""
        from backend.services.cleanup_service import CleanupService

        svc = CleanupService(interval_seconds=3600)
        assert svc._task is None

        svc.start()
        assert svc._task is not None
        assert not svc._task.done()

        await svc.stop()
        assert svc._task is None

    @pytest.mark.asyncio
    async def test_start_twice_is_noop(self, init_backend):
        """12.7-AC6: Calling start() twice does not create a second task."""
        from backend.services.cleanup_service import CleanupService

        svc = CleanupService(interval_seconds=3600)
        svc.start()
        t1 = svc._task
        svc.start()
        assert svc._task is t1
        await svc.stop()

    @pytest.mark.asyncio
    async def test_stop_without_start(self, init_backend):
        """12.7-AC6: Stopping an unstarted service does not error."""
        from backend.services.cleanup_service import CleanupService

        svc = CleanupService()
        await svc.stop()

    @pytest.mark.asyncio
    async def test_run_once_completes(self, init_backend):
        """12.7-AC6: _run_once executes without error against real DB."""
        from backend.services.cleanup_service import cleanup_service
        await cleanup_service._run_once()
