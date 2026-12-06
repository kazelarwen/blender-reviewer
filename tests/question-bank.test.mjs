import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const loadTypeScript = (url) => {
  const source = readFileSync(url, "utf8");
  const compiled = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  const loaded = { exports: {} };
  vm.runInNewContext(compiled, { module: loaded, exports: loaded.exports, Set });
  return loaded.exports;
};
const { questions } = loadTypeScript(new URL("../data/questions.ts", import.meta.url));
const { chooseQuizQuestions, keyedShuffle, normalizeAnswer, shuffle } = loadTypeScript(new URL("../lib/quiz.ts", import.meta.url));

test("question bank IDs, choices, answers, and PDF page references are valid", () => {
  assert.ok(questions.length >= 100);
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  for (const question of questions) {
    assert.ok(question.conceptId);
    assert.equal(question.choices.length, 4, question.id);
    assert.ok(question.choices.includes(question.answer), question.id);
    assert.ok(question.accepted.includes(question.answer), question.id);
    assert.ok(question.explanation.length > 0, question.id);
    assert.ok(question.sourcePdf.endsWith("Reviewer.pdf"), question.id);
    assert.ok(question.page >= 1 && question.page <= (question.subject === "lighting" ? 5 : 3), question.id);
  }
});

test("each subject supports all requested serious quiz lengths", () => {
  for (const subject of ["graphics", "lighting"]) {
    const pool = questions.filter((q) => q.subject === subject);
    for (const count of [10, 15, 20]) assert.ok(pool.length >= count);
  }
});

test("quiz selection is unique, concept-varied, and balanced across all topics", () => {
  const selected = chooseQuizQuestions(questions, 20, true);
  assert.equal(selected.length, 20);
  assert.equal(new Set(selected.map((q) => q.id)).size, 20);
  assert.equal(new Set(selected.map((q) => q.conceptId)).size, 20);
  const graphics = selected.filter((q) => q.subject === "graphics").length;
  const lighting = selected.filter((q) => q.subject === "lighting").length;
  assert.ok(Math.abs(graphics - lighting) <= 1);
});

test("Fisher-Yates and keyed shuffles preserve every option", () => {
  const input = ["a", "b", "c", "d"];
  assert.deepEqual([...shuffle(input)].sort(), input);
  assert.deepEqual([...keyedShuffle(input, "session-a")].sort(), input);
  assert.notDeepEqual(keyedShuffle(input, "session-a"), keyedShuffle(input, "session-b"));
  assert.deepEqual(input, ["a", "b", "c", "d"]);
});

test("identification normalization accepts case and punctuation variants without fuzzy matches", () => {
  const ik = questions.find((q) => q.id === "g47");
  assert.ok(ik);
  for (const answer of ["Inverse Kinematics", "inverse kinematics", "INVERSE KINEMATICS", "IK", "inverse-kinematics"]) {
    assert.ok(ik.accepted.some((accepted) => normalizeAnswer(accepted) === normalizeAnswer(answer)), answer);
  }
  assert.notEqual(normalizeAnswer("Inverse Kinematics"), normalizeAnswer("Inverse Dynamics"));
});
