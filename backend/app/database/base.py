"""Shared SQLAlchemy Declarative Base for future ORM models (Stage 2)."""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class that all FITZONE SQLAlchemy models will inherit from."""
