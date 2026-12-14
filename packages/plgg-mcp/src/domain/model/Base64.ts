// Include the unused padding bits in the validation so each byte
// sequence has a single encoding.
export const isBase64 = (
  value: string,
): boolean =>
  !/[^A-Za-z0-9+/=]/.test(value) &&
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/][AQgw]==|[A-Za-z0-9+/]{2}[AEIMQUYcgkosw048]=)?$/.test(
    value,
  );
