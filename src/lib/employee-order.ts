import type { Employee } from "@/types/database";

// Vaste volgorde voor het weekrooster — voornaam (lowercased) → prioriteit.
// Onbekende voornamen krijgen 999 en worden alfabetisch onder elkaar
// gezet, na de bekende namen.
const ORDER: Record<string, number> = {
  suzan: 1,
  alex: 2,
  nick: 3,
  isabella: 4,
  sjimmie: 5,
  abi: 6,
  nicole: 7,
  jaimie: 8,
};

function priority(name: string): number {
  const first = name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return ORDER[first] ?? 999;
}

export function compareEmployees<
  T extends Pick<Employee, "name">,
>(a: T, b: T): number {
  const pa = priority(a.name);
  const pb = priority(b.name);
  if (pa !== pb) return pa - pb;
  return a.name.localeCompare(b.name, "nl");
}

export function sortEmployees<T extends Pick<Employee, "name">>(
  list: T[],
): T[] {
  return [...list].sort(compareEmployees);
}
