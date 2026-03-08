import { env } from "@/env";

export function getHealthPayload() {
  return {
    status: "ok" as const,
    app: "BigBoss",
    env: env.NODE_ENV,
  };
}
