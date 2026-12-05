import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createPendingInputOriginal, saveInputOriginal, syncInputOriginalDisplay, INPUT_ORIGINAL_KEY } from '../input-original.js';

const index = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const original = '"꼬집이는 바보야."라고 {{user}}가 얘기했다.';
const translated = '"Kkojip is a fool," {{user}} said.';

function fixture() {
    const chat = [], listeners = new Map();
    const textarea = { value: original, dataset: {}, matches: selector => selector === '#send_textarea',
        dispatchEvent(event) { emit(event.type, false); } };
    function emit(type, isTrusted) {
        for (const handler of listeners.get(type) ?? []) handler({ target: textarea, isTrusted });
    }
    const env = { settings: { autoInput: true, showInputOriginal: true }, EXTENSION_KEY: 'verba',
        inputBusy: false, bypassSendClick: false,
        pendingInputOriginal: createPendingInputOriginal(), pendingSentInputs: new Map(),
        saveInputOriginal, AbortController, Event, console,
        isTranslationExtensionActive: () => true, liveContext: () => ({ chat }),
        translateInputText: async () => translated,
        document: { querySelector: () => textarea, addEventListener(type, handler) {
            listeners.set(type, [...(listeners.get(type) ?? []), handler]);
        } },
        trackInputTranslation() {}, untrackInputTranslation() {}, showInputProgress() {},
        clearProgress() {}, notify() {}, reportError(_stage, error) { throw error; }, updateMessageBlock() {},
        isAbort: error => error.name === 'AbortError', errorText: error => error.message,
        normalizedMessageId: Number, hasKorean: text => /[가-힣]/u.test(text), setTimeout() {}, scheduleChatSave() {},
    };
    vm.createContext(env);
    const start = index.indexOf('function setTextareaValue(');
    const end = index.indexOf('function textOffsetWithin(', start);
    vm.runInContext(index.slice(start, end), env);
    env.setupAutoInput();
    return { env, chat, textarea,
        type(value) { textarea.value = value; emit('input', true); },
        // Native Generate consumes/clears the textarea before sendMessageAsUser
        // expands macros, applies input regex, saves the message and emits sent.
        consume() { const value = textarea.value; textarea.value = ''; emit('input', false); return value; },
    };
}

for (const route of ['button', 'generation']) {
    for (const change of ['macro expansion', 'input regex', 'typing next draft']) {
        test(`${route}: original survives ${change} between consumption and MESSAGE_SENT`, async () => {
            const f = fixture();
            f.env.translateInputText = async () => change === 'macro expansion' ? translated : '*Kkojip is a fool.*';
            if (route === 'button') await f.env.translateInputAndSend(f.textarea, { click() {} }, original);
            else await f.env.translateInputBeforeGeneration('normal', {}, false);
            let sent = f.consume();
            if (change === 'macro expansion') sent = sent.replace('{{user}}', 'Dameun');
            if (change === 'input regex') sent = sent.replaceAll('*', '');
            if (change === 'typing next draft') f.type('다음에 보낼 별개의 문장');
            f.chat.push({ is_user: true, mes: sent });
            await f.env.translateSentInputMessage(0);
            assert.equal(f.chat[0].extra?.[INPUT_ORIGINAL_KEY]?.source, original);
            assert.equal(f.chat[0].extra.display_text, `${sent}\n\n---\n\n${original}`);
            if (change === 'typing next draft') assert.equal(f.textarea.value, '다음에 보낼 별개의 문장');
        });
    }
}

test('equal source and translation never create two copies of the same visible text', () => {
    const text = 'Hello, 담은.';
    const message = { is_user: true, mes: text };
    saveInputOriginal(message, text, text);
    assert.equal(message.extra[INPUT_ORIGINAL_KEY].source, text);
    assert.equal(message.extra.display_text ?? message.mes, text);
    assert.equal(syncInputOriginalDisplay(message, true), false);
});

test('retranslation followed by native macro expansion still preserves the very first source', async () => {
    const f = fixture();
    let calls = 0;
    f.env.translateInputText = async () => ++calls === 1 ? 'Hello, 담은 and {{char}}.' : 'Hello, Dameun and {{char}}.';
    await f.env.translateInputAndSend(f.textarea, { click() {} }, original);
    await f.env.translateInputBeforeGeneration('normal', {}, false);
    const sent = f.consume().replace('{{char}}', 'Kkojip');
    f.chat.push({ is_user: true, mes: sent });
    await f.env.translateSentInputMessage(0);
    assert.equal(calls, 2);
    assert.equal(f.chat[0].extra[INPUT_ORIGINAL_KEY].source, original);
    assert.equal(f.chat[0].extra.display_text, `${sent}\n\n---\n\n${original}`);
});

test('consumed inputs cannot attach to another chat, insertion index, or assistant', () => {
    for (const mismatch of ['chat', 'index', 'assistant']) {
        const pending = createPendingInputOriginal(), chat = [];
        pending.stage(chat, original, translated);
        pending.input(chat, '');
        const target = mismatch === 'chat' ? [] : chat;
        if (mismatch === 'index') target.push({ is_user: false, mes: 'Unrelated' });
        target.push({ is_user: mismatch !== 'assistant', mes: 'Postprocessed English' });
        assert.equal(pending.attach(target, target.length - 1), false, mismatch);
        assert.equal(target.at(-1).extra?.[INPUT_ORIGINAL_KEY], undefined);
    }
});

test('reset cancels a consumed input, and an unrelated custom sender still needs a text match', () => {
    const pending = createPendingInputOriginal(), chat = [];
    pending.stage(chat, original, translated);
    pending.input(chat, '');
    pending.reset();
    chat.push({ is_user: true, mes: translated });
    assert.equal(pending.attach(chat, 0), false);
    pending.stage(chat, original, translated);
    chat.push({ is_user: true, mes: 'Unrelated new message' });
    assert.equal(pending.attach(chat, 1), false);
});

test('two subsequent sends keep their own original through delayed save callbacks', async () => {
    const f = fixture();
    await f.env.translateInputAndSend(f.textarea, { click() {} }, original);
    const first = f.consume().replace('{{user}}', 'Dameun');
    f.type('두 번째 입력');
    f.chat.push({ is_user: true, mes: first });
    await f.env.translateSentInputMessage(0);
    f.env.translateInputText = async () => 'Second input.';
    await f.env.translateInputAndSend(f.textarea, { click() {} }, f.textarea.value);
    f.chat.push({ is_user: true, mes: f.consume() });
    await f.env.translateSentInputMessage(1);
    assert.equal(f.chat[0].extra[INPUT_ORIGINAL_KEY].source, original);
    assert.equal(f.chat[1].extra[INPUT_ORIGINAL_KEY].source, '두 번째 입력');
});

test('stopping generation after insertion but before MESSAGE_SENT preserves the original', async () => {
    const f = fixture();
    await f.env.translateInputAndSend(f.textarea, { click() {} }, original);
    const sent = f.consume().replace('{{user}}', 'Dameun');
    f.chat.push({ is_user: true, mes: sent });
    let onStop;
    f.env.source = { on(_type, handler) { onStop = handler; } };
    f.env.types = { GENERATION_STOPPED: 'stop' };
    f.env.automaticOutputLifecycle = { stop() {} };
    const start = index.indexOf('    if (types.GENERATION_STOPPED) source.on(');
    const end = index.indexOf('    if (types.MESSAGE_SWIPED)', start);
    vm.runInContext(index.slice(start, end), f.env);
    onStop();
    assert.equal(f.chat[0].extra[INPUT_ORIGINAL_KEY].source, original);
    await f.env.translateSentInputMessage(0);
    assert.equal(f.chat[0].extra.display_text, `${sent}\n\n---\n\n${original}`);
});

test('canceling a sent-message translation ignores a provider response that arrives after abort', async () => {
    const f = fixture();
    let controller, resolve;
    f.env.trackInputTranslation = value => { controller = value; };
    f.env.translateInputText = () => new Promise(yes => { resolve = yes; });
    f.chat.push({ is_user: true, mes: original });
    const work = f.env.translateSentInputMessage(0);
    controller.abort();
    resolve(translated);
    await work;
    assert.equal(f.chat[0].mes, original);
    assert.equal(f.chat[0].extra?.[INPUT_ORIGINAL_KEY], undefined);
});

test('same-text original from an old chat migrates from a duplicate display to one copy', () => {
    const text = 'Hello, Dameun.';
    const oldDisplay = `${text}\n\n---\n\n${text}`;
    const message = { is_user: true, mes: text, extra: { display_text: oldDisplay,
        [INPUT_ORIGINAL_KEY]: { source: text, translation: text, displayText: oldDisplay } } };
    assert.equal(syncInputOriginalDisplay(message, true), true);
    assert.equal(message.extra.display_text, text);
    for (let i = 0; i < 10; i++) assert.equal(syncInputOriginalDisplay(message, true), false);
    assert.equal(message.extra[INPUT_ORIGINAL_KEY].source, text);
});

test('a consumed send that fails before insertion cannot contaminate the next send', async () => {
    const f = fixture();
    await f.env.translateInputAndSend(f.textarea, { click() {} }, original);
    f.consume();
    let onEnd;
    f.env.source = { on(_type, handler) { onEnd = handler; } };
    f.env.types = { GENERATION_ENDED: 'end' };
    f.env.handleGenerationEnded = () => {};
    const start = index.indexOf('    if (types.GENERATION_ENDED) source.on(');
    const end = index.indexOf('    if (types.CHAT_CHANGED)', start);
    vm.runInContext(index.slice(start, end), f.env);
    onEnd();
    f.type('실패 뒤 새로 입력한 원문');
    f.env.translateInputText = async () => 'A completely new input.';
    await f.env.translateInputAndSend(f.textarea, { click() {} }, f.textarea.value);
    f.chat.push({ is_user: true, mes: f.consume() });
    await f.env.translateSentInputMessage(0);
    assert.equal(f.chat[0].extra[INPUT_ORIGINAL_KEY].source, '실패 뒤 새로 입력한 원문');
});

test('finishing a send saves an inserted message once and never grabs the next draft', () => {
    const pending = createPendingInputOriginal(), chat = [];
    pending.stage(chat, original, translated);
    pending.input(chat, '');
    chat.push({ is_user: true, mes: 'Postprocessed English.' });
    pending.stage(chat, '다음 원문', 'Next English.');
    assert.equal(pending.finish(chat), 0);
    assert.equal(chat[0].extra[INPUT_ORIGINAL_KEY].source, original);
    assert.equal(pending.finish(chat), -1);
    chat.push({ is_user: true, mes: 'Next English.' });
    assert.equal(pending.attach(chat, 1), true);
    assert.equal(chat[1].extra[INPUT_ORIGINAL_KEY].source, '다음 원문');
});

test('a sent event without an inserted message safely discards its consumed input', () => {
    const pending = createPendingInputOriginal(), chat = [];
    pending.stage(chat, original, translated);
    pending.input(chat, '');
    assert.equal(pending.attach(chat, 0), false);
    chat.push({ is_user: true, mes: translated });
    assert.equal(pending.attach(chat, 0), false);
});
