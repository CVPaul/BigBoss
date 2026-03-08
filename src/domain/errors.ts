export class DomainTransitionError extends Error {
  readonly entity: string;
  readonly from: string;
  readonly to: string;

  constructor(entity: string, from: string, to: string) {
    super(`Invalid ${entity} transition: ${from} -> ${to}`);
    this.name = "DomainTransitionError";
    this.entity = entity;
    this.from = from;
    this.to = to;
  }
}
