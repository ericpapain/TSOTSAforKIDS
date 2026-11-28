/* eslint-disable i18next/no-literal-string */
import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { normalizeLocale, DEFAULT_LOCALE } from "@tsotsa/i18n";
import "../../i18n/setup";
import { AppHeader } from "../../components/AppHeader";
import { useOptionalAuth } from "../../api/authContext";
import { getLocalizedProducts, getLocalizedEquivalentFoods } from "../../features/nutrition/nutritionI18n";
import type { ReferenceProduct, EquivalentLocalFood, RegionFilter } from "../../features/nutrition/types";
import { FoodDetailModal } from "./FoodDetailModal";
import { ProductSelectorDropdown } from "./ProductSelectorDropdown";
import { RegionFilterDropdown } from "./RegionFilterDropdown";
import { EquivalentsTable } from "./EquivalentsTable";
import { ConfirmIntakeModal } from "./ConfirmIntakeModal";
import { UserNavTabs } from "./UserNavTabs";
import { AddChildModal } from "./AddChildModal";
import { ChildHealthReportModal } from "../health/ChildHealthReportModal";
import { useUserStore } from "../../features/user/useUserStore";
import { userStore } from "../../features/user/userStore";
import { listFamilyMembers } from "../../api/persons";
import { recordIntake } from "../../api/intakes";
import type { ChildMember } from "../../features/user/types";

export const NutritionPage: React.FC = () => {
  const { t, i18n } = useTranslation("nutrition");
  const { t: tMedical } = useTranslation("medical");
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language) ?? DEFAULT_LOCALE;
  const navigate = useNavigate();

  const [selectedProductId, setSelectedProductId] = useState<string>("plumpy-nut");
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");
  const [isRegionMenuOpen, setIsRegionMenuOpen] = useState(false);
  const [selectedFoodId, setSelectedFoodId] = useState<string | null>(null);
  const [giveModalItem, setGiveModalItem] = useState<{ name: string; unit: string } | null>(null);
  const [isMealHealthModalOpen, setIsMealHealthModalOpen] = useState(false);
  const [mobileMessage, setMobileMessage] = useState<string | null>(null);
  const [isAddChildOpen, setIsAddChildOpen] = useState(false);

  const { children, activeChild, setActiveChild, customProducts: userCustomProducts, addIntake } = useUserStore();

  useEffect(() => {
    document.title = t("pageTitle");
  }, [t]);

  useEffect(() => {
    let isMounted = true;
    const fetchApiMembers = async () => {
      try {
        const members = await listFamilyMembers();
        if (isMounted && members) {
          const currentStoreChildren = userStore.getState().children;
          const mappedMembers: ChildMember[] = members.map((m) => {
            const existing = currentStoreChildren.find((c) => c.id === m.id || c.code === m.pseudonym);
            return {
              id: m.id,
              code: m.pseudonym,
              firstName: m.first_name,
              birthDate: m.birth_date,
              sex: m.sex,
              relation: (m.relation as "mother" | "father" | "guardian" | "other") || "mother",
              weightKg: existing?.weightKg || 8.5,
              heightCm: existing?.heightCm || 72,
              muacMm: existing?.muacMm || 120,
              edema: existing?.edema || "none",
              status: existing?.status || "normal",
              validationStatus: m.status || "pending",
              doctorId: m.doctor_id || existing?.doctorId,
              doctorName: m.doctor_name || existing?.doctorName || (m.status === "validated" ? "Non assigné" : "En cours d'attribution"),
              facilityName: existing?.facilityName || "Centre de santé",
              hasConsent: true,
            };
          });
          userStore.setChildren(mappedMembers);
        }
      } catch {
        // Offline / fallback
      }
    };
    void fetchApiMembers();
    return () => {
      isMounted = false;
    };
  }, []);

  const allProducts = useMemo(() => getLocalizedProducts(t, tMedical, locale), [t, tMedical, locale]);
  const selectedProduct = useMemo(
    () => allProducts.find((p) => p.id === selectedProductId) ?? allProducts[0],
    [allProducts, selectedProductId]
  );
  const refProducts = useMemo(() => allProducts.filter((p) => p.category !== "custom"), [allProducts]);
  const customProducts = useMemo(() => {
    const defaultCustom = allProducts.filter((p) => p.category === "custom");
    const userCustom: ReferenceProduct[] = userCustomProducts.map((p) => ({
      id: p.id,
      name: p.name,
      category: "custom" as const,
      specification: p.specification,
      nutrients: [
        { name: "Énergie", value: `${p.nutrients.energyKcal} kcal`, isKey: true },
        { name: "Protéines", value: `${p.nutrients.proteinG} g`, isKey: true },
        { name: "Lipides", value: `${p.nutrients.lipidsG} g`, isKey: true },
        { name: "Fer", value: `${p.nutrients.ironMg} mg`, isKey: true },
        { name: "Zinc", value: `${p.nutrients.zincMg} mg`, isKey: true },
        { name: "Calcium", value: `${p.nutrients.calciumMg} mg`, isKey: true },
      ],
      costInfo: "—",
      notice: "Recette personnalisée enregistrée par la famille.",
    }));
    return [...defaultCustom, ...userCustom];
  }, [allProducts, userCustomProducts]);
  const allFoods = useMemo(() => getLocalizedEquivalentFoods(t, locale), [t, locale]);
  const selectedFood = useMemo(
    () => (selectedFoodId ? allFoods.find((f) => f.id === selectedFoodId) ?? null : null),
    [allFoods, selectedFoodId]
  );

  const displayedFoods = useMemo(() => {
    if (regionFilter === "all") return allFoods;
    if (regionFilter === "west") return allFoods.filter((food) => food.availableInWestRegion);
    return allFoods.filter((food) =>
      food.regions ? food.regions.includes(regionFilter) : food.availableInWestRegion
    );
  }, [allFoods, regionFilter]);

  const activeRegionColumnHeader = useMemo(() => t(`regions.${regionFilter}.shortName`), [t, regionFilter]);

  const isFoodAvailableInCurrentColumn = (food: EquivalentLocalFood): boolean => {
    const targetRegion = regionFilter === "all" ? "west" : regionFilter;
    if (targetRegion === "west") return food.availableInWestRegion;
    return food.regions ? food.regions.includes(targetRegion) : food.availableInWestRegion;
  };

  const handleSelectRegion = (region: RegionFilter) => {
    setRegionFilter(region);
    setIsRegionMenuOpen(false);
  };

  const handleSelectProduct = (product: ReferenceProduct) => {
    setSelectedProductId(product.id);
    setIsProductMenuOpen(false);
  };

  const handleMobileClick = () => {
    setMobileMessage(t("equivalentsCard.mobileRedirectToast"));
    setTimeout(() => {
      setMobileMessage(null);
      navigate("/dev/catalog");
    }, 800);
  };

  const authContext = useOptionalAuth();
  const handleLogout = () => {
    authContext?.logout();
    navigate("/connexion");
  };

  return (
    <div className="min-h-screen bg-[#F1F3F2] font-sans">
      <AppHeader space="user" userName={authContext?.session?.name || authContext?.session?.email} onLogout={handleLogout} />
      <UserNavTabs onOpenAddChild={() => setIsAddChildOpen(true)} />

      <main className="mx-auto max-w-[1440px] px-7 py-6">
        {mobileMessage && (
          <div
            data-testid="mobile-toast"
            className="mb-4 rounded-lg bg-primary-50 border border-primary/20 p-3 text-sm font-semibold text-primary"
          >
            {mobileMessage}
          </div>
        )}

        {/* Blocking banner if no children exist */}
        {children.length === 0 ? (
          <div
            data-testid="no-children-banner"
            className="mb-8 rounded-xl border border-amber-300 bg-amber-50 p-6 text-center shadow-sm"
          >
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-2xl font-bold">
              ⚠️
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              Vous n'avez pas encore d'enfant enregistré dans votre espace.
            </h2>
            <p className="text-sm text-gray-600 max-w-lg mx-auto mb-5">
              Veuillez d'abord ajouter un enfant pour pouvoir enregistrer une prise alimentaire.
            </p>
            <button
              type="button"
              data-testid="add-first-child-btn"
              onClick={() => setIsAddChildOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F7B5F] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#0c634c] shadow transition-colors cursor-pointer"
            >
              + Ajouter un enfant
            </button>
          </div>
        ) : children.length > 1 ? (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl bg-white p-4 border border-[#D5DEDA] shadow-sm">
            <span className="text-sm font-bold text-[#5B6B66]">Enfant suivi pour la prise :</span>
            <div className="flex flex-wrap gap-2">
              {children.map((child) => {
                const isSelected = activeChild?.id === child.id;
                return (
                  <button
                    key={child.id}
                    type="button"
                    data-testid={`select-child-${child.id}`}
                    onClick={() => setActiveChild(child.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#0F7B5F] text-white shadow-sm ring-2 ring-[#0F7B5F]/20"
                        : "bg-[#F1F3F2] text-[#17302A] hover:bg-[#E5ECE9]"
                    }`}
                  >
                    {child.firstName} ({child.code})
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mb-6 flex items-center gap-2 rounded-xl bg-white px-4 py-3 border border-[#D5DEDA] text-sm shadow-sm">
            <span className="font-semibold text-[#5B6B66]">Enfant suivi :</span>
            <span className="font-bold text-[#0F7B5F] bg-[#E7F4EE] px-3 py-1 rounded-full text-xs">
              {activeChild?.firstName} ({activeChild?.code})
            </span>
          </div>
        )}

        <div className="flex flex-col gap-6 lg:flex-row items-start justify-between">
          {/* Card 1: Produit de référence */}
          <section
            data-testid="product-card"
            className="w-full lg:w-[524px] min-h-[570px] rounded-[9px] border border-[#D5DEDA] bg-white p-5 flex flex-col justify-between shadow-sm"
          >
            <div>
              <h2 className="text-[16px] font-bold text-[#5B6B66] mb-2">
                {t("productCard.title")}
              </h2>
              <ProductSelectorDropdown
                selectedProduct={selectedProduct}
                isOpen={isProductMenuOpen}
                onToggle={() => setIsProductMenuOpen((prev) => !prev)}
                onSelect={handleSelectProduct}
                refProducts={refProducts}
                customProducts={customProducts}
              />

              <p className="mt-3 text-[14px] text-[#5B6B66]">{selectedProduct.specification}</p>

              <div className="mt-2 divide-y divide-[#E5ECE9] rounded-md overflow-hidden text-[16px]">
                {selectedProduct.nutrients.map((n, idx) => (
                  <div
                    key={n.name}
                    className={`flex h-[41px] items-center justify-between px-3 ${idx % 2 === 0 ? "bg-[#F7F9F8]" : "bg-white"}`}
                  >
                    <span className={`text-[#17302A] ${n.isKey ? "font-bold" : "font-normal"}`}>
                      {n.name}
                    </span>
                    <span className="text-right text-[#17302A] font-normal">{n.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 mt-4">
              <div className="h-[51px] rounded-[7px] bg-[#F1F3F2] px-4 flex items-center text-[16px] text-[#5B6B66]">
                {selectedProduct.costInfo}
              </div>
              <div className="min-h-[80px] rounded-[7px] bg-[#FFF4D6] p-4 flex items-center text-[14px] text-[#7A5300] leading-snug">
                {selectedProduct.notice}
              </div>
              <button
                type="button"
                data-testid="give-product-btn"
                disabled={children.length === 0}
                onClick={() => {
                  if (children.length === 0) {
                    setIsAddChildOpen(true);
                    return;
                  }
                  setGiveModalItem({
                    name: selectedProduct.name,
                    unit: selectedProduct.id.startsWith("f-") ? "repas (100 ml)" : "sachet",
                  });
                }}
                className={`w-full h-[48px] rounded-[9px] text-white text-[17px] font-bold transition-colors shadow-sm ${
                  children.length === 0
                    ? "bg-gray-300 cursor-not-allowed opacity-60"
                    : "bg-[#0F7B5F] hover:bg-[#0c634c] cursor-pointer"
                }`}
              >
                {children.length === 0
                  ? "Ajouter un enfant d'abord"
                  : t("productCard.giveButton", { name: activeChild?.firstName || "l'enfant" })}
              </button>
            </div>
          </section>

          {/* Card 2: Aliments locaux équivalents */}
          <section
            data-testid="equivalents-card"
            className="w-full lg:w-[838px] min-h-[570px] rounded-[9px] border border-[#D5DEDA] bg-white p-5 flex flex-col justify-between shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h1 className="text-[22px] font-bold text-[#17302A]">
                  {t("equivalentsCard.title")}
                </h1>
                <button
                  type="button"
                  data-testid="mobile-version-btn"
                  onClick={handleMobileClick}
                  className="text-[17px] font-bold text-[#0F7B5F] hover:underline"
                >
                  {t("equivalentsCard.mobileVersion")}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span
                  data-testid="nutrients-pill"
                  className="inline-flex items-center rounded-full bg-[#E7F4EE] px-4 py-1.5 text-[13px] font-bold text-[#0F7B5F]"
                >
                  {selectedProduct.keyNutrientsSummary ?? t("equivalentsCard.defaultNutrientsSummary")}
                </span>

                <RegionFilterDropdown
                  regionFilter={regionFilter}
                  isOpen={isRegionMenuOpen}
                  onToggle={() => setIsRegionMenuOpen((prev) => !prev)}
                  onSelect={handleSelectRegion}
                />
              </div>

              <EquivalentsTable
                displayedFoods={displayedFoods}
                activeRegionColumnHeader={activeRegionColumnHeader}
                locale={locale}
                onSelectFood={(id) => setSelectedFoodId(id)}
                isFoodAvailableInCurrentColumn={isFoodAvailableInCurrentColumn}
              />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13px] italic text-[#5B6B66]">
                {t("equivalentsCard.footnote")}
              </p>
              <button
                type="button"
                data-testid="give-equivalent-btn"
                disabled={children.length === 0}
                onClick={() => {
                  if (children.length === 0) {
                    setIsAddChildOpen(true);
                    return;
                  }
                  setGiveModalItem({
                    name: displayedFoods[0]?.name ?? selectedProduct.name,
                    unit: "portion",
                  });
                }}
                className={`shrink-0 h-[44px] px-5 rounded-[9px] text-white text-[15px] font-bold transition-colors ${
                  children.length === 0
                    ? "bg-gray-300 cursor-not-allowed opacity-60"
                    : "bg-[#0F7B5F] hover:bg-[#0c634c] cursor-pointer"
                }`}
              >
                {t("equivalentsCard.confirmIntakeBtn")}
              </button>
            </div>
          </section>
        </div>
      </main>

      <FoodDetailModal
        food={selectedFood}
        personName={activeChild?.firstName || "l'enfant"}
        onClose={() => setSelectedFoodId(null)}
        onGiveFood={(food) => setGiveModalItem({ name: food.name, unit: "portion" })}
      />

      <ConfirmIntakeModal
        isOpen={!!giveModalItem && !!activeChild}
        personName={activeChild?.firstName || "l'enfant"}
        itemName={giveModalItem?.name ?? selectedProduct.name}
        defaultUnit={giveModalItem?.unit ?? "sachet"}
        onClose={() => setGiveModalItem(null)}
        onReportIncident={() => {
          setGiveModalItem(null);
          setIsMealHealthModalOpen(true);
        }}
        onConfirmIntake={(details) => {
          if (activeChild) {
            addIntake({
              childId: activeChild.id,
              childName: activeChild.firstName,
              foodName: details.foodName,
              quantity: details.quantity,
              unit: details.unit,
              time: details.takenAt,
              date: "Aujourd'hui",
              consumption: details.consumption,
              status: "given",
            });
            void recordIntake({
              person_id: activeChild.id,
              item_type: "product",
              item_id: details.foodName,
              quantity: details.quantity,
              unit: details.unit,
              consumption: details.consumption,
            }).catch(() => {
              // Ignore API network errors silently
            });
          }
        }}
      />

      <ChildHealthReportModal
        isOpen={isMealHealthModalOpen}
        onClose={() => setIsMealHealthModalOpen(false)}
        personId={activeChild?.id || ""}
        personName={activeChild?.firstName || "l'enfant"}
        declarationContext="during_meal"
      />

      <AddChildModal
        isOpen={isAddChildOpen}
        onClose={() => setIsAddChildOpen(false)}
      />
    </div>
  );
};

export default NutritionPage;
