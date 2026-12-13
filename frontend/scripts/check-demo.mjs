import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {join} from "node:path";

// Run against a local server with BACKEND_API_URL=http://127.0.0.1:1
const root = "http://127.0.0.1:3147/api/proxy/api/";
const dir = process.argv[2];
const files = readdirSync(dir).filter(f=>/^(0[1-7])_.*\.pdf$/i.test(f)).sort();
assert.equal(files.length,7);
for (const [i,f] of files.entries()) {
  const data = new FormData();
  const bytes = readFileSync(join(dir,f));
  data.append("file",new Blob([bytes], {type:"application/pdf"}),"anonymous.pdf");
  const r = await fetch(root+"documents/upload",{method:"POST",body:data});
  const json = await r.json();
  const c = json.live_case_detail;
  console.log(i+1,r.status,c?.demo_reference,c?.clearance_passport.traffic_light,json.detail);
  assert.equal(json.sha256_hash,createHash("sha256").update(bytes).digest("hex"));
  assert.equal(c.clearance_passport.traffic_light,["RED","GREEN","AMBER","GREEN","GREEN","RED","AMBER"][i]);
  assert.equal(c.is_financial_cycle,i===0);
}
for (const [raw_text,status] of [["loop vendor unknown",422],["CNT-2025-0001 CNT-2025-0004",422],["CNT-2025-0001",200]]) {
  const r=await fetch(root+"reports/analyze-text",{method:"POST",body:JSON.stringify({raw_text})});
  assert.equal(r.status,status);
  if(status===200) assert.equal((await r.json()).live_case_detail.clearance_passport.traffic_light,"GREEN");
}
console.log("Manual checks passed");
