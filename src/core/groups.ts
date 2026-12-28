import type { Block } from "./plan";
export function groupName(value: unknown) {
  if (
    typeof value !== "string" ||
    value.trim() !== value ||
    !value ||
    value.length > 64 ||
    /\p{Cc}/u.test(value)
  )
    throw Error(
      "Gruppenname: 1–64 Zeichen ohne Steuerzeichen oder Randabstände",
    );
  return value;
}
export function groupNames(blocks: Iterable<Block>) {
  const names = new Set<string>();
  for (const b of blocks) if (b.group !== undefined) names.add(b.group);
  if (names.size > 256) throw Error("Maximal 256 Gruppen");
  return [...names].sort();
}
