import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { DisputeState } from "./types";

export interface DisputeRepository {
  readonly filePath?: string;
  readState: () => Promise<DisputeState>;
  writeState: (state: DisputeState) => Promise<DisputeState>;
  reset: () => Promise<DisputeState>;
}

const defaultState: DisputeState = {
  version: 1,
  disputes: [],
  auditEvents: [],
};

function resolveDefaultFilePath() {
  return process.env.BIGBOSS_DISPUTE_STATE_PATH
    ? path.resolve(process.env.BIGBOSS_DISPUTE_STATE_PATH)
    : path.join(process.cwd(), ".sisyphus", "tmp", "dispute-store.json");
}

function cloneState(state: DisputeState): DisputeState {
  return JSON.parse(JSON.stringify(state)) as DisputeState;
}

export function createDisputeRepository(filePath = resolveDefaultFilePath()): DisputeRepository {
  async function readState(): Promise<DisputeState> {
    try {
      const file = await readFile(filePath, "utf8");
      const parsed = JSON.parse(file) as DisputeState;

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

  async function writeState(state: DisputeState) {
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

export const disputeRepository = createDisputeRepository();

export async function resetDisputeFileStore() {
  return disputeRepository.reset();
}
