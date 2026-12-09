import { type Option } from "plgg";

/** A command scoped to the mounted view and executed after its paint. */
export type BrowserEffect<Msg> = (
  root: Element,
) => Option<Msg> | Promise<Option<Msg>>;
