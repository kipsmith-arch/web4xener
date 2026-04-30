"""Tests for knowledge graph API endpoints"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import MagicMock


class TestKGAPIEndpoints:
    """Tests for KG API endpoints using mocked xener engine"""

    @pytest.fixture
    def mock_kg(self):
        """创建mock的KG对象"""
        mock = MagicMock()
        mock.get_genecount_kg = MagicMock(return_value=100)
        mock.get_celltypecount_kg = MagicMock(return_value=50)
        return mock

    @pytest.fixture
    def mock_xener_ann(self, mock_kg):
        """创建mock的xener_ann对象"""
        mock = MagicMock()
        mock.KG = mock_kg
        return mock

    @pytest.fixture
    def mock_engine(self, mock_xener_ann):
        """创建mock的xener engine"""
        mock = MagicMock()
        mock.get_xener_ann.return_value = mock_xener_ann
        return mock

    @pytest.fixture
    def client(self, mock_engine, mock_kg):
        """创建测试客户端 with mocked xener engine"""
        from unittest.mock import patch
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            yield client
            # Reset mocks after each test to avoid state pollution
            mock_kg.get_genecount_kg.reset_mock()
            mock_kg.get_celltypecount_kg.reset_mock()

    def test_genecount_returns_count(self, client, mock_kg):
        """测试 genecount 接口返回正确的计数"""
        mock_kg.get_genecount_kg.return_value = 123

        response = client.get("/api/kg/genecount/Leaf")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 123

    def test_genecount_zero_returns_count(self, client, mock_kg):
        """测试 genecount 接口 - 返回0时正常返回"""
        mock_kg.get_genecount_kg.return_value = 0

        response = client.get("/api/kg/genecount/Leaf")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 0

    def test_celltypecount_returns_count(self, client, mock_kg):
        """测试 celltypecount 接口返回正确的计数"""
        mock_kg.get_celltypecount_kg.return_value = 456

        response = client.get("/api/kg/celltypecount/gene001")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 456

    def test_celltypecount_zero_returns_count(self, client, mock_kg):
        """测试 celltypecount 接口 - 返回0时正常返回"""
        mock_kg.get_celltypecount_kg.return_value = 0

        response = client.get("/api/kg/celltypecount/gene001")
        assert response.status_code == 200
        data = response.json()
        assert data["count"] == 0

    def test_genecount_value_error_returns_400(self, client, mock_kg):
        """测试 genecount 接口 - KG抛出ValueError时返回400"""
        mock_kg.get_genecount_kg = MagicMock(side_effect=ValueError("无效输入"))

        response = client.get("/api/kg/genecount/InvalidCelltype")
        assert response.status_code == 400

    def test_celltypecount_value_error_returns_400(self, client, mock_kg):
        """测试 celltypecount 接口 - KG抛出ValueError时返回400"""
        mock_kg.get_celltypecount_kg = MagicMock(side_effect=ValueError("无效输入"))

        response = client.get("/api/kg/celltypecount/InvalidGene")
        assert response.status_code == 400


class TestKGAPIModels:
    """Tests for KG API response models"""

    def test_count_response_model(self):
        """测试 CountResponse 模型"""
        from backend.api.routes.kg import CountResponse

        response = CountResponse(count=42)
        assert response.count == 42

    def test_count_response_serialization(self):
        """测试 CountResponse JSON序列化"""
        from backend.api.routes.kg import CountResponse

        response = CountResponse(count=100)
        json_data = response.model_dump()
        assert json_data == {"count": 100}
