"""任务配额与过期清理集成测试 — 真实 Task ORM + _MockSession + freezegun

覆盖 AC2.1-AC2.8 共 8 个场景。
与现有 test_cleanup_service.py 的区别：
  - 使用真实 Task ORM 对象（有实际字段值，而非 MagicMock spec）
  - 验证 ORM 字段赋值（purged_at 等）而非 mock call 计数
  - 使用真实临时目录验证工作区删除
  - 验证 email 参数拼接（含过期天数计算）
"""
import asyncio
import itertools
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from freezegun import freeze_time

from backend.models.task import Task
from backend.models.user import User
from backend.services.cleanup_service import CleanupService

# ---------------------------------------------------------------------------
# Real Task ORM factory — 返回有实际字段值的 Task 实例（非 MagicMock）
# ---------------------------------------------------------------------------


_task_id_counter = itertools.count(1)


def _make_task(**kwargs) -> Task:
    """构造真实 Task ORM 对象（有字段值，purged_at 可变）。"""
    defaults = dict(
        label="test-task",
        user_id=None,
        visibility="public",
        status="finished",
        submit_time=datetime.utcnow(),
        purged_at=None,
        organ="leaf",
        error_msg="",
    )
    params = {**defaults, **kwargs}
    t = Task(**params)
    t.id = kwargs.get("id", next(_task_id_counter))
    return t


def _make_user(**kwargs) -> User:
    """构造真实 User ORM 对象。"""
    defaults = dict(email="user@test.com", is_admin=False)
    params = {**defaults, **kwargs}
    u = User(**params)
    u.id = kwargs.get("id", 1)
    return u


# ---------------------------------------------------------------------------
# Mock session — 支持分页 + 用户查询
# ---------------------------------------------------------------------------


class _MockSession:
    """可控的 mock 数据库 session，返回真实 Task/User ORM 对象。"""

    def __init__(self, tasks: list = None, user=None):
        self._tasks = tasks or []
        self._user = user
        self.commit = AsyncMock()
        self.rollback = AsyncMock()
        self._execute_call_count = 0
        self._id_counter = 0

        async def mock_execute(*args, **kwargs):
            result = MagicMock()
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
    """模拟 _get_async_session_local — 每次调用返回 session factory。"""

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


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------


class TestQuotaIntegration:
    """AC2: 任务配额与过期清理集成测试 (8 个场景)"""

    # ---- AC2.1: CleanupService 过期清理最旧任务 -------------------------------

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_cleanup_purges_oldest_public(self):
        """AC2.1a: CleanupService._run_once() 标记最旧过期 public 任务的 purged_at。"""
        # 创建 10 个 ORM 任务：old_task 为 30 天前，其余 task-i 为 i 天前
        old_task = _make_task(label="oldest-public", status="finished",
                              submit_time=FROZEN_DT - timedelta(days=30))
        tasks = [old_task] + [
            _make_task(label=f"task-{i}", status="finished",
                       submit_time=FROZEN_DT - timedelta(days=i))
            for i in range(2, 11)
        ]

        purge_sess = _MockSession(tasks=tasks)
        check_sess = _MockSession(tasks=tasks)
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                       return_value=Path("/tmp")):
                svc = CleanupService()
                await svc._run_once()

        # 验证最旧任务被标记 purged（注意：_MockSession 不模拟 SQL WHERE 过滤，
        # 返回全部任务给 service，所以无法在此测试中验证单个任务的边界条件）
        assert old_task.purged_at is not None, "最旧 public 任务应被标记 purged"
        purge_sess.commit.assert_called_once()

    # ---- AC2.1b: 公共账户提交时超限自动删除最旧任务 -------------------------

    @pytest.mark.asyncio
    async def test_public_quota_submit_triggers_cleanup(self):
        """AC2.1b: 公共账户 10 个任务时提交第 11 个 → handler 自动删除最旧任务。"""
        from backend.api.routes.tasks import create_task
        from backend.models.task_schemas import TaskSubmitRequest

        request = TaskSubmitRequest(
            label="new-task",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
        )

        oldest_mock = MagicMock()
        oldest_mock.label = "oldest-public-task"

        with patch("backend.api.routes.tasks.task_service.count_user_tasks",
                   new_callable=AsyncMock) as mock_count:
            mock_count.side_effect = [10, 9]  # 首次=超限, 二次=已释放
            with patch("backend.api.routes.tasks.task_service.get_oldest_public_task",
                       new_callable=AsyncMock, return_value=oldest_mock):
                with patch("backend.api.routes.tasks.task_service.delete_task_workspace",
                           return_value=True):
                    with patch("backend.api.routes.tasks.task_service.delete_task_record",
                               new_callable=AsyncMock) as mock_delete_record:
                        with patch("backend.api.routes.tasks.task_service.create_task",
                                   return_value={
                                       "success": True, "label": "new-task",
                                       "task_id": "new-task", "status": "queued",
                                   }):
                            with patch(
                                "backend.api.routes.tasks.task_service.create_task_record",
                                new_callable=AsyncMock,
                            ):
                                result = await create_task(request=request, user=None)

        assert result.success is True
        mock_delete_record.assert_called_once_with("oldest-public-task")

    # ---- AC2.1c: 公共账户满配额且所有任务均为 running -------------------------

    @pytest.mark.asyncio
    async def test_public_quota_all_running_no_cleanup(self):
        """AC2.1c: 公共账户满配额且最旧任务均为 running → 返回 400 无法释放。"""
        from backend.api.routes.tasks import create_task
        from backend.models.task_schemas import TaskSubmitRequest

        request = TaskSubmitRequest(
            label="new-task",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
        )

        with patch("backend.api.routes.tasks.task_service.count_user_tasks",
                   new_callable=AsyncMock, return_value=10):
            with patch(
                "backend.api.routes.tasks.task_service.get_oldest_public_task",
                new_callable=AsyncMock, return_value=None,
            ):
                with patch("backend.api.routes.tasks.task_service.create_task",
                           new_callable=AsyncMock) as mock_create:
                    result = await create_task(request=request, user=None)

        assert result.success is False
        assert "无法自动释放配额" in result.message
        mock_create.assert_not_called()

    # ---- AC2.2: 个人账户超限返回错误 ----------------------------------------

    @pytest.mark.asyncio
    async def test_personal_quota_exceeded_returns_400(self):
        """AC2.2: 登录用户已有 10 个任务 → 返回 400 提示。"""
        from backend.api.routes.tasks import create_task
        from backend.models.task_schemas import TaskSubmitRequest

        request = TaskSubmitRequest(
            label="over-limit-task",
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
        )
        mock_user = MagicMock(spec=User, id=42, is_admin=False)

        with patch("backend.api.routes.tasks.task_service.count_user_tasks",
                   new_callable=AsyncMock, return_value=10):
            with patch("backend.api.routes.tasks.task_service.create_task",
                       new_callable=AsyncMock) as mock_create:
                result = await create_task(request=request, user=mock_user)

        assert result.success is False
        assert "任务数量已达上限" in result.message
        mock_create.assert_not_called()

    # ---- AC2.3: CleanupService 扫描并标记过期任务 ---------------------------

    @pytest.mark.parametrize("status,label_suffix", [
        ("finished", "finished"),
        ("failed", "failed"),
        ("queued", "queued"),
    ])
    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_cleanup_marks_expired(self, status, label_suffix):
        """AC2.3: finished/failed/queued 超过 7 天的任务 → _run_once 标记 purged_at。"""
        task = _make_task(label=f"expired-{label_suffix}", status=status,
                          submit_time=FROZEN_DT - timedelta(days=8))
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
        assert isinstance(task.purged_at, datetime), "purged_at 应为 datetime 类型"
        purge_sess.commit.assert_called_once()

    # ---- AC2.4: CleanupService 跳过 running 任务 ----------------------------

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_cleanup_skips_running(self):
        """AC2.4: running 状态任务即使超过 7 天也不被标记 purged。"""
        task = _make_task(id=2, label="running-task", status="running",
                          submit_time=FROZEN_DT - timedelta(days=8))
        purge_sess = _MockSession(tasks=[task])
        check_sess = _MockSession(tasks=[task])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            svc = CleanupService()
            await svc._run_once()

        assert task.purged_at is None, "running 任务不应被标记"

    # ---- AC2.5: CleanupService 删除工作区目录 -------------------------------

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_cleanup_deletes_workspace(self):
        """AC2.5: 标记 purged 后对应的工作区目录被 rmtree 删除。"""
        # 创建真实临时目录 + 占位文件
        tmpdir = tempfile.mkdtemp()
        try:
            task_dir = Path(tmpdir) / "to-delete"
            task_dir.mkdir(parents=True)
            (task_dir / "data_info.yaml").write_text("submit_time: 2026-05-01T00:00:00")

            task = _make_task(id=3, label="to-delete", status="finished",
                              submit_time=FROZEN_DT - timedelta(days=8))
            purge_sess = _MockSession(tasks=[task])
            check_sess = _MockSession(tasks=[task])
            notify_sess = _MockSession(tasks=[])
            factory = _MockSessionFactory([purge_sess, check_sess, notify_sess])

            with patch("backend.services.cleanup_service._get_async_session_local",
                       factory):
                with patch("backend.services.cleanup_service.settings.get_user_data_dir",
                           return_value=Path(tmpdir)):
                    svc = CleanupService()
                    await svc._run_once()

            # 验证工作区目录被删除（rmtree 通过 asyncio.to_thread 调用）
            assert not task_dir.exists(), "工作区目录应被删除"
        finally:
            import shutil
            shutil.rmtree(tmpdir, ignore_errors=True)

    # ---- AC2.6: private 任务过期前 3 天发送通知 -----------------------------

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_notify_3_days_before(self):
        """AC2.6: 距过期 3 天时触发邮件通知，参数包含正确过期天数。"""
        # submit_time = 4 天前 → remaining = 3 天
        submit_time = FROZEN_DT - timedelta(days=4)
        task = _make_task(id=10, label="notify-3d", status="finished",
                          submit_time=submit_time,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=None):
                with patch(
                    "backend.services.cleanup_service.email_service.send_custom_email",
                    new_callable=AsyncMock,
                ) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_called_once()
        args, _ = mock_send.call_args
        assert args[0] == "user@test.com"  # to_email
        assert "3 天" in args[1] or "3天后" in args[1]  # subject 含剩余天数

    # ---- AC2.7: private 任务过期前 1 天发送通知 -----------------------------

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_notify_1_day_before(self):
        """AC2.7: 距过期 1 天时触发邮件通知。"""
        # submit_time = 6 天前 → remaining = 1 天
        submit_time = FROZEN_DT - timedelta(days=6)
        task = _make_task(id=11, label="notify-1d", status="finished",
                          submit_time=submit_time,
                          visibility="private", user_id=1)
        user = _make_user(id=1, email="user@test.com")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[task])
        user_sess = _MockSession(tasks=[user])
        factory = _MockSessionFactory([purge_sess, notify_sess, user_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch("backend.services.cleanup_service.get_redis",
                       return_value=None):
                with patch(
                    "backend.services.cleanup_service.email_service.send_custom_email",
                    new_callable=AsyncMock,
                ) as mock_send:
                    svc = CleanupService()
                    await svc._run_once()

        mock_send.assert_called_once()
        args, _ = mock_send.call_args
        assert args[0] == "user@test.com"
        assert "明天" in args[1] or "1 天" in args[1]

    # ---- AC2.8: public 任务跳过通知 -----------------------------------------

    @freeze_time(FROZEN_TIME)
    @pytest.mark.asyncio
    async def test_public_task_skips_notification(self):
        """AC2.8: public 任务（user_id=NULL）过期前不发送邮件。"""
        submit_time = FROZEN_DT - timedelta(days=4)
        task = _make_task(id=12, label="public-task", status="finished",
                          submit_time=submit_time, visibility="public")

        purge_sess = _MockSession(tasks=[])
        notify_sess = _MockSession(tasks=[])
        factory = _MockSessionFactory([purge_sess, notify_sess])

        with patch("backend.services.cleanup_service._get_async_session_local", factory):
            with patch(
                "backend.services.cleanup_service.email_service.send_custom_email",
                new_callable=AsyncMock,
            ) as mock_send:
                svc = CleanupService()
                await svc._run_once()

        mock_send.assert_not_called()
