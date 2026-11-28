/* eslint-disable i18next/no-literal-string */
import React, { useState } from "react";
import { FaTimes, FaPlus, FaTrash } from "react-icons/fa";
import {
  createReferenceProduct,
  type CanonicalNutrient,
  type ProductNutrientInput,
} from "../../api/products";

export interface AddReferenceProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  nutrientsList: CanonicalNutrient[];
  onSuccess: () => void;
}

export const AddReferenceProductModal: React.FC<AddReferenceProductModalProps> = ({
  isOpen,
  onClose,
  nutrientsList,
  onSuccess,
}) => {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("RUTF");
  const [packageWeight, setPackageWeight] = useState("92");
  const [energyKcal, setEnergyKcal] = useState("500");
  const [sourceDoc, setSourceDoc] = useState("Spécification OMS/UNICEF");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("validated");
  const [nutrients, setNutrients] = useState<ProductNutrientInput[]>([
    { nutrient_code: "prot", value_per_100g: 13.5, unit: "g" },
    { nutrient_code: "lip", value_per_100g: 33.0, unit: "g" },
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleAddNutrientRow = () => {
    const available = nutrientsList.find(
      (n) => !nutrients.some((item) => item.nutrient_code === n.code)
    );
    const codeToAdd = available ? available.code : "fe";
    const unitToAdd = available ? available.reference_unit_code : "mg";
    setNutrients((prev) => [
      ...prev,
      { nutrient_code: codeToAdd, value_per_100g: 10, unit: unitToAdd },
    ]);
  };

  const handleRemoveNutrientRow = (index: number) => {
    setNutrients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleNutrientChange = (
    index: number,
    field: "nutrient_code" | "value_per_100g",
    value: string
  ) => {
    setNutrients((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        if (field === "nutrient_code") {
          const matched = nutrientsList.find((n) => n.code === value);
          return {
            ...item,
            nutrient_code: value,
            unit: matched ? matched.reference_unit_code : item.unit,
          };
        }
        return { ...item, value_per_100g: parseFloat(value) || 0 };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = name.trim();
    const cleanEnergy = parseFloat(energyKcal);
    const cleanWeight = parseFloat(packageWeight) || 100;
    const cleanSource = sourceDoc.trim();

    if (!cleanName) {
      setErrorMsg("Le nom du produit est obligatoire.");
      return;
    }
    if (isNaN(cleanEnergy) || cleanEnergy <= 0) {
      setErrorMsg("L'apport énergétique (kcal) est obligatoire et doit être supérieur à zéro.");
      return;
    }
    if (!cleanSource) {
      setErrorMsg("La source documentaire ou référence est obligatoire.");
      return;
    }

    // Check duplicate nutrients
    const codes = nutrients.map((n) => n.nutrient_code);
    if (new Set(codes).size !== codes.length) {
      setErrorMsg("Certains nutriments sont sélectionnés en double.");
      return;
    }

    setIsSubmitting(true);
    try {
      await createReferenceProduct({
        name: cleanName,
        code: code.trim() || undefined,
        product_type: "reference",
        category,
        package_weight_grams: cleanWeight,
        spoons_equivalent: Math.round((cleanWeight / 15) * 10) / 10,
        energy_kcal: cleanEnergy,
        source_document: cleanSource,
        description: description.trim() || undefined,
        status,
        nutrients,
      });
      onSuccess();
      onClose();
    } catch {
      setErrorMsg("Erreur lors de la création du produit en base de données.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-bold text-text">Créer un produit de référence</h2>
          <button type="button" onClick={onClose} className="text-text-muted hover:text-text">
            <FaTimes size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Nom du produit *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Plumpy'Sup"
                className="w-full px-3 py-2 text-sm border border-border rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Code produit</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ex : PLUMPY_SUP"
                className="w-full px-3 py-2 text-sm border border-border rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Catégorie</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-border rounded-md"
              >
                <option value="RUTF">RUTF (Aliment Thérapeutique Prêt à l'Emploi)</option>
                <option value="F-75">F-75 (Lait Thérapeutique Phase 1)</option>
                <option value="F-100">F-100 (Lait Thérapeutique Transition)</option>
                <option value="RUSF">RUSF (Aliment de Supplémentation)</option>
                <option value="Bouillie enrichie">Bouillie enrichie locale</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Grammage / Sachet (g) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={packageWeight}
                onChange={(e) => setPackageWeight(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-border rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Énergie totale (kcal) *</label>
              <input
                type="number"
                step="1"
                required
                value={energyKcal}
                onChange={(e) => setEnergyKcal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-border rounded-md font-bold text-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Source ou Référence *</label>
              <input
                type="text"
                required
                value={sourceDoc}
                onChange={(e) => setSourceDoc(e.target.value)}
                placeholder="Ex : Spécification technique UNICEF"
                className="w-full px-3 py-2 text-sm border border-border rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Statut</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-border rounded-md"
              >
                <option value="validated">Validé</option>
                <option value="to_validate">À valider</option>
                <option value="to_enter">À saisir</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text mb-1">Description / Indications</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Indications médicales, mode d'administration..."
              className="w-full px-3 py-2 text-sm border border-border rounded-md"
            />
          </div>

          {/* Composition nutritionnelle */}
          <div className="pt-3 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-text">Composition nutritionnelle (pour 100g)</h3>
              <button
                type="button"
                onClick={handleAddNutrientRow}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20 rounded-md"
              >
                <FaPlus size={10} />
                <span>Ajouter un nutriment</span>
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {nutrients.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-surface-2 p-2 rounded-md">
                  <select
                    value={item.nutrient_code}
                    onChange={(e) => handleNutrientChange(idx, "nutrient_code", e.target.value)}
                    className="flex-1 px-2 py-1.5 text-xs border border-border rounded bg-white"
                  >
                    {nutrientsList.map((n) => (
                      <option key={n.code} value={n.code}>
                        {n.name} ({n.reference_unit_code})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={item.value_per_100g}
                    onChange={(e) => handleNutrientChange(idx, "value_per_100g", e.target.value)}
                    className="w-24 px-2 py-1.5 text-xs border border-border rounded bg-white text-right"
                  />
                  <span className="w-10 text-xs text-text-muted">{item.unit}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveNutrientRow(idx)}
                    className="text-red-500 hover:text-red-700 p-1"
                    title="Supprimer la ligne"
                  >
                    <FaTrash size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-text-muted hover:text-text"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold text-white bg-primary hover:bg-primary-hover rounded-md disabled:opacity-50"
            >
              {isSubmitting ? "Enregistrement..." : "Enregistrer en base"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
