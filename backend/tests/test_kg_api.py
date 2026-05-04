"""Tests for knowledge graph API endpoints"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import MagicMock, patch
import scipy.sparse as sp


class TestKGAPIEndpoints:
    """Tests for KG API endpoints using mocked xener engine"""

    @pytest.fixture
    def mock_kg(self):
        """创建mock的KG对象"""
        mock = MagicMock()
        mock.get_genecount_kg = MagicMock(return_value=100)
        mock.get_celltypecount_kg = MagicMock(return_value=50)
        # Mock gene2celltype result - 返回 3 个值: (gene_nodes, celltype_nodes, matrix)
        mock_matrix = sp.csr_matrix([[1.0, 2.0], [3.0, 4.0]])
        mock.get_gene2celltype_kg = MagicMock(return_value=(["gene1", "gene2"], ["celltype1", "celltype2"], mock_matrix))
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
        mock.is_initialized.return_value = True
        return mock

    @pytest.fixture
    def client(self, mock_engine, mock_kg):
        """创建测试客户端 with mocked xener engine"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            yield client
            # Reset mocks after each test to avoid state pollution
            mock_kg.get_genecount_kg.reset_mock()
            mock_kg.get_celltypecount_kg.reset_mock()
            mock_kg.get_gene2celltype_kg.reset_mock()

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


class TestGene2CellTypeEndpoints:
    """Tests for gene2celltype endpoint"""

    @pytest.fixture
    def mock_kg(self):
        """创建mock的KG对象"""
        mock = MagicMock()
        mock_matrix = sp.csr_matrix([[1.0, 2.0], [3.0, 4.0]])
        # 返回 3 个值: (gene_nodes, celltype_nodes, matrix)
        mock.get_gene2celltype_kg = MagicMock(return_value=(["gene1", "gene2"], ["celltype1", "celltype2"], mock_matrix))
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
        mock.is_initialized.return_value = True
        return mock

    @pytest.fixture
    def client(self, mock_engine, mock_kg):
        """创建测试客户端 with mocked xener engine"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            yield client
            mock_kg.get_gene2celltype_kg.reset_mock()

    def test_gene2celltype_resolution_cell(self, client, mock_kg):
        """测试 gene2celltype 接口 - resolution=Cell 正常返回"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2&resolution=Cell")
        assert response.status_code == 200
        data = response.json()
        assert "genes" in data
        assert "celltypes" in data
        assert "matrix" in data

    def test_gene2celltype_resolution_tissue(self, client, mock_kg):
        """测试 gene2celltype 接口 - resolution=Tissue 正常返回"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2&resolution=Tissue")
        assert response.status_code == 200

    def test_gene2celltype_resolution_invalid(self, client, mock_kg):
        """测试 gene2celltype 接口 - resolution=invalid 返回 400"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2&resolution=Invalid")
        assert response.status_code == 400
        assert "resolution 参数无效" in response.json()["detail"]

    def test_gene2celltype_with_organ(self, client, mock_kg):
        """测试 gene2celltype 接口 - 带 organ 参数"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2&organ=Leaf")
        assert response.status_code == 200
        call_kwargs = mock_kg.get_gene2celltype_kg.call_args[1]
        assert call_kwargs["organ"] == "Leaf"

    def test_gene2celltype_with_candidate_type(self, client, mock_kg):
        """测试 gene2celltype 接口 - 带 candidate_type 参数"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2&candidate_type=type1,type2")
        assert response.status_code == 200
        call_kwargs = mock_kg.get_gene2celltype_kg.call_args[1]
        assert call_kwargs["candidate_type"] == ["type1", "type2"]

    def test_gene2celltype_engine_not_initialized(self, mock_xener_ann):
        """测试 gene2celltype 接口 - 引擎未初始化返回 503"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = False

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2")
            assert response.status_code == 503

    def test_gene2celltype_returns_csr_matrix(self, client, mock_kg):
        """测试 gene2celltype 接口 - CSR 矩阵格式正确性"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2")
        assert response.status_code == 200
        data = response.json()
        assert data["matrix"]["format"] == "csr"
        assert "data" in data["matrix"]
        assert "indices" in data["matrix"]
        assert "indptr" in data["matrix"]
        assert "shape" in data["matrix"]

    def test_gene2celltype_value_error_returns_400(self, mock_kg):
        """测试 gene2celltype 接口 - KG 抛出 ValueError 返回 400"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = True
        mock_xener_ann = MagicMock()
        mock_xener_ann.KG = mock_kg
        mock_engine.get_xener_ann.return_value = mock_xener_ann
        mock_kg.get_gene2celltype_kg = MagicMock(side_effect=ValueError("无效参数"))

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/gene2celltype?homolo_nodes=node1,node2")
            assert response.status_code == 400

    def test_gene2celltype_missing_homolo_nodes(self, mock_engine):
        """测试 gene2celltype 接口 - 缺少 homolo_nodes 参数返回 422"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/gene2celltype")
            assert response.status_code == 422  # FastAPI validation error for missing required param

    def test_gene2celltype_empty_homolo_nodes(self, client, mock_kg):
        """测试 gene2celltype 接口 - homolo_nodes 为空字符串返回 400"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=")
        assert response.status_code == 400
        assert "homolo_nodes 参数无效" in response.json()["detail"]

    def test_gene2celltype_whitespace_only_homolo_nodes(self, client, mock_kg):
        """测试 gene2celltype 接口 - homolo_nodes 仅空格返回 400"""
        response = client.get("/api/kg/gene2celltype?homolo_nodes=%20%20%20")
        assert response.status_code == 400
        assert "homolo_nodes 参数无效" in response.json()["detail"]

    def test_gene2celltype_homolo_nodes_max_length(self, client, mock_kg):
        """测试 gene2celltype 接口 - homolo_nodes 超过 100 返回 400"""
        # Create a list of 101 items
        nodes_101 = ",".join([f"node{i}" for i in range(101)])
        response = client.get(f"/api/kg/gene2celltype?homolo_nodes={nodes_101}")
        assert response.status_code == 400
        assert "最大长度 100" in response.json()["detail"]

    def test_gene2celltype_homolo_nodes_at_limit(self, client, mock_kg):
        """测试 gene2celltype 接口 - homolo_nodes 为 100 个元素正常返回"""
        # Create a list of exactly 100 items
        nodes_100 = ",".join([f"node{i}" for i in range(100)])
        response = client.get(f"/api/kg/gene2celltype?homolo_nodes={nodes_100}")
        assert response.status_code == 200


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

    def test_csr_matrix_model(self):
        """测试 CSRMatrix 模型"""
        from backend.api.routes.kg import CSRMatrix

        matrix = CSRMatrix(
            format="csr",
            data=[1.0, 2.0, 3.0],
            indices=[0, 1, 2],
            indptr=[0, 1, 2, 3],
            shape=[2, 2]
        )
        assert matrix.format == "csr"
        assert matrix.data == [1.0, 2.0, 3.0]

    def test_gene2celltype_response_model(self):
        """测试 Gene2CellTypeResponse 模型"""
        from backend.api.routes.kg import Gene2CellTypeResponse, CSRMatrix

        response = Gene2CellTypeResponse(
            genes=["gene1", "gene2"],
            celltypes=["celltype1", "celltype2"],
            matrix=CSRMatrix(
                format="csr",
                data=[1.0, 2.0],
                indices=[0, 1],
                indptr=[0, 1, 2],
                shape=[2, 1]
            )
        )
        assert response.genes == ["gene1", "gene2"]
        assert response.celltypes == ["celltype1", "celltype2"]
        assert response.matrix.format == "csr"

    def test_parse_comma_separated(self):
        """测试 _parse_comma_separated 辅助函数"""
        from backend.api.routes.kg import _parse_comma_separated

        assert _parse_comma_separated("a,b,c") == ["a", "b", "c"]
        assert _parse_comma_separated(" a , b , c ") == ["a", "b", "c"]
        assert _parse_comma_separated(None) is None
        assert _parse_comma_separated("") is None
        assert _parse_comma_separated("  ") is None


class TestCelltype2CelltypeEndpoints:
    """Tests for celltype2celltype endpoint"""

    @pytest.fixture
    def mock_kg(self):
        """创建mock的KG对象"""
        mock = MagicMock()
        mock_matrix = sp.csr_matrix([[1.0, 2.0], [3.0, 4.0]])
        # 返回元组: (matrix, nodes)
        mock.get_celltype2celltype_kg = MagicMock(return_value=(mock_matrix, ["celltype1", "celltype2"]))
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
        mock.is_initialized.return_value = True
        return mock

    @pytest.fixture
    def client(self, mock_engine, mock_kg):
        """创建测试客户端 with mocked xener engine"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            yield client
            mock_kg.get_celltype2celltype_kg.reset_mock()

    def test_celltype2celltype_missing_nodes(self, mock_engine):
        """测试 celltype2celltype 接口 - 缺少 nodes 参数返回 422"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/celltype2celltype")
            assert response.status_code == 422  # FastAPI validation error for missing required param

    def test_celltype2celltype_invalid_max_step(self, mock_engine):
        """测试 celltype2celltype 接口 - max_step=0 返回 400"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2&max_step=0")
            assert response.status_code == 422  # FastAPI validation error for ge=1

    def test_celltype2celltype_default_max_step(self, client, mock_kg):
        """测试 celltype2celltype 接口 - max_step=1 正常返回"""
        response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2")
        assert response.status_code == 200
        data = response.json()
        assert "matrix" in data
        assert "nodes" in data

    def test_celltype2celltype_with_symmetric_true(self, client, mock_kg):
        """测试 celltype2celltype 接口 - symmetric=true 正常返回"""
        response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2&symmetric=true")
        assert response.status_code == 200
        mock_kg.get_celltype2celltype_kg.assert_called_once()
        call_kwargs = mock_kg.get_celltype2celltype_kg.call_args[1]
        assert call_kwargs["symmetric"] is True
        assert call_kwargs["max_step"] == 1

    def test_celltype2celltype_with_nodes_param(self, client, mock_kg):
        """测试 celltype2celltype 接口 - 带 nodes 参数"""
        response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2,cell3")
        assert response.status_code == 200
        mock_kg.get_celltype2celltype_kg.assert_called_once()
        call_kwargs = mock_kg.get_celltype2celltype_kg.call_args[1]
        assert call_kwargs["nodes"] == ["cell1", "cell2", "cell3"]

    def test_celltype2celltype_engine_not_initialized(self, mock_xener_ann):
        """测试 celltype2celltype 接口 - 引擎未初始化返回 503"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = False

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2")
            assert response.status_code == 503

    def test_celltype2celltype_value_error_returns_400(self, mock_kg):
        """测试 celltype2celltype 接口 - KG 抛出 ValueError 返回 400"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = True
        mock_xener_ann = MagicMock()
        mock_xener_ann.KG = mock_kg
        mock_engine.get_xener_ann.return_value = mock_xener_ann
        mock_kg.get_celltype2celltype_kg = MagicMock(side_effect=ValueError("无效参数"))

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2")
            assert response.status_code == 400

    def test_celltype2celltype_returns_csr_matrix(self, client, mock_kg):
        """测试 celltype2celltype 接口 - CSR 矩阵格式正确性"""
        response = client.get("/api/kg/celltype2celltype?nodes=cell1,cell2")
        assert response.status_code == 200
        data = response.json()
        assert data["matrix"]["format"] == "csr"
        assert "data" in data["matrix"]
        assert "indices" in data["matrix"]
        assert "indptr" in data["matrix"]
        assert "shape" in data["matrix"]
        assert "nodes" in data


class TestCelltype2CelltypeModels:
    """Tests for Celltype2CelltypeResponse model"""

    def test_celltype2celltype_response_model(self):
        """测试 Celltype2CelltypeResponse 模型"""
        from backend.api.routes.kg import Celltype2CelltypeResponse, CSRMatrix

        response = Celltype2CelltypeResponse(
            matrix=CSRMatrix(
                format="csr",
                data=[1.0, 2.0],
                indices=[0, 1],
                indptr=[0, 1, 2],
                shape=[2, 1]
            ),
            nodes=["celltype1", "celltype2"]
        )
        assert response.nodes == ["celltype1", "celltype2"]
        assert response.matrix.format == "csr"


class TestSpeciesOrganCellEndpoints:
    """Tests for species-organ-cell endpoint"""

    @pytest.fixture
    def mock_kg(self):
        """创建mock的KG对象"""
        mock = MagicMock()
        mock.get_species_organ_cell = MagicMock(return_value={
            "species": ["Oryza_sativa", "Triticum_aestivum"],
            "organ": ["Leaf", "Root"],
            "cell": ["mesophyll", "guard cell"]
        })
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
        mock.is_initialized.return_value = True
        return mock

    @pytest.fixture
    def client(self, mock_engine, mock_kg):
        """创建测试客户端 with mocked xener engine"""
        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            yield client
            mock_kg.get_species_organ_cell.reset_mock()

    def test_species_organ_cell_success(self, client, mock_kg):
        """测试 species-organ-cell 接口 - 正常返回"""
        response = client.get("/api/kg/species-organ-cell")
        assert response.status_code == 200
        data = response.json()
        assert "data" in data
        assert "species" in data["data"]
        assert "organ" in data["data"]
        assert "cell" in data["data"]

    def test_species_organ_cell_returns_lists(self, client, mock_kg):
        """测试 species-organ-cell 接口 - 返回类型为列表"""
        response = client.get("/api/kg/species-organ-cell")
        data = response.json()
        assert isinstance(data["data"]["species"], list)
        assert isinstance(data["data"]["organ"], list)
        assert isinstance(data["data"]["cell"], list)

    def test_species_organ_cell_engine_not_initialized(self, mock_xener_ann):
        """测试 species-organ-cell 接口 - 引擎未初始化返回 503"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = False

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/species-organ-cell")
            assert response.status_code == 503

    def test_species_organ_cell_value_error_returns_500(self, mock_kg):
        """测试 species-organ-cell 接口 - KG 抛出 ValueError 返回 500"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = True
        mock_xener_ann = MagicMock()
        mock_xener_ann.KG = mock_kg
        mock_engine.get_xener_ann.return_value = mock_xener_ann
        mock_kg.get_species_organ_cell = MagicMock(side_effect=ValueError("数据不可用"))

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/species-organ-cell")
            assert response.status_code == 500

    def test_species_organ_cell_runtime_error_returns_500(self, mock_kg):
        """测试 species-organ-cell 接口 - KG 抛出 RuntimeError 返回 500"""
        mock_engine = MagicMock()
        mock_engine.is_initialized.return_value = True
        mock_xener_ann = MagicMock()
        mock_xener_ann.KG = mock_kg
        mock_engine.get_xener_ann.return_value = mock_xener_ann
        mock_kg.get_species_organ_cell = MagicMock(side_effect=RuntimeError("内部错误"))

        with patch('backend.api.routes.kg.get_xener_engine', return_value=mock_engine):
            from backend.main import app
            client = TestClient(app)
            response = client.get("/api/kg/species-organ-cell")
            assert response.status_code == 500


class TestSpeciesOrganCellModels:
    """Tests for SpeciesOrganCellResponse models"""

    def test_species_organ_cell_data_model(self):
        """测试 SpeciesOrganCellData 模型"""
        from backend.api.routes.kg import SpeciesOrganCellData

        data = SpeciesOrganCellData(
            species=["Oryza_sativa"],
            organ=["Leaf"],
            cell=["mesophyll"]
        )
        assert data.species == ["Oryza_sativa"]
        assert data.organ == ["Leaf"]
        assert data.cell == ["mesophyll"]

    def test_species_organ_cell_response_model(self):
        """测试 SpeciesOrganCellResponse 模型"""
        from backend.api.routes.kg import SpeciesOrganCellResponse, SpeciesOrganCellData

        data = SpeciesOrganCellData(
            species=["Oryza_sativa", "Triticum_aestivum"],
            organ=["Leaf", "Root"],
            cell=["mesophyll", "guard cell"]
        )
        response = SpeciesOrganCellResponse(data=data)
        assert response.data.species == ["Oryza_sativa", "Triticum_aestivum"]
        assert response.data.organ == ["Leaf", "Root"]
        assert response.data.cell == ["mesophyll", "guard cell"]
