import React from "react";
import { render, screen } from "@testing-library/react";

import { HomePageContent } from "@/components/home-page";

describe("HomePageContent", () => {
  it("renders the onboarding entry shell", () => {
    render(<HomePageContent />);

    expect(
      screen.getByRole("heading", {
        name: /AI hires humans/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Launch founder setup/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Public apply page/i })).toBeInTheDocument();
  });
});
