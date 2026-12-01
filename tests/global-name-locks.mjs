import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeNameLocks, upsertGlobalNameLock } from '../global-name-locks.js';
import { nameLockEntryMarkup, bindNameLockEntry } from '../name-lock-entry.js';
import { segmentSource, assembleTranslation, resolveOutputSpeakerIdentity } from '../core.js';

const index = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const prefix = /const EXTENSION_KEY = '([^']+)'/.exec(index)[1];
const globalRows = [{source:'Dana',target:'다나'}, {source:'Hongjin',target:'홍진'}];
const characterRows = [{source:'dana',target:'데이나'}, {source:'Cade',target:'케이드'}];
const before = JSON.stringify([globalRows,characterRows]);
assert.deepEqual(mergeNameLocks(globalRows,characterRows), [...characterRows,globalRows[1]]);
assert.equal(JSON.stringify([globalRows,characterRows]), before);
assert.deepEqual(mergeNameLocks(null,undefined), []);
assert.deepEqual(mergeNameLocks([null, {source:'',target:'x'}, {source:'a\nb',target:'x'}]), []);
assert.throws(()=>upsertGlobalNameLock([], 'x', ''), /모두/);
assert.throws(()=>upsertGlobalNameLock([], 'x', 'x\ny'), /줄바꿈/);
assert.equal(upsertGlobalNameLock(globalRows, ' DANA ', ' 데이나 ').length, 2);

// Exercise actual settings/card read and write functions across characters and reload.
const start = index.indexOf('function normalizedCharacterNameLocks(');
const end = index.indexOf('function scheduleChatSave(', start);
const extensionSettings = {[prefix]: {globalNameLocks:structuredClone(globalRows)}, peer: {globalNameLocks:[{source:'Dana',target:'피어'}]}};
const settings = extensionSettings[prefix];
let active = {characterId:0, character:{data:{extensions:{[prefix]:{nameLocks:structuredClone(characterRows),other:'keep'}}}}, context:{writeExtensionField:async()=>{}}};
let saves=0;
const env = {settings, CHARACTER_FIELD_KEY:prefix, mergeNameLocks, upsertGlobalNameLock, currentCharacterReference:()=>active, saveSettings:()=>saves++};
const runtime = Function(...Object.keys(env), index.slice(start,end)+'\nreturn {effectiveNameLocks,saveGlobalNameLock,deleteGlobalNameLock,saveCharacterNameLock,deleteCharacterNameLock};')(...Object.values(env));
assert.equal(runtime.effectiveNameLocks().find(r=>r.source==='dana').target,'데이나');
await runtime.saveGlobalNameLock('Dana','다나나');
assert.equal(runtime.effectiveNameLocks().find(r=>r.source==='dana').target,'데이나');
await runtime.deleteCharacterNameLock('DANA');
assert.equal(runtime.effectiveNameLocks().find(r=>r.source==='Dana').target,'다나나');
assert.equal(active.character.data.extensions[prefix].other,'keep');
await runtime.saveCharacterNameLock('Dana','데이나');
active = {characterId:1,character:{},context:{}};
assert.equal(runtime.effectiveNameLocks().find(r=>r.source==='Dana').target,'다나나');
active=null;
assert.equal(runtime.effectiveNameLocks().length,2,'global applies without a selected character');
assert.deepEqual(JSON.parse(JSON.stringify(settings)).globalNameLocks,settings.globalNameLocks,'settings persist as JSON');
await runtime.deleteGlobalNameLock('dana');
assert.equal(runtime.effectiveNameLocks().length,1);
assert.equal(saves,2);
assert.equal(extensionSettings.peer.globalNameLocks[0].target,'피어','peer extension is untouched');
assert.ok(index.includes('nameLocks: effectiveNameLocks(),'),'server snapshot uses merged rows');

const rows = mergeNameLocks(globalRows,characterRows);
const prepared=segmentSource('Dana waved to Hongjin.',rows);
const translation=new Map(prepared.segments.map(s=>[s.id,s.text]));
assert.equal(assembleTranslation(prepared,translation),'데이나 waved to 홍진.');
assert.equal(resolveOutputSpeakerIdentity({userName:'Dana'},rows).userName,'데이나');

// Global registration remains enabled without a card; Enter/IME/double-click behavior.
const html=nameLockEntryMarkup(prefix,null,String,{scope:'global'});
assert.ok(!html.includes('disabled'));
assert.ok(html.includes(`${prefix}-global-name-entry-source`));
class Element { value=''; disabled=false; isConnected=true; events={}; addEventListener(k,v){this.events[k]=v;} focus(){} }
const els=Object.fromEntries(['source','target','save'].map(k=>[k,new Element()]));
let writes=0, release;
bindNameLockEntry({content:{querySelector:s=>els[s.split('-').at(-1)]},prefix,scope:'global',
 save:async(s,t)=>{assert.equal(s,'Dana');assert.equal(t,'다나');writes++;await new Promise(r=>release=r);},
 refresh:()=>{},notify:()=>{},reportError:(_,e)=>{throw e;}});
els.source.value='Dana';els.target.value='다나';
els.target.events.keydown({key:'Enter',isComposing:true});assert.equal(writes,0);
const pending=els.save.events.click();await els.save.events.click();assert.equal(writes,1);release();await pending;
assert.equal(els.save.disabled,false);
console.log('PASS: global CRUD, persistence, character override/fallback, extension isolation, no-card entry, UI submit guards and translation name restoration.');
