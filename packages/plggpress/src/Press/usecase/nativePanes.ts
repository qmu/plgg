/**
 * Whether the reader opens partner sites as native
 * columns. On by default; `PLGGPRESS_NATIVE_PANES=0`
 * falls back to frames. The build and the dev
 * server read the same switch, so their bytes agree.
 */
export const nativePanes = (): boolean =>
  process.env.PLGGPRESS_NATIVE_PANES !== "0";
