"""Tests for tasks API endpoints"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock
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
