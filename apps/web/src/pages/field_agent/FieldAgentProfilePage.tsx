/* eslint-disable i18next/no-literal-string */
import React from "react";
import { ProfileSecurityComponent } from "../../components/ProfileSecurityComponent";

export const FieldAgentProfilePage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-[800px]" data-testid="field-agent-profile-page">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-text-primary">Mon Profil & Sécurité</h1>
          <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
            Mon profil agent
          </span>
          <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
            Agent de terrain
          </span>
        </div>
        <p className="text-xs text-text-secondary mt-1">
          Consultez et modifiez vos informations d'agent de terrain et gérez votre mot de passe.
        </p>
      </div>

      <ProfileSecurityComponent />
    </div>
  );
};

export default FieldAgentProfilePage;
