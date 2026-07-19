import type { CloneGroup, CloneLocation, JscpdDuplicatePair } from "./types";

function locationKey(location: CloneLocation): string {
  return `${location.file}:${location.startLine}:${location.endLine}`;
}

function toLocation(file: { name: string; start: number; end: number }): CloneLocation {
  return {
    file: file.name.replace(/\\/g, "/"),
    startLine: file.start,
    endLine: file.end,
  };
}

export function buildCloneGroups(duplicates: JscpdDuplicatePair[]): CloneGroup[] {
  const parent = new Map<string, string>();

  function find(key: string): string {
    const current = parent.get(key);
    if (!current || current === key) {
      parent.set(key, key);
      return key;
    }
    const root = find(current);
    parent.set(key, root);
    return root;
  }

  function union(a: string, b: string): void {
    parent.set(find(a), find(b));
  }

  const locationByKey = new Map<string, CloneLocation>();
  const metaByRoot = new Map<string, { format: string; lines: number; tokens: number }>();

  for (const duplicate of duplicates) {
    const first = toLocation(duplicate.firstFile);
    const second = toLocation(duplicate.secondFile);
    const firstKey = locationKey(first);
    const secondKey = locationKey(second);

    locationByKey.set(firstKey, first);
    locationByKey.set(secondKey, second);
    union(firstKey, secondKey);

    const root = find(firstKey);
    metaByRoot.set(root, {
      format: duplicate.format,
      lines: duplicate.lines,
      tokens: duplicate.tokens,
    });
  }

  const grouped = new Map<string, CloneLocation[]>();

  for (const [key, location] of locationByKey) {
    const root = find(key);
    const list = grouped.get(root) ?? [];
    list.push(location);
    grouped.set(root, list);
  }

  return [...grouped.entries()].map(([root, locations], index) => {
    const meta = metaByRoot.get(root) ?? { format: "unknown", lines: 0, tokens: 0 };
    const uniqueLocations = [
      ...new Map(locations.map((loc) => [locationKey(loc), loc])).values(),
    ].sort((a, b) => a.file.localeCompare(b.file) || a.startLine - b.startLine);

    return {
      id: `clone-${index + 1}`,
      format: meta.format,
      lines: meta.lines,
      tokens: meta.tokens,
      locations: uniqueLocations,
    };
  });
}
