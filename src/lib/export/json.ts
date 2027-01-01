import { SCHEMA_VERSION, withValues, type ComponentDefinition, type PropValues } from "../model";

export function exportJson(def: ComponentDefinition, values: PropValues): string {
  const withVals = withValues(def, values);
  return JSON.stringify(
    { $schema: `https://theuishop.com/schema/component/${SCHEMA_VERSION}.json`, ...withVals, exportedAt: new Date().toISOString() },
    null,
    2,
  );
}
