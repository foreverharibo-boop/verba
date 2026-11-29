'use strict';
const { errorEvidence } = require('./diagnostics.cjs');
const { randomUUID, createHash } = require('node:crypto');
const { failure, extractReply } = require('./provider.cjs');
const { excludeVerifiedSceneReports } = require('./scene-report-compat.cjs');
const { selectNotification, routeGeneration } = require('./notification-routing.cjs');
const ID = /^[a-f0-9]{32}$/;
const MAX_SNAPSHOT = 4 * 1024 * 1024;
// Approximate retained payload without stringifying every old result on admission.
function retainedBytes(job) {
    let bytes=job.raw.length;const pending=[job.source,job.result,job.events,job.timeline,job.failure],seen=new Set();
    while(pending.length){const value=pending.pop();
        if(typeof value==='string')bytes+=value.length*2;
        else if(value && typeof value==='object' && !seen.has(value)){
            seen.add(value);for(const key of Object.keys(value)){bytes+=key.length*2;pending.push(value[key]);}
        }else if(typeof value==='number')bytes+=8;
    }
    return bytes;
}
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function createJobs({ engines, request, profileRequest, versions, now = Date.now, retention = 86400000, maxJobs = 32, maxActive = 4, prepareNotification = () => null, onLifecycle = () => {}, observedStatus = () => null, observationGrace = 120000 }) {
    const jobs = new Map();
    const bootId=randomUUID(), startedAt=now();
    let maintenanceAt=now(),maxMaintenanceGapMs=0;
    const runtime=()=>{const memory=process.memoryUsage();return{bootId,startedAt,serverNow:now(),diagnosticsVersion:1,
        nodeVersion:process.versions.node,uptimeSeconds:Math.floor(process.uptime()),rssBytes:memory.rss,heapUsedBytes:memory.heapUsed,
        maintenanceAt,maxMaintenanceGapMs:Math.max(maxMaintenanceGapMs,Math.max(0,now()-maintenanceAt-15000))};};
    const cancelled = new Map();
    const key = (owner,id) => JSON.stringify([owner,id]);
    function prune() {
        for(const [k,j] of jobs) if(j.finishedAt && now()-j.finishedAt>retention) jobs.delete(k);
        for(const [k,at] of cancelled) if(now()-at>retention) cancelled.delete(k);
    }
    function reconcileObserved() {
        for(const job of jobs.values()) {
            if(job.kind!=='observed-generation'||job.finishedAt||job.received||job.observationLost)continue;
            let response;try{response=observedStatus(job.owner,job.id);}catch(error){diagnostic(job,'relay-status-error',{error:errorEvidence(error)});continue;}
            const relayState=['running','completed','failed','cancelled','missing','delivered'].includes(response?.state)?response.state:'unavailable';
            if(job.lastRelayState!==relayState){job.lastRelayState=relayState;diagnostic(job,'relay-state',{state:relayState});}
            // Older Relay versions cannot prove whether a generation is running.
            if(!response || response.state==='running')continue;
            if(response.state==='completed'){observed(job.owner,job.id,response);continue;}
            if(['failed','cancelled'].includes(response.state)){observed(job.owner,job.id,response);continue;}
            if(response.state==='missing' && now()-job.createdAt<observationGrace)continue;
            if(!['missing','delivered'].includes(response.state))continue;
            job.observationLost=true;
            job.rejectResponse?.(Object.assign(failure(409,'릴레이 답변 연결을 복구할 수 없습니다.'),{code:'VERBA_RELAY_OBSERVATION_LOST'}));
        }
    }
    const pruneTimer=setInterval(()=>{const at=now();maxMaintenanceGapMs=Math.max(maxMaintenanceGapMs,Math.max(0,at-maintenanceAt-15000));maintenanceAt=at;prune();reconcileObserved();},15000);pruneTimer.unref?.();
    function lookup(owner,id) {
        if (!ID.test(String(id))) throw failure(400,'잘못된 작업 번호');
        prune(); const job=jobs.get(key(owner,id));
        if(!job) throw failure(404,'작업이 없거나 서버 재시작·보관 기간 만료로 사라졌습니다. 자동 재요청하지 않습니다.');
        return job;
    }
    function report(job,event) {
        // The trace is a cumulative snapshot. Keep only its latest revision,
        // while preserving monotonic event sequence for polling/recovery.
        if(job.debug&&event.kind==='profile')diagnostic(job,'profile-outcome',{profileSlot:['A','B','C'].includes(event.slot)?event.slot:'other',success:event.success===true,fallback:event.fallback===true,durationMs:Number(event.elapsedMs)||0});
        if(job.debug&&event.kind==='retry')for(const retry of (event.requests||[]).slice(0,8))diagnostic(job,'engine-retry',{attempt:Number(retry.retryCount)||0,delayMs:Number(retry.delayMs)||0,maxRetries:Number(retry.maxRetries)||0});
        if (event.kind === 'second-translation-trace') job.events = job.events.filter(e => e.kind !== event.kind);
        job.events.push({...event, at:now(), seq: job.eventSequence++});
        if(job.events.length>200){job.events.shift();job.eventsDropped++;}
    }
    function diagnostic(job,event,detail={}) {
        const row={event,at:now(),elapsedMs:Math.max(0,now()-job.createdAt),...detail};
        job.timeline.push(row);
        if(job.timeline.length>256){job.timeline.shift();job.timelineDropped++;}
    }
    function lifecycle(job, stage) {
        job.stage=stage;job.stageAt=now();
        job.stageTimes[stage]=now();
        diagnostic(job,stage);

        // Fixed metadata only; never send prompts, names, translated text or provider errors to logs.
        if (!['generation','observed-generation','output'].includes(job.kind)) return;
        try { onLifecycle({id:job.id,kind:job.kind,stage,at:now(),elapsedMs:Math.max(0,now()-job.createdAt)}); }
        catch { /* Diagnostics cannot interrupt generation or translation. */ }
    }
    function status(job,cursor=0) {
        const start=Math.max(0,Math.min(job.raw.length,Number(cursor)||0));
        const next=Math.min(job.raw.length,start+128*1024);
        return { diagnostics:{...runtime(),enabled:job.debug===true,stage:job.stage||job.state,stageAt:job.stageAt||job.createdAt,
                stageElapsedMs:Math.max(0,(job.finishedAt||now())-(job.stageAt||job.createdAt)),lastChunkAt:job.lastChunkAt||null,rawBytes:job.raw.length,
                stageTimes:job.stageTimes||{},failure:job.failure||null,cancelReason:job.cancelReason||null,
                timeline:job.timeline||[],timelineDropped:job.timelineDropped||0,eventsDropped:job.eventsDropped||0,
                retentionMs:retention,limits:{active:maxActive,retained:maxJobs},activeJobs:[...jobs.values()].filter(j=>j.owner===job.owner&&!j.finishedAt).length},
            id:job.id,kind:job.kind,state:job.state,createdAt:job.createdAt,finishedAt:job.finishedAt,
            generationDone:job.generationDone,status:job.httpStatus,type:job.type,
            cursor:start,next,data:job.raw.subarray(start,next).toString('base64'),rawBytes:job.raw.length,
            source:job.source,result:job.result,error:job.error,errorCode:job.errorCode || null,events:job.events,notificationTarget:job.notificationTarget };
    }
    function start(owner,envelope,connection) {
        const { id, kind, snapshot, source, options = {}, generation }=envelope || {};
        if(!ID.test(String(id)) || !['output','input','segments','request','generation','observed-generation'].includes(kind)) throw failure(400,'잘못된 번역 작업');
        if(!snapshot || !engines[snapshot.variant] || !snapshot.settings || typeof snapshot.settings!=='object') throw failure(400,'번역 설정이 필요합니다.');
        if(versions && versions[snapshot.variant]?.version!==snapshot.version) throw failure(409,'확장과 서버 번역 엔진 버전이 다릅니다. 둘 다 업데이트해 주세요.');
        if(Buffer.byteLength(JSON.stringify(envelope))>MAX_SNAPSHOT) throw failure(413,'번역 작업 크기 한도 초과');
        if(kind==='generation' && (!generation || typeof generation.payload!=='object')) throw failure(400,'생성 요청이 필요합니다.');
        if(!['generation','observed-generation'].includes(kind) && typeof source!=='string') throw failure(400,'원문이 필요합니다.');
        prune();
        if(cancelled.has(key(owner,id))) throw failure(409,'이미 취소한 작업 번호입니다.');
        const hash=digest(envelope); const old=jobs.get(key(owner,id));
        if(old) { if(old.digest!==hash) throw failure(409,'같은 작업 번호에 다른 내용이 있습니다.'); return old; }
        for(const old of [...jobs.values()].filter(j=>j.owner===owner&&j.finishedAt).sort((a,b)=>a.finishedAt-b.finishedAt)) {
            if([...jobs.values()].filter(j=>j.owner===owner).length<maxJobs)break; jobs.delete(key(owner,old.id));
        }
        const own=[...jobs.values()].filter(j=>j.owner===owner);
        if(own.filter(j=>!j.finishedAt).length>=maxActive || own.length>=maxJobs || jobs.size>=128 || [...jobs.values()].reduce((sum,j)=>sum+retainedBytes(j),0)>=64*1024*1024)
            throw Object.assign(failure(429,'서버 작업·보관 한도에 도달했습니다. 완료 작업을 확인하거나 삭제해 주세요.'),{code:own.filter(j=>!j.finishedAt).length>=maxActive?'VERBA_ACTIVE_LIMIT':'VERBA_RETENTION_LIMIT'});
        const controller=new AbortController();
        const job={id,owner,kind,digest:hash,createdAt:now(),finishedAt:null,state:'queued',events:[],eventSequence:0,
            debug:snapshot.settings.debugMode===true,timeline:[],timelineDropped:0,eventsDropped:0,stageTimes:{},requestSequence:0,
            controller,raw:Buffer.alloc(0),generationDone:!['generation','observed-generation'].includes(kind),httpStatus:0,type:'',source:source||'',result:null,error:''};
        jobs.set(key(owner,id),job);
        lifecycle(job, 'accepted');
        let notify = null;
        const selected = selectNotification(owner, envelope.notification);
        job.notificationTarget = selected.target;
        job.variant = snapshot.variant;
        job.clientConfig = typeof envelope.clientConfig === 'string' && envelope.clientConfig.length < 100 ? envelope.clientConfig : null;
        if (['generation','observed-generation'].includes(kind)
            || kind==='output' && options?.automatic===true && options?.stage==='output-translation') {
            try {
                notify = prepareNotification(owner, selected.marker, selected);
                job.translationNotification = typeof notify === 'function';
                if ((selected.marker?.translationEnabled === true || ['ios','and','apk'].includes(selected.target)) && typeof notify !== 'function')
                    report(job, {kind:'notification', code:'notifier_unavailable'});
            }
            catch { report(job, {kind:'notification', code:'prepare_failed'}); }
        }
        if(kind==='observed-generation')job.response=new Promise((resolve,reject)=>{
            job.receive=resolve;
            job.rejectResponse=reject;
            controller.signal.addEventListener('abort',()=>reject(new DOMException('취소','AbortError')),{once:true});
        });
        job.done=(async()=>{
            try {
                const engine=engines[snapshot.variant].createEngine(snapshot,async(...args)=>{
                    const requestId=++job.requestSequence, began=now();
                    const slot=[snapshot.settings.profileId,snapshot.settings.fallbackProfileId,snapshot.settings.thirdProfileId].indexOf(args[0]);
                    const meta={requestId,profileSlot:slot<0?'other':['A','B','C'][slot]};
                    if(job.debug)diagnostic(job,'profile-request-started',meta);
                    try{const result=await profileRequest(connection,snapshot.profiles,...args);
                        if(job.debug)diagnostic(job,'profile-request-completed',{...meta,durationMs:now()-began});return result;
                    }catch(error){diagnostic(job,'profile-request-failed',{...meta,durationMs:now()-began,error:errorEvidence(error)});throw error;}
                },e=>report(job,e));
                if(['generation','observed-generation'].includes(kind)) {
                    job.state='generating';lifecycle(job,kind==='observed-generation'?'relay-wait-started':'generation-started');
                    let response;
                    const routed = routeGeneration(connection, generation?.payload, selected.target, job.translationNotification);
                    response=kind==='observed-generation' ? await job.response : await request(routed.connection,generation.path,routed.payload,{
                        signal:controller.signal,
                        onHeaders(status,type){job.httpStatus=status;job.type=type;diagnostic(job,'generation-headers',{httpStatus:status});},
                        onChunk(chunk){
                            const total=[...jobs.values()].reduce((sum,j)=>sum+j.raw.length,0);
                            if(total+chunk.length>64*1024*1024){job.cancelReason='response-buffer-limit';controller.abort();return;}
                            if(!job.raw.length)diagnostic(job,'generation-first-chunk');
                            job.lastChunkAt=now();job.raw=Buffer.concat([job.raw,chunk]);
                        },
                    });
                    job.generationDone=true;lifecycle(job,'generation-received');
                    diagnostic(job,'generation-response',{httpStatus:response.status,rawBytes:response.body?.length||0});
                    if(response.status<200||response.status>=300) throw failure(response.status,`답변 생성 HTTP ${response.status}`);
                    const generatedSource=(String(generation?.prefix || '')+extractReply(response.body,response.type)).trim();
                    if(!generatedSource) throw failure(422,'자동번역할 답변 텍스트가 없습니다.');
                    // Clean ONLY the translation input. The original response stream
                    // remains unchanged for Ttotto's own scene collection on the client.
                    const cleaned=excludeVerifiedSceneReports(generatedSource);
                    job.source=cleaned.source;
                    if(cleaned.removed) report(job,{kind:'source_cleanup',code:'scene-report-excluded',
                        blocks:cleaned.removed,removedChars:cleaned.removedChars});
                }
                if(controller.signal.aborted) throw new DOMException('취소','AbortError');
                job.state='translating';lifecycle(job,'translation_started');
                const runOptions={...options,signal:controller.signal};
                let result;
                if(kind==='input') result=await engine.input(job.source,runOptions);
                else if(kind==='segments') result=[...await engine.segments(job.source,envelope.segments,runOptions)];
                else if(kind==='request') result=await engine.request(job.source,runOptions);
                else if(['generation','observed-generation'].includes(kind) && !engine.shouldTranslate(job.source)) result={skipped:true,translation:job.source,sourceMap:[]};
                else { result=await engine.output(job.source,runOptions); }
                if(controller.signal.aborted) throw new DOMException('취소','AbortError');
                job.result=result; job.state='completed';
            } catch(error) {
                job.failure={stage:job.stage,at:now(),...errorEvidence(error)};
                job.state=controller.signal.aborted?'cancelled':'failed';
                // Raw provider errors may echo secrets/prompts. Keep public errors structural.
                job.error=controller.signal.aborted?(job.cancelReason==='user'?'사용자가 작업을 중지했습니다.':'서버 작업이 중단됐습니다. 진단의 cancelReason을 확인해 주세요.'):`서버 작업 실패${error.status?' (HTTP '+error.status+')':''}. 진단 단계와 연결 프로필을 확인해 주세요.`;
                job.errorCode=error.code==='VERBA_RELAY_OBSERVATION_LOST'?error.code:null;
                report(job,{kind:'failure',code:job.failure.code||job.failure.chain[0]?.name||'Error',httpStatus:Number(error.status)||null});
            } finally { job.finishedAt=now(); job.generationDone=true; delete job.response; delete job.receive; delete job.rejectResponse; }
            lifecycle(job, job.result?.skipped ? 'skipped' : job.state);
            // Translation is committed to server memory before any notification.
            // Delivery failure must never fail/retry the translation or charge another AI call.
            if (job.state === 'completed' && !job.result?.skipped
                && typeof job.result?.translation === 'string' && job.result.translation.trim()
                && typeof notify === 'function') {
                job.notificationDone = Promise.resolve().then(() => notify()).then(
                    result => report(job, {kind:'notification', code:result?.reason || 'completed'}),
                    () => report(job, {kind:'notification', code:'delivery_failed'}));
            } else if (['generation','observed-generation'].includes(kind)
                && ['ios','and'].includes(selected.target) && job.source.trim()
                && job.state !== 'cancelled' && typeof notify?.replyReady === 'function') {
                // The normal arrival notice was deferred. A skipped/failed translation
                // must not silently discard an otherwise successful original reply.
                job.notificationDone = Promise.resolve().then(() => notify.replyReady()).then(
                    result => report(job, {kind:'notification', code:'reply_' + (result?.reason || 'completed')}),
                    () => report(job, {kind:'notification', code:'delivery_failed'}));
            }
        })();
        return job;
    }
    function cancel(owner,id) {
        if(!ID.test(String(id)))throw failure(400,'잘못된 작업 번호');
        prune();const j=jobs.get(key(owner,id));
        if(j){if(!j.finishedAt){j.cancelReason='user';diagnostic(j,'cancel-requested');j.controller.abort();}return j;}
        // A delayed POST must not launch billable work after its user cancelled.
        if(!cancelled.has(key(owner,id)) && cancelled.size>=4096)throw failure(429,'취소 기록 한도에 도달했습니다.');
        cancelled.set(key(owner,id),now());
        return {id,kind:'output',state:'cancelled',createdAt:now(),finishedAt:now(),generationDone:true,raw:Buffer.alloc(0),events:[],error:'사용자가 작업을 중지했습니다.'};
    }
    function remove(owner,id) {const j=lookup(owner,id);if(!j.finishedAt)throw failure(409,'진행 중인 작업은 먼저 중지해 주세요.');jobs.delete(key(owner,id));}
    function observed(owner,id,response) {
        let job;try{job=lookup(owner,id);}catch{return false;}
        if(job.kind!=='observed-generation'||job.finishedAt||job.received||job.observationLost)return false;
        job.received=true;job.httpStatus=response.status;job.type=response.type;diagnostic(job,'relay-response',{state:['completed','failed','cancelled'].includes(response.state)?response.state:'unknown',httpStatus:Number(response.status)||null});
        if(response.state!=='completed'){job.cancelReason=response.state==='cancelled'?'relay-cancelled':'relay-failed';job.controller.abort();return true;}
        job.receive(response);return true;
    }
    function stopAll(){clearInterval(pruneTimer);for(const j of jobs.values())if(!j.finishedAt){j.cancelReason='server-shutdown';j.controller.abort();}jobs.clear();cancelled.clear();}
    return {start,lookup,status,cancel,remove,stopAll,observed,reconcileObserved,runtime};
}
module.exports={createJobs};
