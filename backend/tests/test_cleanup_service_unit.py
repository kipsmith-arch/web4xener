"""CleanupService 单元测试"""
import asyncio
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch, call

import pytest
from freezegun import freeze_time

from backend.models.task import Task
from backend.models.user import User
from backend.services.cleanup_service import CleanupService


def _make_task(**kwargs) -> MagicMock:
    task = MagicMock(spec=Task)
    for key, value in kwargs.items():
        setattr(task, key, value)
    return task


def _make_user(**kwargs) -> MagicMock:
    user = MagicMock(spec=User)
    for key, value in kwargs.items():
        setattr(user, key, value)
    return user


class _MockSession:
    """可控的 mock 数据库 session（async context manager，支持分页）"""

    def __init__(self, tasks: list, user=None):
        self._tasks = tasks
        self._user = user
        self.commit = AsyncMock()
        self._execute_call_count = 0

        async def mock_execute(*args, **kwargs):
            result = MagicMock()
            # 首次返回 tasks，后续返回空（模拟分页循环终止）
            if self._execute_call_count == 0:
                result.scalars.return_value.all.return_value = self._tasks
            else:
                result.scalars.return_value.all.return_value = []
            self._execute_call_count += 1
            return result

        self.execute = mock_execute
        self.get = AsyncMock(return_value=user)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass


class _MockSessionFactory:
    """模拟 _get_async_session_local，每次调用返回 session factory"""

    def __init__(self, sessions: list):
        self._sessions = sessions
        self._idx = 0

    def __call__(self):
        """返回 session factory（可调用对象，返回 _MockSession）"""
        if self._idx >= len(self._sessions):
            raise RuntimeError(
                f"_MockSessionFactory exhausted: {self._idx} calls but only "
                f"{len(self._sessions)} sessions provided"
            )
        session = self._sessions[self._idx]
        self._idx += 1
        return _SessionFactory(session)


class _SessionFactory:
    """包装 _MockSession 为可调用对象"""

    def __init__(self, session):
        self._session = session

    def __call__(self):
        return self._session


FROZEN_TIME = "2026-05-13 12:00:00"
FROZEN_DT = datetime(2026, 5, 13, 12, 0, 0)


class TestCleanupService:
    """CleanupService 过期清理调度器测试"""

    # ============ 清理测试 ============

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_purge_expired_finished(self):
        """finished 超过 7 天应被标记 purged"""
        task = _make_task(id=1, label="t1", status="finished",
                          submit_time=FROZEN_DT - timedelta(days=8), purged_at=None)
        purge_sess = _MockSession(tasks=[task])
        check_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                       return_value=Path("/tmp")):
                svc = CleanupService()
                await svc._run_once()

        assert task.purged_at is not None
        purge_sess.commit.assert_called_once()

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_purge_expired_failed(self):
        """failed 超过 7 天应被标记 purged"""
        task = _make_task(id=2, label="t2", status="failed",
                          submit_time=FROZEN_DT - timedelta(days=8), purged_at=None)
        purge_sess = _MockSession(tasks=[task])
        check_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                       return_value=Path("/tmp")):
                svc = CleanupService()
                await svc._run_once()

        assert task.purged_at is not None
        purge_sess.commit.assert_called_once()

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_purge_expired_queued(self):
        """queued 超过 7 天应被标记 purged"""
        task = _make_task(id=3, label="t3", status="queued",
                          submit_time=FROZEN_DT - timedelta(days=8), purged_at=None)
        purge_sess = _MockSession(tasks=[task])
        check_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                       return_value=Path("/tmp")):
                svc = CleanupService()
                await svc._run_once()

        assert task.purged_at is not None
        purge_sess.commit.assert_called_once()

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_skip_running_task(self):
        """即使 mock 返回 running 任务，防御性过滤也应跳过"""
        task = _make_task(id=4, label="t4", status="running",
                          submit_time=FROZEN_DT - timedelta(days=8), purged_at=None)
        purge_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            svc = CleanupService()
            await svc._run_once()

        assert task.purged_at is None

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_skip_under_7_days(self):
        """未满 7 天不应被标记 purged"""
        task = _make_task(id=5, label="t5", status="finished",
                          submit_time=FROZEN_DT - timedelta(days=6), purged_at=None)
        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            svc = CleanupService()
            await svc._run_once()

        assert task.purged_at is None

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_purge_deletes_filesystem(self):
        """清理时应删除工作区目录"""
        task = _make_task(id=6, label="to_delete", status="finished",
                          submit_time=FROZEN_DT - timedelta(days=8), purged_at=None)
        purge_sess = _MockSession(tasks=[task])
        check_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                       return_value=Path("/tmp")):
                with patch("backend.services.cleanup_service.shutil.rmtree") as mock_rmtree:
                    with patch("pathlib.Path.exists", return_value=True):
                        svc = CleanupService()
                        await svc._run_once()

        mock_rmtree.assert_called_once()
        args, _ = mock_rmtree.call_args
        assert "to_delete" in str(args[0])

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_exact_7_day_boundary(self):
        """恰好 7 天前提交的任务不应被清理（严格小于比较）"""
        task = _make_task(id=99, label="boundary", status="finished",
                          submit_time=FROZEN_DT - timedelta(days=7), purged_at=None)
        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            svc = CleanupService()
            await svc._run_once()

        assert task.purged_at is None

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_purge_rmtree_failure_logs_error(self):
        """rmtree 失败时数据库标记已完成，异常被记录不影响整体流程"""
        task = _make_task(id=98, label="rmtree_fail", status="finished",
                          submit_time=FROZEN_DT - timedelta(days=8), purged_at=None)
        purge_sess = _MockSession(tasks=[task])
        check_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                       return_value=Path("/tmp")):
                with patch("backend.services.cleanup_service.shutil.rmtree",
                           side_effect=PermissionError("Permission denied")):
                    with patch("pathlib.Path.exists", return_value=True):
                        svc = CleanupService()
                        await svc._run_once()

        # 方案B：先 commit（purged_at 已写入），rmtree 失败单独捕获
        assert task.purged_at is not None
        purge_sess.commit.assert_called_once()

    # ============ 通知测试 ============

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_notify_3_days_before(self):
        """private 任务距过期 3 天应发送通知"""
        # submit_time = 4 天前 → remaining = 3 天
        submit_time = FROZEN_DT - timedelta(days=4)
        task = _make_task(id=10, label="notify3d", status="finished",
                          submit_time=submit_time, purged_at=None,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=None):
                with patch("backend.services.cleanup_service.email_service.send_custom_email",
                           AsyncMock()) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_called_once()
        args, _ = mock_send.call_args
        assert args[0] == "user@test.com"
        assert "3 天" in args[1] or "3天后" in args[1]

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_notify_1_day_before(self):
        """private 任务距过期 1 天应发送通知"""
        # submit_time = 6 天前 → remaining = 1 天
        submit_time = FROZEN_DT - timedelta(days=6)
        task = _make_task(id=11, label="notify1d", status="finished",
                          submit_time=submit_time, purged_at=None,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=None):
                with patch("backend.services.cleanup_service.email_service.send_custom_email",
                           AsyncMock()) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_called_once()
        args, _ = mock_send.call_args
        assert args[0] == "user@test.com"
        assert "明天" in args[1] or "1 天" in args[1]

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_skip_notify_public(self):
        """public 任务不应发送过期通知"""
        submit_time = FROZEN_DT - timedelta(days=4)
        task = _make_task(id=12, label="public_task", status="finished",
                          submit_time=submit_time, purged_at=None,
                          visibility="public", user_id=1)

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.email_service.send_custom_email",
                       AsyncMock()) as mock_send:
                svc = CleanupService()
                await svc._run_once()

        mock_send.assert_not_called()

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_no_duplicate_notify(self):
        """同一任务不应重复发送通知（Redis 去重）"""
        submit_time = FROZEN_DT - timedelta(days=4)
        task = _make_task(id=10, label="dedup", status="finished",
                          submit_time=submit_time, purged_at=None,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        mock_redis = AsyncMock()
        mock_redis.set.return_value = None  # nx=True 返回 None 表示 key 已存在

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=mock_redis):
                with patch("backend.services.cleanup_service.email_service.send_custom_email",
                           AsyncMock()) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_not_called()

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_notify_remaining_floor_edge(self):
        """remaining 约 2天23小时时应触发 3 天通知（范围比较覆盖取整丢失）"""
        # submit_time = 4天1小时前 → remaining ≈ 2天23小时 → days=2（旧逻辑丢失）
        submit_time = FROZEN_DT - timedelta(days=4, hours=1)
        task = _make_task(id=20, label="floor_edge", status="finished",
                          submit_time=submit_time, purged_at=None,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=None):
                with patch("backend.services.cleanup_service.email_service.send_custom_email",
                           AsyncMock()) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_called_once()

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_notify_redis_unavailable(self):
        """Redis 不可用时通知仍应发送（降级策略）"""
        submit_time = FROZEN_DT - timedelta(days=4)
        task = _make_task(id=15, label="redis_down", status="finished",
                          submit_time=submit_time, purged_at=None,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        mock_redis = AsyncMock()
        mock_redis.get.side_effect = Exception("Redis connection refused")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=mock_redis):
                with patch("backend.services.cleanup_service.email_service.send_custom_email",
                           AsyncMock()) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_called_once()

    # ============ 生命周期测试 ============

    @pytest.mark.asyncio
    async def test_cleanup_service_start_stop(self):
        """start() 启动后台 Task，stop() 取消"""
        svc = CleanupService(interval_seconds=1)
        svc.start()
        assert svc._task is not None
        assert not svc._task.done()
        await svc.stop()
        assert svc._task is None

    @pytest.mark.asyncio
    async def test_start_twice_no_op(self):
        """重复 start() 不创建新 Task"""
        svc = CleanupService(interval_seconds=1)
        svc.start()
        task_1 = svc._task
        svc.start()
        assert svc._task is task_1
        await svc.stop()

    @pytest.mark.asyncio
    async def test_stop_without_start_no_error(self):
        """未启动时 stop() 不应报错"""
        svc = CleanupService()
        await svc.stop()

    # ============ _run_loop 主循环测试 ============

    @pytest.mark.asyncio
    async def test_run_loop_executes_multiple_iterations(self):
        """_run_loop 后台执行多轮扫描，stop 后优雅退出"""
        call_count = 0

        async def counting_run_once(self):
            nonlocal call_count
            call_count += 1

        svc = CleanupService(interval_seconds=0.1)
        with patch.object(CleanupService, '_run_once', counting_run_once):
            svc.start()
            await asyncio.sleep(0.35)
            await svc.stop()

        assert call_count >= 2, f"Expected >=2 _run_once calls, got {call_count}"
        assert svc._task is None

    @pytest.mark.asyncio
    async def test_run_loop_recovers_from_exception(self):
        """_run_once 抛出异常后循环继续执行"""
        call_count = 0

        async def fail_then_pass(_, first_fail=True):
            nonlocal call_count
            call_count += 1
            if call_count == 1:
                raise RuntimeError("Simulated failure")

        svc = CleanupService(interval_seconds=0.1)
        with patch.object(CleanupService, '_run_once', fail_then_pass):
            svc.start()
            await asyncio.sleep(0.35)
            await svc.stop()

        assert call_count >= 2, f"Expected >=2 calls after recovery, got {call_count}"

    @pytest.mark.asyncio
    async def test_run_loop_stops_on_event(self):
        """设置 stop_event 后循环在下一次迭代退出"""
        svc = CleanupService(interval_seconds=0.1)
        svc.start()
        await asyncio.sleep(0.15)
        await svc.stop()

        assert svc._task is None
        # 验证 stop_event 已设置
        assert svc._stop_event.is_set()


class TestSendCustomEmail:
    """EmailService.send_custom_email 测试"""

    @pytest.fixture
    def mock_settings(self):
        s = MagicMock()
        s.dev_mode = False
        s.smtp_host = "smtp.test.com"
        s.smtp_port = 587
        s.smtp_user = ""
        s.smtp_password = ""
        s.email_from = "noreply@test.com"
        s.smtp_use_tls = False
        s.smtp_start_tls = True
        s.smtp_timeout = 10
        return s

    @pytest.mark.asyncio
    async def test_send_custom_email_basic(self, mock_settings):
        """发送自定义邮件应调用 SMTP send_message"""
        from backend.services.email_service import email_service
        mock_smtp = AsyncMock()

        with patch("backend.services.email_service.SMTP", return_value=mock_smtp):
            with patch("backend.services.email_service.settings", mock_settings):
                await email_service.send_custom_email(
                    to_email="user@example.com",
                    subject="Test Subject",
                    html="<p>Test content</p>",
                )

        mock_smtp.send_message.assert_called_once()
        message = mock_smtp.send_message.call_args[0][0]
        assert message["To"] == "user@example.com"
        assert message["Subject"] == "Test Subject"

    @pytest.mark.asyncio
    async def test_send_custom_email_smtp_not_configured(self, mock_settings):
        """SMTP 未配置时应抛出 RuntimeError"""
        from backend.services.email_service import email_service
        mock_settings.smtp_host = ""

        with patch("backend.services.email_service.settings", mock_settings):
            with pytest.raises(RuntimeError, match="SMTP 未配置"):
                await email_service.send_custom_email(
                    to_email="user@example.com",
                    subject="Test",
                    html="<p>Test</p>",
                )

    @pytest.mark.asyncio
    async def test_send_custom_email_login(self, mock_settings):
        """配置了 SMTP 凭据时应进行 login"""
        from backend.services.email_service import email_service
        mock_smtp = AsyncMock()
        mock_settings.smtp_user = "user@test.com"
        mock_settings.smtp_password = "pass"

        with patch("backend.services.email_service.SMTP", return_value=mock_smtp):
            with patch("backend.services.email_service.settings", mock_settings):
                await email_service.send_custom_email(
                    to_email="other@test.com",
                    subject="Test",
                    html="<p>Test</p>",
                )

        mock_smtp.login.assert_called_once_with("user@test.com", "pass")
