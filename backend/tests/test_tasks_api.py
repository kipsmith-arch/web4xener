"""Tests for tasks API endpoints"""
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock, patch
from pathlib import Path

from backend.models.task import Task


class TestTaskDetailEndpoint:
    """Tests for GET /api/tasks/{task_id} endpoint"""

    def test_get_task_detail_success(self):
        """Test successfully getting task details"""
        # Integration test requires full app context with TestClient
        # Unit test: verify the response model construction logic
        from backend.api.routes.tasks import TaskDetailResponse

        response = TaskDetailResponse(
            task_id='test',
            label='test',
            organ='Leaf',
            model_species=['oryza'],
            cluster_key='leiden',
            status='finished'
        )
        assert response.task_id == 'test'
        assert response.label == 'test'
        assert response.organ == 'Leaf'
        assert response.model_species == ['oryza']
        assert response.status == 'finished'

    def test_get_task_detail_not_found(self):
        """Test getting details for non-existent task returns 404"""
        from backend.api.routes.tasks import get_task_workspace
        from fastapi import HTTPException

        with pytest.raises(HTTPException) as exc_info:
            get_task_workspace('nonexistent_task_12345')
        assert exc_info.value.status_code == 404

    def test_get_task_detail_includes_submit_time(self):
        """Test that response includes submitTime field"""
        from backend.api.routes.tasks import TaskDetailResponse

        response = TaskDetailResponse(
            task_id='test',
            label='test',
            organ='Leaf',
            model_species=['oryza'],
            cluster_key='leiden',
            status='finished',
            submitTime='2026-04-16T10:00:00'
        )
        assert response.submitTime == '2026-04-16T10:00:00'


class TestTaskDetailResponse:
    """Tests for TaskDetailResponse model"""

    def test_task_detail_response_fields(self):
        """Test TaskDetailResponse has all required fields"""
        from backend.api.routes.tasks import TaskDetailResponse

        # Check all required fields exist
        fields = list(TaskDetailResponse.model_fields.keys())
        assert 'task_id' in fields
        assert 'label' in fields
        assert 'submitTime' in fields
        assert 'organ' in fields
        assert 'model_species' in fields
        assert 'cluster_key' in fields
        assert 'status' in fields
        assert 'error_msg' in fields

    def test_task_detail_response_optional_fields(self):
        """Test optional fields have correct defaults"""
        from backend.api.routes.tasks import TaskDetailResponse

        response = TaskDetailResponse(
            task_id="test_task",
            label="test_label",
            organ="Leaf",
            model_species=["oryza_sativa"],
            cluster_key="leiden",
            status="finished"
        )

        assert response.submitTime is None
        assert response.error_msg == ""


class TestGetTaskDetailVisibility:
    """Tests for GET /api/tasks/{task_id} visibility filtering (UI-SEC-001 fix)

    TC-14.5-B01: 未登录用户访问他人 private 任务 → 404
    TC-14.5-B02: 任务所有者访问自己 private 任务 → 200
    TC-14.5-B03: admin 访问任意任务 → 200
    """
    pytestmark = pytest.mark.asyncio

    async def _call_handler(self, task_id="test-task", user=None):
        from backend.api.routes.tasks import get_task_detail
        return await get_task_detail(task_id=task_id, user=user)

    async def test_b01_private_task_no_auth_returns_404(self):
        """TC-14.5-B01: 未登录用户访问 private 任务 → 404"""
        mock_task = MagicMock()
        mock_task.visibility = 'private'
        mock_task.user_id = 1

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task

            with pytest.raises(HTTPException) as exc:
                await self._call_handler(task_id="private-task", user=None)

            assert exc.value.status_code == 404

    async def test_b02_private_task_owner_returns_200(self):
        """TC-14.5-B02: 任务所有者访问自己 private 任务 → 通过可见性校验"""
        mock_user = MagicMock(id=1, is_admin=False)
        mock_task = MagicMock()
        mock_task.visibility = 'private'
        mock_task.user_id = 1  # same as user

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task
            with patch('backend.api.routes.tasks.get_task_workspace') as mock_ws:
                mock_ws.side_effect = HTTPException(status_code=404, detail="Task not found")

                with pytest.raises(HTTPException) as exc:
                    await self._call_handler(task_id="private-task", user=mock_user)

                # 404 应来自 get_task_workspace（workspace 不存在），而非可见性校验
                assert exc.value.status_code == 404
                mock_ws.assert_called_once()  # 证明可见性校验通过

    async def test_b03_admin_can_access_any_task(self):
        """TC-14.5-B03: admin 访问任意任务 → 通过可见性校验"""
        mock_admin = MagicMock(id=2, is_admin=True)
        mock_task = MagicMock()
        mock_task.visibility = 'private'
        mock_task.user_id = 1  # not admin's, but admin can access

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task
            with patch('backend.api.routes.tasks.get_task_workspace') as mock_ws:
                mock_ws.side_effect = HTTPException(status_code=404, detail="Task not found")

                with pytest.raises(HTTPException) as exc:
                    await self._call_handler(task_id="private-task", user=mock_admin)

                assert exc.value.status_code == 404
                mock_ws.assert_called_once()  # 证明可见性校验通过

    async def test_public_task_no_auth_allowed(self):
        """public 任务对未登录用户可见"""
        mock_task = MagicMock()
        mock_task.visibility = 'public'
        mock_task.user_id = 1

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task
            with patch('backend.api.routes.tasks.get_task_workspace') as mock_ws:
                mock_ws.side_effect = HTTPException(status_code=404, detail="Task not found")

                with pytest.raises(HTTPException) as exc:
                    await self._call_handler(task_id="public-task", user=None)

                assert exc.value.status_code == 404
                mock_ws.assert_called_once()  # 可见性校验通过

    async def test_no_pg_record_treated_as_public(self):
        """YAML-only（无 PG 记录）旧任务视为 public，向后兼容"""
        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = None  # PG 未命中
            with patch('backend.api.routes.tasks.get_task_workspace') as mock_ws:
                mock_ws.side_effect = HTTPException(status_code=404, detail="Task not found")

                with pytest.raises(HTTPException) as exc:
                    await self._call_handler(task_id="yaml-only-task", user=None)

                assert exc.value.status_code == 404
                mock_ws.assert_called_once()  # 可见性校验通过

    async def test_private_task_wrong_user_returns_404(self):
        """private 任务非所有者/非 admin → 404"""
        mock_user = MagicMock(id=2, is_admin=False)  # not the owner
        mock_task = MagicMock()
        mock_task.visibility = 'private'
        mock_task.user_id = 1  # different owner

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task

            with pytest.raises(HTTPException) as exc:
                await self._call_handler(task_id="private-task", user=mock_user)

            assert exc.value.status_code == 404


class TestUpdateTaskVisibility:
    """Tests for PATCH /api/tasks/{task_id}/visibility (AC #3, #4, #5, #6)"""
    pytestmark = pytest.mark.asyncio

    async def _call_handler(self, task_id="test-task", visibility="private", user=None):
        """Helper to call update_task_visibility with mocks"""
        from backend.api.routes.tasks import update_task_visibility
        from backend.models.task_schemas import VisibilityRequest
        return await update_task_visibility(
            task_id=task_id,
            body=VisibilityRequest(visibility=visibility),
            user=user,
        )

    async def test_patch_visibility_owner(self):
        """所有者切换 visibility → 200"""
        mock_user = MagicMock(id=1, is_admin=False)
        mock_task = MagicMock()
        mock_task.label = "test-task"
        mock_task.user_id = 1  # same as user.id

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task
            with patch('backend.api.routes.tasks.task_service.update_visibility',
                       new_callable=AsyncMock) as mock_update:
                mock_update.return_value = True
                result = await self._call_handler(user=mock_user)

        assert result["success"] is True
        assert result["data"]["visibility"] == "private"
        assert result["data"]["label"] == "test-task"

    async def test_patch_visibility_admin(self):
        """管理员切换他人任务 visibility → 200"""
        mock_user = MagicMock(id=2, is_admin=True)
        mock_task = MagicMock()
        mock_task.label = "other-task"
        mock_task.user_id = 1  # different from user.id, but admin

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task
            with patch('backend.api.routes.tasks.task_service.update_visibility',
                       new_callable=AsyncMock) as mock_update:
                mock_update.return_value = True
                result = await self._call_handler(
                    task_id="other-task", visibility="public", user=mock_user
                )

        assert result["success"] is True
        assert result["data"]["visibility"] == "public"

    async def test_patch_visibility_no_auth(self):
        """未登录 → 401 请先登录"""
        from backend.api.routes.tasks import update_task_visibility
        from backend.models.task_schemas import VisibilityRequest

        with pytest.raises(HTTPException) as exc:
            await update_task_visibility(
                task_id="test-task",
                body=VisibilityRequest(visibility="private"),
                user=None,
            )
        assert exc.value.status_code == 401
        assert exc.value.detail == "请先登录"

    async def test_patch_visibility_not_owner(self):
        """非所有者 → 403 无权操作此任务"""
        mock_user = MagicMock(id=2, is_admin=False)
        mock_task = MagicMock()
        mock_task.label = "test-task"
        mock_task.user_id = 1  # different from user.id

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = mock_task

            with pytest.raises(HTTPException) as exc:
                await self._call_handler(user=mock_user)

            assert exc.value.status_code == 403
            assert exc.value.detail == "无权操作此任务"

    async def test_patch_visibility_invalid_value(self):
        """无效 visibility 值 → 422"""
        from backend.models.task_schemas import VisibilityRequest
        with pytest.raises(Exception):
            VisibilityRequest(visibility="invalid")

    async def test_patch_visibility_task_not_found(self):
        """不存在的任务 → 404"""
        mock_user = MagicMock(id=1, is_admin=False)

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            mock_get.return_value = None  # PG not found
            with patch('backend.api.routes.tasks.settings.get_user_data_dir') as mock_dir:
                mock_dir.return_value = MagicMock()
                mock_dir.return_value.__truediv__.return_value.__truediv__.return_value.exists.return_value = False  # YAML not found

                with pytest.raises(HTTPException) as exc:
                    await self._call_handler(user=mock_user)

                assert exc.value.status_code == 404

    async def test_patch_visibility_old_task_auto_create(self):
        """旧任务（无 PG 记录，有 YAML 工作区）→ 自动创建 PG 记录"""
        mock_user = MagicMock(id=1, is_admin=True)
        mock_yaml_task = MagicMock()
        mock_yaml_task.label = "old-task"
        mock_yaml_task.user_id = None  # auto-created, no owner

        with patch('backend.api.routes.tasks.task_service.get_task_by_label',
                   new_callable=AsyncMock) as mock_get:
            # First call returns None (PG miss), second returns auto-created
            mock_get.side_effect = [None, mock_yaml_task]
            with patch('backend.api.routes.tasks.task_service.create_task_record',
                       new_callable=AsyncMock) as mock_create:
                mock_create.return_value = None
                with patch('backend.api.routes.tasks.task_service.update_visibility',
                           new_callable=AsyncMock) as mock_update:
                    mock_update.return_value = True
                    with patch('backend.api.routes.tasks.settings.get_user_data_dir') as mock_dir:
                        mock_dir.return_value = MagicMock()
                        mock_dir.return_value.__truediv__.return_value.__truediv__.return_value.exists.return_value = True

                        result = await self._call_handler(
                            task_id="old-task", visibility="private", user=mock_user
                        )

        assert result["success"] is True
        mock_create.assert_called_once_with(
            label="old-task", user_id=None, visibility="public", request=None
        )


class TestTaskQuotaCheck:
    """Tests for 12.6 quota check in POST /api/tasks (AC #1-#4)"""
    pytestmark = pytest.mark.asyncio

    async def _call_create_task(self, user=None, label="test-task"):
        """Helper to call create_task handler with mocks"""
        from backend.api.routes.tasks import create_task
        from backend.models.task_schemas import TaskSubmitRequest
        request = TaskSubmitRequest(
            label=label,
            organ="leaf",
            model_species=["arabidopsis"],
            cluster_key="leiden",
            h5ad_temp_path="/tmp/test.h5ad",
            fasta_temp_path="/tmp/test.fasta",
            h5ad_original_name="test.h5ad",
            fasta_original_name="test.fasta",
        )
        return await create_task(request=request, user=user)

    async def test_public_account_full_pg_hit(self):
        """公共账户已满（PG 命中）→ 自动删除最旧 + 创建成功"""
        mock_oldest_task = MagicMock(spec=Task)
        mock_oldest_task.label = "oldest-task"

        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            # side_effect: first call returns 10 (triggers cleanup), second call returns 9 (cleanup succeeded)
            mock_count.side_effect = [10, 9]
            with patch('backend.api.routes.tasks.task_service.get_oldest_public_task',
                       new_callable=AsyncMock) as mock_get:
                mock_get.return_value = mock_oldest_task
                with patch('backend.api.routes.tasks.task_service.delete_task_workspace') as mock_del_ws:
                    with patch('backend.api.routes.tasks.task_service.delete_task_record',
                               new_callable=AsyncMock) as mock_del_rec:
                        with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                            with patch('backend.api.routes.tasks.task_service.create_task_record',
                                       new_callable=AsyncMock):
                                mock_create.return_value = {"success": True, "label": "new-task"}
                                result = await self._call_create_task(user=None)

        assert result.success is True
        mock_del_ws.assert_called_once_with("oldest-task")
        mock_del_rec.assert_called_once_with("oldest-task")

    async def test_public_account_full_yaml_only(self):
        """公共账户已满（YAML-only 冷启动）→ 仅删文件，不操作 PG"""
        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            # side_effect: first call returns 10 (triggers cleanup), second call returns 9 (cleanup succeeded)
            mock_count.side_effect = [10, 9]
            with patch('backend.api.routes.tasks.task_service.get_oldest_public_task',
                       new_callable=AsyncMock) as mock_get:
                mock_get.return_value = "yaml-only-task"
                with patch('backend.api.routes.tasks.task_service.delete_task_workspace') as mock_del_ws:
                    with patch('backend.api.routes.tasks.task_service.delete_task_record',
                               new_callable=AsyncMock) as mock_del_rec:
                        with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                            with patch('backend.api.routes.tasks.task_service.create_task_record',
                                       new_callable=AsyncMock):
                                mock_create.return_value = {"success": True, "label": "new-task"}
                                result = await self._call_create_task(user=None)

        assert result.success is True
        mock_del_ws.assert_called_once_with("yaml-only-task")
        mock_del_rec.assert_not_called()

    async def test_public_account_full_no_deletable(self):
        """公共账户已满但 get_oldest 返回 None → 错误提示"""
        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            mock_count.return_value = 10
            with patch('backend.api.routes.tasks.task_service.get_oldest_public_task',
                       new_callable=AsyncMock) as mock_get:
                mock_get.return_value = None
                with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                    result = await self._call_create_task(user=None)

        assert result.success is False
        assert "无法自动释放配额" in result.message
        mock_create.assert_not_called()

    async def test_personal_account_full(self):
        """个人账户已满 → 返回错误提示"""
        mock_user = MagicMock(id=42, is_admin=False)

        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            mock_count.return_value = 10
            with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                result = await self._call_create_task(user=mock_user)

        assert result.success is False
        assert "任务数量已达上限" in result.message
        mock_create.assert_not_called()

    async def test_personal_account_not_full(self):
        """个人账户 9 个任务 → 正常创建"""
        mock_user = MagicMock(id=42, is_admin=False)

        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            mock_count.return_value = 9
            with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                with patch('backend.api.routes.tasks.task_service.create_task_record',
                           new_callable=AsyncMock):
                    mock_create.return_value = {"success": True, "label": "new-task"}
                    result = await self._call_create_task(user=mock_user)

        assert result.success is True
        mock_create.assert_called_once()

    async def test_admin_account_full(self):
        """管理员账户已满 → 返回错误提示（与个人账户相同逻辑）"""
        mock_admin = MagicMock(id=1, is_admin=True)

        with patch('backend.api.routes.tasks.task_service.count_user_tasks',
                   new_callable=AsyncMock) as mock_count:
            mock_count.return_value = 10
            with patch('backend.api.routes.tasks.task_service.create_task') as mock_create:
                result = await self._call_create_task(user=mock_admin)

        assert result.success is False
        assert "任务数量已达上限" in result.message
        mock_create.assert_not_called()
