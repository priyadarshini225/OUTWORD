import { groupSizes } from "../../shared/groupSizes.js";
import { randomInt } from "node:crypto";
import { rules } from "../../shared/contracts.js";

export function shuffled<T>(values: readonly T[]) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function allocate(ids: readonly string[]) {
  if (
    ids.length < 2 ||
    ids.length > rules.capacity[1] ||
    new Set(ids).size !== ids.length
  )
    throw Error("Expected 2–100 distinct players");
  const order = shuffled(ids);
  let offset = 0;
  return groupSizes(ids.length).map((size) => {
    const group = order.slice(offset, offset + size);
    offset += size;
    return group;
  });
}
