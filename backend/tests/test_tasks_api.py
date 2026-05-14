"""Tests for tasks API endpoints"""
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock, patch
from pathlib import Path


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

