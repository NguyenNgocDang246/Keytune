export function pickWeighted(weights) {
  let sum = 0;
  for (const w of weights) sum += w;
  let r = Math.random() * sum;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

// Picks by weight, never `last` again unless it is the only item.
export function pickWeightedExcept(items, weightOf, last) {
  if (items.length === 1) return items[0];
  const list = items.filter((x) => x !== last);
  return list[pickWeighted(list.map(weightOf))];
}
