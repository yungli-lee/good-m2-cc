import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OfficialBatchInputError, parseOfficialBatchKeys, reconcileOfficialBatch } from "../lib/real-price/official-batch-audit.ts";

const src = '\uFEFF鄉鎮市區,備註,編號\r\ndistrict,note,serial number\r\n鹿港鎮,"甲,乙",RPPNMLRKPHLGFHN37DA\r\n彰化市,"甲""乙\n第二行",RPPNMLPJIILGFDN78DB\r\n';
const keys = parseOfficialBatchKeys(src, "sale");
assert.equal(keys.length, 2);
assert.equal(keys[0], "n:a:RPPNMLRKPHLGFHN37DA");
assert.equal(parseOfficialBatchKeys(src, "presale")[0], "n:b:RPPNMLRKPHLGFHN37DA");
assert.deepEqual(reconcileOfficialBatch(keys, new Set([keys[0]])), {
  official: 2, present: 1, missing: 1, missingKeys: [keys[1]]
});
assert.throws(() => parseOfficialBatchKeys(src + "鹿港鎮,,RPPNMLRKPHLGFHN37DA", "sale"), OfficialBatchInputError);
assert.throws(() => parseOfficialBatchKeys(src + '鹿港鎮,"壞格式"x,RPPNMLRKPHLGFHN37DA', "sale"), OfficialBatchInputError);
assert.throws(() => parseOfficialBatchKeys("鄉鎮市區,編號\ndistrict,serial number", "sale"), OfficialBatchInputError);
assert.throws(() => parseOfficialBatchKeys(src.replace("serial number", "record id"), "sale"), OfficialBatchInputError);
if (process.argv[2] && process.argv[3]) {
  const a = parseOfficialBatchKeys(readFileSync(process.argv[2], "utf8"), "sale");
  const b = parseOfficialBatchKeys(readFileSync(process.argv[3], "utf8"), "presale");
  console.log(JSON.stringify({ sale: a.length, presale: b.length }));
}
console.log("official batch audit tests passed");
