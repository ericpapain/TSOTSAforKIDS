/* eslint-disable i18next/no-literal-string */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "../../i18n/setup";
import { FaPlus, FaEye, FaUtensils, FaCheck, FaTrash } from "react-icons/fa";
import { AppHeader } from "../../components/AppHeader";
import { UserNavTabs } from "./UserNavTabs";
import { AddChildModal } from "./AddChildModal";
import { InviteParentModal } from "./InviteParentModal";
import { ChildProfileModal } from "./ChildProfileModal";
import { ChildHealthReportModal } from "../health/ChildHealthReportModal";
import { useUserStore } from "../../features/user/useUserStore";
import { userStore } from "../../features/user/userStore";
import type { ChildMember } from "../../features/user/types";
import { useOptionalAuth } from "../../api/authContext";
import { listFamilyMembers, deleteFamilyMember } from "../../api/persons";

export const FamilyPersonsPage: React.FC = () => {
  const { t } = useTranslation(["mobile", "common", "nutrition"]);
  const navigate = useNavigate();
  const authContext = useOptionalAuth();
  const { children, activeChildId, setActiveChild } = useUserStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedChildForProfile, setSelectedChildForProfile] = useState<ChildMember | null>(null);
  const [selectedChildForInvite, setSelectedChildForInvite] = useState<ChildMember | null>(null);
  const [selectedChildForHealth, setSelectedChildForHealth] = useState<ChildMember | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchApiMembers = async () => {
      try {
        const members = await listFamilyMembers();
        if (isMounted) {
          const currentStoreChildren = userStore.getState().children;
          const mappedMembers: ChildMember[] = (members || []).map((m) => {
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
              facilityName: existing?.facilityName || "Centre médical de référence",
              hasConsent: true,
            };
          });
          userStore.setChildren(mappedMembers);
        }
      } catch {
        // Offline / fallback silently
      }
    };
    void fetchApiMembers();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleDeleteChild = async (childId: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cet enfant de votre espace famille ?")) {
      return;
    }
    try {
      await deleteFamilyMember(childId);
    } catch {
      // Continue to remove locally even if offline
    }
    userStore.deleteChild(childId);
  };

  const handleLogout = () => {
    authContext?.logout();
    navigate("/connexion");
  };

  const handleGiveIntake = (child: ChildMember) => {
    setActiveChild(child.id);
    navigate("/nutrition/produits/plumpy-nut");
  };

  return (
    <div className="min-h-screen bg-[#F1F3F2] font-sans">
      <AppHeader space="user" userName={authContext?.session?.name || authContext?.session?.email} onLogout={handleLogout} />
      <UserNavTabs onOpenAddChild={() => setIsAddModalOpen(true)} />

      <main className="mx-auto max-w-[1200px] px-7 py-8">
        {/* Title and Top Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-7">
          <div>
            <h1 className="text-[24px] font-bold text-[#17302A]">
              {t("mobile:persons.title", "Mes enfants & Famille")}
            </h1>
            <p className="text-[14px] text-[#5B6B66] mt-0.5">
              {t(
                "mobile:persons.subtitle",
                "Suivi de croissance et équivalents nutritionnels pour chaque enfant."
              )}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="add-child-top-btn"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-white text-[13px] font-bold rounded-lg shadow-sm transition-colors"
            >
              <FaPlus size={12} />
              <span>{t("mobile:persons.addPerson", "Ajouter un enfant")}</span>
            </button>
          </div>
        </div>

        {/* Children Grid or Empty State */}
        {children.length === 0 ? (
          <div
            data-testid="family-empty-state"
            className="bg-white rounded-2xl border border-dashed border-[#D5DEDA] p-12 text-center max-w-xl mx-auto my-8 shadow-sm"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center text-3xl mx-auto mb-4">
              👶
            </div>
            <h3 className="text-lg font-bold text-[#17302A] mb-2">
              {t("mobile:persons.emptyTitle", "Aucun enfant enregistré")}
            </h3>
            <p className="text-sm text-[#5B6B66] mb-6">
              {t(
                "mobile:persons.emptySubtitle",
                "Ajoutez votre premier enfant pour suivre sa croissance et ses équivalents nutritionnels."
              )}
            </p>
            <button
              type="button"
              data-testid="add-first-child-btn"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white text-sm font-bold rounded-xl shadow transition-colors"
            >
              <FaPlus size={12} />
              <span>{t("mobile:persons.addPerson", "Ajouter un enfant")}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {children.map((child) => {
            const isActive = child.id === activeChildId;

            return (
              <div
                key={child.id}
                data-testid={`child-card-${child.id}`}
                className={`rounded-xl border bg-white p-5 flex flex-col justify-between shadow-sm transition-all hover:shadow-md ${
                  isActive ? "border-primary ring-2 ring-primary/20" : "border-[#D5DEDA]"
                }`}
              >
                <div>
                  {/* Top card bar */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-[18px]">
                        {child.firstName.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-[17px] font-bold text-[#17302A]">{child.firstName}</h2>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E5ECE9] text-[#5B6B66]">
                            {child.code}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#5B6B66]">
                          {child.birthDate} ·{" "}
                          {child.sex === "F"
                            ? t("mobile:addPerson.sexFemale", "Fille")
                            : t("mobile:addPerson.sexMale", "Garçon")}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          child.status === "MAS"
                            ? "bg-red-100 text-red-700"
                            : child.status === "MAM"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {child.status}
                      </span>
                      {child.validationStatus === "pending" ? (
                        <span
                          data-testid={`badge-pending-${child.id}`}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          En attente
                        </span>
                      ) : child.validationStatus === "validated" ? (
                        <span
                          data-testid={`badge-validated-${child.id}`}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200"
                        >
                          Validé
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Measurements */}
                  <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#E5ECE9] text-center my-3 bg-[#F7F9F8] rounded-lg">
                    <div>
                      {/* eslint-disable-next-line i18next/no-literal-string */}
                      <span className="block text-[14px] font-bold text-[#17302A]">{child.weightKg} kg</span>
                      <span className="text-[10px] text-[#5B6B66] uppercase font-bold">
                        {t("mobile:addPerson.weight", "Poids")}
                      </span>
                    </div>
                    <div>
                      {/* eslint-disable-next-line i18next/no-literal-string */}
                      <span className="block text-[14px] font-bold text-[#17302A]">{child.heightCm} cm</span>
                      <span className="text-[10px] text-[#5B6B66] uppercase font-bold">
                        {t("mobile:addPerson.height", "Taille")}
                      </span>
                    </div>
                    <div>
                      {/* eslint-disable-next-line i18next/no-literal-string */}
                      <span className="block text-[14px] font-bold text-[#17302A]">{child.muacMm} mm</span>
                      <span className="text-[10px] text-[#5B6B66] uppercase font-bold">
                        {t("mobile:addPerson.muac", "PB (mm)")}
                      </span>
                    </div>
                  </div>

                  {/* Info row */}
                  <div className="space-y-1.5 text-[12px] text-[#5B6B66] mb-4">
                    <div className="flex justify-between">
                      <span>{t("mobile:profile.attendingDoctor", "Médecin")} :</span>
                      <span className="font-bold text-primary">
                        {child.doctorName || (child.validationStatus === "validated" ? "Non assigné" : "En cours d'attribution")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t("mobile:profile.facility", "Centre")} :</span>
                      <span className="font-bold text-[#17302A]">{child.facilityName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t("mobile:history.lastIntake", "Dernière prise")} :</span>
                      <span className="font-bold text-[#17302A]">{child.lastIntakeTime || "Aucune prise"}</span>
                    </div>
                    {child.secondParentInvite && (
                      <div className="flex justify-between items-center text-amber-700">
                        <span>{t("mobile:profile.secondParent", "2e parent")} :</span>
                        <span className="text-[11px] font-bold">
                          {child.secondParentInvite.phoneOrEmail} ({t("mobile:inviteParent.invited", "Invité")})
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="space-y-2 pt-2 border-t border-[#E5ECE9]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid={`give-intake-btn-${child.id}`}
                      onClick={() => handleGiveIntake(child)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-primary hover:bg-primary-hover text-white text-[12px] font-bold rounded-lg transition-colors"
                    >
                      <FaUtensils size={11} />
                      <span>{t("mobile:give.giveTo", "Donner une prise")}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`view-profile-btn-${child.id}`}
                      onClick={() => setSelectedChildForProfile(child)}
                      className="px-3 py-2 border border-[#D5DEDA] hover:bg-[#F1F3F2] text-[#17302A] text-[12px] font-bold rounded-lg transition-colors flex items-center justify-center"
                      title={t("mobile:profile.title", "Fiche profil")}
                    >
                      <FaEye size={12} />
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid={`health-report-btn-${child.id}`}
                    onClick={() => setSelectedChildForHealth(child)}
                    className="w-full py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-200 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span aria-hidden="true">💚</span>
                    <span>{t("mobile:health.entryButton", "Santé et bien-être de mon enfant")}</span>
                  </button>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    {!isActive ? (
                      <button
                        type="button"
                        onClick={() => setActiveChild(child.id)}
                        className="text-primary hover:underline font-bold"
                      >
                        {t("mobile:persons.selectChild", "Choisir pour la nutrition")}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <FaCheck size={10} />
                        <span>{t("mobile:persons.activeBadge", "Enfant actif")}</span>
                      </span>
                    )}

                    <div className="flex items-center gap-3">
                      {!child.secondParentInvite && (
                        <button
                          type="button"
                          data-testid={`invite-parent-btn-${child.id}`}
                          onClick={() => setSelectedChildForInvite(child)}
                          className="text-[#5B6B66] hover:text-[#17302A] hover:underline"
                        >
                          + {t("mobile:profile.inviteSecondParent", "Inviter parent")}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`delete-child-btn-${child.id}`}
                        onClick={() => handleDeleteChild(child.id)}
                        className="text-red-500 hover:text-red-700 flex items-center gap-1 font-semibold transition-colors"
                        title="Supprimer cet enfant"
                      >
                        <FaTrash size={10} />
                        <span>Supprimer</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </main>

      {/* Modals */}
      <AddChildModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />

      <ChildProfileModal
        child={selectedChildForProfile}
        isOpen={selectedChildForProfile !== null}
        onClose={() => setSelectedChildForProfile(null)}
        onInviteParent={(child) => {
          setSelectedChildForProfile(null);
          setSelectedChildForInvite(child);
        }}
      />

      <InviteParentModal
        childId={selectedChildForInvite?.id || ""}
        childName={selectedChildForInvite?.firstName || ""}
        isOpen={selectedChildForInvite !== null}
        onClose={() => setSelectedChildForInvite(null)}
      />

      <ChildHealthReportModal
        isOpen={selectedChildForHealth !== null}
        onClose={() => setSelectedChildForHealth(null)}
        personId={selectedChildForHealth?.id || ""}
        personName={selectedChildForHealth?.firstName || ""}
      />
    </div>
  );
};

export default FamilyPersonsPage;
