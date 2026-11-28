"""Router for Trash management and reversible soft-delete / restore operations."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from tsotsa_api.core.database import get_db_session
from tsotsa_api.modules.identity.dependencies import get_current_user
from tsotsa_api.modules.identity.models import User
from tsotsa_api.modules.identity.permissions_service import PermissionsService
from tsotsa_api.modules.persons.models import Person, PersonLink

trash_router = APIRouter(prefix="/trash", tags=["Trash Operations"])


class TrashedChildItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    pseudonym: str
    first_name: str
    birth_date: str
    sex: str
    status: str
    deleted_at: datetime | None = None


class TrashedParentFamilyItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    parent_id: str
    parent_name: str
    parent_email: str | None = None
    parent_phone: str | None = None
    locality: str | None = None
    deleted_at: datetime | None = None
    deleted_by_name: str | None = None
    children: list[TrashedChildItem] = []


async def _require_trash_access(user: User, session: AsyncSession) -> None:
    from tsotsa_api.modules.identity.repository import IdentityRepository

    repo = IdentityRepository(session)
    roles = await repo.get_user_role_codes(user.id)
    if "admin" in roles or "super_caregiver" in roles:
        return

    perms = PermissionsService(session)
    has_perm = await perms.has_permission(user.id, "trash.manage")
    if has_perm:
        return

    eff = await perms.get_effective_permissions(user.id)
    if "trash.manage" in eff:
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Droit de gestion de la corbeille requis (trash.manage).",
    )


@trash_router.get("/items", response_model=list[TrashedParentFamilyItem])
async def list_trash_items(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> list[TrashedParentFamilyItem]:
    """List all soft-deleted parents and children in trash."""
    await _require_trash_access(current_user, session)

    # 1. Get soft-deleted parents
    parent_stmt = select(User).where(User.deleted_at.isnot(None)).order_by(User.deleted_at.desc())
    parent_res = await session.execute(parent_stmt)
    parents = list(parent_res.scalars().all())

    result: list[TrashedParentFamilyItem] = []
    for parent in parents:
        # Get deleted children linked to this parent
        link_stmt = (
            select(PersonLink, Person)
            .join(Person, PersonLink.person_id == Person.id)
            .where(PersonLink.user_id == parent.id)
        )
        link_res = await session.execute(link_stmt)
        children_items: list[TrashedChildItem] = []
        for _link, child in link_res.all():
            children_items.append(
                TrashedChildItem(
                    id=child.id,
                    pseudonym=child.pseudonym,
                    first_name=child.first_name,
                    birth_date=str(child.birth_date),
                    sex=child.sex,
                    status=child.status,
                    deleted_at=child.deleted_at,
                )
            )

        result.append(
            TrashedParentFamilyItem(
                parent_id=parent.id,
                parent_name=parent.display_name
                or f"{parent.first_name} {parent.last_name}".strip(),
                parent_email=getattr(parent, "email", None),
                parent_phone=getattr(parent, "phone", None),
                locality=parent.locality,
                deleted_at=parent.deleted_at,
                children=children_items,
            )
        )

    # 2. Also find any orphaned deleted children without parent in result
    already_seen_child_ids = {c.id for p in result for c in p.children}
    child_stmt = (
        select(Person)
        .where(Person.deleted_at.isnot(None))
        .where(Person.id.not_in(already_seen_child_ids) if already_seen_child_ids else True)
    )
    isolated_children = list((await session.execute(child_stmt)).scalars().all())
    if isolated_children:
        result.append(
            TrashedParentFamilyItem(
                parent_id="isolated",
                parent_name="Dossiers enfants individuels supprimés",
                children=[
                    TrashedChildItem(
                        id=c.id,
                        pseudonym=c.pseudonym,
                        first_name=c.first_name,
                        birth_date=str(c.birth_date),
                        sex=c.sex,
                        status=c.status,
                        deleted_at=c.deleted_at,
                    )
                    for c in isolated_children
                ],
            )
        )

    return result


@trash_router.delete("/parents/{user_id}", status_code=status.HTTP_200_OK)
async def move_parent_to_trash(
    user_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, str]:
    """Move a parent account and associated children to trash."""
    await _require_trash_access(current_user, session)

    parent_stmt = select(User).where(User.id == user_id, User.deleted_at.is_(None))
    parent = (await session.execute(parent_stmt)).scalar_one_or_none()
    if not parent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Parent introuvable ou déjà supprimé.",
        )

    now = datetime.now(UTC)
    parent.deleted_at = now
    parent.deleted_by = current_user.id
    parent.status = "deleted"

    # Soft-delete links
    links_stmt = select(PersonLink).where(PersonLink.user_id == user_id)
    links = list((await session.execute(links_stmt)).scalars().all())
    for link in links:
        link.deleted_at = now

        # Check if child has other non-deleted parents
        other_parents_stmt = select(PersonLink).where(
            PersonLink.person_id == link.person_id,
            PersonLink.user_id != user_id,
            PersonLink.deleted_at.is_(None),
        )
        other_active = (await session.execute(other_parents_stmt)).first()
        if not other_active:
            child_stmt = select(Person).where(Person.id == link.person_id)
            child = (await session.execute(child_stmt)).scalar_one_or_none()
            if child:
                child.deleted_at = now
                child.deleted_by = current_user.id
                child.status = "archived"

    await session.commit()
    return {"status": "moved_to_trash", "user_id": user_id}


@trash_router.post("/parents/{user_id}/restore", status_code=status.HTTP_200_OK)
async def restore_parent_from_trash(
    user_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> dict[str, str]:
    """Restore a soft-deleted parent and their children from trash."""
    await _require_trash_access(current_user, session)

    parent_stmt = select(User).where(User.id == user_id, User.deleted_at.isnot(None))
    parent = (await session.execute(parent_stmt)).scalar_one_or_none()
    if not parent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Parent introuvable dans la corbeille.",
        )

    parent.deleted_at = None
    parent.deleted_by = None
    parent.status = "active"

    # Restore links and children
    links_stmt = select(PersonLink).where(PersonLink.user_id == user_id)
    links = list((await session.execute(links_stmt)).scalars().all())
    for link in links:
        link.deleted_at = None
        child_stmt = select(Person).where(Person.id == link.person_id)
        child = (await session.execute(child_stmt)).scalar_one_or_none()
        if child:
            child.deleted_at = None
            child.deleted_by = None
            if child.status == "archived":
                child.status = "pending"

    await session.commit()
    return {"status": "restored", "user_id": user_id}
