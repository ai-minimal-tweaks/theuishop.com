/**
 * Runs the full schema over every component that ships with the site. Imported
 * by the root layout, which only runs on the server, so a bad definition stops
 * the build and the validator never reaches the browser.
 */
import { isDeepStrictEqual } from "node:util";
import { ComponentDefinition, formatZodError } from "../schema";
import { BUILTIN_COMPONENTS } from "./definitions";

const plain = (v: unknown) => JSON.parse(JSON.stringify(v));
for (const def of BUILTIN_COMPONENTS) {
  const r = ComponentDefinition.safeParse(def);
  if (!r.success) throw new Error(`Component "${def.id}" is not valid:\n${formatZodError(r.error).join("\n")}`);
  if (!isDeepStrictEqual(plain(r.data), plain(def))) throw new Error(`Component "${def.id}" has fields the schema does not know, or defaults that defineComponent misses`);
}
