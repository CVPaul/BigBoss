import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { SubmissionState } from "./types";

export interface SubmissionRepository {
  readonly filePath?: string;
  readState: () => Promise<SubmissionState>;
  writeState: (state: SubmissionState) => Promise<SubmissionState>;
  reset: () => Promise<SubmissionState>;
}

const defaultState: SubmissionState = {
  version: 1,
  submissions: [],
  auditEvents: [],
};

function resolveDefaultFilePath() {
  return path.join(process.cwd(), ".sisyphus", "tmp", "submission-store.json");
}

function cloneState(state: SubmissionState): SubmissionState {
  return JSON.parse(JSON.stringify(state)) as SubmissionState;
}

export function createSubmissionRepository(filePath = resolveDefaultFilePath()): SubmissionRepository {
  async function readState(): Promise<SubmissionState> {
    try {
      const file = await readFile(filePath, "utf8");
      const parsed = JSON.parse(file) as SubmissionState;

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

  async function writeState(state: SubmissionState) {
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

export const submissionRepository = createSubmissionRepository();

export async function resetSubmissionFileStore() {
  return submissionRepository.reset();
}
