import test from 'node:test';
import assert from 'node:assert/strict';
const {createServerClient,errorEvidence}=await import(process.env.VERBA_CLIENT_TEST_PATH || '../../server-client.js');
import {createJobs} from '../jobs.cjs';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const settle=async()=>{for(let i=0;i<20;i++)await tick();};
const options={automatic:true,stage:'output-translation'};
function fixture(t,{variant='verba',mode='',relay=false}={}) {
    const events={},handlers={},storage=new Map(),accepted=[],posts=[],notices=[];
    let translations=0,generations=0,reads=0,release,diagnosticsHanging=false,runtimeOverride=null;
    const body=Buffer.from(JSON.stringify({choices:[{message:{content:'Hello'}}]}));
    const jobs=createJobs({observedStatus:()=>mode==='orphan-relay'?{state:'missing'}:null,observationGrace:0,engines:{[variant]:{createEngine:()=>({shouldTranslate:()=>true,output:async()=>{
        translations++;return{translation:'안녕',sourceMap:[]};
    }})}},request:async(_c,_path,_payload,o)=>{
        generations++;o.onHeaders(200,'application/json');o.onChunk(body);return{status:200,type:'application/json',body};
    }});
    t.after(()=>{jobs.stopAll();delete globalThis.sillyRelayReplies;});
    globalThis.location={origin:'http://localhost',href:'http://localhost/'};
    globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
    globalThis.window={addEventListener:(n,f)=>events[n]=f};
    globalThis.document={hidden:false,addEventListener:(n,f)=>events[n]=f};
    if(relay){globalThis.sillyRelayReplies={apiVersion:1};storage.set('silly-relay-enabled-v1','true');}
    globalThis.fetch=async(url,init={})=>{
        if(diagnosticsHanging&&init.method!=='POST')return new Promise(()=>{});
        if(url.endsWith('/capabilities'))return Response.json({...jobs.runtime(),...runtimeOverride,protocol:1,relayObserver:true,engines:{[variant]:{version:'fixture'}}});
        if(url.endsWith('/jobs')){
            posts.push(init.body);const envelope=JSON.parse(init.body);
            if(mode==='reject-first'&&posts.length===1)return Response.json({error:'gateway'},{status:503});
            const job=jobs.start('alice',envelope,{});accepted.push(job);
            if(job.kind==='output')await job.done;
            if(mode==='stalled-submit'&&posts.length===1)return new Promise(resolve=>{release=()=>resolve(Response.json(jobs.status(job)));});
            if(mode==='accepted-502'&&posts.length===1)return Response.json({error:'gateway'},{status:502});
            return Response.json(jobs.status(job));
        }
        const parsed=new URL(url,location.href);
        if(parsed.pathname.startsWith('/api/plugins/verba-server/jobs/')){
            const id=parsed.pathname.split('/')[5];
            if(url.endsWith('/cancel'))return Response.json(jobs.status(jobs.cancel('alice',id)));
            reads++;
            if(mode==='status-503'&&reads===1)return Response.json({error:'gateway'},{status:503});
            if(mode==='status-429'&&reads===1)return Response.json({error:'busy'},{status:429,headers:{'retry-after':'30'}});
            if(mode==='status-403')return Response.json({error:'forbidden'},{status:403});
            try{return Response.json(jobs.status(jobs.lookup('alice',id),parsed.searchParams.get('cursor')));}
            catch(error){return Response.json({error:error.message},{status:error.status});}
        }
        generations++;
        const ticket=JSON.parse(init.body).__verba_server_ticket;
        if(ticket&&!['pending-relay','orphan-relay'].includes(mode)){jobs.observed('alice',ticket,{state:'completed',status:200,type:'application/json',body});await jobs.lookup('alice',ticket).done;}
        return new Response(body,{headers:{'content-type':'application/json'}});
    };
    const settings={serverTranslation:true,autoOutput:true,translationEngine:'google-free',promptSlotsCollapsed:false};
    const context={chatId:'one',getRequestHeaders:()=>({}),eventTypes:{GENERATION_STARTED:'start',GENERATE_AFTER_DATA:'data',CHAT_COMPLETION_SETTINGS_READY:'settings',GENERATION_ENDED:'end'},eventSource:{on:(n,f)=>handlers[n]=f}};
    const client=createServerClient({variant,version:'fixture',getSettings:()=>settings,getContext:()=>context,isActive:()=>true,
        getSnapshot:()=>({settings:{...settings}}),getGenerationOptions:()=>({options:{}}),onNotice:s=>notices.push(s)});
    client.install();
    return{client,settings,events,handlers,jobs,accepted,posts,notices,storage,setDiagnosticsHanging:v=>diagnosticsHanging=v,setRuntime:v=>runtimeOverride=v,release:()=>release?.(),stats:()=>({translations,generations,reads})};
}

for(const variant of ['verba','verba-deep'])for(const relay of [false,true])test(`${variant}: cloned messages and reordered keys retain admission (relay=${relay})`,async t=>{
    const f=fixture(t,{variant,relay});const messages=[{role:'user',content:'Hi'}];
    f.handlers.start('normal',{},false);f.handlers.data({prompt:messages});
    const payload={messages:structuredClone(messages),type:'normal',stream:false,model:'fixture'};f.handlers.settings(payload);
    const wire={model:payload.model,stream:false,type:'normal',messages:[{content:'Hi',role:'user'}]};
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify({...wire,type:'quiet'})});
    assert.equal(f.posts.length,0,'quiet helpers cannot borrow a reply binding');
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(wire)});
    await settle();assert.equal(f.stats().translations,1);assert.equal(f.posts.length,1);
    await f.client.output('Hello',options,()=>assert.fail('local fallback'));
    assert.equal(f.stats().translations,1);
});

for(const change of ['content','order','model','ended'])test(`real ${change} difference cannot borrow a reply binding`,async t=>{
    const f=fixture(t),messages=[{role:'system',content:'rules'},{role:'user',content:'Hi'}];
    f.handlers.start('normal',{},false);f.handlers.data({prompt:messages});
    const payload={messages:structuredClone(messages),type:'normal',model:'fixture'};
    if(change==='content')payload.messages[1].content='different';
    if(change==='order')payload.messages.reverse();
    f.handlers.settings(payload);
    const wire=structuredClone(payload);if(change==='model')wire.model='different';
    if(change==='ended')f.handlers.end();
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(wire)});
    assert.equal(f.posts.length,0);
});

test('resume after a stalled submission recovers the accepted job without resubmitting',async t=>{
    const f=fixture(t,{mode:'stalled-submit'});
    const pending=f.client.output('Hello',options,()=>assert.fail());await settle();
    assert.equal(f.accepted[0].state,'completed');assert.equal(f.stats().reads,0);
    f.events.pageshow();f.events.online();f.events.visibilitychange();
    assert.equal((await pending).translation,'안녕');f.release();
    assert.equal(f.posts.length,1);assert.equal(f.stats().translations,1);
});

for(const mode of ['accepted-502','reject-first','status-503'])test(`${mode}: recover with exact ID/body and no duplicate translation`,async t=>{
    t.mock.timers.enable({apis:['setTimeout']});const f=fixture(t,{mode});
    const pending=f.client.output('Hello',options,()=>assert.fail());await settle();
    t.mock.timers.tick(2000);await settle();
    assert.equal((await pending).translation,'안녕');assert.equal(f.stats().translations,1);
    if(mode==='reject-first'){assert.equal(f.posts.length,2);assert.equal(f.posts[0],f.posts[1]);}
    else assert.equal(f.posts.length,1);
});

test('authorization failures remain terminal and never submit another job',async t=>{
    const f=fixture(t,{mode:'status-403'});
    await assert.rejects(f.client.output('Hello',options,()=>assert.fail()),{status:403});
    assert.equal(f.stats().reads,1);assert.equal(f.posts.length,1);
});

test('Retry-After survives page resume and retries only the same job',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});const f=fixture(t,{mode:'status-429'});
    const pending=f.client.output('Hello',options,()=>assert.fail());await settle();
    t.mock.timers.tick(29999);f.events.pageshow();f.events.online();await settle();
    assert.equal(f.stats().reads,1);
    t.mock.timers.tick(1);await settle();assert.equal((await pending).translation,'안녕');
    assert.equal(f.posts.length,1);assert.equal(f.stats().translations,1);
});

test('presentation changes reuse completed output; translation changes do not',async t=>{
    const f=fixture(t);await f.client.output('Hello',options,()=>assert.fail());
    f.settings.promptSlotsCollapsed=true;f.settings.settingsVisibility={profiles:false};f.settings.debugMode=true;
    await f.client.output('Hello',options,()=>assert.fail());assert.equal(f.stats().translations,1);
    f.settings.globalPrompt='A different translation instruction';
    await f.client.output('Hello',options,()=>assert.fail());assert.equal(f.stats().translations,2);
});

test('cancel during retry backoff prevents a later POST',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});const f=fixture(t,{mode:'reject-first'});const controller=new AbortController();
    const pending=f.client.output('Hello',{...options,signal:controller.signal},()=>assert.fail());await settle();
    controller.abort();await assert.rejects(pending,{name:'AbortError'});await settle();
    t.mock.timers.tick(60000);await settle();assert.equal(f.posts.length,1);assert.equal(f.stats().translations,0);
});

test('cancel before a delayed submission creates a server tombstone',async t=>{
    const f=fixture(t);const id='a'.repeat(32);f.jobs.cancel('alice',id);
    assert.throws(()=>f.jobs.start('alice',{id,kind:'output',source:'Hello',snapshot:{variant:'verba',settings:{}}},{}),{status:409});
    assert.equal(f.stats().translations,0);
});

for(const orphan of [false,true])test(`a pending Relay binding waits for recovery before any new translation (orphan=${orphan})`,async t=>{
    t.mock.timers.enable({apis:['setTimeout']});
    const f=fixture(t,{relay:true,mode:orphan?'orphan-relay':'pending-relay'});
    const messages=[{role:'user',content:'Hi'}];f.handlers.start('normal',{},false);f.handlers.data({prompt:messages});
    const payload={messages,type:'normal'};f.handlers.settings(payload);
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(payload)});
    const pending=f.client.output('Hello',options,()=>assert.fail());await settle();
    assert.equal(f.posts.length,1);assert.equal(f.stats().translations,0);
    if(orphan)f.jobs.reconcileObserved();
    else f.jobs.observed('alice',f.accepted[0].id,{state:'completed',status:200,type:'application/json',body:Buffer.from('{"choices":[{"message":{"content":"Hello"}}]}')});
    await settle();t.mock.timers.tick(700);await settle();
    assert.equal((await pending).translation,'안녕');assert.equal(f.stats().translations,1);
    assert.equal(f.posts.length,orphan?2:1);
});

test('Relay reconciliation recovers missed completions, releases orphans and preserves live generations',async()=>{
    let now=1,translations=0;const responses=new Map();
    const jobs=createJobs({now:()=>now,observedStatus:(_owner,id)=>responses.get(id)||{state:'missing'},engines:{verba:{createEngine:()=>({shouldTranslate:()=>true,output:async()=>{translations++;return{translation:'안녕'};}})}}});
    try{
        const start=n=>jobs.start('alice',{id:n.toString().padStart(32,'0'),kind:'observed-generation',snapshot:{variant:'verba',settings:{}},generation:{}},{});
        const live=start(1),lost=start(2),complete=start(3);
        responses.set(live.id,{state:'running'});
        responses.set(complete.id,{state:'completed',status:200,type:'application/json',body:Buffer.from('{"choices":[{"message":{"content":"Hello"}}]}')});
        jobs.reconcileObserved();await complete.done;assert.equal(translations,1);assert.equal(lost.state,'generating');
        jobs.reconcileObserved();assert.equal(translations,1);
        now+=48*60*60*1000;jobs.reconcileObserved();await lost.done;
        assert.equal(lost.errorCode,'VERBA_RELAY_OBSERVATION_LOST');assert.equal(live.state,'generating');
        assert.equal(jobs.observed('alice',lost.id,responses.get(complete.id)),false,'late orphan completions cannot double translate');
        const extra=[start(4),start(5),start(6)];assert.equal(extra.length,3,'orphan no longer consumes an active slot');
    }finally{jobs.stopAll();}
});

test('a Relay cancellation remains cancelled, never a recoverable orphan',async()=>{
    const jobs=createJobs({observedStatus:()=>({state:'cancelled'}),engines:{verba:{createEngine:()=>({output:()=>assert.fail('cancelled work translated')})}}});
    try{
        const job=jobs.start('alice',{id:'c'.repeat(32),kind:'observed-generation',snapshot:{variant:'verba',settings:{}},generation:{}},{});
        jobs.reconcileObserved();await job.done;
        assert.equal(job.state,'cancelled');assert.equal(job.errorCode,null);
    }finally{jobs.stopAll();}
});


test('successful background work exports server timings before UI consumption and export is read-only',async t=>{
    const f=fixture(t);f.settings.debugMode=true;
    const messages=[{role:'user',content:'PRIVATE PROMPT'}];f.handlers.start('normal',{});f.handlers.data({prompt:messages});
    const payload={messages,type:'normal'};f.handlers.settings(payload);
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(payload)});await settle();
    const before=f.stats();await f.client.refreshDiagnostics();
    const d=f.client.diagnostics(),job=d.jobs[0];
    assert.equal(job.state,'completed');assert.ok(job.server.stageTimes.accepted);assert.ok(job.server.stageTimes['generation-received']);
    assert.ok(job.server.stageTimes.translation_started);assert.ok(job.server.stageTimes.completed);
    assert.equal(d.capabilities.detailedDiagnostics,true);assert.equal(f.stats().translations,before.translations);assert.equal(f.stats().generations,before.generations);
    assert.equal(f.posts.length,1);assert.equal(d.findings[0].reason,'server-completed');
    assert.doesNotMatch(JSON.stringify(d),/PRIVATE PROMPT|안녕/);
});

test('admission skip and binding failures remain visible without any server submission',async t=>{
    const f=fixture(t);f.settings.debugMode=true;const messages=[{role:'user',content:'SECRET'}];
    const payload={messages,type:'normal'};
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(payload)});
    f.handlers.start('normal',{});f.handlers.settings(payload);
    f.handlers.data({prompt:messages});f.handlers.settings(payload);f.settings.autoOutput=false;
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(payload)});
    const d=f.client.diagnostics();
    assert.ok(d.events.some(e=>e.reason==='no-bound-request'));assert.ok(d.events.some(e=>e.reason==='missing-prompt'));
    assert.ok(d.events.some(e=>e.reason==='auto-output-disabled'));assert.equal(f.posts.length,0);
    assert.doesNotMatch(JSON.stringify(d),/SECRET/);
});

test('profile capture failure has a safe cause and slot rather than just preparation failed',async t=>{
    const f=fixture(t);f.settings.debugMode=true;f.settings.translationEngine='profile';f.settings.profileId='PRIVATE PROFILE';
    const messages=[{role:'user',content:'Hello'}];f.handlers.start('normal',{});f.handlers.data({prompt:messages});
    const payload={messages,type:'normal'};f.handlers.settings(payload);
    await fetch('/api/backends/chat-completions/generate',{method:'POST',body:JSON.stringify(payload)});
    const d=f.client.diagnostics();assert.ok(d.events.some(e=>e.event==='profile-capture-failed'&&e.slot===1));
    assert.ok(d.events.some(e=>e.event==='automatic-prepare-failed'&&e.error.code==='VERBA_CAPTURE_UNSUPPORTED'));
    assert.equal(f.posts.length,0);assert.doesNotMatch(JSON.stringify(d),/PRIVATE PROFILE/);
});

test('diagnostic-only timeout settles even if fetch ignores abort, without cancelling work',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});const f=fixture(t);f.settings.debugMode=true;
    await f.client.output('Hello',options,()=>assert.fail());f.setDiagnosticsHanging(true);
    const pending=f.client.refreshDiagnostics();await settle();t.mock.timers.tick(5000);await settle();await pending;
    assert.ok(f.client.diagnostics().events.some(e=>e.event==='diagnostic-read-timeout'));
    assert.equal(f.accepted[0].controller.signal.aborted,false);assert.equal(f.posts.length,1);assert.equal(f.stats().translations,1);
});

test('diagnostics detect server restart, tolerate old servers, and disclose ring overflow',async t=>{
    const f=fixture(t);f.settings.debugMode=true;await f.client.check();
    f.setRuntime({bootId:'11111111-1111-1111-1111-111111111111'});await f.client.refreshDiagnostics();
    assert.ok(f.client.diagnostics().events.some(e=>e.event==='server-restarted'));
    f.setRuntime({diagnosticsVersion:undefined,bootId:undefined});await f.client.refreshDiagnostics();
    assert.equal(f.client.diagnostics().capabilities.detailedDiagnostics,false);
    for(let i=0;i<600;i++)f.events.pageshow();
    const d=f.client.diagnostics();assert.equal(d.events.length,500);assert.ok(d.retention.dropped>0);
});

test('error evidence retains useful network causes without arbitrary secrets or stack text',()=>{
    const error=Object.assign(Error('Bearer SECRET https://user:pass@proxy/key'),{code:'sk-SECRET',cause:Object.assign(Error('PRIVATE PROMPT'),{code:'ECONNRESET'})});
    const safe=errorEvidence(error);assert.equal(safe.category,'network');assert.equal(safe.code,'ECONNRESET');
    assert.doesNotMatch(JSON.stringify(safe),/SECRET|PRIVATE|user:pass|proxy/);
    assert.equal(errorEvidence({status:403}).category,'authentication-or-permission');
    assert.equal(errorEvidence({status:429,code:'VERBA_ACTIVE_LIMIT'}).category,'active-job-limit');
});
