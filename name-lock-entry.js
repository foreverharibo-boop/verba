// A direct entry route remains usable when the browser cannot map a selection.
export function nameLockEntryMarkup(prefix, reference, escapeHtml, { scope = 'character' } = {}) {
    const global = scope === 'global';
    const idPrefix = global ? `${prefix}-global` : prefix;
    const disabled = global || reference ? '' : 'disabled';
    const name = reference?.character?.name || '';
    return `<section class="${prefix}-name-lock-entry">
        <b>${global ? '전역 이름 등록' : '캐릭터별 이름 등록'}</b>
        <div class="${prefix}-help">${global ? '이 확장의 모든 캐릭터·채팅에 적용합니다. 같은 원문 이름은 캐릭터별 등록이 우선해요.' : reference
            ? `${escapeHtml(name)} 카드에 저장합니다. 페르소나·NPC 이름도 등록할 수 있어요.`
            : '등록할 상대 캐릭터의 개별 채팅을 먼저 열어 주세요.'}</div>
        <label for="${idPrefix}-name-entry-source">원문 이름</label>
        <input id="${idPrefix}-name-entry-source" class="text_pole" maxlength="120" placeholder="예: Dana" ${disabled}>
        <label for="${idPrefix}-name-entry-target">번역할 이름</label>
        <input id="${idPrefix}-name-entry-target" class="text_pole" maxlength="120" placeholder="예: 다나" ${disabled}>
        <button type="button" id="${idPrefix}-name-entry-save" class="menu_button ${prefix}-wide" ${disabled}>이름 등록·저장</button>
        <div class="${prefix}-help">다음 번역부터 적용합니다. 이미 번역된 메시지는 재번역해 주세요. 같은 원문 이름은 입력한 표기로 갱신합니다.</div>
    </section>`;
}

export function bindNameLockEntry({ content, prefix, reference, currentReference, save, refresh, notify, reportError, scope = 'character' }) {
    const global = scope === 'global';
    const idPrefix = global ? `${prefix}-global` : prefix;
    const source = content.querySelector(`#${idPrefix}-name-entry-source`);
    const target = content.querySelector(`#${idPrefix}-name-entry-target`);
    const button = content.querySelector(`#${idPrefix}-name-entry-save`);
    if ((!global && !reference) || !source || !target || !button) return;
    let busy = false;
    const submit = async () => {
        if (busy) return;
        const active = global ? null : currentReference();
        if (!global && (!active || active.character !== reference.character || active.characterId !== reference.characterId)) {
            notify('채팅이 바뀌었어요. 이름 고정 관리를 다시 열어 주세요.', 'warning');
            refresh();
            return;
        }
        const original = source.value.trim();
        const translated = target.value.trim();
        if (!original || !translated) {
            notify('원문 이름과 번역할 이름을 모두 입력해 주세요.', 'warning');
            (!original ? source : target).focus();
            return;
        }
        busy = true;
        button.disabled = true;
        try {
            await save(original, translated, reference);
            refresh();
            notify(`${original} → ${translated} 저장했어요. 다음 번역부터 적용됩니다.`, 'success');
        } catch (error) {
            reportError('name-lock-add', error, `이름 등록 실패: ${error?.message || String(error)}`);
        } finally {
            busy = false;
            if (button.isConnected) button.disabled = false;
        }
    };
    button.addEventListener('click', submit);
    for (const input of [source, target]) input.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        void submit();
    });
}
