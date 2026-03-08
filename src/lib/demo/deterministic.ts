import { createHash, randomUUID } from "node:crypto";

function getDemoIdSeed() {
  const seed = process.env.BIGBOSS_DEMO_ID_SEED?.trim();
  return seed ? seed : null;
}

function createRandomId(prefix: string) {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export function createRuntimeId(prefix: string, key?: string) {
  const seed = getDemoIdSeed();

  if (!seed) {
    return createRandomId(prefix);
  }

  const hash = createHash("sha256")
    .update(`${seed}:${prefix}:${key ?? randomUUID()}`)
    .digest("hex")
    .slice(0, 12);

  return `${prefix}_${hash}`;
}

export function getRuntimeNow(explicitNow?: Date) {
  if (explicitNow) {
    return explicitNow;
  }

  const fixedNow = process.env.BIGBOSS_DEMO_FIXED_NOW?.trim();

  if (!fixedNow) {
    return new Date();
  }

  const parsed = new Date(fixedNow);

  if (Number.isNaN(parsed.getTime())) {
    return new Date();
  }

  return parsed;
}

export function getRuntimeTimestamp(explicitNow?: Date) {
  return getRuntimeNow(explicitNow).toISOString();
}
