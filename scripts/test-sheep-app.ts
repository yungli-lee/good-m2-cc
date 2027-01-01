import assert from "node:assert/strict";
import fs from "node:fs";
import {sheepAppPath,sheepPath,sheepLoginNext,sheepLoginUrl,matchingCapture} from "../lib/sheep-app.ts";
const manifest=JSON.parse(fs.readFileSync("public/sheep/manifest.webmanifest","utf8"));
assert.equal(manifest.start_url,sheepAppPath);assert.equal(manifest.display,"standalone");assert.ok(manifest.start_url.startsWith(manifest.scope));
for(const i of manifest.icons){const b=fs.readFileSync("public"+i.src);assert.equal(b.readUInt32BE(16),Number(i.sizes.split("x")[0]));assert.equal(b.readUInt32BE(20),Number(i.sizes.split("x")[1]));}
assert.equal(sheepLoginNext("sheep"),sheepAppPath);assert.equal(sheepLoginNext("https://evil.test"),"/admin");assert.equal(sheepLoginNext("//evil.test"),"/admin");assert.ok(sheepPath(sheepAppPath+"/"));assert.ok(!sheepPath(sheepAppPath+"/other"));assert.equal(sheepLoginUrl("login_failed",true),"/admin/login?error=login_failed&next=sheep");assert.equal(sheepLoginUrl(),"/admin/login");
assert.ok(matchingCapture({raw_text:"test"},"test"));assert.ok(!matchingCapture({raw_text:"old"},"new"));assert.ok(!matchingCapture(null,"test"));
console.log("Sheep install manifest, login allowlist, capture idempotency tests passed");
