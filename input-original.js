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
    return {
        reset() { pending = null; },
        stage(chat, source, translation) {
            if (pending?.chat === chat && pending.index === chat.length
                && sameInputTranslation(pending.translation, source)) source = pending.source;
            pending = { chat, index: chat.length, source, translation };
        },
        attach(chat, id) {
            const candidate = pending;
            pending = null;
            if (!candidate || candidate.chat !== chat || candidate.index !== id) return false;
            const message = chat?.[id];
            if (!sameInputTranslation(message?.mes, candidate.translation)) return false;
            return saveInputOriginal(message, candidate.source, message.mes);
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
    const displayText = `${message.mes}\n\n---\n\n${record.source}`;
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

