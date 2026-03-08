import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

async function main() {
  const evidencePath = ".sisyphus/evidence/task-10-audit-api-happy.json";

  await execFileAsync(
    "npx",
    [
      "vitest",
      "run",
      "tests/integration/audit/routes.test.ts",
      "-t",
      "returns aggregated audit rows and applies founder filter vocabulary",
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        BIGBOSS_WRITE_AUDIT_EVIDENCE_PATH: evidencePath,
      },
    },
  );
}

await main();
