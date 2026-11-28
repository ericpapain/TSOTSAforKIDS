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
        res = await conn.execute(text("SHOW TABLES"))
        tables = [r[0] for r in res.fetchall()]
        print(f"Total tables: {len(tables)}")
        populated = {}
        empty = []
        for t in tables:
            r = await conn.execute(text(f"SELECT COUNT(*) FROM `{t}`"))
            c = r.scalar()
            if c > 0:
                populated[t] = c
            else:
                empty.append(t)
        print("\n--- POPULATED TABLES ---")
        for k, v in sorted(populated.items(), key=lambda x: x[1], reverse=True):
            print(f"  {k}: {v}")
        print("\n--- EMPTY TABLES (0 records) ---")
        for t in sorted(empty):
            print(f"  {t}")

asyncio.run(main())
