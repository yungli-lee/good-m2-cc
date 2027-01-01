import assert from "node:assert/strict";
import {secretaryCommandReply} from "../lib/secretary-line-commands.ts";
const calls:{table:string;filters:Array<[string,string,unknown]>}[]=[];
function mock(fail=false){
 return {from(table:string){const filters:Array<[string,string,unknown]>=[];calls.push({table,filters});const q={select(){return q;},eq(k:string,v:unknown){filters.push(["eq",k,v]);return q;},lt(k:string,v:unknown){filters.push(["lt",k,v]);return q;},lte(k:string,v:unknown){filters.push(["lte",k,v]);return q;},gte(k:string,v:unknown){filters.push(["gte",k,v]);return q;},in(k:string,v:unknown){filters.push(["in",k,v]);return q;},then(resolve:(v:unknown)=>unknown){return Promise.resolve(resolve(fail?{error:"synthetic",count:null}:{error:null,count:2}));}};return q;}};
}
const now=new Date("2027-01-01T00:00:00Z");
for(const command of ["today","todo","report"] as const){
 calls.length=0;const msg=await secretaryCommandReply(mock() as never,"operator",command,"https://example.test",now);
 assert.ok(msg.includes("小羊"));assert.ok(msg.includes("https://example.test/admin/ai-secretary"));assert.ok(calls.length>0);
 for(const c of calls)assert.ok(c.filters.some(([op,k,v])=>op==="eq"&&k===(c.table==="sales_follow_up_tasks"?"assigned_to":"user_id")&&v==="operator"));
}
const error=await secretaryCommandReply(mock(true) as never,"operator","today","https://example.test",now);
assert.ok(error.includes("無法完整讀取"));assert.ok(!error.includes("今日：工作待辦"));
console.log("小羊 private command query tests passed");
