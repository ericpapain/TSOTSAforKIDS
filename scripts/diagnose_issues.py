import os
os.environ["APP_ENV"] = "development"
import asyncio
import traceback
from datetime import date
import tsotsa_api
print("tsotsa_api module path:", tsotsa_api.__file__)
from tsotsa_api.core.database import async_session_factory
from sqlalchemy import select
from tsotsa_api.modules.identity.models import User, UserRole, Role
from tsotsa_api.modules.persons.validation_service import PatientValidationService
from tsotsa_api.modules.persons.field_agent_router import (
    FamilyEnrollmentRequest,
    ChildEnrollmentItem,
    enroll_family_from_field
)

async def test():
    async with async_session_factory() as session:
        print("=== 1. TEST LIST ALL PATIENTS ===")
        # Find Dr Sarah Ngo
        res = await session.execute(select(User).where(User.display_name.like("%Sarah%")))
        sarah = res.scalar_one_or_none()
        if not sarah:
            print("Sarah Ngo NOT FOUND!")
        else:
            print(f"Sarah Ngo found: {sarah.id} ({sarah.display_name})")
            svc = PatientValidationService(session)
            try:
                print("PatientValidationService methods:", [m for m in dir(svc) if not m.startswith("_")])
                patients = await svc.list_all_patients(sarah)
                print(f"list_all_patients returned {len(patients)} items:")
                for p in patients[:5]:
                    print("  ", p)
            except Exception as e:
                print("Error in list_all_patients:")
                traceback.print_exc()

        print("\n=== 2. TEST FIELD AGENT ENROLLMENT ===")
        # Find a field agent user
        fa_stmt = (
            select(User)
            .join(UserRole, User.id == UserRole.user_id)
            .join(Role, UserRole.role_id == Role.id)
            .where(Role.name == "field_agent")
        )
        fa_res = await session.execute(fa_stmt)
        agent = fa_res.scalars().first()
        if not agent:
            print("No field agent found, finding any user...")
            u_res = await session.execute(select(User))
            agent = u_res.scalars().first()
        print(f"Using agent: {agent.id} ({agent.display_name})")

        payload = FamilyEnrollmentRequest(
            parent_first_name="Raissa",
            parent_last_name="Guedia Mejiozem EPSE Meaztio",
            parent_email="guediaraissa@gmil.com",
            parent_phone="0753546312",
            parent_password="Tsotsa2026!Famille",
            region_id="LT",
            locality="LKMMNL",
            children=[
                ChildEnrollmentItem(
                    first_name="Eric Papain",
                    birth_date=date(2026, 11, 14),
                    sex="M",
                    weight_kg=0.8,
                ),
                ChildEnrollmentItem(
                    first_name="LKKL",
                    birth_date=date(2026, 11, 11),
                    sex="M",
                    weight_kg=1.4,
                ),
            ]
        )
        try:
            res_enroll = await enroll_family_from_field(payload, agent, session)
            print("Enrollment success:", res_enroll)
        except Exception as e:
            print("Error in enroll_family_from_field:")
            traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test())
