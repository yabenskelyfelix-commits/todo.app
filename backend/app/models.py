from datetime import datetime, timezone
from typing import Optional
from sqlmodel import SQLModel, Field


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True, min_length=3, max_length=40)
    email: str = Field(index=True, unique=True, max_length=120)
    password_hash: str
    created_at: datetime = Field(default_factory=utcnow)


class UserCreate(SQLModel):
    username: str
    email: str
    password: str


class UserLogin(SQLModel):
    email: str
    password: str


class UserRead(SQLModel):
    id: int
    username: str
    email: str
    created_at: datetime


class ForumThread(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(min_length=3, max_length=160)
    category: str = Field(default="Général", max_length=50)
    content: str = Field(min_length=3, max_length=4000)
    author_id: int = Field(foreign_key="user.id")
    author_name: str
    created_at: datetime = Field(default_factory=utcnow)


class ThreadCreate(SQLModel):
    title: str
    category: str = "Général"
    content: str


class ForumPost(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    thread_id: int = Field(foreign_key="forumthread.id", index=True)
    author_id: int = Field(foreign_key="user.id")
    author_name: str
    content: str = Field(min_length=1, max_length=2000)
    created_at: datetime = Field(default_factory=utcnow)


class PostCreate(SQLModel):
    content: str
