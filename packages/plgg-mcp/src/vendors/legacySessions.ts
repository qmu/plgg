import { randomUUID } from "node:crypto";
import { getOr, none, some } from "plgg";
import {
  type LegacySessionBinding,
  type LegacySessionPhase,
  type LegacySessions,
} from "plgg-mcp/domain/model/LegacySession";

type Session = Readonly<{
  binding: LegacySessionBinding;
  phase: LegacySessionPhase;
  expires: number;
}>;

const sameBinding = (
  a: LegacySessionBinding,
  b: LegacySessionBinding,
): boolean =>
  a.endpoint === b.endpoint &&
  a.version === b.version &&
  getOr<string | undefined>(undefined)(
    a.principal,
  ) ===
    getOr<string | undefined>(undefined)(
      b.principal,
    );

/** A single-process store with bounded capacity and a fixed lifetime. */
export const inMemoryLegacySessions = ({
  capacity = 256,
  ttlMs = 30 * 60 * 1000,
  now = Date.now,
}: Readonly<{
  capacity?: number;
  ttlMs?: number;
  now?: () => number;
}> = {}): LegacySessions => {
  const sessions = new Map<string, Session>();
  const active = (
    id: string,
    binding: LegacySessionBinding,
  ): Session | undefined => {
    const session = sessions.get(id);
    if (session === undefined) return undefined;
    if (session.expires <= now()) {
      sessions.delete(id);
      return undefined;
    }
    return sameBinding(session.binding, binding)
      ? session
      : undefined;
  };
  return {
    create: (binding) => {
      const time = now();
      sessions.forEach(({ expires }, id) => {
        if (expires <= time) sessions.delete(id);
      });
      if (
        !Number.isSafeInteger(capacity) ||
        !Number.isSafeInteger(ttlMs) ||
        ttlMs <= 0 ||
        sessions.size >= capacity
      )
        return none();
      const id = randomUUID();
      sessions.set(id, {
        binding,
        phase: "awaitingInitialized",
        expires: time + ttlMs,
      });
      return some(id);
    },
    lookup: (id, binding) => {
      const session = active(id, binding);
      return session === undefined
        ? none()
        : some(session.phase);
    },
    initialize: (id, binding) => {
      const session = active(id, binding);
      if (session === undefined) return false;
      sessions.set(id, {
        ...session,
        phase: "ready",
      });
      return true;
    },
  };
};
