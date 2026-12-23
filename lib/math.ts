export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const roundTo = (value: number, decimalPlaces: number): number => {
  const factor = 10 ** decimalPlaces;
  return Math.round(value * factor) / factor;
};
