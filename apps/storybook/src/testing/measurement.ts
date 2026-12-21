type MeasuredValue = string | number | boolean;
export type Measurement = Record<string, MeasuredValue>;

export function prefixKeys(prefix: string, values: Measurement): Measurement {
  return Object.fromEntries(
    Object.entries(values).map(([property, measured]) => [`${prefix} · ${property}`, measured]),
  );
}
