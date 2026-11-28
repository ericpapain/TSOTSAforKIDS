/* eslint-disable i18next/no-literal-string */
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FaPlus, FaUtensils, FaCheckCircle } from "react-icons/fa";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import {
  listProducts,
  listNutrients,
  listFoods,
  type ReferenceProduct,
  type CanonicalNutrient,
  type FoodItem,
} from "../../api/products";
import { AddReferenceProductModal } from "./AddReferenceProductModal";
import { ProductAssociationsModal } from "./ProductAssociationsModal";

export function AdminProductsPage(): React.JSX.Element {
  const { t, i18n } = useTranslation("admin");

  const [products, setProducts] = useState<ReferenceProduct[]>([]);
  const [nutrients, setNutrients] = useState<CanonicalNutrient[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [assocProduct, setAssocProduct] = useState<ReferenceProduct | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [prodsRes, nutsRes, foodsRes] = await Promise.allSettled([
        listProducts(),
        listNutrients(),
        listFoods(),
      ]);
      if (prodsRes.status === "fulfilled") setProducts(prodsRes.value);
      if (nutsRes.status === "fulfilled") setNutrients(nutsRes.value);
      if (foodsRes.status === "fulfilled") setFoods(foodsRes.value);
    } catch {
      // offline
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    document.title = t("products.pageTitle", "Catalogue des Produits de Référence");
    void loadData();
  }, [t, i18n.language]);

  return (
    <div
      data-testid="admin-products-page"
      className="p-[29px] max-w-[1400px] flex flex-col gap-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-29 font-bold text-text">Produits de référence</h1>
          <p className="text-sm text-text-secondary mt-1">
            Produits thérapeutiques validés et associations directes avec les aliments locaux équivalents.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/nutrition"
            data-testid="link-user-view"
            className="text-xs text-primary font-semibold hover:underline"
          >
            Voir côté utilisateur ›
          </Link>
          <Button
            variant="primary"
            className="!bg-primary hover:!bg-primary-hover flex items-center gap-2"
            testID="btn-add-ref-product"
            onClick={() => setIsAddModalOpen(true)}
          >
            <FaPlus size={12} />
            <span>Créer un produit de référence</span>
          </Button>
        </div>
      </div>

      {/* Tableau des produits */}
      <div className="overflow-x-auto border border-border rounded-xl bg-white shadow-sm">
        <table className="w-full text-left border-collapse" data-testid="products-table">
          <thead>
            <tr className="bg-primary text-white text-14 font-bold h-[44px]">
              <th className="px-4 py-2">Produit</th>
              <th className="px-4 py-2">Conditionnement</th>
              <th className="px-4 py-2">Énergie totale</th>
              <th className="px-4 py-2">Équivalence cuillères</th>
              <th className="px-4 py-2">Source / Référence</th>
              <th className="px-4 py-2">Statut</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-text-muted">
                  Chargement des produits depuis la base de données...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-text-muted italic">
                  Aucun produit nutritionnel de référence enregistré.
                </td>
              </tr>
            ) : (
              products.map((p, index) => {
                const spoons =
                  p.spoons_equivalent ||
                  (p.package_weight_grams ? Math.round((p.package_weight_grams / 15) * 10) / 10 : 6.7);

                return (
                  <tr
                    key={p.id}
                    data-testid={`product-row-${p.id}`}
                    className={`h-[60px] text-sm hover:bg-emerald-50/40 transition-colors ${index % 2 === 0 ? "bg-surface-2" : "bg-white"
                      }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-bold text-text">{p.name}</div>
                      <span className="text-xs text-text-muted">{p.code || p.product_type}</span>
                    </td>
                    <td className="px-4 py-3 text-text">
                      {p.package_weight_grams ? `${p.package_weight_grams} g` : "100 g"}
                    </td>
                    <td className="px-4 py-3 font-bold text-primary">
                      {p.energy_kcal ? `${p.energy_kcal} kcal` : "500 kcal"}
                    </td>
                    <td className="px-4 py-3 text-text">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold text-xs border border-emerald-200">
                        ≈ {spoons} c.à.s
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-text-muted max-w-[200px] truncate">
                      {p.source_document || "OMS/UNICEF RUTF"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${p.status === "validated"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                          }`}
                      >
                        <FaCheckCircle size={10} />
                        <span>{p.status === "validated" ? "Validé" : "À valider"}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        data-testid={`btn-assoc-${p.id}`}
                        onClick={() => setAssocProduct(p)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-lg border border-emerald-200 transition-colors shadow-sm"
                        title="Gérer les aliments locaux équivalents"
                      >
                        <FaUtensils size={11} />
                        <span>Équivalents locaux</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Cartouche d'information médicale */}
      <Card testID="products-notice-card" className="p-5 bg-emerald-50 border border-emerald-200">
        <p className="text-xs text-emerald-900 leading-relaxed font-medium">
          💡 <strong>Règle d'équivalence nutritionnelle :</strong> Les produits de référence thérapeutiques (Plumpy'Nut, F-75, F-100) sont gérés par le Super Médecin. Chaque produit est associé à des aliments locaux équivalents avec une formule standard de conversion pratique (1 cuillère à soupe ≈ 15 g / 15 ml).
        </p>
      </Card>

      {/* Modales */}
      <AddReferenceProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        nutrientsList={nutrients}
        onSuccess={() => void loadData()}
      />

      <ProductAssociationsModal
        product={assocProduct}
        isOpen={assocProduct !== null}
        onClose={() => setAssocProduct(null)}
        foodsList={foods}
      />
    </div>
  );
}

export default AdminProductsPage;
