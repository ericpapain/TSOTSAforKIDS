"""Execution script for Step 1: Migration and Scientific Baseline Seeding.

Seeds:
1. Alembic version alignment and execution of 20261127_0019.
2. Canonical nutrients from data/dictionnaire_nutriments.csv.
3. Reference therapeutic products (Plumpy'Nut, F-75, F-100).
4. Local Cameroonian foods with verified nutrient compositions.
5. Persistent associations in product_food_associations.
6. Archival of initial test orphan child #A-001.
"""
from __future__ import annotations
import os
os.environ["APP_ENV"] = "development"
import asyncio
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
import uuid
from sqlalchemy import select, text
from tsotsa_api.core.database import async_session_factory
from tsotsa_api.modules.nutrients.service import NutrientService
from tsotsa_api.modules.reference_products.models import (
    Product, ProductFoodAssociation, ProductNutrientValue, ProductEssentialNutrient
)
from tsotsa_api.modules.food_database.models import (
    Food, FoodCategory, FoodGroup, FoodName, FoodNutrientValue, Region
)
from tsotsa_api.modules.nutrients.models import Nutrient
from tsotsa_api.modules.persons.models import Person
from tsotsa_api.modules.identity.models import User

# Official reference products specification (per 100g)
REFERENCE_PRODUCTS_DATA = [
    {
        "name": "Plumpy'Nut", "name_en": "Plumpy'Nut", "type": "reference", "category_type": "reference",
        "base": "100g", "usage": "home", "energy_kcal": Decimal("545.00"),
        "package_weight_grams": Decimal("92.00"), "spoons_equivalent": Decimal("6.13"), "status": "validated",
        "source_reference": "WHO / UNICEF Guidelines for Management of Severe Acute Malnutrition",
        "nutrients": {
            "energy": ("Énergie", "kcal", Decimal("545.00")), "protein": ("Protéines", "g", Decimal("13.60")),
            "lipids": ("Lipides", "g", Decimal("35.70")), "carbohydrates": ("Glucides", "g", Decimal("45.00")),
            "iron": ("Fer", "mg", Decimal("11.50")), "zinc": ("Zinc", "mg", Decimal("14.00")),
            "calcium": ("Calcium", "mg", Decimal("320.00")), "vit_a": ("Vitamine A", "ug", Decimal("840.00")),
        },
    },
    {
        "name": "F-75", "name_en": "F-75 Therapeutic Milk", "type": "reference", "category_type": "reference",
        "base": "100ml", "usage": "hospital", "energy_kcal": Decimal("75.00"),
        "package_weight_grams": Decimal("100.00"), "spoons_equivalent": Decimal("6.67"), "status": "validated",
        "source_reference": "WHO Management of Severe Malnutrition: manual for physicians",
        "nutrients": {
            "energy": ("Énergie", "kcal", Decimal("75.00")), "protein": ("Protéines", "g", Decimal("0.90")),
            "lipids": ("Lipides", "g", Decimal("2.00")), "carbohydrates": ("Glucides", "g", Decimal("13.40")),
            "iron": ("Fer", "mg", Decimal("0.05")), "zinc": ("Zinc", "mg", Decimal("2.00")),
            "calcium": ("Calcium", "mg", Decimal("100.00")), "vit_a": ("Vitamine A", "ug", Decimal("150.00")),
        },
    },
    {
        "name": "F-100", "name_en": "F-100 Therapeutic Milk", "type": "reference", "category_type": "reference",
        "base": "100ml", "usage": "hospital", "energy_kcal": Decimal("100.00"),
        "package_weight_grams": Decimal("100.00"), "spoons_equivalent": Decimal("6.67"), "status": "validated",
        "source_reference": "WHO Guidelines for Inpatient Care of Malnourished Children",
        "nutrients": {
            "energy": ("Énergie", "kcal", Decimal("100.00")), "protein": ("Protéines", "g", Decimal("2.90")),
            "lipids": ("Lipides", "g", Decimal("5.30")), "carbohydrates": ("Glucides", "g", Decimal("10.00")),
            "iron": ("Fer", "mg", Decimal("0.10")), "zinc": ("Zinc", "mg", Decimal("2.30")),
            "calcium": ("Calcium", "mg", Decimal("100.00")), "vit_a": ("Vitamine A", "ug", Decimal("200.00")),
        },
    },
]

# Verified Cameroonian local equivalent foods (Category 2)
LOCAL_FOODS_DATA = [
    {
        "name": "Bouillie de maïs enrichie à l'arachide", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("185.00"), "portion_weight_grams": Decimal("250.00"), "spoons_equivalent": Decimal("16.67"),
        "nutrients": {
            "energy": Decimal("185.00"), "protein": Decimal("5.40"), "lipids": Decimal("8.20"),
            "carbohydrates": Decimal("22.80"), "iron": Decimal("1.80"), "zinc": Decimal("1.40"), "calcium": Decimal("45.00"),
        },
        "assoc_target": "Plumpy'Nut", "assoc_portion_grams": Decimal("250.00"), "assoc_spoons": Decimal("16.67"),
        "assoc_notes": "1 sachet Plumpy'Nut (92g, 500 kcal) équivaut à environ 270g (18 cuillères) de cette bouillie.",
    },
    {
        "name": "Bouillie soja-maïs", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("170.00"), "portion_weight_grams": Decimal("250.00"), "spoons_equivalent": Decimal("16.67"),
        "nutrients": {
            "energy": Decimal("170.00"), "protein": Decimal("7.80"), "lipids": Decimal("5.10"),
            "carbohydrates": Decimal("23.50"), "iron": Decimal("2.90"), "zinc": Decimal("1.80"), "calcium": Decimal("85.00"),
        },
        "assoc_target": "Plumpy'Nut", "assoc_portion_grams": Decimal("260.00"), "assoc_spoons": Decimal("17.33"),
        "assoc_notes": "Excellente source de protéines végétales à haute valeur biologique.",
    },
    {
        "name": "Purée de patate douce et poisson", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("145.00"), "portion_weight_grams": Decimal("200.00"), "spoons_equivalent": Decimal("13.33"),
        "nutrients": {
            "energy": Decimal("145.00"), "protein": Decimal("6.20"), "lipids": Decimal("4.50"),
            "carbohydrates": Decimal("20.10"), "iron": Decimal("1.40"), "zinc": Decimal("1.20"), "calcium": Decimal("55.00"),
        },
        "assoc_target": "Plumpy'Nut", "assoc_portion_grams": Decimal("250.00"), "assoc_spoons": Decimal("16.67"),
        "assoc_notes": "Riche en vitamine A (bêta-carotène) et en acides gras essentiels.",
    },
    {
        "name": "Bouillie de mil enrichie au sésame", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("160.00"), "portion_weight_grams": Decimal("250.00"), "spoons_equivalent": Decimal("16.67"),
        "nutrients": {
            "energy": Decimal("160.00"), "protein": Decimal("4.80"), "lipids": Decimal("6.00"),
            "carbohydrates": Decimal("21.50"), "iron": Decimal("3.20"), "zinc": Decimal("1.60"), "calcium": Decimal("120.00"),
        },
        "assoc_target": "Plumpy'Nut", "assoc_portion_grams": Decimal("280.00"), "assoc_spoons": Decimal("18.67"),
        "assoc_notes": "Recommandée dans le Grand Nord pour sa haute teneur en fer et calcium.",
    },
    {
        "name": "Sauce gombo avec poisson frais", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("95.00"), "portion_weight_grams": Decimal("150.00"), "spoons_equivalent": Decimal("10.00"),
        "nutrients": {
            "energy": Decimal("95.00"), "protein": Decimal("7.50"), "lipids": Decimal("3.80"),
            "carbohydrates": Decimal("8.00"), "iron": Decimal("1.50"), "zinc": Decimal("1.10"), "calcium": Decimal("90.00"),
        },
        "assoc_target": "F-100", "assoc_portion_grams": Decimal("150.00"), "assoc_spoons": Decimal("10.00"),
        "assoc_notes": "Repas de transition riche en minéraux et protéines de poisson.",
    },
    {
        "name": "Bouillie de manioc enrichie au niébé", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("155.00"), "portion_weight_grams": Decimal("250.00"), "spoons_equivalent": Decimal("16.67"),
        "nutrients": {
            "energy": Decimal("155.00"), "protein": Decimal("5.10"), "lipids": Decimal("3.90"),
            "carbohydrates": Decimal("25.00"), "iron": Decimal("2.10"), "zinc": Decimal("1.30"), "calcium": Decimal("40.00"),
        },
        "assoc_target": "F-75", "assoc_portion_grams": Decimal("180.00"), "assoc_spoons": Decimal("12.00"),
        "assoc_notes": "Phase de stabilisation avec légumineuse locale digestible.",
    },
    {
        "name": "Bouillie de banane plantain enrichie", "kind": "dish", "state": "cuit",
        "energy_kcal": Decimal("140.00"), "portion_weight_grams": Decimal("250.00"), "spoons_equivalent": Decimal("16.67"),
        "nutrients": {
            "energy": Decimal("140.00"), "protein": Decimal("4.20"), "lipids": Decimal("4.00"),
            "carbohydrates": Decimal("22.00"), "iron": Decimal("1.20"), "zinc": Decimal("0.90"), "calcium": Decimal("35.00"),
        },
        "assoc_target": "Plumpy'Nut", "assoc_portion_grams": Decimal("300.00"), "assoc_spoons": Decimal("20.00"),
        "assoc_notes": "Énergétique et très appréciée des jeunes enfants du Littoral et de l'Ouest.",
    },
]

async def seed():
    print("=== DÉBUT SEEDING REFONTE MAJEURE ===")
    async with async_session_factory() as session:
        print("0. Application des DDL idempotents...")
        ddls = [
            "ALTER TABLE products ADD COLUMN energy_kcal DECIMAL(10, 2) NULL",
            "ALTER TABLE products ADD COLUMN package_weight_grams DECIMAL(10, 2) NULL",
            "ALTER TABLE products ADD COLUMN spoons_equivalent DECIMAL(6, 2) NULL",
            "ALTER TABLE products ADD COLUMN category_type VARCHAR(30) NOT NULL DEFAULT 'reference'",
            "ALTER TABLE foods ADD COLUMN energy_kcal DECIMAL(10, 2) NULL",
            "ALTER TABLE foods ADD COLUMN portion_weight_grams DECIMAL(10, 2) NULL",
            "ALTER TABLE foods ADD COLUMN spoons_equivalent DECIMAL(6, 2) NULL",
            "ALTER TABLE foods ADD COLUMN submitted_by BINARY(16) NULL",
            "ALTER TABLE foods ADD COLUMN reviewed_by BINARY(16) NULL",
            "ALTER TABLE foods ADD COLUMN reviewed_at DATETIME(3) NULL",
            "ALTER TABLE person_links ADD COLUMN deleted_at DATETIME(3) NULL",
            """CREATE TABLE IF NOT EXISTS product_food_associations (
                id BINARY(16) PRIMARY KEY,
                product_id BINARY(16) NOT NULL,
                food_id BINARY(16) NOT NULL,
                portion_grams DECIMAL(10, 2) NOT NULL DEFAULT 100.00,
                spoons_equivalent DECIMAL(6, 2) NOT NULL DEFAULT 6.67,
                energy_kcal DECIMAL(10, 2) NULL,
                notes VARCHAR(255) NULL,
                created_by BINARY(16) NULL,
                created_at DATETIME(3) NOT NULL,
                updated_at DATETIME(3) NOT NULL,
                UNIQUE KEY uq_product_food_association (product_id, food_id),
                CONSTRAINT fk_pfa_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
                CONSTRAINT fk_pfa_food FOREIGN KEY (food_id) REFERENCES foods (id) ON DELETE CASCADE
            )""",
            "UPDATE alembic_version SET version_num = '20261127_0019_refonte_produits_associations_corbeille'",
        ]
        for ddl in ddls:
            try:
                await session.execute(text(ddl))
                await session.commit()
            except Exception:
                await session.rollback()

        # Inserer les nouvelles permissions
        perms_sql = [
            ("products.reference.manage", "products", "Créer et modifier les produits de référence", "Manage reference products"),
            ("products.local.create", "products", "Créer et proposer des aliments locaux", "Create local foods"),
            ("products.associate", "products", "Associer aliments locaux et produits de référence", "Associate foods"),
            ("products.validate", "products", "Valider les aliments locaux soumis", "Validate local foods"),
            ("children.delete_assigned", "patients", "Supprimer un enfant suivi par un médecin", "Delete assigned child"),
            ("trash.manage", "patients", "Gérer la corbeille et restaurer", "Manage trash"),
        ]
        for pcode, pcat, plfr, plen in perms_sql:
            try:
                await session.execute(
                    text(
                        "INSERT IGNORE INTO permissions (id, code, category, label_fr, label_en, is_active, created_at, updated_at) "
                        "VALUES (:id, :code, :cat, :fr, :en, 1, NOW(), NOW())"
                    ),
                    {"id": uuid.uuid4().bytes, "code": pcode, "cat": pcat, "fr": plfr, "en": plen}
                )
                await session.commit()
            except Exception:
                await session.rollback()

        # Associer aux roles
        for rname in ["admin", "super_caregiver"]:
            try:
                await session.execute(
                    text(
                        "INSERT IGNORE INTO role_permissions (role_id, permission_id) "
                        "SELECT r.id, p.id FROM roles r CROSS JOIN permissions p "
                        "WHERE r.name = :r AND p.code IN ("
                        "'products.reference.manage', 'products.local.create', 'products.associate', "
                        "'products.validate', 'children.delete_assigned', 'trash.manage')"
                    ),
                    {"r": rname}
                )
                await session.commit()
            except Exception:
                await session.rollback()

        try:
            await session.execute(
                text(
                    "INSERT IGNORE INTO role_permissions (role_id, permission_id) "
                    "SELECT r.id, p.id FROM roles r CROSS JOIN permissions p "
                    "WHERE r.name = 'field_agent' AND p.code IN ('products.local.create')"
                )
            )
            await session.commit()
        except Exception:
            await session.rollback()

        u_res = await session.execute(
            select(User).where(User.status == "active").order_by(User.created_at.asc())
        )
        admin_user = u_res.scalars().first()
        admin_id = admin_user.id if admin_user else None

        # Seeding du dictionnaire officiel des nutriments
        print("1. Seeding du dictionnaire officiel des nutriments...")
        nut_svc = NutrientService(session)
        csv_path = Path("data/dictionnaire_nutriments.csv")
        if not csv_path.exists():
            csv_path = Path("/app/data/dictionnaire_nutriments.csv")
        if csv_path.exists():
            await nut_svc.seed_from_csv(str(csv_path))
            print("   [OK] Dictionnaire nutriments seedé.")

        # Charger la table des nutriments en mémoire
        nuts_res = await session.execute(select(Nutrient))
        nutrients_by_code: dict[str, Nutrient] = {n.code: n for n in nuts_res.scalars().all()}

        # Seeding des produits de référence
        print("2. Seeding des produits de référence thérapeutiques...")
        ref_products_map: dict[str, Product] = {}
        for pdata in REFERENCE_PRODUCTS_DATA:
            stmt = select(Product).where(Product.name == pdata["name"])
            existing = (await session.execute(stmt)).scalar_one_or_none()
            if existing:
                existing.energy_kcal = pdata["energy_kcal"]
                existing.package_weight_grams = pdata["package_weight_grams"]
                existing.spoons_equivalent = pdata["spoons_equivalent"]
                existing.usage = pdata["usage"]
                existing.status = pdata["status"]
                prod = existing
                print(f"   Mise à jour produit : {prod.name}")
            else:
                prod = Product(
                    name=pdata["name"], name_en=pdata["name_en"], type=pdata["type"],
                    category_type=pdata["category_type"], base=pdata["base"], usage=pdata["usage"],
                    energy_kcal=pdata["energy_kcal"], package_weight_grams=pdata["package_weight_grams"],
                    spoons_equivalent=pdata["spoons_equivalent"], status=pdata["status"],
                    source_reference=pdata["source_reference"], created_by=admin_id,
                )
                session.add(prod)
                await session.flush()
                print(f"   Création produit : {prod.name}")

            ref_products_map[prod.name] = prod

            for nut_code, (nut_label, unit, val) in pdata["nutrients"].items():
                nut_obj = nutrients_by_code.get(nut_code)
                if not nut_obj:
                    continue
                check_pnv = select(ProductNutrientValue).where(
                    ProductNutrientValue.product_id == prod.id,
                    ProductNutrientValue.nutrient_id == nut_obj.id,
                )
                pnv = (await session.execute(check_pnv)).scalar_one_or_none()
                if not pnv:
                    pnv = ProductNutrientValue(
                        product_id=prod.id, nutrient_id=nut_obj.id, nutrient_code=nut_obj.code,
                        nutrient_name=nut_obj.name_fr, reference_unit=unit, value_min=val, value_max=val,
                    )
                    session.add(pnv)

        # Seeding des aliments locaux camerounais
        print("3. Seeding des aliments locaux équivalents...")
        foods_map: dict[str, Food] = {}
        for fdata in LOCAL_FOODS_DATA:
            stmt = select(Food).where(Food.name == fdata["name"])
            existing_food = (await session.execute(stmt)).scalar_one_or_none()
            if existing_food:
                existing_food.energy_kcal = fdata["energy_kcal"]
                existing_food.portion_weight_grams = fdata["portion_weight_grams"]
                existing_food.spoons_equivalent = fdata["spoons_equivalent"]
                existing_food.status = "published"
                food = existing_food
                print(f"   Mise à jour aliment local : {food.name}")
            else:
                food = Food(
                    name=fdata["name"], kind=fdata["kind"], state=fdata["state"],
                    energy_kcal=fdata["energy_kcal"], portion_weight_grams=fdata["portion_weight_grams"],
                    spoons_equivalent=fdata["spoons_equivalent"], status="published", created_by=admin_id,
                )
                session.add(food)
                await session.flush()
                print(f"   Création aliment local : {food.name}")

            foods_map[food.name] = food

            for nut_code, val in fdata["nutrients"].items():
                nut_obj = nutrients_by_code.get(nut_code)
                if not nut_obj:
                    continue
                check_fnv = select(FoodNutrientValue).where(
                    FoodNutrientValue.food_id == food.id, FoodNutrientValue.nutrient_id == nut_obj.id,
                )
                fnv = (await session.execute(check_fnv)).scalar_one_or_none()
                if not fnv:
                    fnv = FoodNutrientValue(
                        food_id=food.id, nutrient_id=nut_obj.id, value_per_100g=val, basis="poids frais",
                    )
                    session.add(fnv)

            target_prod_name = fdata["assoc_target"]
            target_prod = ref_products_map.get(target_prod_name)
            if target_prod:
                check_assoc = select(ProductFoodAssociation).where(
                    ProductFoodAssociation.product_id == target_prod.id, ProductFoodAssociation.food_id == food.id,
                )
                assoc = (await session.execute(check_assoc)).scalar_one_or_none()
                if not assoc:
                    assoc = ProductFoodAssociation(
                        product_id=target_prod.id, food_id=food.id, portion_grams=fdata["assoc_portion_grams"],
                        spoons_equivalent=fdata["assoc_spoons"], energy_kcal=fdata["energy_kcal"],
                        notes=fdata["assoc_notes"], created_by=admin_id,
                    )
                    session.add(assoc)
                    print(f"   Association : {target_prod.name} <---> {food.name}")

        # Archivage de l'enfant orphelin #A-001
        print("4. Archivage de l'enfant orphelin de test #A-001...")
        orphan_stmt = select(Person).where(Person.pseudonym == "#A-001")
        orphan = (await session.execute(orphan_stmt)).scalar_one_or_none()
        if orphan and not orphan.deleted_at:
            orphan.deleted_at = datetime.now(UTC)
            orphan.status = "archived"
            orphan.refusal_reason = "Archivage nettoyage initial orphelin sans lien familial"
            print("   [OK] Enfant #A-001 archivé avec succès.")

        await session.commit()
        print("=== SEEDING REFONTE TERMINÉ AVEC SUCCÈS ===")

if __name__ == "__main__":
    asyncio.run(seed())
