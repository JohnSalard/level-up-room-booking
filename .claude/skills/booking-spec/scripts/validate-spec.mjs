#!/usr/bin/env node
// Checks that a booking spec has every required section, and content in each one.
// Usage: node .claude/skills/booking-spec/scripts/validate-spec.mjs <spec.md>
// Exit codes: 0 complete, 1 something is missing, 2 wrong usage or unreadable file.
// It checks the shape and the cited paths, not whether the content is true.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");

const REQUIRED = [
  { name: "ปัญหา", heading: /^ปัญหา$/ },
  { name: "เป้าหมาย", heading: /^เป้าหมาย$/ },
  { name: "ขอบเขต", heading: /^ขอบเขต$/ },
  { name: "Non-goal", heading: /^non-goals?$/i },
  { name: "Acceptance criteria", heading: /^acceptance criteria$/i },
  { name: "วิธีตรวจ", heading: /^วิธีตรวจ$/ },
];

const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error("Usage: node validate-spec.mjs <spec.md>");
  process.exit(2);
}

let text;
try {
  text = readFileSync(args[0], "utf8");
} catch (err) {
  console.error(`Cannot read ${args[0]}: ${err.code ?? err.message}`);
  process.exit(2);
}

/** "## " headings outside code fences and comments → [{ title, body }] */
function readSections(markdown) {
  const sections = [];
  let fenced = false;
  for (const line of markdown.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) sections.push({ title: heading[1], body: "" });
    else if (sections.length > 0) sections.at(-1).body += `${line}\n`;
  }
  return sections;
}

/** true when something is left after headings, bullets, table rules and punctuation */
function hasContent(body) {
  return body
    .split("\n")
    .filter((line) => !/^\s*#/.test(line))
    .some((line) => /[\p{L}\p{N}]/u.test(line.replace(/^\s*(?:[-*+]|\d+[.)])\s*/, "")));
}

const problems = [];
const sections = readSections(text);
const found = new Map();

for (const { name, heading } of REQUIRED) {
  const matches = sections.filter((section) => heading.test(section.title));
  if (matches.length === 0) problems.push(`ขาดหัวข้อ "## ${name}"`);
  else if (matches.length > 1) problems.push(`หัวข้อ "${name}" ซ้ำ ${matches.length} ครั้ง`);
  else if (!hasContent(matches[0].body)) problems.push(`หัวข้อ "${name}" ไม่มีเนื้อหา`);
  else found.set(name, matches[0].body);
}

const problem = found.get("ปัญหา");
if (problem !== undefined) {
  const cited = [...problem.matchAll(/`((?:apps|db|tests)\/[^`\s]+?)(?::\d+(?:-\d+)?)?`/g)].map((match) => match[1]);
  if (cited.length === 0) problems.push('หัวข้อ "ปัญหา" ต้องอ้าง path ของ code อย่างน้อยหนึ่งแห่ง เช่น `apps/...`');
  for (const file of new Set(cited)) {
    if (!existsSync(path.join(REPO_ROOT, file))) problems.push(`ไม่พบไฟล์ที่อ้างในหัวข้อ "ปัญหา": ${file}`);
  }
}

const criteria = found.get("Acceptance criteria");
let criteriaCount = 0;
if (criteria !== undefined) {
  const blocks = criteria.split(/^(?=(?:\*\*|###\s+)AC\d+)/m).filter((block) => /^(?:\*\*|###\s+)AC\d+/.test(block));
  criteriaCount = blocks.length;
  if (blocks.length === 0) problems.push('ไม่พบ acceptance criteria ที่ขึ้นต้นด้วย "**AC1: ...**"');
  const ids = new Set();
  for (const block of blocks) {
    const id = /AC\d+/.exec(block)[0];
    if (ids.has(id)) problems.push(`${id} ซ้ำ`);
    ids.add(id);
    for (const word of ["Given", "When", "Then"]) {
      if (!new RegExp(`^\\s*[-*]\\s+(?:\\*\\*)?${word}(?:\\*\\*)?\\s+\\S`, "m").test(block)) problems.push(`${id} ขาด ${word}`);
    }
  }
}

const placeholders = text.match(/\{\{[^}]*\}\}/g) ?? [];
if (placeholders.length > 0) problems.push(`ยังมีช่องที่ไม่ได้กรอก ${placeholders.length} จุด เช่น ${placeholders[0]}`);

if (problems.length > 0) {
  console.error(`FAIL ${args[0]}`);
  for (const item of problems) console.error(`- ${item}`);
  process.exit(1);
}
console.log(`PASS ${args[0]}: ครบ ${REQUIRED.length} หัวข้อ, ${criteriaCount} acceptance criteria`);
