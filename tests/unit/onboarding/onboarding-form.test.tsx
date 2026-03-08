import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { OnboardingForm } from "@/features/onboarding/components/onboarding-form";

const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push,
    refresh,
  }),
}));

describe("OnboardingForm", () => {
  beforeEach(() => {
    push.mockReset();
    refresh.mockReset();
    vi.restoreAllMocks();
    (globalThis as typeof globalThis & { fetch?: typeof fetch }).fetch ??= vi.fn();
  });

  it("renders all required founder fields and the Stripe setup entry point", () => {
    render(<OnboardingForm />);

    expect(screen.getByLabelText(/Company name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Startup goal/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Daily budget cap/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Max payout per task/i)).toBeInTheDocument();
    expect(screen.getByText(/Allowed artifact types/i)).toBeInTheDocument();
    expect(screen.getByText(/Founder pause mode/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Stripe setup entry point/i })).toBeInTheDocument();
  });

  it("shows explicit validation errors before submit when budget controls are missing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(<OnboardingForm />);

    fireEvent.change(screen.getByLabelText(/Company name/i), {
      target: { value: "Acme Indie" },
    });
    fireEvent.change(screen.getByLabelText(/Startup goal/i), {
      target: { value: "Publish 3 SEO articles this week" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Markdown brief/i }));
    fireEvent.click(screen.getByLabelText(/Launch live/i));
    fireEvent.click(screen.getByRole("button", { name: /Build my first backlog/i }));

    await waitFor(() => {
      expect(screen.getByTestId("dailyBudgetCapCents-error")).toHaveTextContent(
        "Daily budget cap is required.",
      );
      expect(screen.getByTestId("maxPayoutPerTaskCents-error")).toHaveTextContent(
        "Max payout per task is required.",
      );
      expect(screen.getByTestId("onboarding-form-error")).toHaveTextContent(
        "Add the required budget controls before continuing.",
      );
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
