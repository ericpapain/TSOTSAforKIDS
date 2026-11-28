/* eslint-disable i18next/no-literal-string */
import React, { useState, useEffect } from "react";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { DataTable } from "../../components/DataTable";
import {
  listEnrolledFamilies,
  getFamiliesTree,
  updateEnrolledChild,
  deleteEnrolledChild,
  type EnrolledChild,
  type FamilyTreeNode,
  type FamilyTreeChild,
} from "../../api/fieldAgent";
import { EnrollFamilyModal } from "./EnrollFamilyModal";

export const FieldAgentFamiliesPage: React.FC = () => {
  const [childrenList, setChildrenList] = useState<EnrolledChild[]>([]);
  const [familiesTree, setFamiliesTree] = useState<FamilyTreeNode[]>([]);
  const [viewMode, setViewMode] = useState<"tree" | "table">("tree");
  const [isLoading, setIsLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Edit child modal
  const [editingChild, setEditingChild] = useState<EnrolledChild | FamilyTreeChild | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editSex, setEditSex] = useState<"M" | "F">("M");

  const fetchFamilies = async () => {
    setIsLoading(true);
    try {
      const [tableData, treeData] = await Promise.all([
        listEnrolledFamilies(),
        getFamiliesTree(),
      ]);
      setChildrenList(tableData);
      setFamiliesTree(treeData);
    } catch {
      // fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchFamilies();
  }, []);

  const handleOpenEdit = (child: EnrolledChild | FamilyTreeChild) => {
    setEditingChild(child);
    setEditFirstName(child.first_name);
    setEditBirthDate(child.birth_date);
    setEditSex(child.sex);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChild) return;
    try {
      await updateEnrolledChild(editingChild.id, {
        first_name: editFirstName,
        birth_date: editBirthDate,
        sex: editSex,
      });
      setEditingChild(null);
      await fetchFamilies();
    } catch (err) {
      alert("Erreur lors de la modification : " + String(err));
    }
  };

  const handleDeleteChild = async (id: string, name: string, isLocked?: boolean) => {
    if (isLocked) {
      alert("Suppression verrouillée : ce dossier est déjà pris en charge par un médecin ou soignant.");
      return;
    }
    if (!confirm(`Supprimer le dossier de ${name} ?`)) return;
    try {
      await deleteEnrolledChild(id);
      await fetchFamilies();
    } catch (err) {
      alert("Erreur lors de la suppression : " + String(err));
    }
  };

  const columns = [
    {
      header: "Dossier",
      accessor: "pseudonym" as const,
      render: (row: EnrolledChild) => (
        <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded">
          {row.pseudonym}
        </span>
      ),
    },
    {
      header: "Enfant",
      render: (row: EnrolledChild) => (
        <div>
          <div className="font-semibold text-text-primary text-sm">{row.first_name}</div>
          <div className="text-[11px] text-text-secondary">
            {row.sex === "M" ? "Garçon" : "Fille"} • {row.birth_date}
          </div>
        </div>
      ),
    },
    {
      header: "Parent & Contact",
      render: (row: EnrolledChild) => (
        <div>
          <div className="font-medium text-xs text-text-primary">{row.parent_name || "Parent"}</div>
          <div className="text-[11px] text-text-muted">{row.parent_phone || "—"}</div>
        </div>
      ),
    },
    {
      header: "Médecin assigné",
      render: (row: EnrolledChild) => (
        <span className="text-xs text-text-secondary">
          {row.assigned_doctor_name ? `🩺 ${row.assigned_doctor_name}` : "En attente d'attribution"}
        </span>
      ),
    },
    {
      header: "Statut",
      render: (row: EnrolledChild) => {
        if (row.status === "validated") {
          return (
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-green-100 text-green-800 border border-green-200">
              🟢 Validé
            </span>
          );
        }
        if (row.status === "refused") {
          return (
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-800 border border-red-200">
              🔴 Refusé
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
            🟡 En attente Super-Médecin
          </span>
        );
      },
    },
    {
      header: "Actions",
      render: (row: EnrolledChild) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="!px-2 !py-0.5 text-xs"
            onClick={() => handleOpenEdit(row)}
          >
            ✏️
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={row.is_deletion_locked}
            title={row.is_deletion_locked ? "Dossier pris en charge : suppression verrouillée" : "Supprimer"}
            className={`!px-2 !py-0.5 text-xs ${
              row.is_deletion_locked
                ? "opacity-40 cursor-not-allowed text-gray-400"
                : "text-red-600 hover:bg-red-50"
            }`}
            onClick={() => handleDeleteChild(row.id, row.first_name, row.is_deletion_locked)}
          >
            {row.is_deletion_locked ? "🔒" : "🗑️"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6" data-testid="field-agent-families-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-0.5">Familles inscrites</div>
          <h1 className="text-2xl font-bold text-text-primary">Enrôlement & Suivi des Familles</h1>
          <p className="text-xs text-text-secondary mt-1">
            Enregistrez les familles sur le terrain et suivez l'état de validation de leurs dossiers cliniques.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("tree")}
              className={`px-3 py-1 rounded font-bold transition-colors ${
                viewMode === "tree" ? "bg-white text-primary shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Arbre Familles
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-3 py-1 rounded font-bold transition-colors ${
                viewMode === "table" ? "bg-white text-primary shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Vue Liste
            </button>
          </div>
          <Button
            variant="primary"
            size="sm"
            testID="btn-open-register-family-modal"
            onClick={() => setShowAddModal(true)}
          >
            ➕ Enrôler une famille
          </Button>
        </div>
      </div>

      <Card className="p-4">
        {isLoading ? (
          <div className="py-8 text-center text-sm text-text-secondary">Chargement des dossiers...</div>
        ) : viewMode === "tree" ? (
          familiesTree.length === 0 ? (
            <div className="text-center py-12 text-text-muted text-sm" data-testid="empty-families-notice">
              Aucun dossier de famille enregistré pour le moment.
            </div>
          ) : (
            <div className="space-y-4">
              {familiesTree.map((family) => (
                <div
                  key={family.parent_id}
                  data-testid={`family-node-${family.parent_id}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-base">
                        🏡
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-text-primary">{family.parent_name}</h3>
                        <p className="text-xs text-text-secondary">
                          📞 {family.parent_phone}
                          {family.parent_email && ` • ✉️ ${family.parent_email}`}
                          {family.locality && ` • 📍 ${family.locality}`}
                          {family.region_name && ` (${family.region_name})`}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                      {family.children.length} enfant(s) rattaché(s)
                    </span>
                  </div>

                  <div className="mt-3 pl-4 sm:pl-8 space-y-2">
                    {family.children.map((child) => (
                      <div
                        key={child.id}
                        data-testid={`child-row-${child.id}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100 hover:bg-slate-100/60 transition-colors text-xs gap-2"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold bg-white border border-slate-200 px-2 py-0.5 rounded text-[11px] text-slate-700">
                            {child.pseudonym}
                          </span>
                          <span className="font-bold text-text-primary text-sm">{child.first_name}</span>
                          <span className="text-text-secondary">
                            ({child.sex === "M" ? "Garçon" : "Fille"}, né le {child.birth_date})
                          </span>
                          {child.assigned_doctor_name ? (
                            <span className="text-primary font-medium">🩺 {child.assigned_doctor_name}</span>
                          ) : (
                            <span className="text-amber-700 text-[11px]">En attente d'attribution</span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              child.status === "validated"
                                ? "bg-green-100 text-green-800 border border-green-200"
                                : child.status === "refused"
                                ? "bg-red-100 text-red-800 border border-red-200"
                                : "bg-amber-100 text-amber-800 border border-amber-200"
                            }`}
                          >
                            {child.status === "validated" ? "Validé" : child.status === "refused" ? "Refusé" : "En attente"}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="!px-2 !py-0.5 text-xs"
                            onClick={() => handleOpenEdit(child)}
                          >
                            ✏️
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={child.is_deletion_locked}
                            title={
                              child.is_deletion_locked
                                ? "Dossier pris en charge : suppression verrouillée"
                                : "Supprimer"
                            }
                            className={`!px-2 !py-0.5 text-xs ${
                              child.is_deletion_locked
                                ? "opacity-40 cursor-not-allowed text-gray-400"
                                : "text-red-600 hover:bg-red-50"
                            }`}
                            onClick={() => handleDeleteChild(child.id, child.first_name, child.is_deletion_locked)}
                          >
                            {child.is_deletion_locked ? "🔒" : "🗑️"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : childrenList.length === 0 ? (
          <div className="text-center py-12 text-text-muted text-sm" data-testid="empty-families-notice">
            Aucun dossier de famille enregistré pour le moment.
          </div>
        ) : (
          <DataTable data={childrenList} columns={columns} keyExtractor={(r) => r.id} />
        )}
      </Card>

      {/* Edit Child Modal */}
      {editingChild && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-[450px] p-6 relative">
            <h2 className="text-base font-bold text-text-primary mb-3">
              Modifier le dossier : {editingChild.pseudonym}
            </h2>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Prénom de l'enfant *</label>
                <input
                  type="text"
                  required
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary mb-1">Date de naissance *</label>
                  <input
                    type="date"
                    required
                    value={editBirthDate}
                    onChange={(e) => setEditBirthDate(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary mb-1">Sexe *</label>
                  <select
                    value={editSex}
                    onChange={(e) => setEditSex(e.target.value as "M" | "F")}
                    className="w-full px-3 py-2 border border-border rounded text-sm bg-white"
                  >
                    <option value="M">Garçon</option>
                    <option value="F">Fille</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" size="sm" type="button" onClick={() => setEditingChild(null)}>
                  Annuler
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Enregistrer
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Enroll Family Modal */}
      <EnrollFamilyModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={fetchFamilies}
      />
    </div>
  );
};

export default FieldAgentFamiliesPage;
