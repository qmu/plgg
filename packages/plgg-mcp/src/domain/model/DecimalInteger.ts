/** Check the wire spelling before IEEE 754 rounding can erase a fraction. */
export const isExactInteger = (
  text: string,
): boolean => {
  const parts =
    /^[+-]?(\d+)(?:\.(\d+))?(?:[Ee]([+-]?\d+))?$/.exec(
      text,
    );
  if (
    parts === null ||
    !Number.isSafeInteger(Number(text))
  )
    return false;
  const [
    ,
    whole = "",
    fraction = "",
    exponent = "0",
  ] = parts;
  const significant = (whole + fraction).replace(
    /^0+/,
    "",
  );
  return (
    significant === "" ||
    fraction.length - Number(exponent) <=
      significant.length -
        significant.replace(/0+$/, "").length
  );
};
