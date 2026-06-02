"""SQLAlchemy Task ORM 模型"""
import json
from typing import List, Optional

from sqlalchemy import Column, DateTime, ForeignKey, Index, Integer, String, Text, func

from backend.core.database import Base


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_vis_purged_time", "visibility", "purged_at", "submit_time"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    label = Column(String(255), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    visibility = Column(String(10), default="public")
    organ = Column(String(255), nullable=True)
    _model_species = Column("model_species", Text, nullable=True)
    cluster_key = Column(String(255), default="leiden")
    status = Column(String(50), default="queued", index=True)
    error_msg = Column(Text, default="")
    submit_time = Column(DateTime, server_default=func.now(), index=True)
    outdir = Column(String(500), nullable=True)
    non_model_fasta = Column(String(500), nullable=True)
    non_model_h5ad = Column(String(500), nullable=True)
    purged_at = Column(DateTime, nullable=True, default=None, index=True)

    @property
    def model_species(self) -> List[str]:
        if self._model_species:
            try:
                return json.loads(self._model_species)
            except (json.JSONDecodeError, TypeError):
                return []
        return []

    @model_species.setter
    def model_species(self, value: Optional[List[str]]):
        self._model_species = json.dumps(value) if value is not None else None
