"""FastAPI routers for reference products and public product listing/details."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from tsotsa_api.core.database import get_db_session
from tsotsa_api.i18n import resolve_request_locale
from tsotsa_api.modules.food_database.models import Food
from tsotsa_api.modules.identity import (
    get_current_user,
    get_optional_user,
    is_user_admin,
    require_role,
)
from tsotsa_api.modules.reference_products.models import ProductFoodAssociation
from tsotsa_api.modules.reference_products.schemas import (
    ProductDetailRead,
    ProductSummaryRead,
    ReferenceProductCreate,
    ReferenceProductStatusUpdate,
    ReferenceProductUpdate,
)
from tsotsa_api.modules.reference_products.service import ReferenceProductService

public_router = APIRouter(prefix="/products", tags=["products"])
admin_router = APIRouter(prefix="/admin", tags=["admin-reference-products"])


@public_router.get("", response_model=list[ProductSummaryRead])
async def list_products(
    accept_language: str | None = Header(default=None, alias="Accept-Language"),
    user: Any = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db_session),
) -> list[ProductSummaryRead]:
    """List validated reference products, published custom products, and user's custom products."""
    locale = resolve_request_locale(
        accept_language, getattr(user, "preferred_locale", None) if user else None
    )
    service = ReferenceProductService(db)
    user_id = user.id if user is not None else None
    return await service.list_visible_products(user_id=user_id, locale=locale)


@public_router.get("/{product_id}", response_model=ProductDetailRead)
async def get_product(
    product_id: str,
    accept_language: str | None = Header(default=None, alias="Accept-Language"),
    user: Any = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db_session),
) -> ProductDetailRead:
    """Retrieve product detail with read permission checks."""
    locale = resolve_request_locale(
        accept_language, getattr(user, "preferred_locale", None) if user else None
    )
    service = ReferenceProductService(db)
    user_id = user.id if user is not None else None
    admin_flag = await is_user_admin(user, db)
    return await service.get_product_detail(
        product_id=product_id, user_id=user_id, is_admin=admin_flag, locale=locale
    )


@admin_router.post(
    "/reference-products",
    response_model=ProductDetailRead,
    status_code=201,
)
async def create_reference_product(
    payload: ReferenceProductCreate,
    admin: Any = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db_session),
) -> ProductDetailRead:
    """Create a reference product (restricted to administration, requires source)."""
    service = ReferenceProductService(db)
    result = await service.create_reference_product(admin.id, payload)
    await db.commit()
    return result


@admin_router.get("/reference-products", response_model=list[ProductSummaryRead])
async def list_admin_reference_products(
    accept_language: str | None = Header(default=None, alias="Accept-Language"),
    admin: Any = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db_session),
) -> list[ProductSummaryRead]:
    """List all reference products (all statuses) for administration."""
    locale = resolve_request_locale(accept_language, getattr(admin, "preferred_locale", None))
    service = ReferenceProductService(db)
    return await service.list_admin_products(product_type="reference", locale=locale)


@admin_router.put("/reference-products/{product_id}", response_model=ProductDetailRead)
async def update_reference_product(
    product_id: str,
    payload: ReferenceProductUpdate,
    admin: Any = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db_session),
) -> ProductDetailRead:
    """Update a reference product and record an audit trail."""
    service = ReferenceProductService(db)
    result = await service.update_reference_product(product_id, admin.id, payload)
    await db.commit()
    return result


@admin_router.post(
    "/reference-products/{product_id}/status",
    response_model=ProductDetailRead,
)
async def update_reference_product_status(
    product_id: str,
    payload: ReferenceProductStatusUpdate,
    admin: Any = Depends(require_role("admin")),
    db: AsyncSession = Depends(get_db_session),
) -> ProductDetailRead:
    """Transition reference product status (to_enter / to_validate / validated)."""
    service = ReferenceProductService(db)
    result = await service.update_reference_product_status(product_id, admin.id, payload.status)
    await db.commit()
    return result


class ProductAssociationItemRead(BaseModel):
    id: str
    product_id: str
    food_id: str
    food_name: str
    portion_grams: float
    spoons_equivalent: float
    energy_kcal: float | None = None
    notes: str | None = None


class CreateAssociationRequest(BaseModel):
    food_id: str
    portion_grams: float = Field(default=100.0, ge=1.0, le=2000.0)
    spoons_equivalent: float = Field(default=6.67, ge=0.1, le=100.0)
    energy_kcal: float | None = None
    notes: str | None = None


@public_router.get("/{product_id}/associations", response_model=list[ProductAssociationItemRead])
async def list_product_associations(
    product_id: str,
    db: AsyncSession = Depends(get_db_session),
) -> list[ProductAssociationItemRead]:
    """Retrieve all local foods associated with a reference therapeutic product."""
    stmt = (
        select(ProductFoodAssociation, Food)
        .join(Food, ProductFoodAssociation.food_id == Food.id)
        .where(ProductFoodAssociation.product_id == product_id)
        .order_by(ProductFoodAssociation.created_at.asc())
    )
    res = await db.execute(stmt)
    items = []
    for assoc, food in res.all():
        items.append(
            ProductAssociationItemRead(
                id=assoc.id,
                product_id=assoc.product_id,
                food_id=assoc.food_id,
                food_name=food.name,
                portion_grams=float(assoc.portion_grams),
                spoons_equivalent=float(assoc.spoons_equivalent),
                energy_kcal=float(assoc.energy_kcal) if assoc.energy_kcal is not None else None,
                notes=assoc.notes,
            )
        )
    return items


@public_router.post("/{product_id}/associations", status_code=status.HTTP_201_CREATED)
async def create_product_association(
    product_id: str,
    payload: CreateAssociationRequest,
    current_user: Any = Depends(get_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> dict[str, str]:
    """Associate a local food to a reference product."""
    is_authorized = False
    for r in getattr(current_user, "roles", []):
        if r.name in ("admin", "super_caregiver"):
            is_authorized = True
            break
    if not is_authorized:
        from tsotsa_api.modules.identity.permissions_service import PermissionsService

        perms = PermissionsService(db)
        eff = await perms.get_effective_permissions(current_user.id)
        if "products.associate" in eff or "products.reference.manage" in eff:
            is_authorized = True

    if not is_authorized:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Droit d'association de produits requis.",
        )

    check_stmt = select(ProductFoodAssociation).where(
        ProductFoodAssociation.product_id == product_id,
        ProductFoodAssociation.food_id == payload.food_id,
    )
    existing = (await db.execute(check_stmt)).scalar_one_or_none()
    if existing:
        existing.portion_grams = Decimal(str(payload.portion_grams))
        existing.spoons_equivalent = Decimal(str(payload.spoons_equivalent))
        if payload.energy_kcal is not None:
            existing.energy_kcal = Decimal(str(payload.energy_kcal))
        existing.notes = payload.notes
    else:
        new_assoc = ProductFoodAssociation(
            product_id=product_id,
            food_id=payload.food_id,
            portion_grams=Decimal(str(payload.portion_grams)),
            spoons_equivalent=Decimal(str(payload.spoons_equivalent)),
            energy_kcal=Decimal(str(payload.energy_kcal))
            if payload.energy_kcal is not None
            else None,
            notes=payload.notes,
            created_by=current_user.id,
        )
        db.add(new_assoc)

    await db.commit()
    return {"status": "associated"}


@public_router.delete("/{product_id}/associations/{food_id}", status_code=status.HTTP_200_OK)
async def delete_product_association(
    product_id: str,
    food_id: str,
    current_user: Any = Depends(get_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> dict[str, str]:
    """Remove association between reference product and local food."""
    check_stmt = select(ProductFoodAssociation).where(
        ProductFoodAssociation.product_id == product_id,
        ProductFoodAssociation.food_id == food_id,
    )
    existing = (await db.execute(check_stmt)).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
    return {"status": "deleted"}
