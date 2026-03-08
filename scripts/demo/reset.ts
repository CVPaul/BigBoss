import { configureDemoEnv, resetDemoState } from "./runtime";

async function main() {
  configureDemoEnv();
  const state = await resetDemoState();
  console.log(JSON.stringify(state, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
