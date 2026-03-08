import { configureDemoEnv, seedGoldenPathState } from "./runtime";

export async function runDemoSeed() {
  configureDemoEnv();
  const seeded = await seedGoldenPathState({ reset: true, stage: "paid" });
  console.log(JSON.stringify(seeded, null, 2));
}

runDemoSeed().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
