/* eslint-disable i18next/no-literal-string */
import React, { useState, useEffect } from "react";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import {
  listTrashItems,
  restoreTrashedParent,
  permanentlyDeleteParent,
  type TrashedParentFamilyItem,
} from "../../api/trash";

export const TrashPage: React.FC = () => {
  const [trashList, setTrashList] = useState<TrashedParentFamilyItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fetchTrash = async () => {
    setIsLoading(true);
    try {
      const items = await listTrashItems();
      setTrashList(items);
    } catch {
      // offline / fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchTrash();
  }, []);

  const handleRestore = async (family: TrashedParentFamilyItem) => {
    if (!confirm(`Restaurer le compte de ${family.parent_name} et ses ${family.children.length} enfant(s) ?`)) {
      return;
    }
    try {
      await restoreTrashedParent(family.parent_id);
      setActionSuccess(`La famille de ${family.parent_name} a été restaurée avec succès.`);
      await fetchTrash();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      alert("Erreur lors de la restauration : " + String(err));
    }
  };

  const handlePermanentDelete = async (family: TrashedParentFamilyItem) => {
    if (
      !confirm(
        `ATTENTION : Suppression DÉFINITIVE de ${family.parent_name} et de tous ses dossiers associés ? Cette action est irréversible.`
      )
    ) {
      return;
    }
    try {
      await permanentlyDeleteParent(family.parent_id);
      setActionSuccess(`Le compte de ${family.parent_name} a été définitivement purgé.`);
      await fetchTrash();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err) {
      alert("Erreur lors de la suppression définitive : " + String(err));
    }
  };

  return (
    <div className="space-y-6" data-testid="trash-management-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-care uppercase tracking-wider mb-0.5">
            Administration des données
          </div>
          <h1 className="text-2xl font-bold text-text-primary">Corbeille & Restauration</h1>
          <p className="text-xs text-text-secondary mt-1">
            Gérez les dossiers et comptes supprimés de manière réversible, ou purgez-les définitivement.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchTrash}>
          🔄 Actualiser
        </Button>
      </div>

      {actionSuccess && (
        <div
          data-testid="trash-success-toast"
          className="rounded-lg bg-green-50 border border-green-200 p-3 text-xs font-bold text-green-800"
        >
          {actionSuccess}
        </div>
      )}

      <Card className="p-4">
        {isLoading ? (
          <div className="py-8 text-center text-sm text-text-secondary">Chargement de la corbeille...</div>
        ) : trashList.length === 0 ? (
          <div className="text-center py-12 text-text-muted text-sm" data-testid="empty-trash-notice">
            🗑️ La corbeille est vide. Aucun dossier supprimé réversible.
          </div>
        ) : (
          <div className="space-y-4">
            {trashList.map((family) => (
              <div
                key={family.parent_id}
                data-testid={`trash-item-${family.parent_id}`}
                className="rounded-xl border border-red-100 bg-red-50/20 p-4 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600 font-bold text-base">
                      🗑️
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-text-primary">{family.parent_name}</h3>
                      <p className="text-xs text-text-secondary">
                        📞 {family.parent_phone || "—"}
                        {family.parent_email && ` • ✉️ ${family.parent_email}`}
                        {family.locality && ` • 📍 ${family.locality}`}
                        {family.deleted_at && ` • Supprimé le ${family.deleted_at.substring(0, 10)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      className="!bg-emerald-600 hover:!bg-emerald-700 !text-xs"
                      data-testid={`restore-btn-${family.parent_id}`}
                      onClick={() => handleRestore(family)}
                    >
                      ♻️ Restaurer
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!text-red-600 hover:!bg-red-50 !text-xs"
                      data-testid={`purge-btn-${family.parent_id}`}
                      onClick={() => handlePermanentDelete(family)}
                    >
                      ❌ Purger
                    </Button>
                  </div>
                </div>

                {family.children.length > 0 && (
                  <div className="mt-3 pl-4 sm:pl-8 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Dossiers enfants rattachés ({family.children.length}) :
                    </div>
                    {family.children.map((child) => (
                      <div
                        key={child.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded text-[11px] text-slate-700">
                            {child.pseudonym}
                          </span>
                          <span className="font-semibold text-slate-800">{child.first_name}</span>
                          <span className="text-slate-500">
                            ({child.sex === "M" ? "Garçon" : "Fille"}, né le {child.birth_date})
                          </span>
                        </div>
                        <span className="text-[11px] text-red-600 font-medium">En corbeille</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export default TrashPage;
