// Each extension stores its own global list in its settings namespace.
export function mergeNameLocks(globalRows, characterRows = []) {
    const result = [];
    const seen = new Set();
    for (const row of [...(Array.isArray(characterRows) ? characterRows : []), ...(Array.isArray(globalRows) ? globalRows : [])]) {
        const source = String(row?.source || '').trim();
        const target = String(row?.target || '').trim();
        if (!source || !target || source.length > 120 || target.length > 120 || /[\r\n]/.test(source + target)) continue;
        const key = source.toLocaleLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({ source, target });
    }
    return result;
}

export function upsertGlobalNameLock(rows, source, target) {
    source = String(source || '').trim();
    target = String(target || '').trim();
    if (!source || !target) throw new Error('원문 이름과 고정 표기를 모두 입력해 주세요.');
    if (source.length > 120 || target.length > 120 || /[\r\n]/.test(source + target)) {
        throw new Error('이름은 줄바꿈 없이 120자 이내로 입력해 주세요.');
    }
    return [...mergeNameLocks(rows).filter(row => row.source.toLocaleLowerCase() !== source.toLocaleLowerCase()), { source, target }];
}
