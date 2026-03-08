import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { PayoutState } from "./types";

export interface PayoutRepository {
  readonly filePath?: string;
  readState: () => Promise<PayoutState>;
  writeState: (state: PayoutState) => Promise<PayoutState>;
  reset: () => Promise<PayoutState>;
}

const defaultState: PayoutState = {
  version: 1,
  payouts: [],
  auditEvents: [],
};

function resolveDefaultFilePath() {
  return process.env.BIGBOSS_PAYOUT_STATE_PATH
    ? path.resolve(process.env.BIGBOSS_PAYOUT_STATE_PATH)
    : path.join(process.cwd(), ".sisyphus", "tmp", "payout-store.json");
}

function cloneState(state: PayoutState): PayoutState {
  return JSON.parse(JSON.stringify(state)) as PayoutState;
}

export function createPayoutRepository(filePath = resolveDefaultFilePath()): PayoutRepository {
  async function readState(): Promise<PayoutState> {
    try {
      const file = await readFile(filePath, "utf8");
      const parsed = JSON.parse(file) as PayoutState;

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

  async function writeState(state: PayoutState) {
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

export const payoutRepository = createPayoutRepository();

export async function resetPayoutFileStore() {
  return payoutRepository.reset();
}
