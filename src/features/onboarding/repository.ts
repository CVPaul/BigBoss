import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { FounderOnboardingState } from "@/features/onboarding/types";

export interface OnboardingRepository {
  filePath?: string;
  readState: () => Promise<FounderOnboardingState>;
  writeState: (state: FounderOnboardingState) => Promise<FounderOnboardingState>;
  reset: () => Promise<FounderOnboardingState>;
}

const defaultState: FounderOnboardingState = {
  version: 1,
  company: null,
  founderPolicy: null,
  tasks: [],
  auditEvents: [],
};

function resolveDefaultFilePath() {
  if (process.env.BIGBOSS_TEST_MODE === "1") {
    return path.join(process.cwd(), ".sisyphus", "tmp", "founder-onboarding-state.json");
  }

  return path.join(process.cwd(), ".data", "founder-onboarding-state.json");
}

function cloneState(state: FounderOnboardingState): FounderOnboardingState {
  return JSON.parse(JSON.stringify(state)) as FounderOnboardingState;
}

export function createOnboardingRepository(filePath = resolveDefaultFilePath()): OnboardingRepository {
  async function readState(): Promise<FounderOnboardingState> {
    try {
      const file = await readFile(filePath, "utf8");
      const parsed = JSON.parse(file) as FounderOnboardingState;

      return {
        ...cloneState(defaultState),
        ...parsed,
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return cloneState(defaultState);
      }

      throw error;
    }
  }

  async function writeState(state: FounderOnboardingState) {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(state, null, 2), "utf8");

    return cloneState(state);
  }

  async function reset() {
    return writeState(cloneState(defaultState));
  }

  return {
    filePath,
    readState,
    writeState,
    reset,
  };
}

export const fileOnboardingRepository = createOnboardingRepository();
