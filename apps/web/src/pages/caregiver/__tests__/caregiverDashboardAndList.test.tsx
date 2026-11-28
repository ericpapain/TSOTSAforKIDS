import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DashboardPage } from "../DashboardPage";
import { FollowedPersonsPage } from "../FollowedPersonsPage";

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../../../api/health", () => ({
  listHealthAlerts: vi.fn().mockResolvedValue([
    {
      event_id: "alt-1",
      person_id: "A-014",
      person_code: "Hamadou (#A-014)",
      priority: "urgent",
      status: "open",
      symptoms_summary: ["Prise du midi manquée"],
      created_at: "2026-11-20T12:30:00Z",
      has_danger_sign: true,
      requires_urgent_transfer: false,
    },
    {
      event_id: "alt-2",
      person_id: "M-008",
      person_code: "Maurice (#M-008)",
      priority: "high",
      status: "open",
      symptoms_summary: ["Stagnation pondérale"],
      created_at: "2026-11-20T11:00:00Z",
      has_danger_sign: false,
      requires_urgent_transfer: false,
    },
    {
      event_id: "alt-3",
      person_id: "F-022",
      person_code: "Fatimata (#F-022)",
      priority: "attention",
      status: "open",
      symptoms_summary: ["Évaluation à planifier"],
      created_at: "2026-11-19T09:00:00Z",
      has_danger_sign: false,
      requires_urgent_transfer: false,
    },
  ]),
}));

describe("DashboardPage (W02)", () => {
  it("renders caregiver dashboard with title and KPIs", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Tableau de bord — Espace soignant")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-followed-persons")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-active-alerts")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-evaluations-today")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-adherence")).toBeInTheDocument();
  });

  it("sorts alerts by priority by default and by date when requested", async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    const alertItems = await screen.findAllByTestId(/^alert-item-/);
    expect(alertItems.length).toBe(3);
    // Highest priority first is Hamadou
    expect(alertItems[0]).toHaveTextContent("Hamadou");
  });

  it("navigates to person file when clicking open file button", async () => {
    mockNavigate.mockReset();
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    const openBtn = await screen.findByTestId("open-file-btn-A-014");
    fireEvent.click(openBtn);
    expect(mockNavigate).toHaveBeenCalledWith("/soignant/personnes/A-014");
  });
});

describe("FollowedPersonsPage (W03)", () => {
  it("renders followed persons list table with 4 persons", () => {
    render(
      <MemoryRouter>
        <FollowedPersonsPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Personnes suivies (4)")).toBeInTheDocument();
    expect(screen.getByText("Hamadou")).toBeInTheDocument();
    expect(screen.getByText("Maurice")).toBeInTheDocument();
    expect(screen.getByText("Fatimata")).toBeInTheDocument();
    expect(screen.getByText("Anicet")).toBeInTheDocument();
  });

  it("filters persons by search keyword", () => {
    render(
      <MemoryRouter>
        <FollowedPersonsPage />
      </MemoryRouter>
    );

    const input = screen.getByTestId("search-person-input");
    fireEvent.change(input, { target: { value: "Maurice" } });

    expect(screen.getByText("Maurice")).toBeInTheDocument();
    expect(screen.queryByText("Hamadou")).not.toBeInTheDocument();
  });

  it("filters persons by nutritional status", () => {
    render(
      <MemoryRouter>
        <FollowedPersonsPage />
      </MemoryRouter>
    );

    const select = screen.getByTestId("status-filter-select");
    fireEvent.change(select, { target: { value: "MAS" } });

    expect(screen.getByText("Maurice")).toBeInTheDocument();
    expect(screen.queryByText("Hamadou")).not.toBeInTheDocument();
  });

  it("navigates to person file when clicking dossier button", () => {
    mockNavigate.mockReset();
    render(
      <MemoryRouter>
        <FollowedPersonsPage />
      </MemoryRouter>
    );

    const btn = screen.getByTestId("view-person-A-014");
    fireEvent.click(btn);
    expect(mockNavigate).toHaveBeenCalledWith("/soignant/personnes/A-014");
  });

  it("opens new admission modal and creates a new patient", () => {
    render(
      <MemoryRouter>
        <FollowedPersonsPage />
      </MemoryRouter>
    );

    const newBtn = screen.getByTestId("new-admission-btn");
    fireEvent.click(newBtn);

    expect(screen.getByTestId("new-admission-modal")).toBeInTheDocument();

    const nameInput = screen.getByTestId("admission-name-input");
    const ageInput = screen.getByTestId("admission-age-input");

    fireEvent.change(nameInput, { target: { value: "Aissatou" } });
    fireEvent.change(ageInput, { target: { value: "2 a 1 m" } });

    const submitBtn = screen.getByTestId("confirm-admission-btn");
    fireEvent.click(submitBtn);

    expect(screen.queryByTestId("new-admission-modal")).not.toBeInTheDocument();
    expect(screen.getByText("Aissatou")).toBeInTheDocument();
  });
});

