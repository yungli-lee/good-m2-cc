import assert from "node:assert/strict";
import {routineDefaults,emptyPersonalDraft,parsePersonalModel,validatePersonal,toPersonalRow,actualDayStats} from "../lib/secretary-personal.ts";
assert.equal(routineDefaults.briefingTime,"08:00");assert.equal(routineDefaults.morningTime,"05:00");assert.equal(routineDefaults.routineEnabled,false);
const raw="今天早上五點半游泳兩小時";
const draft=parsePersonalModel({category:"swimming",date:"2027-01-01",startTime:"05:30",durationMinutes:120,status:"completed"},raw);
assert.equal(validatePersonal(draft,"2027-01-01"),"");assert.equal(toPersonalRow(draft,"u","id").duration_minutes,120);assert.equal(draft.source,raw);
assert.ok(validatePersonal({...draft,date:"2027-01-02"},"2027-01-01"));assert.ok(validatePersonal({...draft,status:"planned"},"2027-01-01"));assert.ok(validatePersonal(emptyPersonalDraft("每天早上運動"),"2027-01-01"));
assert.equal(actualDayStats([{activity_date:"2027-01-01",category:"swimming",status:"planned",duration_minutes:null}], "2027-01-01").count,0);
console.log("secretary personal tests passed");
