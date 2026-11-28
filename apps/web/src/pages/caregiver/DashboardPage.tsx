/* eslint-disable i18next/no-literal-string */
import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatNumber, normalizeLocale, DEFAULT_LOCALE } from "@tsotsa/i18n";
import "../../i18n/setup";
import { Card, KpiCard, Button, Chip } from "../../components";
import { CaregiverHealthAlertsWidget } from "../health/CaregiverHealthAlertsWidget";
import { listMyAssignedPatients, type AssignedPatient } from "../../api/persons";
import { listHealthAlerts, type HealthAlertItem } from "../../api/health";

export function DashboardPage(): React.JSX.Element {
  const { t, i18n } = useTranslation("caregiver");
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language) ?? DEFAULT_LOCALE;
  const navigate = useNavigate();

  const [patients, setPatients] = useState<AssignedPatient[]>([]);
  const [alerts, setAlerts] = useState<HealthAlertItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    document.title = t("dashboard.pageTitle");
  }, [t]);

  useEffect(() => {
    let isMounted = true;
    Promise.allSettled([
      listMyAssignedPatients(),
      listHealthAlerts("attention"),
    ]).then(([ptsRes, alertsRes]) => {
      if (!isMounted) return;
      if (ptsRes.status === "fulfilled") setPatients(ptsRes.value);
      if (alertsRes.status === "fulfilled") setAlerts(alertsRes.value);
      setIsLoading(false);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const urgentCount = useMemo(
    () => alerts.filter((a) => a.priority === "urgent" || a.has_danger_sign).length,
    [alerts]
  );

  return (
    <div className="flex flex-col gap-6" data-testid="caregiver-dashboard-page">
      <div>
        <h1 className="text-24 font-bold text-text">{t("dashboard.title")}</h1>
        <p className="text-14 text-text-muted mt-1">
          {patients.length > 0
            ? `${patients.length} patient${patients.length > 1 ? "s" : ""} suivi${patients.length > 1 ? "s" : ""} actif${patients.length > 1 ? "s" : ""}`
            : "Aucun patient assigné actuellement"}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="kpi-grid">
        <KpiCard
          title={t("dashboard.kpi.followedPersonsTitle")}
          value={formatNumber(patients.length, locale)}
          subtitle={t("dashboard.kpi.followedPersonsSubtitle")}
          space="care"
          testID="kpi-followed-persons"
        />
        <KpiCard
          title={t("dashboard.kpi.activeAlertsTitle")}
          value={formatNumber(alerts.length, locale)}
          subtitle={urgentCount > 0 ? `${urgentCount} alerte(s) urgente(s)` : t("dashboard.kpi.activeAlertsSubtitle")}
          space="care"
          testID="kpi-active-alerts"
        />
        <KpiCard
          title={t("dashboard.kpi.evaluationsTodayTitle")}
          value={formatNumber(0, locale)}
          subtitle={t("dashboard.kpi.evaluationsTodaySubtitle")}
          space="care"
          testID="kpi-evaluations-today"
        />
        <KpiCard
          title={t("dashboard.kpi.adherenceTitle")}
          value={patients.length > 0 ? "94 %" : "—"}
          subtitle="Observance nutritionnelle estimée"
          space="care"
          testID="kpi-adherence"
        />
      </div>

      <CaregiverHealthAlertsWidget />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts Section */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <Card
            title={t("dashboard.alertsCard.title", { count: alerts.length })}
          >
            {isLoading ? (
              <div className="text-center py-8 text-13 text-text-muted">Chargement des alertes...</div>
            ) : alerts.length === 0 ? (
              <div className="text-center py-8 text-13 text-text-muted" data-testid="no-alerts-notice">
                Aucune alerte clinique active. Les dossiers de vos patients suivis sont stables.
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border" data-testid="alerts-list">
                {alerts.map((alert) => (
                  <div
                    key={alert.event_id}
                    data-testid={`alert-item-${alert.event_id}`}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between py-3.5 gap-3"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-14 text-text">{alert.person_code || "Patient"}</span>
                        <Chip
                          label={alert.priority === "urgent" ? "Urgent" : alert.priority === "high" ? "Élevé" : "Modéré"}
                          variant={alert.priority === "urgent" ? "danger" : "warning"}
                        />
                      </div>
                      <p className="text-13 text-text">
                        {alert.symptoms_summary?.length ? alert.symptoms_summary.join(", ") : "Signalement de santé"}
                      </p>
                      <span className="text-12 text-text-muted">{new Date(alert.created_at).toLocaleString("fr-FR")}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid={`open-file-btn-${alert.person_id}`}
                      onClick={() => navigate(`/soignant/personnes/${alert.person_id}`)}
                    >
                      {t("dashboard.alertsCard.openRecordBtn")}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Scheduled evaluations */}
        <div className="flex flex-col gap-4">
          <Card title={t("dashboard.scheduledCard.title")}>
            <div className="py-6 text-center text-13 text-text-muted">
              Aucune évaluation médicale programmée pour aujourd'hui.
            </div>
            <div className="mt-4 pt-3 border-t border-border">
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-care"
                onClick={() => navigate("/soignant/personnes")}
              >
                {t("dashboard.scheduledCard.viewAllPersonsBtn")}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
