"""Refonte produits, associations therapeutiques-locales, corbeille et permissions.

Revision ID: 20261127_0019_refonte_produits_associations_corbeille
Revises: 20261123_0018_update_users_status_check
Create Date: 2026-11-27 19:30:00.000000
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from alembic import op
import sqlalchemy as sa

revision: str = "20261127_0019_refonte_produits_associations_corbeille"
down_revision: str | None = "20261123_0018_update_users_status_check"
branch_labels: tuple[str, ...] | None = None
depends_on: tuple[str, ...] | None = None

NEW_PERMISSIONS = [
    {
        "code": "products.reference.manage",
        "category": "products",
        "label_fr": "Créer et modifier les produits nutritionnels de référence",
        "label_en": "Manage reference therapeutic products",
    },
    {
        "code": "products.local.create",
        "category": "products",
        "label_fr": "Créer et proposer des aliments locaux équivalents",
        "label_en": "Create and propose local equivalent foods",
    },
    {
        "code": "products.associate",
        "category": "products",
        "label_fr": "Associer des aliments locaux à des produits de référence",
        "label_en": "Associate local foods with reference products",
    },
    {
        "code": "products.validate",
        "category": "products",
        "label_fr": "Valider les aliments locaux soumis par les agents de terrain",
        "label_en": "Validate submitted local foods",
    },
    {
        "code": "children.delete_assigned",
        "category": "patients",
        "label_fr": "Supprimer un enfant suivi par un médecin traitant",
        "label_en": "Delete child currently assigned to doctor",
    },
    {
        "code": "trash.manage",
        "category": "patients",
        "label_fr": "Gérer la corbeille et restaurer des familles ou enfants",
        "label_en": "Manage trash and restore deleted families",
    },
]


def upgrade() -> None:
    # 1. Add columns to products
    with op.batch_alter_table("products") as batch_op:
        batch_op.add_column(sa.Column("energy_kcal", sa.Numeric(10, 2), nullable=True))
        batch_op.add_column(sa.Column("package_weight_grams", sa.Numeric(10, 2), nullable=True))
        batch_op.add_column(sa.Column("spoons_equivalent", sa.Numeric(6, 2), nullable=True))
        batch_op.add_column(
            sa.Column("category_type", sa.String(30), server_default="reference", nullable=False)
        )

    # 2. Add columns to foods
    with op.batch_alter_table("foods") as batch_op:
        batch_op.add_column(sa.Column("energy_kcal", sa.Numeric(10, 2), nullable=True))
        batch_op.add_column(sa.Column("portion_weight_grams", sa.Numeric(10, 2), nullable=True))
        batch_op.add_column(sa.Column("spoons_equivalent", sa.Numeric(6, 2), nullable=True))
        batch_op.add_column(sa.Column("submitted_by", sa.BINARY(16), nullable=True))
        batch_op.add_column(sa.Column("reviewed_by", sa.BINARY(16), nullable=True))
        batch_op.add_column(sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True))

    # 3. Add deleted_at to person_links
    with op.batch_alter_table("person_links") as batch_op:
        batch_op.add_column(sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))

    # 4. Create product_food_associations table
    op.create_table(
        "product_food_associations",
        sa.Column("id", sa.BINARY(16), primary_key=True),
        sa.Column("product_id", sa.BINARY(16), sa.ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("food_id", sa.BINARY(16), sa.ForeignKey("foods.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("portion_grams", sa.Numeric(10, 2), server_default="100.00", nullable=False),
        sa.Column("spoons_equivalent", sa.Numeric(6, 2), server_default="6.67", nullable=False),
        sa.Column("energy_kcal", sa.Numeric(10, 2), nullable=True),
        sa.Column("notes", sa.String(255), nullable=True),
        sa.Column("created_by", sa.BINARY(16), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("product_id", "food_id", name="uq_product_food_association"),
    )

    # 5. Insert new permissions into permissions table
    bind = op.get_bind()
    for perm in NEW_PERMISSIONS:
        perm_id = uuid.uuid4().bytes
        now = datetime.now(UTC)
        bind.execute(
            sa.text(
                "INSERT IGNORE INTO permissions (id, code, category, label_fr, label_en, is_active, created_at, updated_at) "
                "VALUES (:id, :code, :category, :label_fr, :label_en, 1, :now, :now)"
            ),
            {
                "id": perm_id,
                "code": perm["code"],
                "category": perm["category"],
                "label_fr": perm["label_fr"],
                "label_en": perm["label_en"],
                "now": now,
            },
        )

    # 6. Assign default permissions to roles
    # Admin gets all new permissions
    bind.execute(
        sa.text(
            "INSERT IGNORE INTO role_permissions (role_id, permission_id) "
            "SELECT r.id, p.id FROM roles r CROSS JOIN permissions p "
            "WHERE r.name = 'admin' AND p.code IN ("
            "'products.reference.manage', 'products.local.create', 'products.associate', "
            "'products.validate', 'children.delete_assigned', 'trash.manage')"
        )
    )
    # Super caregiver gets clinical/product/trash permissions
    bind.execute(
        sa.text(
            "INSERT IGNORE INTO role_permissions (role_id, permission_id) "
            "SELECT r.id, p.id FROM roles r CROSS JOIN permissions p "
            "WHERE r.name = 'super_caregiver' AND p.code IN ("
            "'products.reference.manage', 'products.local.create', 'products.associate', "
            "'products.validate', 'children.delete_assigned', 'trash.manage')"
        )
    )
    # Field agent gets local creation permission
    bind.execute(
        sa.text(
            "INSERT IGNORE INTO role_permissions (role_id, permission_id) "
            "SELECT r.id, p.id FROM roles r CROSS JOIN permissions p "
            "WHERE r.name = 'field_agent' AND p.code IN ('products.local.create')"
        )
    )


def downgrade() -> None:
    op.drop_table("product_food_associations")

    with op.batch_alter_table("person_links") as batch_op:
        batch_op.drop_column("deleted_at")

    with op.batch_alter_table("foods") as batch_op:
        batch_op.drop_column("reviewed_at")
        batch_op.drop_column("reviewed_by")
        batch_op.drop_column("submitted_by")
        batch_op.drop_column("spoons_equivalent")
        batch_op.drop_column("portion_weight_grams")
        batch_op.drop_column("energy_kcal")

    with op.batch_alter_table("products") as batch_op:
        batch_op.drop_column("category_type")
        batch_op.drop_column("spoons_equivalent")
        batch_op.drop_column("package_weight_grams")
        batch_op.drop_column("energy_kcal")

    bind = op.get_bind()
    bind.execute(
        sa.text(
            "DELETE FROM permissions WHERE code IN ("
            "'products.reference.manage', 'products.local.create', 'products.associate', "
            "'products.validate', 'children.delete_assigned', 'trash.manage')"
        )
    )
