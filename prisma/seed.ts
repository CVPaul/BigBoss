import { seedGoldenPathState } from "../scripts/demo/runtime";
import { validateEnv } from "../src/env";

async function main() {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    const seeded = await seedGoldenPathState({ reset: true, stage: "paid" });
    console.log(JSON.stringify(seeded, null, 2));
    return;
  }

  validateEnv();
  console.log("BigBoss bootstrap seed wiring is ready for Prisma-backed runtime.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
