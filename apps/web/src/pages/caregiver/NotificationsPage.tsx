/* eslint-disable i18next/no-literal-string */
import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "../../i18n/setup";
import { Card, Button } from "../../components";
import {
  listInAppNotifications,
  markAllNotificationsRead,
  type ApiInAppNotification,
} from "../../api/notifications";

export function NotificationsPage(): React.JSX.Element {
  const navigate = useNavigate();
  const { t } = useTranslation("notifications");

  useEffect(() => {
    document.title = t("caregiverPage.pageTitle");
  }, [t]);

  const [notifications, setNotifications] = useState<ApiInAppNotification[]>([]);
  const [activeFilter, setActiveFilter] = useState<"all" | "intake" | "reminder" | "alert">("all");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    void listInAppNotifications().then((data) => {
      if (isMounted) {
        setNotifications(data);
        setIsLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const counts = useMemo(() => {
    return {
      all: notifications.length,
      intake: notifications.filter((n) => n.category === "intake").length,
      reminder: notifications.filter((n) => n.category === "reminder").length,
      alert: notifications.filter((n) => n.category === "alert").length,
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    if (activeFilter === "all") return notifications;
    return notifications.filter((n) => n.category === activeFilter);
  }, [notifications, activeFilter]);

  const markAllAsRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="flex flex-col gap-6" data-testid="caregiver-notifications-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-24 font-bold text-text">{t("caregiverPage.title")}</h1>
          <p className="text-14 text-text-muted mt-1">
            {t("caregiverPage.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            data-testid="mark-all-read-btn"
            onClick={markAllAsRead}
          >
            {t("caregiverPage.markAllReadBtn")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/soignant/parametres/notifications")}
          >
            {t("caregiverPage.settingsBtn")}
          </Button>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2 flex-wrap" data-testid="notif-filters">
        <button
          type="button"
          onClick={() => setActiveFilter("all")}
          className={`px-3 py-1.5 rounded-full text-12 font-bold transition-colors ${
            activeFilter === "all" ? "bg-care text-white" : "bg-surface-2 text-text-muted hover:bg-neutral-200"
          }`}
          data-testid="filter-all-btn"
        >
          {t("caregiverPage.filters.all", { count: counts.all })}
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter("alert")}
          className={`px-3 py-1.5 rounded-full text-12 font-bold transition-colors ${
            activeFilter === "alert" ? "bg-care text-white" : "bg-surface-2 text-text-muted hover:bg-neutral-200"
          }`}
          data-testid="filter-alerts-btn"
        >
          {t("caregiverPage.filters.alerts", { count: counts.alert })}
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter("intake")}
          className={`px-3 py-1.5 rounded-full text-12 font-bold transition-colors ${
            activeFilter === "intake" ? "bg-care text-white" : "bg-surface-2 text-text-muted hover:bg-neutral-200"
          }`}
          data-testid="filter-intakes-btn"
        >
          {t("caregiverPage.filters.intakes", { count: counts.intake })}
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter("reminder")}
          className={`px-3 py-1.5 rounded-full text-12 font-bold transition-colors ${
            activeFilter === "reminder" ? "bg-care text-white" : "bg-surface-2 text-text-muted hover:bg-neutral-200"
          }`}
          data-testid="filter-reminders-btn"
        >
          {t("caregiverPage.filters.reminders", { count: counts.reminder })}
        </button>
      </div>

      {/* Notifications list */}
      <Card>
        {isLoading ? (
          <div className="py-8 text-center text-13 text-text-muted">Chargement des notifications...</div>
        ) : filteredNotifications.length === 0 ? (
          <div className="py-12 text-center text-13 text-text-muted" data-testid="empty-notifications-notice">
            Aucune notification récente.
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-border" data-testid="notifications-list">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                data-testid={`notif-item-${notif.id}`}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between py-3.5 gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="pt-1.5">
                    <span
                      className={`inline-block w-2.5 h-2.5 rounded-full ${
                        notif.is_read ? "bg-transparent" : "bg-[#F08A24]"
                      }`}
                      data-testid={`unread-dot-${notif.id}`}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-14 text-text">{notif.title}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-care/10 text-care">
                        {notif.category}
                      </span>
                    </div>
                    <p className="text-13 text-text-muted">{notif.message}</p>
                    <span className="text-11 text-text-muted">
                      {new Date(notif.created_at).toLocaleString("fr-FR")}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

