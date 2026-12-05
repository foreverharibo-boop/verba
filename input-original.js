// Shared metadata lets either member of the translation pair display saved inputs.
// mes remains the English prompt. display_text is the native display-only field.
export const INPUT_ORIGINAL_KEY = 'verba_input_original';

// Compare transport/formatting whitespace only. Never normalize the saved
// original or the prompt itself, or remove spaces between distinct words.
function sameInputTranslation(left, right) {
    if (typeof left !== 'string' || typeof right !== 'string'
        || !left.trim() || !right.trim()) return false;
    return left.replace(/\s+/gu, ' ').trim() === right.replace(/\s+/gu, ' ').trim();
}

export function saveInputOriginal(message, source, translation) {
    if (!message?.is_user || typeof source !== 'string' || !source.trim()
        || typeof translation !== 'string' || !translation.trim()
        || message.mes !== translation) return false;
    message.extra ??= {};
    const previous = message.extra[INPUT_ORIGINAL_KEY];
    // A translation of our last translation still belongs to the first input.
    // A genuinely edited/new source starts a new record instead.
    if (sameInputTranslation(previous?.translation, source) && typeof previous.source === 'string'
        && previous.source.trim()) source = previous.source;
    syncInputOriginalDisplay(message, false);
    message.extra[INPUT_ORIGINAL_KEY] = { source, translation };
    syncInputOriginalDisplay(message, true);
    return true;
}

export function createPendingInputOriginal() {
    let pending = null;
    let sending = null;
    return {
        reset() { pending = null; sending = null; },
        input(chat, value, { isTrusted = false, isInternal = false } = {}) {
            if (isInternal) return;
            // Editing the next draft must not erase an input already consumed
            // by Generate and waiting for its MESSAGE_SENT callback.
            if (isTrusted) { pending = null; return; }
            if (!pending || pending.chat !== chat) return;
            if (value === '' && pending.index === chat.length) {
                if (sending) return;
                sending = pending;
                pending = null;
            } else if (!sameInputTranslation(value, pending.translation)) {
                pending = null;
            }
        },
        stage(chat, source, translation) {
            if (pending?.chat === chat && pending.index === chat.length
                && sameInputTranslation(pending.translation, source)) source = pending.source;
            pending = { chat, index: chat.length, source, translation };
        },
        finish(chat) {
            // A generation can fail after consuming the draft, before it
            // inserts a message. Never carry that send into a later generation.
            const candidate = sending;
            sending = null;
            if (!candidate || candidate.chat !== chat) return -1;
            const message = chat?.[candidate.index];
            return saveInputOriginal(message, candidate.source, message?.mes) ? candidate.index : -1;
        },
        attach(chat, id) {
            const consumed = sending !== null;
            const candidate = consumed ? sending : pending;
            if (consumed) sending = null;
            else pending = null;
            if (!candidate || candidate.chat !== chat || candidate.index !== id) return false;
            const message = chat?.[id];
            // Native Generate consumed this exact draft before input regex,
            // macros and attachments transformed it. Bind to that same chat
            // and insertion index; do not guess from postprocessed wording.
            // Custom senders without that handoff still require a text match.
            if (!consumed && !sameInputTranslation(message?.mes, candidate.translation)) return false;
            return saveInputOriginal(message, candidate.source, message?.mes);
        },
    };
}

/** Whether the saved original currently owns the native display field. */
export function hasInputOriginalDisplay(message) {
    const record = message?.extra?.[INPUT_ORIGINAL_KEY];
    return Boolean(message?.is_user && record
        && typeof record.source === 'string' && record.source.trim()
        && sameInputTranslation(record.translation, message.mes)
        && typeof record.displayText === 'string'
        && message.extra.display_text === record.displayText);
}

/** Synchronize the native saved display field; never change prompt text. */
export function syncInputOriginalDisplay(message, enabled) {
    const extra = message?.extra;
    const record = extra?.[INPUT_ORIGINAL_KEY];
    if (!message?.is_user || !record || typeof record !== 'object') return false;
    const owned = typeof record.displayText === 'string' ? record.displayText : null;
    const valid = typeof record.source === 'string' && record.source.trim()
        && sameInputTranslation(record.translation, message.mes);
    let changed = false;
    if (!enabled || !valid) {
        // Restore the normal English view only while we still own this field.
        // A different extension's replacement must never be erased.
        if (owned !== null && extra.display_text === owned) {
            delete extra.display_text;
            changed = true;
        }
        if (Object.hasOwn(record, 'displayText')) {
            delete record.displayText;
            changed = true;
        }
        return changed;
    }
    const current = extra.display_text;
    if (current != null && current !== message.mes && current !== owned) {
        if (Object.hasOwn(record, 'displayText')) {
            delete record.displayText;
            return true;
        }
        return false;
    }
    // Markdown, rather than already rendered HTML, lets SillyTavern and other
    // readers apply their own normal formatting, regex and sanitization.
    const displayText = sameInputTranslation(message.mes, record.source)
        ? message.mes
        : `${message.mes}\n\n---\n\n${record.source}`;
    if (current !== displayText) {
        extra.display_text = displayText;
        changed = true;
    }
    if (owned !== displayText) {
        record.displayText = displayText;
        changed = true;
    }
    return changed;
}

