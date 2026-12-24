const FILTER_KEYS = Object.freeze(["role", "tier", "category", "layer"]);

export function parseNativeFindQuery(query = "", facets = {}) {
  const filters = { role: "all", tier: "all", category: "all", layer: "all" };
  const search = [];

  for (const token of String(query ?? "").trim().split(/\s+/).filter(Boolean)) {
    const match = token.match(/^(role|tier|category|layer)=(.+)$/i);
    if (!match) {
      search.push(token);
      continue;
    }

    const key = match[1].toLowerCase();
    if (!FILTER_KEYS.includes(key)) {
      search.push(token);
      continue;
    }

    const values = Array.isArray(facets[key]) ? facets[key] : [];
    const requested = match[2].toLowerCase();
    const resolved = values.find(value => String(value).toLowerCase() === requested);
    if (resolved === undefined) {
      search.push(token);
      continue;
    }

    filters[key] = String(resolved);
  }

  return Object.freeze({
    search: search.join(" "),
    filters: Object.freeze(filters)
  });
}
