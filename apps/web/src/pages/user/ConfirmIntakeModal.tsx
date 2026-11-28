/* eslint-disable i18next/no-literal-string */
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber, normalizeLocale, DEFAULT_LOCALE } from "@tsotsa/i18n";
import { FaChild, FaAppleAlt, FaCheck } from "react-icons/fa";
import "../../i18n/setup";

export interface ConfirmIntakeModalProps {
  isOpen: boolean;
  personName?: string;
  itemName: string;
  defaultUnit?: string;
  onClose: () => void;
  onReportIncident?: () => void;
  onConfirmIntake?: (details: {
    foodName: string;
    quantity: number;
    unit: string;
    consumption: "all" | "half" | "refused";
    takenAt: string;
    isLateEntry: boolean;
  }) => void;
}

type ConsumptionLevelKey = "all" | "half" | "refused";

export const ConfirmIntakeModal: React.FC<ConfirmIntakeModalProps> = ({
  isOpen,
  personName = "l'enfant",
  itemName,
  defaultUnit = "sachet",
  onClose,
  onReportIncident,
  onConfirmIntake,
}) => {
  const { t, i18n } = useTranslation("nutrition");
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language) ?? DEFAULT_LOCALE;
  const [quantity, setQuantity] = useState<number>(1);
  const [consumption, setConsumption] = useState<ConsumptionLevelKey>("all");
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);

  const getCurrentTimeString = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const [intakeTime, setIntakeTime] = useState<string>(getCurrentTimeString);
  const [isLateEntry, setIsLateEntry] = useState<boolean>(false);

  if (!isOpen) return null;

  const formattedCount = formatNumber(quantity, locale);
  const spoonsCount = Math.round(quantity * (defaultUnit === "portion" ? 100 : 92) / 15);
  const unitLabel =
    defaultUnit === "portion"
      ? t("confirmIntakeModal.units.portion", {
          count: quantity,
          grams: formatNumber(quantity * 100, locale),
        })
      : defaultUnit.includes("100 ml")
        ? t("confirmIntakeModal.units.meal100ml", { count: quantity })
        : t("confirmIntakeModal.units.sachet", { count: quantity, formattedCount });

  const handleResetAndClose = () => {
    setIsConfirmed(false);
    setQuantity(1);
    setConsumption("all");
    setIntakeTime(getCurrentTimeString());
    setIsLateEntry(false);
    onClose();
  };

  const consumptionSummary =
    consumption === "all"
      ? t("confirmIntakeModal.summaryAll", { person: personName })
      : consumption === "half"
        ? t("confirmIntakeModal.summaryHalf", { person: personName })
        : t("confirmIntakeModal.summaryRefused", { person: personName });

  const consumptionLevels: { key: ConsumptionLevelKey; testId: string; label: string }[] = [
    { key: "all", testId: "Tout", label: t("confirmIntakeModal.consumption.all") },
    { key: "half", testId: "La moitié", label: t("confirmIntakeModal.consumption.half") },
    { key: "refused", testId: "Refusé", label: t("confirmIntakeModal.consumption.refused") },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="confirm-intake-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-[440px] rounded-[12px] bg-white shadow-2xl overflow-hidden font-sans max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {!isConfirmed ? (
          <>
            <div className="h-[60px] bg-[#0F7B5F] px-5 flex items-center justify-between text-white sticky top-0 z-10">
              <h2 className="text-[20px] font-bold">{t("confirmIntakeModal.title")}</h2>
              <button
                type="button"
                data-testid="give-modal-close-btn"
                onClick={handleResetAndClose}
                className="text-white/90 hover:text-white text-[18px] font-bold px-2 py-1"
                aria-label={t("confirmIntakeModal.closeAria")}
              >
                {"✕"}
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="h-[54px] rounded-[9px] border border-[#D5DEDA] bg-white px-4 flex items-center gap-3.5">
                <FaChild size={24} className="text-[#0F7B5F] shrink-0" />
                <span className="text-[17px] font-bold text-[#17302A]">
                  {t("confirmIntakeModal.forPerson", { person: personName })}
                </span>
              </div>

              <div className="h-[54px] rounded-[9px] border border-[#D5DEDA] bg-white px-4 flex items-center gap-3.5">
                <FaAppleAlt size={22} className="text-[#0F7B5F] shrink-0" />
                <span className="text-[17px] font-bold text-[#17302A]">{itemName}</span>
              </div>

              <div>
                <label className="block text-[14px] font-bold text-[#5B6B66] mb-1.5">
                  {t("confirmIntakeModal.quantityLabel")}
                </label>
                <div className="h-[52px] rounded-[9px] border border-[#D5DEDA] bg-white px-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    data-testid="qty-minus-btn"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-[40px] h-[40px] rounded-[10px] bg-[#E7F4EE] text-[#0F7B5F] text-[20px] font-bold flex items-center justify-center hover:bg-[#d4ebe0] cursor-pointer"
                  >
                    {"−"}
                  </button>
                  <span data-testid="qty-display" className="text-[18px] font-bold text-[#17302A]">
                    {unitLabel}
                  </span>
                  <button
                    type="button"
                    data-testid="qty-plus-btn"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="w-[40px] h-[40px] rounded-[10px] bg-[#E7F4EE] text-[#0F7B5F] text-[20px] font-bold flex items-center justify-center hover:bg-[#d4ebe0] cursor-pointer"
                  >
                    {"+"}
                  </button>
                </div>
                {spoonsCount > 0 && (
                  <p className="mt-1 text-xs text-[#0F7B5F] font-semibold flex items-center gap-1">
                    <span>🥄</span>
                    <span>
                      Équivalence pratique : ~{spoonsCount} cuillères à soupe (1 c.à.s = 15 g / 15 ml)
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="intake-time-input"
                  className="block text-[14px] font-bold text-[#5B6B66] mb-1.5"
                >
                  Heure de la prise
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    id="intake-time-input"
                    type="time"
                    data-testid="intake-time-input"
                    value={intakeTime}
                    onChange={(e) => setIntakeTime(e.target.value)}
                    className="h-[46px] flex-1 rounded-[9px] border border-[#D5DEDA] bg-white px-3.5 text-[16px] text-[#17302A] font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setIntakeTime(getCurrentTimeString())}
                    className="h-[46px] px-3 rounded-[9px] bg-[#F1F3F2] hover:bg-[#E5ECE9] text-xs font-bold text-[#17302A]"
                  >
                    Maintenant
                  </button>
                </div>
                <label className="mt-2 flex items-center gap-2 cursor-pointer text-xs text-[#5B6B66]">
                  <input
                    type="checkbox"
                    checked={isLateEntry}
                    onChange={(e) => setIsLateEntry(e.target.checked)}
                    className="rounded text-[#0F7B5F] focus:ring-[#0F7B5F]"
                  />
                  <span>Confirmation tardive (prise effectuée plus tôt)</span>
                </label>
              </div>

              <div>
                <span className="block text-[14px] font-bold text-[#5B6B66] mb-1.5">
                  {t("confirmIntakeModal.ateLabel", { person: personName })}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {consumptionLevels.map((item) => {
                    const active = consumption === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-testid={`consumption-${item.testId}`}
                        onClick={() => setConsumption(item.key)}
                        className={`h-[44px] rounded-[7px] border text-[15px] transition-colors cursor-pointer ${
                          active
                            ? "bg-[#0F7B5F] border-[#0F7B5F] text-white font-bold"
                            : "bg-white border-[#D5DEDA] text-[#17302A] font-normal hover:bg-[#F7F9F8]"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="confirm-intake-submit-btn"
                onClick={() => {
                  setIsConfirmed(true);
                  onConfirmIntake?.({
                    foodName: itemName,
                    quantity,
                    unit: defaultUnit,
                    consumption,
                    takenAt: intakeTime,
                    isLateEntry,
                  });
                }}
                className="w-full h-[52px] rounded-[11px] bg-[#0F7B5F] hover:bg-[#0c634c] text-white text-[18px] font-bold transition-colors cursor-pointer mt-2"
              >
                {t("confirmIntakeModal.submitBtn")}
              </button>

              {onReportIncident && (
                <button
                  type="button"
                  data-testid="report-meal-incident-btn"
                  onClick={onReportIncident}
                  className="w-full py-2 px-3 rounded-[9px] bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer mt-1"
                >
                  <span aria-hidden="true">⚠️</span>
                  <span>{t("confirmIntakeModal.reportIncident", "Signaler un problème de santé pendant ce repas")}</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="p-6 text-center space-y-4" data-testid="intake-recorded-view">
            <div className="mx-auto w-[90px] h-[90px] rounded-full bg-[#0F7B5F] flex items-center justify-center text-white shadow-md">
              <FaCheck size={44} />
            </div>

            <h2 className="text-[24px] font-bold text-[#17302A]">
              {t("confirmIntakeModal.recordedTitle")}
            </h2>

            <p className="text-[16px] text-[#5B6B66]">
              {`${itemName} · ${unitLabel} · ${intakeTime}`}
              <br />
              {consumptionSummary}
            </p>

            <div className="rounded-[9px] bg-[#E7F4EE] p-3 text-[14px] font-bold text-[#0F7B5F]">
              {t("confirmIntakeModal.caregiverNotified", { person: personName })}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                data-testid="return-to-person-btn"
                onClick={handleResetAndClose}
                className="w-full h-[48px] rounded-[11px] bg-[#0F7B5F] hover:bg-[#0c634c] text-white text-[16px] font-bold transition-colors cursor-pointer"
              >
                {t("confirmIntakeModal.returnToPerson", { person: personName })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
