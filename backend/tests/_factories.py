"""共享测试基础设施 — pytest 不会收集（下划线前缀）。

供 test_results_api_auth.py 及未来 15.10+ 鉴权测试套件复用。
来源: test_visibility_integration.py:29-57 的 _make_task/_make_user 重写。
"""
import itertools
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock

from backend.models.task import Task
from backend.models.user import User


_task_id_counter = itertools.count(1)


def _make_task(**kwargs) -> Task:
    """构造真实 Task ORM 对象。"""
    defaults = dict(
        label="test-task",
        user_id=None,
        visibility="public",
        status="finished",
        submit_time=datetime(2026, 5, 1, 12, 0, 0),
        purged_at=None,
        organ="leaf",
        error_msg="",
    )
    params = {**defaults, **kwargs}
    t = Task(**params)
    t.id = kwargs.get("id", next(_task_id_counter))
    if "model_species" in kwargs:
        t.model_species = kwargs["model_species"]
    else:
        t.model_species = ["arabidopsis"]
    return t


def _make_user(**kwargs) -> User:
    """构造 User ORM 对象。"""
    defaults = dict(email="user@test.com", is_admin=False)
    params = {**defaults, **kwargs}
    u = User(**params)
    u.id = kwargs.get("id", 1)
    return u


class _MockSession:
    """Mock AsyncSession — 返回预设的 task via scalar_one_or_none().

    匹配 task_service.get_task_by_label 的 result.scalar_one_or_none() 路径。
    本 story 不强制使用（test_results_api_auth.py 优先用 patch.object），
    留作未来扩展（cache 验证、子查询 mock）。
    """

    def __init__(self, task=None):
        self._task = task
        self._mock_result = MagicMock()
        self._mock_result.scalar_one_or_none.return_value = self._task
        self.commit = AsyncMock()
        self.rollback = AsyncMock()
        self.add = MagicMock()

    async def execute(self, stmt):
        return self._mock_result

    async def get(self, model, pk):
        return None  # 本 story 不验证 User ORM 路径

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass
