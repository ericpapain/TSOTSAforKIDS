import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatNumber, formatDate, normalizeLocale, DEFAULT_LOCALE } from "@tsotsa/i18n";
import "../../i18n/setup";
import { Button, DataTable, type DataTableColumn } from "../../components";
import { parseFrenchDate } from "../../features/caregiver/evaluationCalculator";
import type { FollowedPerson } from "../../features/caregiver/types";
import { useCaregiverStore } from "../../features/caregiver/useCaregiverStore";
import { useOptionalAuth, hasPermission } from "../../api/authContext";
import { listMyAssignedPatients } from "../../api/persons";
import { ReassignDoctorModal } from "./ReassignDoctorModal";
import { NewAdmissionModal } from "./NewAdmissionModal";
import { SuperCaregiverBar } from "./SuperCaregiverBar";
import { ClinicalStatusGuide } from "./ClinicalStatusGuide";

export function FollowedPersonsPage(): React.JSX.Element {
  const { t, i18n } = useTranslation("caregiver");
  const { t: tMedical } = useTranslation("medical");
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language) ?? DEFAULT_LOCALE;
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const session = auth?.session ?? null;

  const { persons, doctors, reassignPatient, addPatient, isSuperCaregiver: storeIsSuper } = useCaregiverStore();

  const isSuperCaregiver =
    session ? (session.role === "super_caregiver" || hasPermission(session, "patients.assign")) : storeIsSuper;

  const [realPatients, setRealPatients] = useState<FollowedPerson[]>([]);
  const [, setIsLoadingPatients] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedPersonForReassign, setSelectedPersonForReassign] = useState<FollowedPerson | null>(null);
  const [isAdmissionModalOpen, setIsAdmissionModalOpen] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    document.title = t("persons.pageTitle");
  }, [t]);

  useEffect(() => {
    let isMounted = true;
    const fetchAssigned = async () => {
      setIsLoadingPatients(true);
      try {
        const data = await listMyAssignedPatients();
        if (isMounted) {
          const mapped: FollowedPerson[] = data.map((p) => {
            const birthYear = p.birth_date ? new Date(p.birth_date).getFullYear() : 2024;
            const approxMonths = Math.max(1, (2026 - birthYear) * 12);
            return {
              id: p.id,
              code: p.pseudonym,
              name: p.first_name,
              age: `${approxMonths} mois`,
              gender: (p.sex === "M" ? "M" : "F") as "M" | "F",
              region: "Centre",
              facility: "Centre de référence",
              status: "MAM",
              statusColor: "#B7791F",
              lastEvaluation: p.care_started_at ? p.care_started_at.substring(0, 10) : "2026-11-20",
              pb: 120,
              zScore: -1.5,
              assignedDoctorId: p.primary_caregiver_id ?? undefined,
            };
          });
          setRealPatients(mapped);
        }
      } catch {
        // fallback
      } finally {
        if (isMounted) setIsLoadingPatients(false);
      }
    };
    void fetchAssigned();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredData = useMemo(() => {
    const source = realPatients.length > 0 ? realPatients : persons;
    return source.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.code.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [realPatients, persons, searchTerm, statusFilter]);

  const formatAge = (rawAge: string): string => {
    const match = /^(\d+)/.exec(rawAge);
    if (match) {
      return t("persons.ageMonths", { months: formatNumber(parseInt(match[1], 10), locale) });
    }
    return rawAge;
  };

  const formatRegion = (region: string): string => {
    if (region === "Extrême-Nord") return t("persons.regions.farNorth");
    if (region === "Nord") return t("persons.regions.north");
    return region;
  };

  const formatFacility = (facility: string): string => {
    if (facility === "CMA de Kousséri") return t("persons.facilities.kousseri");
    if (facility === "Hôpital Régional de Maroua") return t("persons.facilities.maroua");
    if (facility === "Hôpital Régional de Garoua") return t("persons.facilities.garoua");
    return facility;
  };

  const formatStatus = (status: FollowedPerson["status"]): string => {
    if (status === "MAS") return tMedical("status.sam");
    if (status === "MAM") return tMedical("status.mam");
    return tMedical("status.postSam");
  };

  const handleConfirmReassign = (personId: string, toDoctorId: string, reason: string) => {
    const success = reassignPatient(personId, toDoctorId, reason);
    if (success) {
      const targetDoc = doctors.find((d) => d.id === toDoctorId);
      const source = realPatients.length > 0 ? realPatients : persons;
      const targetPerson = source.find((p) => p.id === personId);
      setSuccessToast(
        t("persons.reassignModal.successToast", {
          code: targetPerson?.code || personId,
          doctor: targetDoc?.name || toDoctorId,
        })
      );
      setTimeout(() => setSuccessToast(null), 4000);
    }
  };

  const handleAdmissionConfirm = (data: Partial<FollowedPerson> & { name: string; age: string; gender: "F" | "M" }) => {
    const newPerson = addPatient(data);
    setSuccessToast(`Nouvelle admission enregistrée : ${newPerson.name} (${newPerson.code}).`);
    setTimeout(() => setSuccessToast(null), 5000);
  };

  const columns: DataTableColumn<FollowedPerson>[] = [
    {
      key: "code",
      header: t("persons.columns.code"),
      width: "110px",
      render: (row) => <span className="font-mono font-bold text-care">{row.code}</span>,
    },
    {
      key: "name",
      header: t("persons.columns.name"),
      width: "130px",
      render: (row) => <span className="font-bold text-text">{row.name}</span>,
    },
    {
      key: "age",
      header: t("persons.columns.ageGender"),
      width: "120px",
      render: (row) => <span>{`${formatAge(row.age)} · ${row.gender}`}</span>,
    },
    {
      key: "facility",
      header: t("persons.columns.facility"),
      render: (row) => (
        <span className="text-13">
          {`${formatRegion(row.region)} · ${formatFacility(row.facility)}`}
        </span>
      ),
    },
    {
      key: "doctor",
      header: t("persons.columns.doctor", "Médecin référent"),
      width: "160px",
      render: (row) => (
        <span className="font-semibold text-13 text-[#1B4D7E]">
          {row.assignedDoctorName || "Prof. Félicité Ngeufack"}
        </span>
      ),
    },
    {
      key: "status",
      header: t("persons.columns.status"),
      render: (row) => {
        let badgeBg = "bg-primary-50 text-primary-700 border-primary-200";
        if (row.status === "MAS") {
          badgeBg = "bg-red-50 text-red-700 border-red-200";
        } else if (row.status === "MAM") {
          badgeBg = "bg-amber-50 text-amber-800 border-amber-200";
        } else if (row.status === "Suivi post-MAS") {
          badgeBg = "bg-emerald-50 text-emerald-800 border-emerald-200";
        }
        return (
          <div className="flex items-center gap-2">
            <span className={`inline-block px-2 py-0.5 rounded text-12 font-bold border ${badgeBg}`}>
              {formatStatus(row.status)}
            </span>
            <span className="text-12 text-text-muted">
              {t("persons.muacShort", {
                pb: formatNumber(row.pb, locale),
                z: formatNumber(row.zScore, locale),
              })}
            </span>
          </div>
        );
      },
    },
    {
      key: "lastEvaluation",
      header: t("persons.columns.lastEvaluation"),
      width: "130px",
      render: (row) => (
        <span>
          {formatDate(parseFrenchDate(row.lastEvaluation), locale, {
            day: locale === "en" ? "numeric" : "2-digit",
            month: locale === "en" ? "numeric" : "2-digit",
            year: "numeric",
            timeZone: "UTC",
          })}
        </span>
      ),
    },
    {
      key: "actions",
      header: t("persons.columns.actions"),
      width: isSuperCaregiver ? "180px" : "110px",
      render: (row) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="sm"
            data-testid={`view-person-${row.id}`}
            onClick={() => navigate(`/soignant/personnes/${row.id}`)}
          >
            {t("persons.recordBtn")}
          </Button>
          {isSuperCaregiver && (
            <button
              type="button"
              data-testid={`reassign-btn-${row.id}`}
              onClick={() => setSelectedPersonForReassign(row)}
              className="px-2.5 py-1 text-[11px] font-bold bg-[#EBF3FB] text-[#1B4D7E] hover:bg-[#D4E6F8] rounded transition-colors"
            >
              {t("persons.reassign", "Réattribuer")}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6" data-testid="caregiver-followed-persons-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-24 font-bold text-text">
            {t("persons.title", { count: filteredData.length })}
          </h1>
          <p className="text-14 text-text-muted mt-1">{t("persons.subtitle")}</p>
        </div>
        <Button
          variant="primary"
          space="care"
          size="md"
          data-testid="new-admission-btn"
          onClick={() => setIsAdmissionModalOpen(true)}
        >
          {t("persons.newAdmissionBtn")}
        </Button>
      </div>

      <SuperCaregiverBar
        isSuperCaregiver={isSuperCaregiver}
        availableDoctors={doctors}
      />

      {successToast && (
        <div
          data-testid="reassign-success-toast"
          className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-bold rounded-lg"
        >
          {successToast}
        </div>
      )}

      {/* Filter and search bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px]">
          <input
            type="text"
            data-testid="search-person-input"
            placeholder={t("persons.searchPlaceholder")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-input border border-border bg-white px-3 py-2 text-14 text-text placeholder-text-muted focus:border-care focus:outline-none"
          />
        </div>
        <select
          data-testid="status-filter-select"
          aria-label={t("persons.statusFilterAria")}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-input border border-border bg-white px-3 py-2 text-13 text-text font-medium"
        >
          <option value="all">{t("persons.statusAll")}</option>
          <option value="MAM">{tMedical("status.mam")}</option>
          <option value="MAS">{tMedical("status.sam")}</option>
          <option value="Suivi post-MAS">{tMedical("status.postSam")}</option>
        </select>
      </div>

      <DataTable
        testID="followed-persons-table"
        columns={columns}
        data={filteredData}
        keyExtractor={(row) => row.id}
        space="care"
        onRowClick={(row) => navigate(`/soignant/personnes/${row.id}`)}
      />

      <ClinicalStatusGuide />

      <ReassignDoctorModal
        person={selectedPersonForReassign}
        isOpen={!!selectedPersonForReassign}
        doctors={doctors}
        onClose={() => setSelectedPersonForReassign(null)}
        onConfirm={handleConfirmReassign}
      />

      <NewAdmissionModal
        isOpen={isAdmissionModalOpen}
        doctors={doctors}
        onClose={() => setIsAdmissionModalOpen(false)}
        onConfirm={handleAdmissionConfirm}
      />
    </div>
  );
}
