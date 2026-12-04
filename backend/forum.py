from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlmodel import Session, select

from ..database import get_session
from ..models import ForumThread, ThreadCreate, ForumPost, PostCreate
from ..security import bearer_scheme, get_current_user

router = APIRouter(prefix="/api/forum", tags=["Forum"])


@router.get("/threads", response_model=List[ForumThread])
def list_threads(category: str | None = None, session: Session = Depends(get_session)):
    query = select(ForumThread).order_by(ForumThread.created_at.desc())
    if category and category != "Toutes":
        query = query.where(ForumThread.category == category)
    return session.exec(query).all()


@router.post("/threads", response_model=ForumThread, status_code=status.HTTP_201_CREATED)
def create_thread(
    payload: ThreadCreate,
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    session: Session = Depends(get_session),
):
    user = get_current_user(credentials=credentials, session=session)
    thread = ForumThread(
        title=payload.title.strip(),
        category=payload.category.strip() or "Général",
        content=payload.content.strip(),
        author_id=user.id,
        author_name=user.username,
    )
    session.add(thread)
    session.commit()
    session.refresh(thread)
    return thread


@router.get("/threads/{thread_id}/posts", response_model=List[ForumPost])
def list_posts(thread_id: int, session: Session = Depends(get_session)):
    thread = session.get(ForumThread, thread_id)
    if not thread:
        raise HTTPException(status_code=404, detail="Sujet introuvable.")
    query = (
        select(ForumPost)
        .where(ForumPost.thread_id == thread_id)
        .order_by(ForumPost.created_at.asc())
    )
    return session.exec(query).all()


@router.post(
    "/threads/{thread_id}/posts",
    response_model=ForumPost,
    status_code=status.HTTP_201_CREATED,
)
def create_post(
    thread_id: int,
    payload: PostCreate,
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    session: Session = Depends(get_session),
):
    user = get_current_user(credentials=credentials, session=session)
    thread = session.get(ForumThread, thread_id)
    if not thread:
        raise HTTPException(status_code=404, detail="Sujet introuvable.")

    post = ForumPost(
        thread_id=thread_id,
        author_id=user.id,
        author_name=user.username,
        content=payload.content.strip(),
    )
    session.add(post)
    session.commit()
    session.refresh(post)
    return post
