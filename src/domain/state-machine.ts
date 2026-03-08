import { DomainTransitionError } from "@/domain/errors";

type TransitionMap<TState extends string> = Readonly<Record<TState, readonly TState[]>>;

export interface StateMachine<TState extends string> {
  readonly entity: string;
  readonly transitions: TransitionMap<TState>;
  canTransition: (from: TState, to: TState) => boolean;
  assertTransition: (from: TState, to: TState) => void;
}

export function createStateMachine<TState extends string>(
  entity: string,
  transitions: TransitionMap<TState>,
): StateMachine<TState> {
  return {
    entity,
    transitions,
    canTransition(from, to) {
      return transitions[from]?.includes(to) ?? false;
    },
    assertTransition(from, to) {
      if (!(transitions[from]?.includes(to) ?? false)) {
        throw new DomainTransitionError(entity, from, to);
      }
    },
  };
}
