import type { Question, Subject } from "@/types";

export const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const keyedShuffle = <T,>(items: T[], seedText: string): T[] => {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) seed = Math.imul(seed ^ seedText.charCodeAt(i), 16777619);
  const random = () => {
    seed += 0x6D2B79F5;
    let value = seed;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const normalizeAnswer = (answer: string) => answer
  .toLocaleLowerCase()
  .trim()
  .replace(/[’']/g, "'")
  .replace(/[.,;:!?()[\]{}\-_/\\]/g, " ")
  .replace(/\s+/g, " ");

export const chooseQuizQuestions = (pool: Question[], count: number, balanced: boolean) => {
  const remaining = shuffle(pool);
  const selected: Question[] = [];
  const concepts = new Set<string>();
  const subjectsTaken: Record<Subject, number> = { graphics: 0, lighting: 0 };
  while (selected.length < count && remaining.length) {
    const uniqueConcepts = remaining.filter((question) => !concepts.has(question.conceptId));
    const candidates = uniqueConcepts.length ? uniqueConcepts : remaining;
    const floor = Math.min(subjectsTaken.graphics, subjectsTaken.lighting);
    const balancedCandidates = balanced ? candidates.filter((question) => subjectsTaken[question.subject] === floor) : candidates;
    const picked = (balancedCandidates.length ? balancedCandidates : candidates)[0];
    selected.push(picked);
    concepts.add(picked.conceptId);
    subjectsTaken[picked.subject]++;
    remaining.splice(remaining.findIndex((question) => question.id === picked.id), 1);
  }
  return selected;
};
