import { spawnSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";

import {
  founderSetupPayload,
  goldenPathTimeline,
  preVettedWorkerSeed,
  publicApplicantSeed,
} from "../../tests/fixtures/golden-path";
import { configureDemoEnv, resetDemoState } from "./runtime";

const replayEvidence = [
  ".sisyphus/tmp/golden-path-frames/01-founder-dashboard.png",
  ".sisyphus/tmp/golden-path-frames/02-worker-inbox.png",
  ".sisyphus/tmp/golden-path-frames/03-submission-workspace.png",
  ".sisyphus/tmp/golden-path-frames/04-verification-passed.png",
  ".sisyphus/tmp/golden-path-frames/05-founder-controls-audit.png",
  ".sisyphus/evidence/task-10-golden-path.mp4",
] as const;

async function reservePort() {
  return await new Promise<number>((resolve, reject) => {
    const server = createServer();

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();

      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Could not determine a free Playwright port.")));
        return;
      }

      const { port } = address;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
  });
}

async function main() {
  configureDemoEnv();
  await resetDemoState();
  const playwrightPort = Number(process.env.PLAYWRIGHT_E2E_PORT ?? (await reservePort()));
  process.env.PLAYWRIGHT_E2E_PORT = String(playwrightPort);

  await Promise.all([
    mkdir(path.join(process.cwd(), ".sisyphus", "evidence"), { recursive: true }),
    mkdir(path.join(process.cwd(), ".sisyphus", "tmp"), { recursive: true }),
    rm(path.join(process.cwd(), ".sisyphus", "tmp", "golden-path-frames"), { recursive: true, force: true }),
    rm(path.join(process.cwd(), ".sisyphus", "evidence", "task-10-golden-path.mp4"), { force: true }),
    rm(path.join(process.cwd(), ".sisyphus", "evidence", "task-10-golden-path.webm"), { force: true }),
  ]);
  await mkdir(path.join(process.cwd(), ".sisyphus", "tmp", "golden-path-frames"), { recursive: true });

  const result = spawnSync(
    "npx",
    ["playwright", "test", "--workers=1", "tests/e2e/golden-path.spec.ts"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        CI: "1",
        BIGBOSS_TEST_MODE: "1",
        PLAYWRIGHT_E2E_PORT: String(playwrightPort),
      },
    },
  );

  if (result.status !== 0) {
    process.exit(typeof result.status === "number" ? result.status : 1);
  }

  const assembleResult = spawnSync("python3", [path.join("scripts", "demo", "assemble-video.py")], {
    stdio: "inherit",
    env: process.env,
  });

  if (assembleResult.status !== 0) {
    process.exit(typeof assembleResult.status === "number" ? assembleResult.status : 1);
  }

  console.log(
    JSON.stringify(
      {
        replay: "task-10-golden-path",
        resetLocalDemoState: true,
        founderCompany: founderSetupPayload.companyName,
        deterministicWorkers: [preVettedWorkerSeed.email, publicApplicantSeed.applicantEmail],
        deterministicTimeline: goldenPathTimeline,
        evidence: replayEvidence,
      },
      null,
      2,
    ),
  );

  process.exit(0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
