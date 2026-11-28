"""FastAPI endpoints for identity, authentication, and session management."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from tsotsa_api.core.database import get_db_session
from tsotsa_api.core.security import hash_password, verify_password
from tsotsa_api.modules.identity.dependencies import get_current_user
from tsotsa_api.modules.identity.models import User, UserIdentity
from tsotsa_api.modules.identity.permissions_repo import PermissionsRepository
from tsotsa_api.modules.identity.repository import IdentityRepository
from tsotsa_api.modules.identity.schemas import (
    ChangePasswordRequest,
    EmailLoginRequest,
    EmailRegisterRequest,
    EmailVerifyRequest,
    FullProfileUpdateRequest,
    GoogleLoginRequest,
    LogoutRequest,
    MessageResponse,
    OtpRequestResponse,
    PasswordForgotRequest,
    PasswordResetRequest,
    PhoneOtpRequest,
    PhoneOtpVerifyRequest,
    TokenRefreshRequest,
    TokenResponse,
    UserProfileResponse,
    UserProfileUpdateRequest,
)
from tsotsa_api.modules.identity.service import IdentityService

router = APIRouter(prefix="/auth", tags=["auth"])
profile_router = APIRouter(tags=["profile"])


def get_client_ip(request: Request) -> str:
    """Extract client IP address for rate limiting."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "127.0.0.1"


def get_identity_service(db: AsyncSession = Depends(get_db_session)) -> IdentityService:
    """Dependency provider for IdentityService."""
    repo = IdentityRepository(db)
    return IdentityService(repository=repo)


@router.post(
    "/google",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Connexion Google Identity",
)
async def google_login(
    payload: GoogleLoginRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> TokenResponse:
    """Authenticate or register user with a verified Google Identity token."""
    ip = get_client_ip(request)
    return await service.authenticate_google(id_token_str=payload.id_token, ip_address=ip)


@router.post(
    "/phone/request",
    response_model=OtpRequestResponse,
    status_code=status.HTTP_200_OK,
    summary="Demande de code OTP par SMS",
)
async def request_phone_otp(
    payload: PhoneOtpRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> OtpRequestResponse:
    """Send a 6-digit one-time password code to a phone number via SMS."""
    ip = get_client_ip(request)
    return await service.request_phone_otp(phone_e164=payload.phone_e164, ip_address=ip)


@router.post(
    "/phone/verify",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Validation du code OTP par SMS",
)
async def verify_phone_otp(
    payload: PhoneOtpVerifyRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> TokenResponse:
    """Validate SMS OTP code and log in or create a user account."""
    ip = get_client_ip(request)
    return await service.verify_phone_otp(
        phone_e164=payload.phone_e164,
        code=payload.code,
        display_name=payload.display_name,
        ip_address=ip,
    )


@router.post(
    "/email/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Inscription par e-mail et mot de passe",
)
async def register_email(
    payload: EmailRegisterRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> MessageResponse:
    """Create a new account with email and password and issue verification token."""
    ip = get_client_ip(request)
    reg_data = payload.model_dump()
    await service.register_email(**reg_data, ip_address=ip)
    return MessageResponse(
        message="Compte créé avec succès. Un e-mail de confirmation vous a été envoyé."
    )


@router.post(
    "/email/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Connexion par e-mail et mot de passe",
)
async def login_email(
    payload: EmailLoginRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> TokenResponse:
    """Authenticate user with email and bcrypt-hashed password."""
    ip = get_client_ip(request)
    return await service.login_email(
        email=payload.email,
        password=payload.password,
        ip_address=ip,
    )


@router.post(
    "/email/verify",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Vérification de l'adresse e-mail",
)
async def verify_email(
    payload: EmailVerifyRequest,
    service: IdentityService = Depends(get_identity_service),
) -> MessageResponse:
    """Confirm user email address via single-use token."""
    await service.verify_email_token(token_str=payload.token)
    return MessageResponse(message="Adresse e-mail vérifiée avec succès.")


@router.post(
    "/password/forgot",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Demande de réinitialisation de mot de passe",
)
async def forgot_password(
    payload: PasswordForgotRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> MessageResponse:
    """Generate reset token. Returns identical message whether email exists or not."""
    ip = get_client_ip(request)
    await service.request_password_reset(email=payload.email, ip_address=ip)
    return MessageResponse(
        message="Si un compte correspond à cet e-mail, un lien de réinitialisation a été envoyé."
    )


@router.post(
    "/password/reset",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Réinitialisation du mot de passe",
)
async def reset_password(
    payload: PasswordResetRequest,
    request: Request,
    service: IdentityService = Depends(get_identity_service),
) -> MessageResponse:
    """Apply new password using valid reset token and revoke active sessions."""
    ip = get_client_ip(request)
    await service.reset_password(
        token_str=payload.token,
        new_password=payload.new_password,
        ip_address=ip,
    )
    return MessageResponse(message="Votre mot de passe a été modifié avec succès.")


@router.post(
    "/refresh",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Rafraîchissement des jetons",
)
async def refresh_token(
    payload: TokenRefreshRequest,
    service: IdentityService = Depends(get_identity_service),
) -> TokenResponse:
    """Rotate refresh token and issue new 15-minute access token."""
    return await service.refresh_access_token(refresh_token_str=payload.refresh_token)


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Déconnexion",
)
async def logout(
    payload: LogoutRequest,
    service: IdentityService = Depends(get_identity_service),
) -> MessageResponse:
    """Revoke refresh token session."""
    await service.revoke_refresh_token(refresh_token_str=payload.refresh_token)
    return MessageResponse(message="Déconnexion effectuée avec succès.")


async def _build_user_profile_response(user: User, db: AsyncSession) -> UserProfileResponse:
    repo = IdentityRepository(db)
    perm_repo = PermissionsRepository(db)
    roles = await repo.get_user_role_codes(user.id)
    perms = await perm_repo.get_user_permissions(user.id)
    profile = await repo.get_caregiver_profile(user.id)
    is_verified_caregiver = profile.verification_status == "approved" if profile else False
    pref_loc = user.preferred_locale if user.preferred_locale in ("fr", "en") else "fr"

    email: str | None = None
    phone: str | None = None
    for ident in getattr(user, "identities", []):
        if ident.email and not email:
            email = ident.email
        if ident.phone_e164 and not phone:
            phone = ident.phone_e164

    if not phone and profile and profile.phone:
        phone = profile.phone

    return UserProfileResponse(
        id=user.id,
        display_name=user.display_name,
        first_name=user.first_name,
        last_name=user.last_name,
        locality=user.locality,
        language=pref_loc,
        preferred_locale=pref_loc,  # type: ignore[arg-type]
        status=user.status,
        email=email,
        phone=phone,
        roles=roles,
        permissions=sorted(list(perms)),
        is_verified_caregiver=is_verified_caregiver,
    )


@router.get(
    "/me",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Profil de l'utilisateur connecté",
)
@profile_router.get(
    "/me",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Profil de l'utilisateur connecté",
)
async def get_me(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    """Return identity, roles, and preferred_locale of current authenticated user."""
    return await _build_user_profile_response(user, db)


@router.patch(
    "/me",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Mise à jour du profil et de la langue préférée",
)
@profile_router.patch(
    "/me",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Mise à jour du profil et de la langue préférée",
)
async def patch_me(
    payload: UserProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    """Update preferred_locale and/or display_name of current authenticated user."""
    repo = IdentityRepository(db)
    updated_user = await repo.update_user_profile(
        user_id=user.id,
        preferred_locale=payload.preferred_locale,
        display_name=payload.display_name,
    )
    return await _build_user_profile_response(updated_user or user, db)


@router.put(
    "/me/profile",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Mise à jour complète des informations personnelles",
)
@profile_router.put(
    "/me/profile",
    response_model=UserProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Mise à jour complète des informations personnelles",
)
async def update_full_profile(
    payload: FullProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> UserProfileResponse:
    """Update first_name, last_name, phone, locality and preferred_locale."""
    repo = IdentityRepository(db)
    if payload.first_name is not None:
        user.first_name = payload.first_name.strip()
    if payload.last_name is not None:
        user.last_name = payload.last_name.strip()
    if payload.first_name or payload.last_name:
        parts = [p for p in [user.first_name, user.last_name] if p]
        if parts:
            user.display_name = " ".join(parts)
    if payload.locality is not None:
        user.locality = payload.locality.strip()
    if payload.preferred_locale is not None:
        user.preferred_locale = payload.preferred_locale
        user.language = payload.preferred_locale
    user.updated_at = datetime.now(UTC)

    if payload.phone is not None:
        clean_phone = payload.phone.strip()
        stmt_ident = select(UserIdentity).where(UserIdentity.user_id == user.id)
        res = await db.execute(stmt_ident)
        idents = res.scalars().all()
        if idents:
            idents[0].phone_e164 = clean_phone
            idents[0].updated_at = datetime.now(UTC)
        cg = await repo.get_caregiver_profile(user.id)
        if cg:
            cg.phone = clean_phone
            cg.updated_at = datetime.now(UTC)

    await db.commit()
    await db.refresh(user)
    return await _build_user_profile_response(user, db)


@router.post(
    "/me/change-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Changement de mot de passe",
)
@profile_router.post(
    "/me/change-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Changement de mot de passe",
)
async def change_password(
    payload: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> MessageResponse:
    """Verify old password and update to new bcrypt hashed password."""
    stmt_ident = select(UserIdentity).where(
        UserIdentity.user_id == user.id,
        UserIdentity.password_hash.isnot(None),
    )
    res = await db.execute(stmt_ident)
    identity = res.scalar_one_or_none()
    if not identity:
        stmt_ident2 = select(UserIdentity).where(UserIdentity.user_id == user.id)
        res2 = await db.execute(stmt_ident2)
        identity = res2.scalar_one_or_none()

    if not identity or not identity.password_hash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Aucun mot de passe n'est configuré pour ce compte.",
        )

    if not verify_password(payload.old_password, identity.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ancien mot de passe incorrect.",
        )

    identity.password_hash = hash_password(payload.new_password)
    identity.updated_at = datetime.now(UTC)
    await db.commit()

    return MessageResponse(message="Mot de passe modifié avec succès.")
