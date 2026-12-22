import type { ClassGroup, Cycle, DemoData } from "./types";

export const programs = [
  "Administration des affaires",
  "Ingénierie juridique",
  "Génie informatique et télécom",
  "Génie des procédés d’expertises et analyses",
  "Biologie médicale",
  "Procédés de fabrication et maintenance des équipements industriels",
  "Hygiène, nutrition, santé et environnement",
  "Génie des procédés de productions industrielles",
] as const;
// Référentiel fictif à remplacer par les combinaisons validées par IRGIB AFRICA.
type Program = typeof programs[number];
const catalog: Record<Program, Partial<Record<Cycle, readonly number[]>>> = {
  [programs[0]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[1]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[2]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[3]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[4]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[5]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[6]]: { Licence: [1, 2, 3], Master: [1, 2] },
  [programs[7]]: { Licence: [1, 2, 3], Master: [1, 2] },
};
export const programCycles = (program: string): Cycle[] => {
  const entry = catalog[program as Program];
  return entry ? (["Licence", "Master"] as Cycle[]).filter(c => !!entry[c]?.length) : [];
};
export const programYears = (program: string, cycle: Cycle): readonly number[] => catalog[program as Program]?.[cycle] ?? [];
export const targetName = (program: string, cycle: Cycle, year: number) => `${program} · ${cycle} ${year}`;
export function programClasses(): ClassGroup[] {
  const combinations = programs.flatMap(program => programCycles(program).flatMap(cycle =>
    programYears(program, cycle).map(yearLevel => ({ program, cycle, yearLevel }))));
  const legacyOrder = [0, 5, 11, ...Array.from({ length: 40 }, (_, i) => i).filter(i => ![0, 5, 11].includes(i))];
  return combinations.map(c => {
    const legacyIndex = programs.indexOf(c.program) * 5 + (c.cycle === "Licence" ? c.yearLevel - 1 : c.yearLevel + 2);
    const position = legacyOrder.indexOf(legacyIndex);
    return {
      id: position >= 0 ? `class-${position + 1}` : `class-${programs.indexOf(c.program)}-${c.cycle}-${c.yearLevel}`,
      ...c, level: `${c.cycle} ${c.yearLevel}`, name: targetName(c.program, c.cycle, c.yearLevel), year: "2026–2027",
    };
  }).sort((a, b) => Number(a.id.split("-")[1]) - Number(b.id.split("-")[1]));
}
export function upgradePrograms(data: DemoData): DemoData {
  const groups = programClasses();
  for (const group of groups) {
    const existing = data.classes.find(c => c.id === group.id);
    if (existing) Object.assign(existing, group, { year: existing.year });
    else if (!existing) data.classes.push(group);
  }
  const targets = new Map<string, string>();
  const aliases = new Map<string, string>();
  for (const group of data.classes) {
    if (!group.program || !group.cycle || !group.yearLevel) continue;
    const key = [group.program, group.cycle, group.yearLevel].join("|");
    group.name = targetName(group.program, group.cycle, group.yearLevel);
    const existing = targets.get(key);
    if (existing) aliases.set(group.id, existing);
    else targets.set(key, group.id);
  }
  if (aliases.size) {
    data.classes = data.classes.filter(c => !aliases.has(c.id));
    data.people.forEach(p => { if (p.classId) p.classId = aliases.get(p.classId) ?? p.classId; });
    data.sessions.forEach(s => { s.classIds = [...new Set(s.classIds.map(id => aliases.get(id) ?? id))]; });
    data.assignments.forEach(a => { a.classIds = [...new Set(a.classIds.map(id => aliases.get(id) ?? id))]; });
  }
  return data;
}
