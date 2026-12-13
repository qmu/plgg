import { type Option } from "plgg";
import { type LegacyVersion } from "plgg-mcp/domain/model/ProtocolVersion";

export type LegacySessionBinding = Readonly<{
  endpoint: string;
  principal: Option<string>;
  version: LegacyVersion;
}>;

export type LegacySessionPhase =
  | "awaitingInitialized"
  | "ready";

type Awaitable<T> = T | Promise<T>;

export type LegacySessions = Readonly<{
  create: (
    binding: LegacySessionBinding,
  ) => Awaitable<Option<string>>;
  lookup: (
    id: string,
    binding: LegacySessionBinding,
  ) => Awaitable<Option<LegacySessionPhase>>;
  initialize: (
    id: string,
    binding: LegacySessionBinding,
  ) => Awaitable<boolean>;
}>;
