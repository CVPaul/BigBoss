import { getHealthPayload } from "@/features/health";

describe("getHealthPayload", () => {
  it("returns the bootstrap health payload", () => {
    expect(getHealthPayload()).toEqual({
      status: "ok",
      app: "BigBoss",
      env: "test",
    });
  });
});
