/* eslint-disable i18next/no-literal-string */
import React, { useState, useEffect } from "react";
import { Card } from "./Card";
import { Button } from "./Button";
import {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  type UserFullProfile,
} from "../api/profile";
import { useOptionalAuth } from "../api/authContext";

export const ProfileSecurityComponent: React.FC = () => {
  const auth = useOptionalAuth();
  const session = auth?.session;
  const setSession = auth?.setSession;
  const [profile, setProfile] = useState<UserFullProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Edit personal info state
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [locality, setLocality] = useState("");
  const [infoSuccess, setInfoSuccess] = useState<string | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);

  // Change password state
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [isChangingPwd, setIsChangingPwd] = useState(false);

  const fetchProfile = async () => {
    setIsLoading(true);
    try {
      const data = await getMyProfile();
      setProfile(data);
      setFirstName(data.first_name || "");
      setLastName(data.last_name || "");
      setPhone(data.phone || "");
      setLocality(data.locality || "");
    } catch {
      // offline fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchProfile();
  }, []);

  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoError(null);
    setInfoSuccess(null);
    try {
      const updated = await updateMyProfile({
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
        phone: phone.trim() || undefined,
        locality: locality.trim() || undefined,
      });
      setProfile(updated);
      setIsEditingInfo(false);
      setInfoSuccess("Vos informations personnelles ont été mises à jour avec succès.");
      if (session && setSession) {
        setSession(
          {
            ...session,
            name: updated.display_name,
            phone: updated.phone || undefined,
          },
          undefined,
          undefined
        );
      }
      setTimeout(() => setInfoSuccess(null), 4000);
    } catch (err) {
      setInfoError("Erreur lors de la mise à jour : " + String(err));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (!oldPassword) {
      setPwdError("Veuillez renseigner votre ancien mot de passe.");
      return;
    }
    if (newPassword.length < 8) {
      setPwdError("Le nouveau mot de passe doit comporter au moins 8 caractères.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError("Le nouveau mot de passe et sa confirmation ne correspondent pas.");
      return;
    }

    setIsChangingPwd(true);
    try {
      const msg = await changeMyPassword(oldPassword, newPassword);
      setPwdSuccess(msg);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwdSuccess(null), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setPwdError(msg);
    } finally {
      setIsChangingPwd(false);
    }
  };

  const getRoleLabel = (roles?: string[]) => {
    const primary = roles?.[0] || session?.role || "parent";
    const map: Record<string, string> = {
      super_caregiver: "Super Soignant / Super Médecin",
      caregiver: "Personnel Soignant / Médecin",
      field_agent: "Agent de terrain",
      parent: "Parent / Famille",
      user: "Parent / Famille",
      admin: "Administrateur technique",
    };
    return map[primary] || primary;
  };

  if (isLoading && !profile && !session) {
    return <div className="text-center py-8 text-sm text-text-secondary">Chargement du profil...</div>;
  }

  return (
    <div className="space-y-6" data-testid="profile-security-component">
      {/* Card 1 : Informations personnelles */}
      <Card className="p-6">
        <div className="flex items-center justify-between pb-4 border-b border-border mb-4">
          <div>
            <h2 className="text-base font-bold text-text-primary">Informations du compte</h2>
            <p className="text-xs text-text-secondary">Vos coordonnées et votre rôle sur la plateforme.</p>
          </div>
          {!isEditingInfo && (
            <Button
              variant="outline"
              size="sm"
              data-testid="btn-edit-profile"
              onClick={() => setIsEditingInfo(true)}
            >
              ✏️ Modifier
            </Button>
          )}
        </div>

        {infoSuccess && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-lg">
            {infoSuccess}
          </div>
        )}
        {infoError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-800 text-xs font-bold rounded-lg">
            {infoError}
          </div>
        )}

        {!isEditingInfo ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-text-muted font-semibold uppercase tracking-wider block mb-1">
                Nom complet
              </span>
              <p className="text-sm font-bold text-text-primary" data-testid="profile-display-name">
                {profile?.display_name || session?.name || "—"}
              </p>
            </div>
            <div>
              <span className="text-text-muted font-semibold uppercase tracking-wider block mb-1">
                Adresse e-mail
              </span>
              <p className="text-sm font-semibold text-text-primary" data-testid="profile-email">
                {profile?.email || session?.email || "—"}
              </p>
            </div>
            <div>
              <span className="text-text-muted font-semibold uppercase tracking-wider block mb-1">
                Téléphone
              </span>
              <p className="text-sm font-semibold text-text-primary" data-testid="profile-phone">
                {profile?.phone || session?.phone || "Non renseigné"}
              </p>
            </div>
            <div>
              <span className="text-text-muted font-semibold uppercase tracking-wider block mb-1">
                Rôle & Profil
              </span>
              <p className="text-sm font-bold text-primary" data-testid="profile-role">
                {getRoleLabel(profile?.roles || (session?.role ? [session.role] : []))}
              </p>
            </div>
            {profile?.locality && (
              <div>
                <span className="text-text-muted font-semibold uppercase tracking-wider block mb-1">
                  Localité
                </span>
                <p className="text-sm font-semibold text-text-primary">{profile.locality}</p>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleUpdateInfo} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Prénom</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                  data-testid="input-edit-first-name"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Nom</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                  data-testid="input-edit-last-name"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Numéro de téléphone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                  data-testid="input-edit-phone"
                  placeholder="+237..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Localité / Ville</label>
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                  data-testid="input-edit-locality"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" type="button" onClick={() => setIsEditingInfo(false)}>
                Annuler
              </Button>
              <Button variant="primary" size="sm" type="submit" data-testid="btn-save-profile">
                Enregistrer les modifications
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Card 2 : Sécurité et Mot de passe */}
      <Card className="p-6">
        <div className="pb-4 border-b border-border mb-4">
          <h2 className="text-base font-bold text-text-primary">Sécurité & Mot de passe</h2>
          <p className="text-xs text-text-secondary">Modifiez votre mot de passe pour sécuriser votre compte.</p>
        </div>

        {pwdSuccess && (
          <div
            data-testid="pwd-success-toast"
            className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-lg"
          >
            {pwdSuccess}
          </div>
        )}
        {pwdError && (
          <div
            data-testid="pwd-error-toast"
            className="mb-4 p-3 bg-red-50 border border-red-200 text-red-800 text-xs font-bold rounded-lg"
          >
            {pwdError}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Ancien mot de passe *
            </label>
            <input
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
              data-testid="input-old-password"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Nouveau mot de passe * (min. 8 caractères)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
              data-testid="input-new-password"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Confirmer le nouveau mot de passe *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
              data-testid="input-confirm-password"
            />
          </div>
          <div className="pt-2">
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={isChangingPwd}
              data-testid="btn-submit-change-password"
            >
              {isChangingPwd ? "Modification en cours..." : "Modifier mon mot de passe"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
