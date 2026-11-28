/* eslint-disable i18next/no-literal-string */
import React, { useState, useEffect } from "react";
import { FaTimes, FaPlus, FaTrash, FaUtensils } from "react-icons/fa";
import {
  listProductAssociations,
  createProductAssociation,
  deleteProductAssociation,
  type ReferenceProduct,
  type ProductAssociation,
  type FoodItem,
} from "../../api/products";

export interface ProductAssociationsModalProps {
  product: ReferenceProduct | null;
  isOpen: boolean;
  onClose: () => void;
  foodsList: FoodItem[];
}

export const ProductAssociationsModal: React.FC<ProductAssociationsModalProps> = ({
  product,
  isOpen,
  onClose,
  foodsList,
}) => {
  const [associations, setAssociations] = useState<ProductAssociation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFoodId, setSelectedFoodId] = useState("");
  const [portionGrams, setPortionGrams] = useState("100");
  const [notes, setNotes] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAssociations = async (productId: string) => {
    setIsLoading(true);
    try {
      const data = await listProductAssociations(productId);
      setAssociations(data);
    } catch {
      // offline
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (product && isOpen) {
      void loadAssociations(product.id);
      if (foodsList.length > 0 && !selectedFoodId) {
        setSelectedFoodId(foodsList[0].id);
      }
    }
  }, [product, isOpen, foodsList]);

  if (!isOpen || !product) return null;

  const spoonsCalc = Math.round(((parseFloat(portionGrams) || 0) / 15) * 10) / 10;

  const handleAddAssociation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFoodId) return;
    setStatusMsg(null);

    const grams = parseFloat(portionGrams) || 100;
    try {
      await createProductAssociation(product.id, {
        food_id: selectedFoodId,
        portion_grams: grams,
        spoons_equivalent: spoonsCalc,
        notes: notes.trim() || undefined,
      });
      setStatusMsg("Aliment local associé avec succès.");
      setNotes("");
      await loadAssociations(product.id);
    } catch {
      setStatusMsg("Erreur lors de l'enregistrement de l'association.");
    }
  };

  const handleDelete = async (foodId: string) => {
    if (!window.confirm("Retirer cet aliment équivalent ?")) return;
    try {
      await deleteProductAssociation(product.id, foodId);
      await loadAssociations(product.id);
    } catch {
      setStatusMsg("Erreur lors du retrait de l'association.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <FaUtensils className="text-primary" size={16} />
            <h2 className="text-lg font-bold text-text">
              Équivalents locaux de « {product.name} »
            </h2>
          </div>
          <button type="button" onClick={onClose} className="text-text-muted hover:text-text">
            <FaTimes size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {statusMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md">
              {statusMsg}
            </div>
          )}

          {/* Formulaire d'ajout d'association */}
          <form onSubmit={handleAddAssociation} className="p-4 bg-surface-2 rounded-xl border border-border space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              Associer un nouvel aliment local
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text mb-1">Aliment local *</label>
                <select
                  value={selectedFoodId}
                  onChange={(e) => setSelectedFoodId(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-border rounded bg-white"
                >
                  {foodsList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} {f.category ? `(${f.category})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  Portion recommandée (g)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="1"
                    value={portionGrams}
                    onChange={(e) => setPortionGrams(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-border rounded bg-white"
                  />
                  <span className="text-xs font-bold text-primary shrink-0">
                    ≈ {spoonsCalc} c.à.s
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1">Notes / Préparation</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex : Cuisson à feu doux avec pâte d'arachide..."
                className="w-full px-3 py-1.5 text-xs border border-border rounded bg-white"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-primary text-white hover:bg-primary-hover rounded-md shadow-sm"
              >
                <FaPlus size={10} />
                <span>Associer l'aliment</span>
              </button>
            </div>
          </form>

          {/* Liste des équivalents existants */}
          <div>
            <h3 className="text-sm font-bold text-text mb-2">
              Aliments locaux actuellement équivalents ({associations.length})
            </h3>
            {isLoading ? (
              <p className="text-xs text-text-muted">Chargement des associations...</p>
            ) : associations.length === 0 ? (
              <p className="text-xs text-text-muted italic">
                Aucun aliment local n'est encore associé à ce produit de référence.
              </p>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-2 border-b border-border font-bold">
                    <tr>
                      <th className="px-3 py-2">Aliment local</th>
                      <th className="px-3 py-2">Portion</th>
                      <th className="px-3 py-2">Cuillères à soupe</th>
                      <th className="px-3 py-2">Notes</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {associations.map((a) => (
                      <tr key={a.id} className="hover:bg-surface-1">
                        <td className="px-3 py-2 font-bold text-text">{a.food_name}</td>
                        <td className="px-3 py-2">{a.portion_grams} g</td>
                        <td className="px-3 py-2 font-semibold text-primary">
                          ≈ {a.spoons_equivalent} c.à.s
                        </td>
                        <td className="px-3 py-2 text-text-muted">{a.notes || "—"}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(a.food_id)}
                            className="text-red-500 hover:text-red-700"
                            title="Retirer l'association"
                          >
                            <FaTrash size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
