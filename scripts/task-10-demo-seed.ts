import { runDemoSeed } from "./demo/seed";

runDemoSeed().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
