"use strict";
// Structural evidence only: arbitrary messages, stacks, URLs and response bodies
// can contain credentials or RP text and are deliberately not copied here.
function errorEvidence(error) {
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
module.exports={errorEvidence};
