const test=require('node:test');
const assert=require('node:assert/strict');
const {createJobs}=require('../jobs.cjs');
const {errorEvidence}=require('../diagnostics.cjs');
const id='a'.repeat(32);
for(const debug of [false,true])test(`server request failure survives recovery without leaking secrets (debug=${debug})`,async t=>{
 let clock=1000,attempts=0;
 const jobs=createJobs({now:()=>clock,profileRequest:async()=>{
  attempts++;clock+=1200;
  if(attempts===1)throw Object.assign(Error('API_KEY=SECRET PRIVATE BODY'),{status:503,cause:Object.assign(Error('SECRET'),{code:'ECONNRESET'})});
  return{content:'ok'};
 },engines:{verba:{createEngine:(_snapshot,request,report)=>({output:async()=>{
  try{await request('PRIVATE PROFILE',[],100,{})}catch{report({kind:'retry',requests:[{retryCount:1,delayMs:2000,maxRetries:5}]});}
  await request('PRIVATE PROFILE',[],100,{});return{translation:'PRIVATE TRANSLATION'};
 }})}}});t.after(()=>jobs.stopAll());
 const job=jobs.start('PRIVATE OWNER',{id,kind:'output',source:'PRIVATE SOURCE',snapshot:{variant:'verba',settings:{debugMode:debug,profileId:'PRIVATE PROFILE'}}},{});
 await job.done;clock+=8000;const d=jobs.status(job).diagnostics;
 assert.equal(job.state,'completed');assert.equal(d.stageTimes.completed,3400);assert.equal(d.serverNow,11400);
 const failed=d.timeline.find(e=>e.event==='profile-request-failed');assert.equal(failed.profileSlot,'A');assert.equal(failed.error.httpStatus,503);assert.equal(failed.durationMs,1200);
 assert.equal(d.timeline.some(e=>e.event==='profile-request-completed'),debug);
 assert.equal(d.timeline.some(e=>e.event==='engine-retry'),debug);
 assert.doesNotMatch(JSON.stringify(d),/SECRET|PRIVATE/);assert.equal(attempts,2);
});
test('failed stage, original cause and server timestamp are exported',async t=>{
 const jobs=createJobs({engines:{verba:{createEngine:()=>({output:async()=>{throw Object.assign(Error('SECRET'),{code:'VERBA_RESPONSE_FORMAT'});}})}}});t.after(()=>jobs.stopAll());
 const job=jobs.start('a',{id,kind:'output',source:'hi',snapshot:{variant:'verba',settings:{}}},{});await job.done;
 const d=jobs.status(job).diagnostics;assert.equal(d.failure.stage,'translation_started');assert.equal(d.failure.category,'response-format');assert.ok(d.failure.at);assert.equal(d.stage,'failed');assert.doesNotMatch(JSON.stringify(d),/SECRET/);
});
test('diagnostic timeline and engine events report retention loss',async t=>{
 const jobs=createJobs({engines:{verba:{createEngine:(_s,_r,report)=>({output:async()=>{for(let i=0;i<300;i++)report({kind:'profile',slot:'A',success:true,elapsedMs:1});return{translation:'ok'};}})}}});t.after(()=>jobs.stopAll());
 const job=jobs.start('a',{id,kind:'output',source:'hi',snapshot:{variant:'verba',settings:{debugMode:true}}},{});await job.done;
 const d=jobs.status(job).diagnostics;assert.equal(d.timeline.length,256);assert.ok(d.timelineDropped>0);assert.equal(d.eventsDropped,100);assert.ok(d.stageTimes.accepted);
});
test('aborted relay failure is distinguished from an explicit user cancellation',async t=>{
 const jobs=createJobs({engines:{verba:{createEngine:()=>({})}}});t.after(()=>jobs.stopAll());
 const job=jobs.start('a',{id,kind:'observed-generation',snapshot:{variant:'verba',settings:{}}},{});
 jobs.observed('a',id,{state:'failed',status:502});await job.done;
 assert.equal(jobs.status(job).diagnostics.cancelReason,'relay-failed');assert.doesNotMatch(job.error,/사용자/);
});
test('untrusted error names and codes cannot smuggle provider text',()=>{
 assert.doesNotMatch(JSON.stringify(errorEvidence({name:'PRIVATE',code:'SECRET',message:'SECRET',stack:'SECRET',status:401})),/PRIVATE|SECRET/);
});
