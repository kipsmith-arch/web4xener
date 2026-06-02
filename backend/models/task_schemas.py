"""Pydantic schemas — 任务提交、响应、信息模型"""
from typing import List, Optional

from pydantic import BaseModel, Field


class VisibilityRequest(BaseModel):
    """可见性切换请求 — Pydantic Field pattern 自动校验，无效值返回 422。"""
    visibility: str = Field(..., pattern="^(public|private)$")


class TaskSubmitRequest(BaseModel):
    label: str = Field(..., description="任务标签")
    organ: str = Field(..., description="组织类型")
    model_species: List[str] = Field(..., description="参考物种列表")
    cluster_key: str = Field(default="leiden", description="聚类键名")
    h5ad_temp_path: str = Field(..., description="已上传h5ad文件的临时路径")
    fasta_temp_path: str = Field(..., description="已上传fasta文件的临时路径")
    h5ad_original_name: str = Field(..., description="h5ad原始文件名")
    fasta_original_name: str = Field(..., description="fasta原始文件名")
    visibility: Optional[str] = Field(default=None, description="可见性: 'public' 或 'private'，None 表示后端默认 public")


class TaskSubmitResponse(BaseModel):
    success: bool
    task_id: Optional[str] = None
    label: Optional[str] = None
    status: Optional[str] = None
    message: str
    data: Optional[dict] = None
    purged_oldest: bool = Field(default=False, description="是否因公共配额超限自动清理了最旧任务")


class TaskInfo(BaseModel):
    label: str
    organ: str
    model_species: List[str]
    cluster_key: str
    non_model_fasta: str
    non_model_h5ad: str
    outdir: str
    status: str = "queued"
    error_msg: str = ""
    submit_time: Optional[str] = None
    user_id: Optional[int] = Field(default=None, description="用户ID，None=公共任务")
    visibility: str = Field(default="public", description="可见性: public 或 private")
