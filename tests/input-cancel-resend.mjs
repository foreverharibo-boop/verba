import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createPendingInputOriginal, saveInputOriginal, INPUT_ORIGINAL_KEY } from '../input-original.js';

const index = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const firstInput = '"꼬집이 바보" 라고 담은이 얘기했다.';
const secondInput = '"꼬집이는 바보야." 라고 담은이 얘기했다.';
// Intentionally identical English results: the original must belong to the
// completed send, even when the canceled request would translate identically.
const english = '"Kkojip is a fool," Dameun said.';

function fixture() {
    const chat = [], listeners = new Map(), timers = [];
    const textarea = {
        value: '', dataset: {}, matches: selector => selector === '#send_textarea',
        dispatchEvent(event) {
            for (const handler of listeners.get(event.type) ?? []) {
                handler({ isTrusted: false, target: textarea });
            }
        },
    };
    let cancel;
    const env = {
        settings: { autoInput: true, showInputOriginal: true }, EXTENSION_KEY: 'verba',
        inputBusy: false, bypassSendClick: false,
        pendingInputOriginal: createPendingInputOriginal(), pendingSentInputs: new Map(),
        saveInputOriginal, AbortController, Event, console,
        isTranslationExtensionActive: () => true, liveContext: () => ({ chat }),
        document: {
            querySelector: () => textarea,
            addEventListener(type, handler) {
                listeners.set(type, [...(listeners.get(type) ?? []), handler]);
            },
        },
        trackInputTranslation() {}, untrackInputTranslation() {},
        showProgress(_message, options) { cancel = options.onCancel; return {}; },
        refreshRetranslateButton() {}, clearProgress() {}, notify() {}, updateMessageBlock() {},
        reportError(_stage, error) { throw error; },
        isAbort: error => error.name === 'AbortError', errorText: error => error.message,
        normalizedMessageId: Number, hasKorean: text => /[가-힣]/u.test(text),
        setTimeout: handler => timers.push(handler), scheduleChatSave() {},
    };
    vm.createContext(env);
    const inputStart = index.indexOf('function setTextareaValue(');
    const inputEnd = index.indexOf('function textOffsetWithin(', inputStart);
    assert.ok(inputStart >= 0 && inputEnd > inputStart);
    vm.runInContext(index.slice(inputStart, inputEnd), env);
    const progressStart = index.indexOf('function showInputProgress(controller) {');
    const progressEnd = index.indexOf('function clearProgress(', progressStart);
    vm.runInContext(index.slice(progressStart, progressEnd), env);
    env.setupAutoInput();
    return {
        env, chat, textarea,
        cancel: () => { assert.equal(typeof cancel, 'function'); cancel(); },
        type(value) {
            textarea.value = value;
            for (const handler of listeners.get('input') ?? []) handler({ isTrusted: true, target: textarea });
        },
        flushTimers() { while (timers.length) timers.shift()(); },
    };
}

for (const route of ['button', 'generation']) {
    for (const completion of ['abort rejection', 'late success after abort']) {
        test(`${route}: cancel first input, edit, resend (${completion})`, async () => {
            const f = fixture();
            const requests = [];
            let settleFirst;
            f.env.translateInputText = (source, { signal }) => {
                requests.push(source);
                if (requests.length > 1) return Promise.resolve(english);
                return new Promise((resolve, reject) => {
                    settleFirst = () => resolve(english);
                    if (completion === 'abort rejection') {
                        signal.addEventListener('abort', () => {
                            const error = new Error('Canceled by the user');
                            error.name = 'AbortError';
                            reject(error);
                        }, { once: true });
                    }
                });
            };
            const push = () => f.chat.push({ is_user: true, mes: f.textarea.value });
            const run = () => route === 'button'
                ? f.env.translateInputAndSend(f.textarea, { click: push }, f.textarea.value)
                : f.env.translateInputBeforeGeneration('normal', {}, false);

            f.type(firstInput);
            const firstWork = run();
            assert.deepEqual(requests, [firstInput]);
            assert.equal(f.env.inputBusy, true);
            f.cancel(); // Execute the actual extension notice's onCancel callback.
            if (completion === 'late success after abort') settleFirst();
            await firstWork;
            f.flushTimers();
            assert.equal(f.chat.length, 0, 'canceled input is never sent');
            assert.equal(f.env.inputBusy, false, 'cancel releases the input operation');

            f.type(secondInput); // Execute the actual trusted-input reset handler.
            await run();
            if (route === 'generation') push();
            await f.env.translateSentInputMessage(0);

            assert.deepEqual(requests, [firstInput, secondInput]);
            assert.equal(f.chat.length, 1);
            const message = f.chat[0];
            assert.equal(message.mes, english);
            assert.equal(message.extra[INPUT_ORIGINAL_KEY].source, secondInput);
            assert.notEqual(message.extra[INPUT_ORIGINAL_KEY].source, firstInput);
            assert.equal(message.extra.display_text, `${english}\n\n---\n\n${secondInput}`);
            const loaded = JSON.parse(JSON.stringify(message));
            assert.equal(loaded.extra[INPUT_ORIGINAL_KEY].source, secondInput);
            assert.equal(loaded.extra.display_text, message.extra.display_text);
            assert.equal(loaded.mes, english, 'the model receives only the completed translation');
        });
    }
}
