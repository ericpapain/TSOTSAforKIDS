import asyncio
import os
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text

async def main():
    db_url = os.environ.get("DATABASE_URL", "mysql+aiomysql://tsotsa_app:TsotsaApp2026Secret!@tsotsa-mysql-prod:3306/tsotsa_prod")
    if not db_url.startswith("mysql+aiomysql://"):
        db_url = db_url.replace("mysql+pymysql://", "mysql+aiomysql://").replace("mysql://", "mysql+aiomysql://")
    engine = create_async_engine(db_url)
    async with engine.connect() as conn:
        res = await conn.execute(text("""
            SELECT 
                HEX(p.id) as id_hex,
                p.first_name,
                p.pseudonym,
                p.status,
                p.created_at,
                HEX(pl.user_id) as parent_user_id_hex,
                ui.email as parent_email,
                u.display_name as parent_name,
                pl.relation,
                HEX(pc.primary_caregiver_id) as doctor_id_hex,
                doc.display_name as doctor_name
            FROM persons p
            LEFT JOIN person_links pl ON p.id = pl.person_id
            LEFT JOIN users u ON pl.user_id = u.id
            LEFT JOIN user_identities ui ON u.id = ui.user_id AND ui.provider = 'email'
            LEFT JOIN person_care pc ON p.id = pc.person_id AND pc.ended_at IS NULL
            LEFT JOIN users doc ON pc.primary_caregiver_id = doc.id
            ORDER BY p.created_at ASC
        """))
        rows = res.fetchall()
        print(f"Total persons found: {len(rows)}")
        orphans = []
        for r in rows:
            print(f"- [{r.pseudonym or 'NO_CODE'}] {r.first_name} | status: {r.status} | parent: {r.parent_name} ({r.parent_email}) | doctor: {r.doctor_name}")
            if not r.parent_user_id_hex:
                orphans.append(r)
        print(f"\nTotal orphan children: {len(orphans)}")
        for o in orphans:
            print(f"  ORPHAN: ID={o.id_hex} Name={o.first_name} Status={o.status} CreatedAt={o.created_at}")

asyncio.run(main())
