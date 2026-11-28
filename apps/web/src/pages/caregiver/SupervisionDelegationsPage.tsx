/* eslint-disable i18next/no-literal-string */
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { DataTable } from "../../components/DataTable";
import {
  listActiveDoctors,
  listActiveFieldAgents,
  grantPermission,
  revokePermission,
  type DoctorUser,
  type FieldAgentUser,
} from "../../api/persons";

export const SupervisionDelegationsPage: React.FC = () => {
  const { t } = useTranslation("caregiver");
  const [activeTab, setActiveTab] = useState<"caregivers" | "field_agents">("caregivers");
  const [caregivers, setCaregivers] = useState<DoctorUser[]>([]);
  const [fieldAgents, setFieldAgents] = useState<FieldAgentUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAllStaff = async () => {
    setIsLoading(true);
    try {
      const [docsRes, agentsRes] = await Promise.allSettled([
        listActiveDoctors(),
        listActiveFieldAgents(),
      ]);
      if (docsRes.status === "fulfilled") setCaregivers(docsRes.value);
      if (agentsRes.status === "fulfilled") setFieldAgents(agentsRes.value);
    } catch {
      // offline / fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAllStaff();
  }, []);

  const handleToggleDoctor = async (
    caregiverId: string,
    key: "canReadAll" | "canAssign" | "canValidateStaff" | "canManageTrash"
  ) => {
    const permMap = {
      canReadAll: "patients.read_all",
      canAssign: "patients.assign",
      canValidateStaff: "staff.validate",
      canManageTrash: "trash.manage",
    };
    const permCode = permMap[key];
    const target = caregivers.find((c) => c.id === caregiverId);
    if (!target) return;

    const willEnable = !target[key];

    // Optimistic UI update
    setCaregivers((prev) =>
      prev.map((c) => (c.id === caregiverId ? { ...c, [key]: willEnable } : c))
    );

    try {
      if (willEnable) {
        await grantPermission(caregiverId, permCode);
        setStatusMsg(`Droit '${permCode}' accordé à ${target.name}.`);
      } else {
        await revokePermission(caregiverId, permCode);
        setStatusMsg(`Droit '${permCode}' retiré de ${target.name}.`);
      }
    } catch {
      setStatusMsg("Erreur lors de la mise à jour des droits.");
      await loadAllStaff();
    }
  };

  const handleToggleFieldAgent = async (
    agentId: string,
    key: "canCreateLocalProducts" | "canManageTrash" | "canDeleteAssigned"
  ) => {
    const permMap = {
      canCreateLocalProducts: "products.local.create",
      canManageTrash: "trash.manage",
      canDeleteAssigned: "children.delete_assigned",
    };
    const permCode = permMap[key];
    const target = fieldAgents.find((a) => a.id === agentId);
    if (!target) return;

    const willEnable = !target[key];

    // Optimistic UI update
    setFieldAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, [key]: willEnable } : a))
    );

    try {
      if (willEnable) {
        await grantPermission(agentId, permCode);
        setStatusMsg(`Droit '${permCode}' accordé à l'agent ${target.name}.`);
      } else {
        await revokePermission(agentId, permCode);
        setStatusMsg(`Droit '${permCode}' retiré de l'agent ${target.name}.`);
      }
    } catch {
      setStatusMsg("Erreur lors de la mise à jour des droits.");
      await loadAllStaff();
    }
  };

  const doctorColumns = [
    {
      header: t("supervision.colCaregiver"),
      render: (r: DoctorUser) => (
        <div className="flex flex-col">
          <span className="font-semibold text-text-primary">{r.name}</span>
          <span className="text-xs text-text-muted">{r.email}</span>
        </div>
      ),
    },
    {
      header: "Spécialité & Structure",
      render: (r: DoctorUser) => (
        <div className="flex flex-col">
          <span className="text-xs font-medium text-text-primary">{r.specialty}</span>
          <span className="text-[11px] text-text-secondary">{r.facility}</span>
        </div>
      ),
    },
    {
      header: "Statut hiérarchique",
      render: (r: DoctorUser) => (
        <span
          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
            r.is_super_caregiver
              ? "bg-purple-100 text-purple-800"
              : "bg-blue-100 text-blue-800"
          }`}
        >
          {r.is_super_caregiver ? "Super-Soignant" : "Soignant"}
        </span>
      ),
    },
    {
      header: "Lecture globale",
      render: (r: DoctorUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canReadAll)}
            onChange={() => handleToggleDoctor(r.id, "canReadAll")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
          />
          <span className="text-[11px] text-text-secondary">Tous patients</span>
        </label>
      ),
    },
    {
      header: "Attribution",
      render: (r: DoctorUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canAssign)}
            onChange={() => handleToggleDoctor(r.id, "canAssign")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
          />
          <span className="text-[11px] text-text-secondary">Attribution</span>
        </label>
      ),
    },
    {
      header: "Validation Staff",
      render: (r: DoctorUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canValidateStaff)}
            onChange={() => handleToggleDoctor(r.id, "canValidateStaff")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
          />
          <span className="text-[11px] text-text-secondary">Validation</span>
        </label>
      ),
    },
    {
      header: "Corbeille",
      render: (r: DoctorUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canManageTrash)}
            onChange={() => handleToggleDoctor(r.id, "canManageTrash")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
          />
          <span className="text-[11px] text-text-secondary">Corbeille</span>
        </label>
      ),
    },
  ];

  const agentColumns = [
    {
      header: "Agent de terrain",
      render: (r: FieldAgentUser) => (
        <div className="flex flex-col">
          <span className="font-semibold text-text-primary">{r.name}</span>
          <span className="text-xs text-text-muted">{r.email}</span>
        </div>
      ),
    },
    {
      header: "Zone & Localité",
      render: (r: FieldAgentUser) => (
        <div className="flex flex-col">
          <span className="text-xs font-medium text-text-primary">{r.locality}</span>
          <span className="text-[11px] text-text-secondary">Région {r.region}</span>
        </div>
      ),
    },
    {
      header: "Ajout produits locaux",
      render: (r: FieldAgentUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canCreateLocalProducts)}
            onChange={() => handleToggleFieldAgent(r.id, "canCreateLocalProducts")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
            data-testid={`checkbox-perm-product-${r.id}`}
          />
          <span className="text-[11px] text-text-secondary">Création aliments locaux</span>
        </label>
      ),
    },
    {
      header: "Corbeille & Archivage",
      render: (r: FieldAgentUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canManageTrash)}
            onChange={() => handleToggleFieldAgent(r.id, "canManageTrash")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
          />
          <span className="text-[11px] text-text-secondary">Gestion corbeille</span>
        </label>
      ),
    },
    {
      header: "Suppression dérogatoire",
      render: (r: FieldAgentUser) => (
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(r.canDeleteAssigned)}
            onChange={() => handleToggleFieldAgent(r.id, "canDeleteAssigned")}
            className="w-4 h-4 text-primary rounded cursor-pointer"
          />
          <span className="text-[11px] text-text-secondary">Enfants assignés</span>
        </label>
      ),
    },
  ];

  return (
    <div className="space-y-6" data-testid="supervision-delegations-page">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Gestion des droits & délégations</h1>
          <p className="text-xs text-text-secondary mt-1">
            Gouvernance décentralisée : accordez ou révoquez des privilèges spécifiques par profil et utilisateur.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadAllStaff}>
          Actualiser
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("caregivers")}
          data-testid="tab-caregiver-delegations"
          className={`pb-2.5 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "caregivers"
              ? "border-primary text-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          }`}
        >
          Médecins & Personnel Soignant ({caregivers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("field_agents")}
          data-testid="tab-agent-delegations"
          className={`pb-2.5 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "field_agents"
              ? "border-primary text-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          }`}
        >
          Agents de Terrain ({fieldAgents.length})
        </button>
      </div>

      {statusMsg && (
        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded text-xs font-semibold text-blue-800">
          {statusMsg}
        </div>
      )}

      <Card className="p-4">
        {isLoading ? (
          <div className="text-center py-12 text-text-muted text-sm">Chargement des utilisateurs...</div>
        ) : activeTab === "caregivers" ? (
          caregivers.length === 0 ? (
            <div className="text-center py-12 text-text-muted text-sm" data-testid="empty-delegations-notice">
              Aucun soignant enregistré.
            </div>
          ) : (
            <DataTable data={caregivers} columns={doctorColumns} keyExtractor={(r) => r.id} />
          )
        ) : fieldAgents.length === 0 ? (
          <div className="text-center py-12 text-text-muted text-sm" data-testid="empty-agents-notice">
            Aucun agent de terrain enregistré.
          </div>
        ) : (
          <DataTable data={fieldAgents} columns={agentColumns} keyExtractor={(r) => r.id} />
        )}
      </Card>
    </div>
  );
};
