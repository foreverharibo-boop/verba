import { normalizedTranslationMaxTokens } from './output-tokens.js';
import { bilingualSettingsDiagnostic, sanitizeBilingualSettings, outputBinding } from './bilingual-diagnostics.js';
import { hashText } from './core.js';
import { sanitizeOutputComparison } from './output-comparison.js';
import { compatibleCompletedSource, reconcileCompletedResult, describeSourceChange } from './server-result-compat.js?v=2';
// Optional server transport. Disabled installations do not contact the plugin.
import { installVertexModelCompatibility } from './model-compat.js';
export function errorEvidence(error) {
    const codes = new Set(['ECONNRESET','ECONNREFUSED','ENOTFOUND','EAI_AGAIN','ETIMEDOUT','EPIPE','UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET','CERT_HAS_EXPIRED','DEPTH_ZERO_SELF_SIGNED_CERT','ERR_TLS_CERT_ALTNAME_INVALID','VERBA_RESPONSE_FORMAT','VERBA_RELAY_OBSERVATION_LOST','VERBA_SERVER_CONNECTION_INTERRUPTED','VERBA_SERVER_RESPONSE_INCOMPLETE','VERBA_SERVER_READ_RESUMED','VERBA_SERVER_VERSION_MISMATCH','VERBA_RELAY_UNAVAILABLE','VERBA_CAPTURE_UNSUPPORTED','VERBA_CAPTURE_MISSING','VERBA_DIAGNOSTIC_TIMEOUT','VERBA_ACTIVE_LIMIT','VERBA_RETENTION_LIMIT']);
    const names = new Set(['Error','TypeError','SyntaxError','AbortError','TimeoutError','AggregateError']);
    const chain=[];let item=error;
    for(let n=0;item&&n<4;n++,item=item.cause) {
        chain.push({name:names.has(item.name)?item.name:'Error',code:codes.has(item.code)?item.code:null,
            httpStatus:Number(item.status)>=100&&Number(item.status)<=599?Number(item.status):null});
    }
    const status=chain.find(x=>x.httpStatus)?.httpStatus||null;
    const code=chain.find(x=>x.code)?.code||null;
    const category=code==='VERBA_RELAY_OBSERVATION_LOST'?'relay-observation-lost':code==='VERBA_ACTIVE_LIMIT'?'active-job-limit':code==='VERBA_RETENTION_LIMIT'?'retained-job-limit':code==='VERBA_SERVER_VERSION_MISMATCH'?'version-mismatch':code?.startsWith('VERBA_CAPTURE')?'profile-capture':code==='VERBA_RELAY_UNAVAILABLE'?'relay-unavailable':status===401||status===403?'authentication-or-permission':status===402?'billing':status===429?'rate-or-capacity':status>=500?'upstream-server':status===404?'not-found':status===409?'conflict':status===413?'size-limit':status===400||status===422?'request-or-response-format':code==='VERBA_RELAY_OBSERVATION_LOST'?'relay-observation-lost':code?.includes('CERT')?'tls':code==='ENOTFOUND'||code==='EAI_AGAIN'?'dns':code?.includes('TIMEOUT')?'timeout':code?.startsWith('ECONN')||code==='EPIPE'||code?.startsWith('UND_ERR')?'network':code==='VERBA_RESPONSE_FORMAT'||chain.some(x=>x.name==='SyntaxError')?'response-format':chain.some(x=>x.name==='AbortError')?'aborted':'unclassified';
    return {category,httpStatus:status,code,chain};
}
// The server is also a trust boundary: export only documented structural fields.
function safeServerDiagnostics(value) {
    if(!value||typeof value!=='object')return null;
    const numeric=new Set(['uptimeSeconds','rssBytes','heapUsedBytes','maintenanceAt','maxMaintenanceGapMs','startedAt','serverNow','stageAt','stageElapsedMs','lastChunkAt','at','elapsedMs','durationMs','requestId','httpStatus','rawBytes','timelineDropped','eventsDropped','retentionMs','activeJobs','attempt','delayMs','maxRetries']);
    const tokens=new Set(['profile-outcome','engine-retry','accepted','generation-started','relay-wait-started','generation-received','translation_started','completed','skipped','failed','cancelled','queued','generating','translating','generation-headers','generation-first-chunk','generation-response','profile-request-started','profile-request-completed','profile-request-failed','relay-state','relay-status-error','relay-response','cancel-requested','running','missing','delivered','unavailable','unknown','A','B','C','other','user','response-buffer-limit','relay-cancelled','relay-failed','server-shutdown']);
    const evidence=e=>e&&typeof e==='object'?errorEvidence({name:e.chain?.[0]?.name,code:e.code,status:e.httpStatus,cause:e.chain?.[1]?{name:e.chain[1].name,code:e.chain[1].code,status:e.chain[1].httpStatus}:null}):null;
    const row=v=>{
        const out={};
        for(const [k,x] of Object.entries(v||{})){
            if(['success','fallback'].includes(k)&&typeof x==='boolean')out[k]=x;
            else if(numeric.has(k)&&Number.isFinite(x))out[k]=x;
            else if(['event','stage','state','profileSlot','cancelReason'].includes(k)&&tokens.has(x))out[k]=x;
            else if(k==='error')out[k]=evidence(x);
        }return out;
    };
    return {...row(value),nodeVersion:/^\d+\.\d+\.\d+$/.test(value.nodeVersion||'')?value.nodeVersion:null,bootId:/^[a-f0-9-]{36}$/.test(value.bootId||'')?value.bootId:null,
        enabled:value.enabled===true,diagnosticsVersion:value.diagnosticsVersion===1?1:null,
        stageTimes:Object.fromEntries(Object.entries(value.stageTimes||{}).filter(([k,v])=>tokens.has(k)&&Number.isFinite(v))),
        failure:value.failure?{...row(value.failure),...evidence(value.failure)}:null,
        timeline:Array.isArray(value.timeline)?value.timeline.slice(-256).map(row):[]};
}
const API = '/api/plugins/verba-server';
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const abortError = () => new DOMException('번역을 중지했습니다.','AbortError');
const clean = value => JSON.parse(JSON.stringify(value));
const fingerprint = value => { let h=14695981039346656037n; for(const c of value){h^=BigInt(c.codePointAt(0));h=BigInt.asUintN(64,h*1099511628211n);}return h.toString(16); };
const hasMarker = (data,marker) => JSON.stringify(data).includes(marker);
// Notification hooks can attach/replace transport metadata after another hook
// has copied the bound payload. These top-level fields never change the AI
// request. Keep messages (including same-named nested fields), model and every
// other generation option in the identity check, as Relay's binding does.
const REPLY_METADATA = ['__ttotto_main_request', 'silly_pop', 'silly_pop_ios', 'silly_pop_and'];
// JSON object key order has no semantic meaning; array/message order still does.
const canonicalJSON = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const replyBody = data => { const body={...data};for(const key of REPLY_METADATA)delete body[key];return canonicalJSON(body); };
const TRANSIENT_HTTP = new Set([408, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524]);
const retryableTransport = error => !error?.status || TRANSIENT_HTTP.has(Number(error.status));
function retryDelay(error, attempt = 0) {
    const hint=String(error?.retryAfter ?? '').trim();
    const hinted=/^\d+(?:\.\d+)?$/.test(hint)?Number(hint)*1000:Date.parse(hint)-Date.now();
    return Math.min(2147483647,Math.max(Math.min(30000,2000*2**Math.min(attempt,4)),Number.isFinite(hinted)?hinted:0));
}
function transportPause(ms, signal) {
    return new Promise((resolve,reject)=>{
        if(signal?.aborted){reject(abortError());return;}
        const done=()=>{signal?.removeEventListener('abort',stop);resolve();};
        const timer=setTimeout(done,ms);
        const stop=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(abortError());};
        signal?.addEventListener('abort',stop,{once:true});
    });
}
const PRESENTATION_SETTINGS = ['serverTranslation','profileStats','debugMode','promptSlotsCollapsed',
    'settingsVisibility','messageLongPressCopyEnabled','previousOutputCompletionAction',
    'selectionQuickCount','retranslationInstructionHistory'];
function replyDifference(expected, actual) {
    const known = new Set(['messages','model','type','stream','temperature','top_p','top_k','max_tokens','stop','chat_completion_source']);
    const changed = [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
        .filter(key => !REPLY_METADATA.includes(key) && JSON.stringify(expected[key]) !== JSON.stringify(actual[key]));
    return { changedFields: changed.filter(key => known.has(key)).slice(0,16), otherFieldCount: changed.filter(key => !known.has(key)).length };
}
// Both translator extensions share ST's service classes. Serialize only this
// short, non-network capture so nested wrappers cannot restore each other in
// the wrong order. Translation requests themselves still run concurrently.
const CAPTURE_QUEUE = Symbol.for('verba.profile-capture.queue.v1');
export function captureConnectionProfiles(context, ids, maxTokens, diagnostic=()=>{}) {
    const selected = [...ids];
    const tokenLimit = normalizedTranslationMaxTokens(maxTokens);
    const previous = globalThis[CAPTURE_QUEUE] || Promise.resolve();
    const queuedAt=Date.now();diagnostic('profile-capture-queued');
    const request = previous.then(() => {diagnostic('profile-capture-started',{waitMs:Date.now()-queuedAt});return captureProfiles(context, selected, tokenLimit,diagnostic);});
    const tail = request.then(() => undefined, () => undefined);
    globalThis[CAPTURE_QUEUE] = tail;
    void tail.then(() => { if (globalThis[CAPTURE_QUEUE] === tail) delete globalThis[CAPTURE_QUEUE]; });
    return request;
}
async function captureProfiles(context, ids, maxTokens, diagnostic) {
    const result={};
    for(const id of [...new Set(ids.filter(Boolean))]) {
        const marker='VERBA_CAPTURE_'+newId();
        const restores=[]; let capture=null;
        for(const [name,path] of [['ChatCompletionService','/api/backends/chat-completions/generate'],['TextCompletionService','/api/backends/text-completions/generate']]) {
            const service=context[name];
            if(!service?.sendRequest)continue;
            const original=service.sendRequest;
            const wrapped=function(data,...args){
                if(hasMarker(data,marker)){capture={path,payload:clean(data),marker};return Promise.resolve({content:'captured'});}
                return original.call(this,data,...args);
            };
            service.sendRequest=wrapped;
            restores.push(()=>{if(service.sendRequest===wrapped)service.sendRequest=original;});
        }
        try {
            diagnostic('profile-capture-slot',{slot:ids.indexOf(id)+1});
            if(!restores.length)throw Object.assign(Error('실리태번 연결 서비스가 서버 번역 준비를 지원하지 않습니다.'),{code:'VERBA_CAPTURE_UNSUPPORTED'});
            // Native profile AND preset construction, stopped before any AI request.
            await context.ConnectionManagerRequestService.sendRequest(id,[{role:'user',content:marker}],maxTokens,{stream:false});
            if(!capture)throw Object.assign(Error('연결 프로필 요청 구성을 가져오지 못했습니다.'),{code:'VERBA_CAPTURE_MISSING'});
            result[id]=capture;diagnostic('profile-capture-completed',{slot:ids.indexOf(id)+1});
        } catch(error){diagnostic('profile-capture-failed',{slot:ids.indexOf(id)+1,error:errorEvidence(error)});throw error;} finally {for(const restore of restores.reverse())restore();}
    }
    return result;
}
export function createServerClient({variant,version,getSettings,getContext,isActive,getSnapshot,getGenerationOptions,onProgress=()=>{},onTiming=()=>{},onNotice=()=>{}}) {
    // Register during module evaluation, before ST announces APP_READY.
    installVertexModelCompatibility(getContext);
    const storageKey='verba-server-jobs:'+variant;
    const frames=[]; let records=[]; let ready=false; let relayObserver=false; let installedFetch=null;
    const history=[];let historyDropped=0,frameSequence=0,requestSequence=0;
    let serverRuntime=null,lastCapabilities=null;
    let serverVersion=null;
    let notificationRouting=false;
    const jobDiagnostics=new Map();
    const pendingReads=new Set();
    const resumedRead=()=>Object.assign(Error('서버 결과 수신 연결 재개'),{code:'VERBA_SERVER_READ_RESUMED'});
    function trace(event,detail={}){
        history.push({event,at:Date.now(),...detail});
        const max=getSettings().debugMode===true?500:40;
        while(history.length>max){history.shift();historyDropped++;}
    }
    function captureLegacyNotification(type='normal') {
        // APK has a dedicated bridge so other notification extensions cannot
        // replace its opt-in state through the shared legacy global.
        const dedicated=globalThis[Symbol.for('silly-pop.apk.notifications.v1')];
        const bridge=dedicated||globalThis.sillyPopNotifications;
        const owner=dedicated?'apk':bridge?'legacy':'missing';
        try {
            if(typeof bridge?.captureTranslation!=='function'){
                trace('notification-capture',{bridge:owner,requested:false,reason:'unavailable'});return undefined;
            }
            const marker=bridge.captureTranslation(type)||undefined;
            const requested=marker?.translationEnabled===true;
            trace('notification-capture',{bridge:owner,requested,reason:requested?'captured':'disabled-or-unsupported'});
            return requested?marker:undefined;
        } catch {
            trace('notification-capture',{bridge:owner,requested:false,reason:'capture-error'});
            return undefined;
        }
    }
    function captureNotification(type='normal') {
        const candidates = {};
        const apk = captureLegacyNotification(type);
        if (apk) candidates.apk = apk;
        for (const kind of ['ios', 'and']) {
            try {
                const bridge = globalThis[Symbol.for('silly-pop.'+kind+'.notifications.v1')];
                const marker = bridge?.captureTranslation?.(type);
                const requested = marker?.translationEnabled === true;
                trace('notification-capture',{bridge:kind,requested,reason:requested?'captured':bridge?'disabled-or-unsupported':'unavailable'});
                if (requested) candidates[kind] = marker;
            } catch { trace('notification-capture',{bridge:kind,requested:false,reason:'capture-error'}); }
        }
        return { routing:true, candidates, translationEnabled:Object.keys(candidates).length>0 };
    }
    const fetchBase=globalThis.fetch.bind(globalThis);
    const scopeKey=()=>{const c=getContext();return JSON.stringify([c.chatId??'',c.characterId??'',c.groupId??'',c.name2??'']);};
    try{records=JSON.parse(localStorage.getItem(storageKey)||'[]').filter(x=>/^[a-f0-9]{32}$/.test(x.id)).slice(-32);}catch{}
    function save(){try{localStorage.setItem(storageKey,JSON.stringify(records.slice(-32)));}catch{}}
    function remember(row){records=records.filter(x=>x.id!==row.id);records.push(row);save();}
    function forget(id){records=records.filter(x=>x.id!==id);save();}
    async function api(path,init={}) {
        const started=Date.now(),requestId=++requestSequence;
        const route=path==='/capabilities'?'capabilities':path==='/jobs'?'submit':path.endsWith('/cancel')?'cancel':'status';
        const jobId=path.match(/\/jobs\/([a-f0-9]{32})/)?.[1]||null;
        const detailed=getSettings().debugMode===true;
        if(detailed&&route!=='status')trace('http-started',{requestId,route,jobId});

        // This controller belongs only to one HTTP exchange. It never means
        // the user cancelled the server-owned generation/translation job.
        const controller=new AbortController();
        let interrupt;
        const interrupted=new Promise((_,reject)=>{interrupt=error=>{reject(error);controller.abort();};});
        const restart=()=>{pendingReads.delete(restart);interrupt(resumedRead());};
        // Reconnect an abandoned HTTP exchange, never cancel the server job.
        const resumable=(path.startsWith('/jobs/')&&(!init.method||init.method==='GET'))
            || path==='/jobs'&&init.method==='POST' || path==='/capabilities';
        if(resumable)pendingReads.add(restart);
        const onAbort=()=>interrupt(abortError());
        init.signal?.addEventListener('abort',onAbort,{once:true});
        if(init.signal?.aborted)onAbort();
        try {
            return await Promise.race([interrupted,(async()=>{
            const response=await fetchBase(API+path,{...init,headers:getContext().getRequestHeaders(),signal:controller.signal,cache:'no-store'});
            let data;
            try{data=await response.json();}
            catch(error){
                if(controller.signal.aborted||error?.name==='AbortError')throw error;
                if(response.ok)throw Object.assign(Error('서버 응답을 끝까지 읽지 못했습니다.'),{code:'VERBA_SERVER_RESPONSE_INCOMPLETE'});
                data={};
            }
            if(!response.ok)throw Object.assign(Error(data.error||`서버 번역 HTTP ${response.status}`),{status:response.status,code:errorEvidence({code:data.diagnostics?.code}).code,retryAfter:response.headers?.get?.('retry-after')});
            if(detailed&&route!=='status')trace('http-completed',{requestId,route,jobId,durationMs:Date.now()-started,httpStatus:response.status});
            return data;
            })()]);
        } catch(error) {
            trace('http-failed',{requestId,route,jobId,durationMs:Date.now()-started,error:errorEvidence(error)});
            if(init.signal?.aborted)throw abortError();
            if(error?.name==='AbortError') {
                throw Object.assign(Error('서버와의 통신이 끊겼습니다. 서버 작업의 취소를 뜻하지 않습니다.'),{
                    code:'VERBA_SERVER_CONNECTION_INTERRUPTED',
                });
            }
            throw error;
        } finally{init.signal?.removeEventListener('abort',onAbort);pendingReads.delete(restart);}
    }
    const relayActive=()=>{try{return globalThis.sillyRelayReplies?.apiVersion===1 && localStorage.getItem('silly-relay-enabled-v1')==='true';}catch{return false;}};
    function observeCapabilities(caps) {
        const runtime=safeServerDiagnostics(caps);
        if(serverRuntime?.bootId&&runtime?.bootId&&serverRuntime.bootId!==runtime.bootId)trace('server-restarted',{previousBootId:serverRuntime.bootId,bootId:runtime.bootId});
        serverRuntime=runtime;
        lastCapabilities={receivedAt:Date.now(),protocolMatch:caps.protocol===1,engineMatch:caps.engines?.[variant]?.version===version,
            expectedEngine:version,actualEngine:/^\d+\.\d+\.\d+$/.test(caps.engines?.[variant]?.version||'')?caps.engines[variant].version:null,
            detailedDiagnostics:caps.diagnosticsVersion===1,relayActive:relayActive(),relayObserver:caps.relayObserver===true};
        trace('capabilities-read',lastCapabilities);
    }
    async function check(){
        let caps;
        for(;;){try{caps=await api('/capabilities');break;}catch(error){if(error.code!=='VERBA_SERVER_READ_RESUMED')throw error;}}
        observeCapabilities(caps);
        if(caps.protocol!==1||caps.engines?.[variant]?.version!==version)throw Object.assign(Error('확장과 서버 플러그인의 버전이 다릅니다. 서버 플러그인도 업데이트해 주세요.'),{code:'VERBA_SERVER_VERSION_MISMATCH'});
        serverVersion=/^\d+\.\d+\.\d+$/.test(caps.version)?caps.version:null;
        relayObserver=caps.relayObserver===true;
        notificationRouting=caps.notificationRouting===true;
        if(relayActive()&&!relayObserver)throw Object.assign(Error('실리릴레이 서버 1.0.6 이상이 필요합니다. 기존 답변 복구 기능을 유지하기 위한 연결입니다.'),{code:'VERBA_RELAY_UNAVAILABLE'});
        ready=true;return caps;
    }
    async function available(){
        if(getSettings().serverTranslation!==true||!isActive())return false;
        if(ready)return true;
        try{await check();return true;}catch(error){if(error.status===404){onNotice('서버 플러그인이 없어 기존 브라우저 번역을 사용합니다.');return false;}throw error;}
    }
    const configurationKey=()=>{
        const value=getSnapshot();value.settings={...value.settings};
        for(const key of PRESENTATION_SETTINGS)delete value.settings[key];
        return canonicalJSON(value);
    };
    const configurationMatches=config=>{
        if(config===fingerprint(configurationKey()))return true;
        // Keep unchanged jobs submitted by the previous client recoverable.
        const value=getSnapshot();value.settings={...value.settings,serverTranslation:undefined};
        return config===fingerprint(JSON.stringify(value));
    };
    async function snapshot(){
        const value=clean(getSnapshot());
        value.variant=variant;
        value.version=version;
        value.profiles=value.settings.translationEngine==='google-free'?{}:await captureConnectionProfiles(getContext(),[
            value.settings.profileId,value.settings.fallbackProfileId,value.settings.thirdProfileId],value.settings.maxTokens,trace);
        return value;
    }
    // Cancellation has its own retry policy. Never change translation/API retries.
    const cancelRequests=new Map();
    let cancelTimer=null;
    const canRetryCancel=()=>getSettings().serverTranslation===true && isActive()
        && globalThis.navigator?.onLine!==false;
    function scheduleCancelRetries(){
        if(cancelTimer!==null){clearTimeout(cancelTimer);cancelTimer=null;}
        if(!canRetryCancel())return;
        const pending=records.filter(r=>r.cancel && !['blocked','sent'].includes(r.cancelState) && !cancelRequests.has(r.id));
        if(!pending.length)return;
        const next=Math.min(...pending.map(r=>Number(r.cancelRetryAt)||0));
        cancelTimer=setTimeout(()=>{cancelTimer=null;flushCancellations();},Math.min(2147483647,Math.max(0,next-Date.now())));
    }
    function flushCancellations(){
        if(canRetryCancel())for(const r of records){
            if(r.cancel && !['blocked','sent'].includes(r.cancelState) && (Number(r.cancelRetryAt)||0)<=Date.now())void cancel(r.id);
        }
        scheduleCancelRetries();
    }
    function cancel(id){
        if(cancelRequests.has(id))return cancelRequests.get(id);
        let record=records.find(x=>x.id===id);
        // Keep terminal failures as tombstones, not as successful cancellations.
        // This also prevents aborted/blocked jobs from being reused as translations.
        if(record && ['blocked','sent'].includes(record.cancelState))return Promise.resolve();
        if(!record){record={id,scope:scopeKey(),kind:'cancel',at:Date.now()};remember(record);}
        if(record.cancel && Number(record.cancelRetryAt)>Date.now()){scheduleCancelRetries();return Promise.resolve();}
        record.cancel=true;record.cancelState='pending';save();
        const request=Promise.resolve().then(async()=>{
            try{
                await api('/jobs/'+id+'/cancel',{method:'POST',body:'{}'});
                record.cancel=false;record.cancelState='sent';record.cancelRetryAt=null;record.cancelHttpStatus=null;
                trace('cancel-delivered',{jobId:id.slice(0,8)});
            }catch(error){
                const httpStatus=Number(error?.status)||null;
                const transient=httpStatus!==null ? [429,500,502,503,504].includes(httpStatus)
                    : error?.name==='TypeError' || ['VERBA_SERVER_CONNECTION_TIMEOUT','VERBA_SERVER_CONNECTION_INTERRUPTED','VERBA_SERVER_RESPONSE_INCOMPLETE'].includes(error?.code);
                record.cancelHttpStatus=httpStatus;
                record.cancelState=transient?'pending':'blocked';
                record.cancelAttempts=Math.min(100,(Number(record.cancelAttempts)||0)+1);
                let delay=Math.min(60000,3000*2**Math.min(5,record.cancelAttempts-1));
                const hint=String(error?.retryAfter??'').trim();
                if(hint){
                    const hinted=/^\d+(?:\.\d+)?$/.test(hint)?Number(hint)*1000:Date.parse(hint)-Date.now();
                    if(Number.isFinite(hinted))delay=Math.max(delay,hinted);
                }
                record.cancelRetryAt=transient?Date.now()+delay:null;
                trace('cancel-failed',{jobId:id.slice(0,8),httpStatus,retryable:transient,nextRetryAt:record.cancelRetryAt});
                // Persist the warning state so page reload/resume cannot repeat it.
                if(!record.cancelNotified){
                    record.cancelNotified=true;save();
                    onNotice(transient
                        ? '중지 요청을 아직 전달하지 못했습니다. 잠시 후 연결 상태에 따라 다시 시도합니다.'
                        : `중지 요청을 전달하지 못해 자동 재시도를 멈췄습니다.${httpStatus?' (HTTP '+httpStatus+')':''}`);
                }
            }finally{save();cancelRequests.delete(id);scheduleCancelRetries();}
        });
        cancelRequests.set(id,request);
        return request;
    }
    async function submit(envelope,signal){
        envelope.clientConfig ||= fingerprint(configurationKey());
        if (!notificationRouting && envelope.notification?.routing === true) envelope.notification = envelope.notification.candidates.apk;
        // Retain the ID before sending. An interrupted submission never falls back to
        // another translation request. Only the exact same ID/body is retried.
        remember({id:envelope.id,scope:scopeKey(),kind:envelope.kind==='observed-generation'?'generation':envelope.kind,config:fingerprint(configurationKey()),notificationRequested:envelope.notification?.translationEnabled===true,automaticOutput:envelope.kind==='output'&&envelope.options?.automatic===true&&envelope.options?.stage==='output-translation',at:Date.now(),...(getSettings().debugMode===true && envelope.snapshot?.settings ? {submittedBilingualSettings:bilingualSettingsDiagnostic(envelope.snapshot.settings)} : {})});
        trace('job-submit-started',{jobId:envelope.id,kind:envelope.kind});
        const body=JSON.stringify(envelope);let uncertain=false;
        for(let i=0;;i++){
            if(signal?.aborted){void cancel(envelope.id);throw abortError();}
            try{
                if(uncertain){
                    try{return await status(envelope.id,0,signal);}
                    catch(error){if(error.status!==404)throw error;}
                }
                const accepted=await api('/jobs',{method:'POST',body,signal});observeStatus(envelope.id,accepted);
                trace('job-accepted',{jobId:envelope.id,attempt:i+1});return accepted;
            } catch(error){
                if(signal?.aborted){void cancel(envelope.id);throw abortError();}
                if(!retryableTransport(error)){if(!uncertain)forget(envelope.id);throw error;}
                uncertain=true;
                trace('submission-retry',{jobId:envelope.id,attempt:i+1,delayMs:retryDelay(error,i),error:errorEvidence(error)});
                if(i===0)onNotice('접수 여부 확인 중입니다. 같은 작업 번호로 재연결합니다.');
                if(error.code!=='VERBA_SERVER_READ_RESUMED')await transportPause(retryDelay(error,i),signal).catch(error=>{void cancel(envelope.id);throw error;});
            }
        }
    }
    function observeStatus(id,state) {
        // Fixed structural fields only. Never copy source, result, names, profile
        // payloads or provider error strings into the diagnostic report.
        const notificationCodes=new Set(['notifier_unavailable','prepare_failed','completed','dispatched','duplicate','foreground','disabled','inactive','capacity','delivery_failed']);
        const record=records.find(r=>r.id===id);
        const previous=jobDiagnostics.get(id);
        if(previous?.state!==state.state)trace('job-state',{jobId:id,state:['queued','generating','translating','completed','failed','cancelled'].includes(state.state)?state.state:'unknown'});
        jobDiagnostics.set(id,{
            jobId:id.slice(0,8),receivedAt:Date.now(),createdAt:Number(state.createdAt)||null,finishedAt:Number(state.finishedAt)||null,
            server:safeServerDiagnostics(state.diagnostics),
            ...(getSettings().debugMode === true ? {jobKey:id,sourceHash:typeof state.source==='string'?hashText(state.source):null,sourceLength:typeof state.source==='string'?state.source.length:null,resultHash:typeof state.result?.translation==='string'?hashText(state.result.translation):null,
                ...(record?.submittedBilingualSettings?{submittedBilingualSettings:sanitizeBilingualSettings(record.submittedBilingualSettings)}:{})} : {}),
            kind:['generation','observed-generation','output','input','segments','request'].includes(state.kind)?state.kind:'unknown',
            state:['queued','generating','translating','completed','failed','cancelled'].includes(state.state)?state.state:'unknown',
            generationDone:state.generationDone===true,
            notificationTarget:['legacy','none','apk','ios','and'].includes(state.notificationTarget)?state.notificationTarget:null,
            hasTranslation:typeof state.result?.translation==='string'&&!!state.result.translation.trim(),
            skipped:state.result?.skipped===true,
            ...(getSettings().debugMode === true && sanitizeOutputComparison(state.result?.outputComparison, { summaryOnly: true })
                ? { outputComparison: sanitizeOutputComparison(state.result.outputComparison, { summaryOnly: true }) } : {}),
            notificationRequested:typeof record?.notificationRequested==='boolean'?record.notificationRequested:null,
            notificationResults:(state.events||[]).filter(e=>e.kind==='notification').map(e=>notificationCodes.has(e.code)?e.code:'unknown').slice(-8),
        });
        if(jobDiagnostics.size>16)jobDiagnostics.delete(jobDiagnostics.keys().next().value);
    }
    async function status(id,cursor=0,signal){
        const state=await api('/jobs/'+id+'?cursor='+cursor,{signal});
        observeStatus(id,state);return state;
    }
    async function refreshDiagnostics(){
        if(getSettings().serverTranslation!==true||!isActive())return;
        const recent=records.filter(r=>r.scope===scopeKey()).slice(-8);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),5000);
        try{
        // Read-only: copying a diagnostic cannot generate, cancel,
        // retranslate, or deliver an extra notification.
        await Promise.all([
            api('/capabilities',{signal:controller.signal}).then(caps=>{observeCapabilities(caps);serverVersion=/^\d+\.\d+\.\d+$/.test(caps.version)?caps.version:null;}).catch(error=>trace('diagnostic-capabilities-unavailable',{error:errorEvidence(error)})),
            ...recent.map(r=>status(r.id,0,controller.signal).then(state=>{
                if(getSettings().debugMode===true)onProgress({id:r.id,
                    events:(state.events||[]).filter(e=>['second-translation-trace','first-translation-draft'].includes(e.kind)),
                    result:{secondTranslationTrace:state.result?.secondTranslationTrace,firstTranslationDraft:state.result?.firstTranslationDraft}});
            }).catch(error=>trace('diagnostic-read-unavailable',{jobId:r.id.slice(0,8),httpStatus:Number(error.status)||null,error:errorEvidence(error)}))),
        ]);
        }finally{clearTimeout(timer);if(controller.signal.aborted)trace('diagnostic-read-timeout',{timeoutMs:5000});}
    }
    async function reconnectStatus(id,signal){
        let notified=false,attempt=0;
        const stop=()=>void cancel(id);
        signal?.addEventListener('abort',stop,{once:true});
        try{
            while(true){
                if(signal?.aborted){void cancel(id);throw abortError();}
                try{
                    const state=await status(id,0,signal);
                    if(signal?.aborted)throw abortError();
                    return state;
                }catch(error){
                    if(signal?.aborted)throw abortError();
                    if(!retryableTransport(error))throw error;
                    if(error.code==='VERBA_SERVER_READ_RESUMED')continue;
                    trace('status-retry',{jobId:id,attempt:attempt+1,delayMs:retryDelay(error,attempt),error:errorEvidence(error)});
                    if(!notified){onNotice('서버 작업 상태를 다시 확인하고 있어요. 같은 작업에 재연결합니다.');notified=true;}
                    await transportPause(retryDelay(error,attempt++),signal);
                }
            }
        }finally{signal?.removeEventListener('abort',stop);}
    }
    async function waitResult(id,signal,timingOptions=null,reused=false){
        const stop=()=>void cancel(id);signal?.addEventListener('abort',stop,{once:true});
        try {
            while(true){
                if(signal?.aborted){void cancel(id);throw abortError();}
                let state;
                try{state=await reconnectStatus(id,signal);}catch(error){if(signal?.aborted)throw abortError();throw error;}
                const serverTiming=(state.events||[]).findLast(event=>event.kind==='output-timing');
                if(timingOptions && serverTiming) onTiming(serverTiming.record,timingOptions,reused);
                const record=records.find(r=>r.id===id);
            const events=(state.events||[]).filter(e=>e.seq>(record?.eventSeq??-1));
            onProgress({...state,events});
            if(record&&events.length){record.eventSeq=events.at(-1).seq;save();}
                if(state.state==='completed')return state;
                if(['failed','cancelled'].includes(state.state))throw Error(state.error||'서버 번역이 중지됐습니다.');
                await pause(700);
            }
        }finally{signal?.removeEventListener('abort',stop);}
    }
    function attachOutputTrace(result,source,options,id,route) {
        if(getSettings().debugMode!==true || !result || typeof result!=='object')return result;
        const comparison=sanitizeOutputComparison(result.outputComparison);
        if(!comparison)return result;
        // Keep engine binding (actual translated source), add the consuming job/message.
        comparison.binding={...outputBinding(source,options,route,id),
            ...(comparison.binding?.sourceHash?{sourceHash:comparison.binding.sourceHash,sourceLength:comparison.binding.sourceLength}:{})};
        return {...result,outputComparison:sanitizeOutputComparison(comparison)};
    }
    function diagnostics(target=null) {
        const jobs=records.filter(r=>r.scope===scopeKey()).map(r=>jobDiagnostics.get(r.id)).filter(Boolean)
            .map(row=>({...row,notificationResults:[...row.notificationResults]}));
        const sourceHash=target&&typeof target.source==='string'?hashText(target.source):null;
        const resultHash=target&&typeof target.translation==='string'?hashText(target.translation):null;
        const selectedMessage=getSettings().debugMode===true && target ? {
            messageId:Number.isInteger(target.messageId)?target.messageId:null,swipeId:Number.isInteger(target.swipeId)?target.swipeId:null,
            sourceHash,resultHash,
            matches:jobs.filter(j=>j.jobKey===target.relayJobKey || sourceHash && j.sourceHash===sourceHash).map(j=>({
                jobKey:j.jobKey,relayIdMatch:j.jobKey===target.relayJobKey,sourceHashMatch:j.sourceHash===sourceHash,
                resultHashMatch:!!resultHash&&j.resultHash===resultHash})),
            limitation:'Matches identify candidates, not proof of UI application. Hashes are non-cryptographic. An applied outputComparison.binding is the direct consumer trace.'
        }:null;
        const findings=[];
        const explanations={
            'authentication-or-permission':'인증·접근 권한 거부 응답입니다. 연결 단계에 따라 실리 로그인 또는 번역 API 키·권한을 확인하세요.',
            'billing':'결제 관련 거부 응답입니다. 제공자 잔액·결제 설정을 확인하세요.',
            'rate-or-capacity':'요청 제한 응답입니다. 제공자 속도 제한과 서버 작업 한도를 구분해서 확인하세요.',
            'active-job-limit':'서버의 동시 진행 작업 한도에 도달했습니다.',
            'retained-job-limit':'서버의 작업 보관 개수 또는 메모리 한도에 도달했습니다.',
            'upstream-server':'요청 경로에서 5xx 응답이 왔습니다. 프록시·실리 서버·제공자 중 어느 쪽인지는 추가 확인이 필요합니다.',
            'dns':'서버에서 주소 조회에 실패했습니다.', 'tls':'인증서 검증 오류입니다.',
            'network':'연결 거부 또는 연결 끊김이 기록됐습니다. 네트워크 장애의 근본 원인은 별도 확인이 필요합니다.',
            'timeout':'시간 초과가 기록됐습니다. 어떤 서버가 지연됐는지는 단계·요청 기록을 함께 확인하세요.',
            'response-format':'응답 형식 또는 번역 결과 검증에 실패했습니다.',
            'relay-observation-lost':'릴레이 답변 연결을 복구하지 못했습니다.',
            'profile-capture':'서버에 전달할 연결 프로필 구성을 준비하지 못했습니다.',
            'version-mismatch':'확장과 서버 번역 엔진 버전이 일치하지 않습니다.',
            'not-found':'플러그인 경로 또는 작업이 없습니다. 작업 404만으로 서버 재시작과 보관 만료를 구별할 수 없습니다.',
            'unclassified':'이 기록만으로 오류 종류를 확정할 수 없습니다.'};

        for(const job of jobs){
            if(job.server?.failure)findings.push({certainty:'confirmed',jobId:job.jobId,reason:job.state==='cancelled'?'server-job-cancelled':'server-job-failed',cancelReason:job.server.cancelReason||null,evidence:job.server.failure,explanation:explanations[job.server.failure.category]||'실패 단계와 상태 코드를 확인하세요.'});
            else if(job.state==='completed')findings.push({certainty:'confirmed',jobId:job.jobId,reason:job.skipped?'translation-skipped':'server-completed',note:'서버 완료는 화면 적용 완료를 뜻하지 않습니다. browserExecution의 translation-applied 시각을 함께 확인하세요.'});
            else findings.push({certainty:'observed',jobId:job.jobId,reason:'last-observed-stage',stage:job.server?.stage||job.state,note:'마지막 조회 당시 상태이며 정지 원인을 확정하지 않습니다.'});
        }
        for(const event of history.filter(e=>['automatic-skipped','automatic-prepare-failed','server-restarted','diagnostic-read-timeout'].includes(e.event)).slice(-16))findings.push({certainty:'confirmed',reason:event.event,at:event.at,evidence:event,explanation:event.error?explanations[event.error.category]||null:null});
        return {diagnosticsVersion:1,serverVersion,serverRuntime,capabilities:lastCapabilities,findings,
            retention:{clientEventLimit:getSettings().debugMode===true?500:40,dropped:historyDropped,oldestAt:history[0]?.at||null,newestAt:history.at(-1)?.at||null,jobLimit:16},
            collection:{debugEnabled:getSettings().debugMode===true,fetchHookIsTop:globalThis.fetch===installedFetch,frameDepth:frames.length,pendingHttp:pendingReads.size,online:globalThis.navigator?.onLine!==false},
            limitation:'서버 시각과 기기 시각은 다를 수 있습니다. 서버 내부 elapsedMs를 우선 비교하세요. maintenanceGap은 서버 타이머 지연 정황이며 서버 동결·자원 부족의 확정 증거가 아닙니다. 브라우저가 멈춘 동안의 사건·서버 재시작 전 메모리 기록·운영체제 종료 원인은 이 로그만으로 확정할 수 없습니다. 기록이 없는 것은 사건이 없었다는 증거가 아닙니다.',
            jobs,selectedMessage,cancellations:records.filter(r=>r.cancel || r.cancelState).map(r=>({jobId:r.id.slice(0,8),state:r.cancelState||'pending',httpStatus:r.cancelHttpStatus||null,nextRetryAt:r.cancelRetryAt||null})),events:history.map(row=>({...row})),pendingAutomatic:records.filter(r=>r.scope===scopeKey()&&r.kind==='generation').length};
    }
    async function output(source,options,local){
        // Only a generation in the same chat and with the EXACT final source is
        // reusable. Regex/other extension changes never receive stale results.
        // Reading is not an acknowledgement of UI application: a frozen page or
        // message finalization may retry after the first read. Include the most
        // recent used generation, without searching older mismatching replies.
        // A later output is a barrier against older generations. Automatic output
        // results themselves are reusable; a manual output remains a barrier.
        const binding = options.relayTranslation;
        if (options.automatic === true && binding?.variant === variant && /^[a-f0-9]{32}$/.test(binding.id || '')
            && configurationMatches(binding.config) && !records.some(row=>row.id===binding.id)) {
            remember({id:binding.id,scope:scopeKey(),kind:'generation',config:binding.config,at:Date.now()});
        }
        const recent=[...records].reverse().find(r=>r.scope===scopeKey()&&['generation','used','output'].includes(r.kind));
        for(const record of (recent && (recent.kind!=='output'||recent.automaticOutput&&options.automatic===true) && options.stage!=='output-retranslation' ? [recent] : [])){
            if(record.cancel || !configurationMatches(record.config)){trace('reuse-skipped',{reason:record.cancel?'cancelled':'settings-changed'});continue;}
            let state;
            try{state=await reconnectStatus(record.id,options.signal);}catch(error){if(error.status===404){forget(record.id);continue;}throw error;}
            // A missed Relay callback can leave a known generation pending even
            // after ST has rendered its reply. Let server reconciliation settle
            // that job before considering a new, billable output translation.
            while(record.kind==='generation' && !state.generationDone){
                await transportPause(700,options.signal);
                state=await reconnectStatus(record.id,options.signal);
            }
            source=options.refreshSource?.() ?? source;
            if(state.state==='failed' && state.errorCode==='VERBA_RELAY_OBSERVATION_LOST'){
                trace('reuse-skipped',{reason:'relay-observation-lost'});forget(record.id);continue;
            }
            if(!state.generationDone||!compatibleCompletedSource(state.source,source)){trace('reuse-skipped',{reason:!state.generationDone?'generation-pending':'source-changed',...describeSourceChange(state.source,source)});continue;}
            if(['failed','cancelled'].includes(state.state))throw Error(state.error);
            onTiming(null,options,true);
            const done=await waitResult(record.id,options.signal,options,true);
            source=options.refreshSource?.() ?? source;
            const result=reconcileCompletedResult(done.source,source,done.result);
            if(!result){trace('reuse-skipped',{reason:'result-cleanup-unsafe',...describeSourceChange(done.source,source)});continue;}
            if(record.kind!=='output')record.kind='used';save();
            trace('automatic-result-reused',{jobId:record.id,...describeSourceChange(done.source,source)});
            return attachOutputTrace(result,source,options,record.id,'server-reused');
        }
        const serverAvailable=await available();
        source=options.refreshSource?.() ?? source;
        if(!serverAvailable){trace('browser-translation-fallback',{serverEnabled:getSettings().serverTranslation===true,active:isActive()});return local(source);}
        trace('browser-output-submitted',{automaticJobKnown:!!recent});
        return run('output',source,options);
    }
    async function run(kind,source,options={},segments){
        const id=newId();
        // Snapshot opt-in metadata before profile preparation can yield or the
        // user switches chats. Manual/helper translations remain silent.
        let notification;
        if(kind==='output'&&options.automatic===true&&options.stage==='output-translation'){
            const marker=captureNotification('normal');
            // Every newly submitted automatic translation is a new revision.
            // Keep one stable completion key for HTTP retries of this exact job,
            // independent of the APK's still-active generation frame. Reusing a
            // finished result never reaches this branch and cannot notify again.
            if(marker)notification={...marker,candidates:Object.fromEntries(Object.entries(marker.candidates).map(([key,value])=>[key,{...value,generationId:`verba:${variant}:${id}`}]))};
        }
        if(kind==='output')onTiming(null,options,false);
        const envelope={id,kind,source,snapshot:await snapshot(),options:clean({...options,signal:undefined,timing:undefined}),...(notification?{notification}:{}),...(segments?{segments}: {})};
        if(options.signal?.aborted)throw abortError();
        await submit(envelope,options.signal);
        const state=await waitResult(id,options.signal,kind==='output'?options:null);
        return kind==='output'?attachOutputTrace(state.result,source,options,id,'server-new'):state.result;
    }
    async function input(source,options,local){return await available()?run('input',source,options):local();}
    function generationStarted(type,options={},dryRun=false){
        // ST's prompt previews return after GENERATE_AFTER_DATA without an
        // ENDED event. Pushing them would strand an ineligible frame over the
        // live reply, silently bypassing automatic server job admission.
        if(dryRun){trace('preview-ignored');return;}
        trace('generation-started',{frameId:frameSequence+1,type:[undefined,'normal','regenerate','swipe','continue','quiet','impersonate'].includes(type)?type||'normal':'other',quietToLoud:options?.quietToLoud===true,serverEnabled:getSettings().serverTranslation===true,autoOutput:getSettings().autoOutput!==false,active:isActive()});
        frames.push({id:++frameSequence,submitted:false,eligible:!dryRun&&!options?.quietToLoud&&[undefined,'normal','regenerate','swipe','continue'].includes(type),type,data:null,request:null});
        if(frames.length>32)frames.splice(0,frames.length-32);
    }
    function afterData(data,dryRun=false){const frame=frames.at(-1);if(frame?.eligible&&!dryRun){frame.data=data;trace('generation-data',{frameId:frame.id,promptMessages:Array.isArray(data?.prompt)?data.prompt.length:null});}}
    function settingsReady(data){
        const frame=frames.at(-1);const prompt=frame?.data?.prompt;
        if(!frame?.eligible||![undefined,'normal','regenerate','swipe','continue'].includes(data?.type)){trace('reply-not-bound',{frameId:frame?.id||null,reason:!frame?'no-generation-frame':!frame.eligible?'ineligible-generation':'helper-request'});return;}
        if(!Array.isArray(prompt)||!Array.isArray(data?.messages)){trace('reply-not-bound',{reason:'missing-prompt'});return;}
        const messages=prompt.filter(x=>x&&typeof x==='object');
        if(!messages.length||messages.length!==data.messages.length
            || !messages.every((x,i)=>x===data.messages[i]) && canonicalJSON(messages)!==canonicalJSON(data.messages)){
            trace('reply-not-bound',{reason:'different-messages'});return;
        }
        frame.request=data;
        trace('reply-bound',{frameId:frame.id});
        ensureHook();
    }
    async function generatedResponse(envelope,signal){
        const id=envelope.id;
        await submit(envelope,signal);
        let state;let cursor=0;
        const stop=()=>void cancel(id);
        signal?.addEventListener('abort',stop,{once:true});
        try{
            while(true){
                if(signal?.aborted){void cancel(id);throw abortError();}
                state=await reconnectStatus(id,signal);
                if(state.status)break;
                if(['failed','cancelled'].includes(state.state))throw Error(state.error);
                await pause(200);
            }
        }catch(error){signal?.removeEventListener('abort',stop);throw error;}
        const stream=new ReadableStream({
            async pull(controller){
                try{
                    while(true){
                        if(signal?.aborted)throw abortError();
                        if(state.cursor!==cursor){
                            try{state=await status(id,cursor,signal);}catch(error){if(signal?.aborted)throw abortError();if(!retryableTransport(error))throw error;if(error.code!=='VERBA_SERVER_READ_RESUMED')await transportPause(retryDelay(error),signal);continue;}
                        }
                        if(state.next>cursor){
                            const bytes=Uint8Array.from(atob(state.data),c=>c.charCodeAt(0));
                            cursor=state.next;controller.enqueue(bytes);return;
                        }
                        if(state.generationDone){controller.close();signal?.removeEventListener('abort',stop);return;}
                        await pause(200);state={cursor:-1};
                    }
                }catch(error){controller.error(error);signal?.removeEventListener('abort',stop);}
            },
            cancel(){signal?.removeEventListener('abort',stop);return cancel(id);},
        });
        return new Response(stream,{status:state.status,headers:{'content-type':state.type||'application/json'}});
    }
    function ensureHook(){
        if(globalThis.fetch===installedFetch)return;
        const previous=globalThis.fetch;
        installedFetch=async function(input,init){
            const frame=frames.at(-1);
            let url;try{url=new URL(input instanceof Request?input.url:String(input),location.href);}catch{return previous.call(this,input,init);}
            if(url.origin!==location.origin||!['/api/backends/chat-completions/generate','/api/backends/text-completions/generate'].includes(url.pathname))return previous.call(this,input,init);
            const skip=!isActive()?'extension-inactive':getSettings().serverTranslation!==true?'server-disabled':getSettings().autoOutput===false?'auto-output-disabled':url.pathname.includes('text-completions')?'unsupported-text-generation':!frame?.request?'no-bound-request':String(init?.method||'GET').toUpperCase()!=='POST'?'unsupported-method':typeof init?.body!=='string'?'unsupported-body':null;
            if(skip){trace('automatic-skipped',{frameId:frame?.id||null,reason:skip});return previous.call(this,input,init);}
            let wirePayload;
            try{wirePayload=JSON.parse(init.body);}catch{trace('automatic-skipped',{frameId:frame.id,reason:'invalid-json'});return previous.call(this,input,init);}
            if(!wirePayload||Array.isArray(wirePayload)||typeof wirePayload!=='object'){trace('automatic-skipped',{frameId:frame.id,reason:'invalid-payload'});return previous.call(this,input,init);}
            if(replyBody(frame.request)!==replyBody(wirePayload)){trace('reply-not-bound',{reason:'wire-body-changed',...replyDifference(frame.request,wirePayload)});return previous.call(this,input,init);}
            const nativePayload=frame.request; frame.request=null;
            // Capture the initiating character before asynchronous profile preparation.
            // Only bound automatic reply jobs get this opt-in metadata, never helpers.
            let notification;
            notification=captureNotification(frame.type);
            let snap;
            try { if(!await available()){trace('automatic-skipped',{frameId:frame.id,reason:'server-unavailable'});return previous.call(this,input,init);} snap=await snapshot(); }
            catch(error) { trace('automatic-prepare-failed',{frameId:frame.id,error:errorEvidence(error)});onNotice('서버 번역 준비 실패: '+error.message+' · 답변 생성은 기존 방식으로 진행합니다.'); return previous.call(this,input,init); }
            const generationOptions=getGenerationOptions(frame.type);
            if(relayActive()) {
                if(!relayObserver){onNotice('실리릴레이 서버를 업데이트해야 백그라운드 번역을 연결할 수 있습니다.');return previous.call(this,input,init);}
                let ticket;
                for(;;){
                    ticket=newId();
                    const reserved=await submit({id:ticket,kind:'observed-generation',snapshot:snap,notification,options:clean(generationOptions.options),generation:{prefix:generationOptions.prefix||''}},init.signal);
                    // The page may have slept before Relay received the request.
                    // Renew only an expired, unattached reservation, not a reply.
                    if(reserved.errorCode!=='VERBA_RELAY_OBSERVATION_LOST')break;
                    forget(ticket);
                }
                frame.submitted=true;trace('automatic-submitted',{frameId:frame.id,jobId:ticket,kind:'observed-generation'});
                // Mutate the same final payload object that Relay identifies,
                // retaining its existing request binding and recovery journal.
                nativePayload.__verba_server_ticket=ticket;
                // Preserve the actual outgoing body: do not reintroduce a
                // marker already consumed by TTOTTO's outer fetch wrapper.
                wirePayload.__verba_server_ticket=ticket;
                const stop=()=>void cancel(ticket);init.signal?.addEventListener('abort',stop,{once:true});
                try{return await previous.call(this,input,{...init,body:JSON.stringify(wirePayload)});}
                catch(error){await cancel(ticket);throw error;}
                finally{init.signal?.removeEventListener('abort',stop);}
            }
            frame.submitted=true;const jobId=newId();trace('automatic-starting',{frameId:frame.id,jobId,kind:'generation'});
            return generatedResponse({id:jobId,kind:'generation',snapshot:snap,notification,
                options:clean(generationOptions.options),generation:{path:url.pathname,payload:wirePayload,prefix:generationOptions.prefix||''}},init.signal);
        };
        globalThis.fetch=installedFetch;
    }
    function install(){
        const context=getContext();const types=context.eventTypes||context.event_types;
        const on=(name,fn,first=false)=>{
            if(!types?.[name]){trace('event-hook-missing',{eventName:name});return;}
            if(first&&typeof context.eventSource.makeFirst==='function')context.eventSource.makeFirst(types[name],fn);
            else context.eventSource.on(types[name],fn);
        };
        on('GENERATION_STARTED',generationStarted);on('GENERATE_AFTER_DATA',afterData);
        // Bind native message identity before TTOTTO clones/replaces messages.
        // Keep the payload object itself so later legitimate edits are sent.
        on('CHAT_COMPLETION_SETTINGS_READY',settingsReady,true);
        on('GENERATION_ENDED',()=>{const frame=frames.pop();trace('generation-ended',{frameId:frame?.id||null,submitted:frame?.submitted===true,bound:!!frame?.request,hadData:!!frame?.data});});on('GENERATION_STOPPED',()=>{trace('generation-stopped',{frameDepth:frames.length});frames.length=0;});
        const flush=(event)=>{
            trace('page-connection-resumed',{trigger:['online','pageshow','visibilitychange'].includes(event?.type)?event.type:'install',pendingHttp:pendingReads.size});
            if(pendingReads.size)trace('result-read-resumed',{count:pendingReads.size});
            for(const restart of [...pendingReads])restart();
            flushCancellations();
        };
        window.addEventListener('online',flush);window.addEventListener('pageshow',flush);
        document.addEventListener('visibilitychange',event=>{trace('page-visibility',{hidden:document.hidden===true});if(!document.hidden)flush(event);});
        ensureHook();flush();
    }
    return {noteSourceChange:(id,before,after,flags)=>trace('application-source-changed',{messageId:Number.isInteger(id)?id:null,...describeSourceChange(before,after),chatChanged:flags.chatChanged===true,swipeChanged:flags.swipeChanged===true,reconciled:flags.reconciled===true}),check,available,output,input,run,install,status,cancel,refreshDiagnostics,diagnostics,hasPendingGeneration:()=>records.some(r=>r.scope===scopeKey()&&r.kind==='generation')};
}

