import { createPendingInputOriginal, saveInputOriginal, syncInputOriginalDisplay, hasInputOriginalDisplay } from './input-original.js?v=6';
import { normalizedTranslationMaxTokens } from './output-tokens.js';
import { createSecondTranslationAttempt } from './second-translation-diagnostics.js';
import { exportDebugText } from './debug-export.js';
import { secondTranslationEnabled, requestSecondTranslation, firstTranslationDraftSnapshot, readFirstTranslationDraft, firstTranslationDraftText } from './second-translation.js?v=0.6.145';
import { sourceMapSummary, createSourceViewDiagnostics } from './source-map-diagnostics.js';
import { createCharacterTranslationReference } from './character-translation-reference.js';
import { createDisplayStateTrace } from './display-state-trace.js?v=0.6.151';
import { enforceMadKoreanOnly } from './mad-output.js';
import { bilingualSettingsDiagnostic, outputBinding } from './bilingual-diagnostics.js';
import { POST_REVIEW_CHECKS, normalizePostReview, postReviewSettingsMarkup, reviewOutputOnce } from './post-review.js';
import { reviewBilingualOutput } from './bilingual-review.js';
import { hasExplicitNonDialogueBilingualScope } from './output-format.js';
import { createOutputComparison, appendOutputComparison, createOutputComparisonStore } from './output-comparison.js';
import { escapeCodeTranslation } from './code-content.js';
import { deepseekKoreanEnabled, deepseekKoreanPrompt } from './deepseek-korean.js';
import { buildBilingualVerdictPrompt, bilingualPromptsNeedingVerdict, resolveBilingualIntent } from './bilingual-intent.js';
import { reconcileCompletedResult, compatibleCompletedSource, hasVerifiedSceneReport } from './server-result-compat.js?v=2';
import { createServerClient } from './server-client.js?v=0.6.151';
import { createAutomaticOutputLifecycle } from './automatic-output.js?v=0.6.151';
import { createSourceChangeTracer } from './source-change-tracer.js?v=0.6.66';
import { createBrowserExecutionDiagnostics } from './browser-execution-diagnostics.js?v=0.6.151';
import { reviewEnglishLeftovers } from './english-review.js';
import { nameLockEntryMarkup, bindNameLockEntry } from './name-lock-entry.js?v=global-names-1';
import { mergeNameLocks, upsertGlobalNameLock } from './global-name-locks.js';
import { createNoticeUI, createNoticePreview } from './notice-ui.js';
import { normalizedServerRetryLimit, serverRetryBackoffMs, googleRetryHintSeconds } from './retry-policy.js';
import { previousUserSource, appendPreviousUserContext } from './previous-user-context.js';
import { runTasteQualityAudit } from './taste-audit.js';
import { customTranslationDefaults } from './core.js';
import { extension_settings, getContext } from '../../../../scripts/extensions.js';
import { messageFormatting, showMoreMessages } from '../../../../script.js';
import { normalizeBaseTranslationCustom } from './base-editor.js';
import { sanitizeDebugValue, debugErrorChain, classifyDebugError, rememberRequestError, readErrorResponse, protectedRecoverySnapshot } from './diagnostics.js';
import { createOutputTiming, outputTimingText } from './timing.js';
import { translateGoogleFreeSegments, translateGoogleFreeText } from './google-free.js?v=0.6.145';
import { bindPromptExpandEditors } from './prompt-editor.js';
import { collectSegmentResponse, repairUnexpectedProseBreaks, repairSourceEllipses, selectionEllipsisReference } from './response-parser.js';
import { minimalOutputEnabled, POST_TRANSLATION_AI_REPAIR_ENABLED, translateMinimalOutput } from './minimal-output.js';
import { outputSplitCount, runOutputBatches, createSplitRequestQueue } from './output-splitting.js';
import { activateTranslationExtension, isTranslationExtensionActive, registerTranslationExtension } from './pair-coordinator.js';
import {
    assembleTranslation,
    buildBannedRepairPrompt,
    buildInputPrompt,
    buildMultiSelectionPrompt,
    buildNameHistoryFormsPrompt,
    buildNameMatchPrompt,
    buildOutputPrompt,
    buildProtectedTokenRepairPrompt,
    buildQualityAuditPrompt,
    buildRoleTermPlanPrompt,
    buildScopedOutputPrompt,
    buildSelectionPrompt,
    buildTermConsistencyRepairPrompt,
    buildUntranslatedRepairPrompt,
    detectCharacterGender,
    ensureBilingualDialogueFormat,
    extractResponseText,
    findBannedWords,
    findProtectedTokenIntegrityProblems,
    findRemainingProtectedTokens,
    normalizeLocallyRecoverableProtectedTokens,
    normalizeBilingualMappedTranslation,
    findTranslationPromptConflicts,
    findUntranslatedTaggedContentSegments,
    findUntranslatedSegments,
    hasForeignText,
    hasKorean,
    hashText,
    inferLocalTargetDialogueScopes,
    isPredominantlyKorean,
    normalizeStructuredMetadataTranslation,
    parseSegmentResponse,
    parseSelectionCandidateResponse,
    replaceOutsideProtected,
    restoreProtected,
    restoreTranslationSurface,
    recoverSourceMapGaps,
    resolveOutputSpeakerIdentity,
    segmentSource,
    selectionTouchesDialogue,
} from './core.js';

const EXTENSION_KEY = 'verba';
const EXTENSION_VERSION = '0.6.155';
// Browser and server must use the same isolated translation prompt pipeline.
const SERVER_ENGINE_VERSION = '0.6.149';
const DEVELOPER_ACCESS_CODE = '130918';
const DEVELOPER_ACCESS_FINGERPRINT = `verba-dev-${hashText(DEVELOPER_ACCESS_CODE)}`;
const noticeUI = createNoticeUI({ prefix: EXTENSION_KEY, title: '베르바' });
globalThis.verbaToastTest = createNoticePreview({ prefix: EXTENSION_KEY, title: '베르바' });
const TOUCH_SELECTION_CAPTURE_MS = 0;
const STATE_KEY = 'verba_current_translation';
const PEER_STATE_KEY = 'verba_deep_current_translation';
const SOURCE_VIEW_KEY = 'verba_source_view';
const CHARACTER_FIELD_KEY = 'verba';
const RELATION_TEMPERATURE_OPTIONS = [
    { value: 'cold', label: '차가움' },
    { value: 'distant', label: '거리감' },
    { value: 'default', label: '기본' },
    { value: 'close', label: '가까움' },
    { value: 'intimate', label: '친밀함' },
];
const DEVELOPER_SPEECH_DISTANCE_OPTIONS = [
    { value: 'source', label: '원문 우선' },
    { value: 'formal', label: '격식적' },
    { value: 'polite', label: '공손한 편' },
    { value: 'casual', label: '편안한 편' },
    { value: 'veryCasual', label: '매우 편안함' },
];

const DEVELOPER_USER_ADDRESS_STRENGTH_OPTIONS = [
    { value: 'natural', label: '자연스럽게' },
    { value: 'prefer', label: '우선 적용' },
    { value: 'strict', label: '강하게 고정' },
];

const DEVELOPER_AUDIENCE_REGISTER_OPTIONS = [
    { value: 'unset', label: '미설정' },
    { value: 'banmal', label: '반말' },
    { value: 'jondaetmal', label: '존댓말' },
];

const DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS = [
    { value: 'source', label: '원문·문맥' },
    { value: 'banmal', label: '반말' },
    { value: 'jondaetmal', label: '존댓말' },
];

const DEVELOPER_USER_ADDRESS_FREQUENCY_OPTIONS = [
    { value: 'minimal', label: '최소' },
    { value: 'natural', label: '자연스럽게' },
    { value: 'often', label: '자주' },
];

const DEVELOPER_HONGJIN_TRANSCREATION_OPTIONS = [
    { value: 'light', label: '약하게' },
    { value: 'strong', label: '강하게' },
    { value: 'maximum', label: '초월번역' },
];

const DEVELOPER_HONGJIN_PROFANITY_OPTIONS = [
    { value: 'low', label: '적게' },
    { value: 'natural', label: '자연스럽게' },
    { value: 'high', label: '많이' },
];

const DEVELOPER_HONGJIN_TEASING_OPTIONS = [
    { value: 'light', label: '약하게' },
    { value: 'natural', label: '자연스럽게' },
    { value: 'active', label: '적극적으로' },
];

const DEVELOPER_HONGJIN_VULGARITY_OPTIONS = [
    { value: 'restrained', label: '절제' },
    { value: 'natural', label: '자연스럽게' },
    { value: 'open', label: '개방적으로' },
];

const DEVELOPER_HONGJIN_PLAYFULNESS_OPTIONS = [
    { value: 'low', label: '낮게' },
    { value: 'natural', label: '자연스럽게' },
    { value: 'high', label: '높게' },
];

const DEVELOPER_HONGJIN_AGE_OPTIONS = [
    { value: 'unspecified', label: '미지정' },
    { value: 'teen', label: '10대' },
    { value: 'early20s', label: '20대 초반' },
    { value: 'late20s', label: '20대 후반' },
    { value: 'thirties', label: '30대' },
    { value: 'fortiesPlus', label: '40대 이상' },
];

const DEVELOPER_HONGJIN_OPPA_FREQUENCY_OPTIONS = [
    { value: 'off', label: '사용 안 함' },
    { value: 'rare', label: '가끔' },
    { value: 'natural', label: '자연스럽게' },
    { value: 'often', label: '자주' },
];

const LOCALIZATION_LEVEL_OPTIONS = [
    { value: 'preserve', label: '원문 유지' },
    { value: 'light', label: '약한 현지화' },
    { value: 'balanced', label: '균형' },
    { value: 'naturalized', label: '자연스러운 한국어' },
    { value: 'native', label: '네이티브 한국어' },
];
const BEGINNER_PERSONALITY_OPTIONS = [
    { value: 'playful', label: '장난기 많음' },
    { value: 'sly', label: '능글맞음' },
    { value: 'cynical', label: '냉소적' },
    { value: 'arrogant', label: '오만함' },
    { value: 'warm', label: '다정함' },
    { value: 'detached', label: '무심함' },
    { value: 'shy', label: '소심함' },
    { value: 'calm', label: '차분함' },
    { value: 'lively', label: '활발함' },
    { value: 'blunt', label: '직설적' },
    { value: 'reserved', label: '과묵함' },
    { value: 'sensitive', label: '예민함' },
];

const BEGINNER_SPEECH_STYLE_OPTIONS = [
    { value: 'short', label: '짧고 툭툭' },
    { value: 'smooth', label: '길고 유려하게' },
    { value: 'dry', label: '건조하게' },
    { value: 'sly', label: '능글맞은 말투' },
    { value: 'tsundere', label: '츤데레식 말투' },
    { value: 'soft', label: '부드럽고 다정하게' },
    { value: 'sarcastic', label: '비꼬듯' },
    { value: 'teasing', label: '장난스럽게' },
    { value: 'rough', label: '직설적이고 거칠게' },
    { value: 'polite', label: '공손하고 단정하게' },
    { value: 'casual', label: '편한 구어체로' },
    { value: 'expressive', label: '반응을 생동감 있게' },
];

const BEGINNER_CONVERSATION_ATTITUDE_OPTIONS = [
    { value: 'friendly', label: '친근하게' },
    { value: 'distant', label: '거리감 있게' },
    { value: 'polite', label: '예의 있게' },
    { value: 'rude', label: '무례하게' },
    { value: 'playful', label: '장난 많이 치는 편' },
    { value: 'probing', label: '상대를 떠보듯' },
    { value: 'leading', label: '대화를 주도하는 편' },
    { value: 'receptive', label: '상대 반응을 받아주는 편' },
    { value: 'provocative', label: '도발적으로' },
    { value: 'cautious', label: '조심스럽게' },
];

const BEGINNER_AGE_OPTIONS = [
    { value: 'unspecified', label: '미지정' },
    { value: 'teen', label: '10대' },
    { value: 'early20s', label: '20대 초반' },
    { value: 'late20s', label: '20대 후반' },
    { value: 'thirties', label: '30대' },
    { value: 'fortiesPlus', label: '40대 이상' },
];

const TRANSLATION_RULE_DEFINITIONS = [
    { key: 'oneTime', label: '이번 번역 요구사항' },
    { key: 'characterDialogue', label: '캐릭터 대사 전용 프롬프트' },
    { key: 'otherDialogue', label: 'NPC·USER 대사 전용 프롬프트' },
    { key: 'allDialogue', label: '모든 대사 공통 프롬프트' },
    { key: 'global', label: '전체 번역 전역 프롬프트' },
    { key: 'fineTuning', label: '관계 온도·현지화' },
];
const DEFAULT_TRANSLATION_RULE_ORDER = TRANSLATION_RULE_DEFINITIONS.map(item => item.key);
const PROMPT_PRESET_SCOPE_PROMPTS = 'prompts';
const PROMPT_PRESET_SCOPE_TRANSLATION = 'prompts_translation';
const PROFILE_STATS_STORAGE_KEY = 'verba.profileStats.v1';
const CUSTOM_TRANSLATOR_PROMPT_DEFINITIONS = [
    { key: 'output', label: '채팅 번역', description: 'AI가 보낸 메시지를 한국어로 번역하거나 전체 재번역할 때 사용해요.' },
    { key: 'input', label: '내가 보내는 글', description: '내 한국어 입력을 영어로 바꿔 전송할 때 사용해요.' },
    { key: 'selection', label: '선택한 부분 다시 번역', description: '드래그한 부분만 다시 번역하거나 여러 후보를 만들 때 사용해요.' },
    { key: 'deepseek', label: '딥식 플래시 전용', description: '딥식 플래시 전용 기능을 켰을 때 한국어 출력·재번역에 사용하는 지침이에요.' },
    { key: 'mad', label: '미친 한출의 맛', description: '미친 한출의 맛을 켰을 때 사용하는 번역 지침이에요.' },
    { key: 'hongjin', label: '김홍진의 맛', description: '김홍진의 맛을 켰을 때 캐릭터 대사에 사용하는 말투 지침이에요.' },
    { key: 'name', label: '이름 찾기·연결', description: '원문의 이름과 저장할 한국어 이름이 같은 인물인지 확인할 때 사용해요.' },
    { key: 'consistency', label: '호칭·용어 통일', description: '같은 인물의 호칭이나 반복 용어를 한 번 더 맞출 때 사용해요.' },
    { key: 'repair', label: '누락·형식 오류 복구', description: '미번역 문장이나 금지어, 깨진 출력 형식을 고칠 때 사용해요.' },
    { key: 'quality', label: '번역 품질 확인', description: '뜻·화자·말투·번역투를 검사하거나 교정할 때 사용해요.' },
    { key: 'flavor', label: '미친 한출·캐릭터 말투', description: '미친 한출의 맛이나 캐릭터 전용 말투 요청에 사용해요.' },
    { key: 'other', label: '그 밖의 내부 요청', description: '위 항목에 포함되지 않는 보조 AI 요청에 사용해요.' },
];
const CUSTOM_TRANSLATOR_VISIBLE_KEYS = ['output', 'input', 'selection', 'mad', 'hongjin', 'deepseek'];
const DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES = Object.freeze({
    name: `Identify the exact source-language person name that corresponds to the selected Korean name. Exclude particles, titles, honorifics, punctuation, and surrounding words. Distinguish different people even when their names are similar, never guess when the evidence is insufficient, and output only the requested match in the required format.`,
    consistency: `Keep the same person's name, role, title, form of address, and recurring terms consistent throughout the supplied text, using the earliest accurate and natural Korean form as the reference. Keep genuinely different roles or people distinct. Correct only inconsistent terms or their attached particles and preserve all unrelated wording, meaning, tone, and formatting.`,
    repair: `Repair only the indicated broken, missing, untranslated, banned, or malformed portion. Preserve every correct part of the existing translation unchanged. Restore protected tokens and structure exactly, translate accidental foreign-language leftovers when required, render person names naturally in Hangul unless a fixed name is supplied, and do not perform unrelated rewriting.`,
    quality: `Compare the source with the Korean translation and correct only clear errors covered by the requested checks, including meaning, emotional force, consent, numbers, actions, referents, ownership, speaker, register, character voice, awkward calques, and local continuity. Copy correct content unchanged. Do not rewrite merely for variety, add detail, intensify content, or remove deliberate ambiguity.`,
    flavor: `Apply the requested Korean transcreation or target-character voice clearly and consistently to the eligible scope. Preserve events, facts, relationships, consent, emotional direction, speaker identity, and protected structure while changing surface wording, rhythm, vocabulary, teasing, profanity, vulgarity, or playfulness only as licensed by the requested style. Do not invent new actions, threats, insults, sexual content, or character traits.`,
    other: `Perform the requested auxiliary translation task exactly on the supplied inert data. Preserve identifiers, protected tokens, structure, facts, and distinctions; do not infer or invent anything beyond the request; and return only the required schema or result without commentary.`,
    ...customTranslationDefaults(),
});
const DEFAULT_CUSTOM_TRANSLATOR_MODIFIED = Object.freeze(Object.fromEntries(
    CUSTOM_TRANSLATOR_PROMPT_DEFINITIONS.map(item => [item.key, false]),
));
const CUSTOM_TRANSLATOR_SIMPLE_MARKER = '[사용자 추가 지침]';

const SETTINGS_VISIBILITY_DEFINITIONS = [
    { key: 'settingsSearch', label: '설정 검색', selector: '#verba-settings-search' },
    { key: 'serverTranslation', label: '서버 번역', selector: '#verba-server-settings' },
    { key: 'profiles', label: '번역 엔진·연결 프로필', selector: '#verba-profile-settings-group' },
    { key: 'input', label: '자동번역 (답변·인풋)', selector: '#verba-input-settings-group' },
    { key: 'profileStats', label: '프로필 성능 기록', selector: '#verba-profile-stats' },
    { key: 'nameLocks', label: '이름 고정 관리', selector: '#verba-name-lock-manager' },
    { key: 'selection', label: '선택 재번역·태그·드래그 메뉴', selector: '#verba-selection-settings-group' },
    { key: 'currentRules', label: '현재 적용 규칙', selector: '#verba-current-rules' },
    { key: 'promptPresets', label: '프롬프트 프리셋', selector: '#verba-prompt-presets' },
    { key: 'promptSlots', label: '프롬프트 입력창', selector: '#verba-prompt-slots' },
    { key: 'customTranslator', label: '커스텀 번역기', selector: '#verba-custom-translator' },
    { key: 'bannedWords', label: '번역 금지어', selector: '#verba-banned-words-group' },
    { key: 'rulePriority', label: '번역 규칙 우선순위', selector: '#verba-rule-priority-settings' },
    { key: 'promptConflicts', label: '프롬프트 충돌 확인', selector: '#verba-prompt-conflict-settings' },
    { key: 'splitting', label: '분할 번역', selector: '#verba-developer-output-split-lab' },
    { key: 'tuning', label: '번역 미세 조정', selector: '#verba-translation-tuning' },
    { key: 'dialogueEndings', label: '대사 말끝 취향', selector: '#verba-dialogue-ending-settings' },
    { key: 'expression', label: '표현 디테일', selector: '#verba-expression-detail' },
    { key: 'relationship', label: '말투·호칭 설정', selector: '#verba-developer-relationship-lab' },
    { key: 'deepseek', label: '딥식 플래시 전용', selector: '#verba-deepseek-settings' },
    { key: 'translationReference', label: '번역 참고 설정', selector: '#verba-translation-reference' },
    { key: 'koreanFlavor', label: '한캐의 맛', selector: '#verba-korean-flavor' },
    { key: 'englishFlavor', label: '영캐의 맛', selector: '#verba-english-flavor' },
    { key: 'madKorean', label: '미친 한출의 맛', selector: '#verba-developer-mad-korean-lab' },
    { key: 'hongjin', label: '김홍진의 맛', selector: '#verba-developer-hongjin-lab' },
    { key: 'beginner', label: '신입 챗시 전용', selector: '#verba-beginner-character-guide' },
    { key: 'postReview', label: 'AI 후검수 설정', selector: '#verba-post-review-settings' },
    { key: 'debug', label: '디버그', selector: '#verba-debug-settings' },
    { key: 'developer', label: '개발자 모드', selector: '#verba-developer-settings' },
];
const DEFAULT_SETTINGS_VISIBILITY = Object.freeze(Object.fromEntries(
    SETTINGS_VISIBILITY_DEFINITIONS.map(({ key }) => [key, true]),
));

function normalizedSettingsVisibility(value = {}) {
    const raw = value && typeof value === 'object' ? value : {};
    return Object.fromEntries(
        SETTINGS_VISIBILITY_DEFINITIONS.map(({ key }) => [key, raw[key] !== false]),
    );
}

function normalizedChuseokGalbwaeScope(value, legacyEnabled = false) {
    return ['all', 'dialogueInner'].includes(value)
        ? value
        : legacyEnabled === true
            ? 'dialogueInner'
            : 'off';
}

function normalizeCustomTranslatorInstruction(value) {
    const raw = String(value ?? '').replace(/\r\n/g, '\n').trim();
    if (!raw || raw === '{기본_프롬프트}') return '';
    const markerAt = raw.indexOf(CUSTOM_TRANSLATOR_SIMPLE_MARKER);
    if (markerAt >= 0) return raw.slice(markerAt + CUSTOM_TRANSLATOR_SIMPLE_MARKER.length).trim();
    return raw
        .replace(/\{(?:기본_프롬프트|요청_종류|대상_JSON)\}/gu, '')
        .replace(/^\s*\[사용자 추가 지침\]\s*/gmu, '')
        .trim();
}

function normalizeCustomTranslatorSettings(rawTemplates = {}, rawModified = {}) {
    const templates = rawTemplates && typeof rawTemplates === 'object' ? rawTemplates : {};
    const modified = rawModified && typeof rawModified === 'object' ? rawModified : {};
    const normalizedTemplates = {};
    const normalizedModified = {};
    for (const { key } of CUSTOM_TRANSLATOR_PROMPT_DEFINITIONS) {
        const savedInstruction = typeof templates[key] === 'string'
            ? (modified[key] === true ? templates[key] : normalizeCustomTranslatorInstruction(templates[key]))
            : '';
        // v0.6.5 and older did not save an explicit state.  A non-empty legacy
        // field was written by the user; an empty field meant the built-in prompt.
        const isModified = typeof modified[key] === 'boolean'
            ? modified[key]
            : Boolean(savedInstruction);
        normalizedModified[key] = isModified;
        // Unedited fields always pick up the newest bundled text on update.
        // Edited fields retain the user's exact replacement across versions.
        normalizedTemplates[key] = isModified
            ? savedInstruction
            : DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES[key];
    }
    // One-time migration of the old combined taste. Explicit new fields,
    // including fields reset to default, always win on subsequent reloads.
    for (const key of ['mad', 'hongjin']) {
        if (!Object.prototype.hasOwnProperty.call(templates, key)
            && typeof modified[key] !== 'boolean' && normalizedModified.flavor) {
            normalizedTemplates[key] = normalizedTemplates.flavor;
            normalizedModified[key] = true;
        }
    }
    return { templates: normalizedTemplates, modified: normalizedModified };
}
const DEFAULT_SETTINGS = {
    serverTranslation: false,
    translationEngine: 'ai',
    profileId: '',
    fallbackProfileId: '',
    thirdProfileId: '',
    activeProfileSlot: 'A',
    autoProfileFallback: true,
    profileRaceEnabled: false,
    profileRaceStaggerSeconds: 35,
    debugMode: false,
    developerMode: false,
    developerAccessFingerprint: '',
    developerOutputSplitCount: 1,
    developerMinimalPromptEnabled: false,
    developerDeepseekKoreanEnabled: false,
    developerSecondTranslationEnabled: false,
    developerMinimalPrompt: '자연스럽게 한국어로 번역하라.',
    developerCompressedPromptEnabled: false,
    developerExtremeCompressedPromptEnabled: false,
    aiPostReview: normalizePostReview(),
    qualityAuditEnabled: false,
    qualityAuditMeaning: true,
    qualityAuditReferent: true,
    qualityAuditVoice: true,
    qualityAuditTranslationese: true,
    qualityAuditContinuity: true,
    developerRelationshipExperimentEnabled: false,
    developerSpeechDistance: 'source',
    developerTargetToUserAddress: '',
    developerTargetToUserAddressStrength: 'natural',
    developerTargetToUserAddressFrequency: 'natural',
    developerTargetToUserRegister: 'unset',
    developerTargetToOtherRegister: 'unset',
    developerUserToTargetRegister: 'unset',
    developerUserToOtherRegister: 'unset',
    developerHongjinFlavorEnabled: false,
    developerMadKoreanOutputEnabled: false,
    developerMadKoreanTargetToUserRegister: 'source',
    developerMadKoreanUserToTargetRegister: 'source',
    developerHongjinTranscreation: 'strong',
    developerHongjinProfanity: 'natural',
    developerHongjinTeasing: 'natural',
    developerHongjinVulgarity: 'natural',
    developerHongjinPlayfulness: 'natural',
    developerHongjinAgeBand: 'unspecified',
    developerHongjinOppaFrequency: 'off',
    expressionEmphasisTaste: 'default',
    expressionDisfluencyTaste: 'default',
    expressionIdiomMetaphorTaste: 'default',
    koreanFlavorEnabled: false,
    koreanFlavorDialogueRhythm: 'balanced',
    koreanFlavorPronounOmission: 'natural',
    koreanFlavorProfanityTone: 'default',
    koreanFlavorInterjectionTone: 'natural',
    koreanFlavorMemeDensity: 'default',
    koreanFlavorReduceReferentRepetition: true,
    englishFlavorEnabled: false,
    englishFlavorDialogueRhythm: 'balanced',
    englishFlavorSlangDensity: 'natural',
    englishFlavorProfanityTone: 'default',
    englishFlavorInterjectionTone: 'natural',
    englishFlavorMemeDensity: 'default',
    englishFlavorReduceReferentRepetition: true,
    englishFlavorConversationNaturalization: 'natural',
    chuseokGalbwaeScope: 'off',
    beginnerCharacterGuideEnabled: false,
    beginnerPersonalityTraits: [],
    beginnerPersonalityCustom: '',
    beginnerSpeechStyles: [],
    beginnerSpeechCustom: '',
    beginnerConversationAttitudes: [],
    beginnerAgeBand: 'unspecified',
    autoInput: false,
    showInputOriginal: false,
    autoOutput: true,
    translateTaggedContent: true,
    settingsVisibility: DEFAULT_SETTINGS_VISIBILITY,
    selectionCandidates: false,
    selectionQuickCount: 2,
    messageLongPressCopyEnabled: true,
    showSelectionName: true,
    showSelectionSource: true,
    showSelectionLock: true,
    showSelectionBundle: true,
    globalNameLocks: [],
    globalPrompt: '',
    globalPromptEnabled: true,
    allDialoguePrompt: '',
    allDialoguePromptEnabled: true,
    dialoguePrompt: '',
    dialoguePromptEnabled: true,
    otherDialoguePrompt: '',
    otherDialoguePromptEnabled: true,
    promptSlotsCollapsed: false,
    promptPresets: [],
    selectedPromptPresetId: '',
    promptPresetBackups: [],
    dialogueEndingPreferred: '',
    dialogueEndingAvoid: '',
    dialogueEndingStrength: 'normal',
    dialogueEndingRepetitionReduction: true,
    previousOutputCompletionAction: 'jump',
    retranslationInstructionHistory: [],
    bannedWords: '',
    maxTokens: 15000,
    serverRetryLimit: 5,
    customTranslatorEnabled: false,
    customTranslatorTemplates: DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES,
    customTranslatorModified: DEFAULT_CUSTOM_TRANSLATOR_MODIFIED,
    relationTemperatureEnabled: true,
    relationTemperature: 'default',
    narrationLocalizationLevel: 'balanced',
    dialogueLocalizationLevel: 'balanced',
    translationRuleOrder: DEFAULT_TRANSLATION_RULE_ORDER,
};

const baseContext = getContext();
const previousSettings = extension_settings[EXTENSION_KEY] && typeof extension_settings[EXTENSION_KEY] === 'object'
    ? extension_settings[EXTENSION_KEY]
    : {};
const previousLocalizationLevel = LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === previousSettings.localizationLevel)
    ? previousSettings.localizationLevel
    : 'balanced';
extension_settings[EXTENSION_KEY] = Object.assign(
    {},
    DEFAULT_SETTINGS,
    extension_settings[EXTENSION_KEY] || {},
);
const settings = extension_settings[EXTENSION_KEY];
settings.globalNameLocks = mergeNameLocks(settings.globalNameLocks);
settings.autoOutput = settings.autoOutput !== false;
settings.aiPostReview = normalizePostReview(settings.aiPostReview);
// Retired local register-shift monitor: discard its obsolete saved flag.
delete settings.developerRegisterShiftMonitor;

// Performance stats are local telemetry, not configuration.
// Read the old persisted value only as a migration fallback.
// Never delete or rewrite that legacy key during startup or translation.
const legacyProfileStats = settings.profileStats;
let profileStatsState = loadLocalProfileStats(legacyProfileStats);

settings.autoProfileFallback = settings.autoProfileFallback !== false;
settings.translationEngine = settings.translationEngine === 'google-free' ? 'google-free' : 'ai';
settings.maxTokens = normalizedTranslationMaxTokens(settings.maxTokens);
delete settings.timeoutSeconds;
delete settings.profileRaceTimeoutMinutes;
settings.profileRaceEnabled = settings.profileRaceEnabled === true;
settings.profileRaceStaggerSeconds = Math.min(180, Math.max(5, Math.round(Number(settings.profileRaceStaggerSeconds) || 35)));
settings.serverRetryLimit = normalizedServerRetryLimit(settings.serverRetryLimit);
settings.translateTaggedContent = settings.translateTaggedContent !== false;
settings.settingsVisibility = normalizedSettingsVisibility(settings.settingsVisibility);
settings.customTranslatorEnabled = settings.customTranslatorEnabled === true;
const normalizedCustomTranslator = normalizeCustomTranslatorSettings(
    previousSettings.customTranslatorTemplates,
    previousSettings.customTranslatorModified,
);
settings.customTranslatorTemplates = normalizedCustomTranslator.templates;
settings.customTranslatorModified = normalizedCustomTranslator.modified;
// Developer access now exposes only Galbwae; retired experiments stay disabled.
settings.developerMode = settings.developerMode === true;
settings.developerAccessFingerprint = String(settings.developerAccessFingerprint || '');
if (settings.developerAccessFingerprint !== DEVELOPER_ACCESS_FINGERPRINT) settings.developerMode = false;
settings.baseTranslationCustom = normalizeBaseTranslationCustom({ ...settings.baseTranslationCustom, enabled: false });
settings.developerCompressedPromptEnabled = false;
settings.developerOutputSplitCount = [2, 3].includes(Number(settings.developerOutputSplitCount)) ? Number(settings.developerOutputSplitCount) : 1;
settings.developerMinimalPromptEnabled = false;
settings.developerDeepseekKoreanEnabled = settings.developerDeepseekKoreanEnabled === true;
settings.developerSecondTranslationEnabled = settings.developerSecondTranslationEnabled === true;
settings.developerMinimalPrompt = typeof settings.developerMinimalPrompt === 'string' ? settings.developerMinimalPrompt : DEFAULT_SETTINGS.developerMinimalPrompt;
settings.developerExtremeCompressedPromptEnabled = false;
if (settings.developerExtremeCompressedPromptEnabled) settings.developerCompressedPromptEnabled = false;
settings.qualityAuditEnabled = false;
settings.qualityAuditMeaning = settings.qualityAuditMeaning !== false;
settings.qualityAuditReferent = settings.qualityAuditReferent !== false;
settings.qualityAuditVoice = settings.qualityAuditVoice !== false;
settings.qualityAuditTranslationese = settings.qualityAuditTranslationese !== false;
settings.qualityAuditContinuity = settings.qualityAuditContinuity !== false;
settings.developerRelationshipExperimentEnabled = settings.developerRelationshipExperimentEnabled === true;
settings.developerSpeechDistance = DEVELOPER_SPEECH_DISTANCE_OPTIONS.some(option => option.value === settings.developerSpeechDistance)
    ? settings.developerSpeechDistance
    : 'source';
settings.developerTargetToUserAddress = String(settings.developerTargetToUserAddress || '').trim().slice(0, 40);
settings.developerTargetToUserAddressStrength = DEVELOPER_USER_ADDRESS_STRENGTH_OPTIONS.some(option => option.value === settings.developerTargetToUserAddressStrength)
    ? settings.developerTargetToUserAddressStrength
    : 'natural';
settings.developerTargetToUserAddressFrequency = DEVELOPER_USER_ADDRESS_FREQUENCY_OPTIONS.some(option => option.value === settings.developerTargetToUserAddressFrequency)
    ? settings.developerTargetToUserAddressFrequency
    : 'natural';
settings.developerTargetToUserRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === settings.developerTargetToUserRegister)
    ? settings.developerTargetToUserRegister
    : 'unset';
settings.developerTargetToOtherRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === settings.developerTargetToOtherRegister)
    ? settings.developerTargetToOtherRegister
    : 'unset';
settings.developerUserToTargetRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === settings.developerUserToTargetRegister)
    ? settings.developerUserToTargetRegister
    : 'unset';
settings.developerUserToOtherRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === settings.developerUserToOtherRegister)
    ? settings.developerUserToOtherRegister
    : 'unset';
settings.developerHongjinFlavorEnabled = settings.developerHongjinFlavorEnabled === true;
settings.developerMadKoreanOutputEnabled = settings.developerMadKoreanOutputEnabled === true;
settings.developerMadKoreanTargetToUserRegister = DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.some(option => option.value === settings.developerMadKoreanTargetToUserRegister)
    ? settings.developerMadKoreanTargetToUserRegister
    : 'source';
settings.developerMadKoreanUserToTargetRegister = DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.some(option => option.value === settings.developerMadKoreanUserToTargetRegister)
    ? settings.developerMadKoreanUserToTargetRegister
    : 'source';

function madKoreanExclusiveMode() {
    return settings.developerMadKoreanOutputEnabled === true;
}

settings.developerHongjinTranscreation = DEVELOPER_HONGJIN_TRANSCREATION_OPTIONS.some(option => option.value === settings.developerHongjinTranscreation)
    ? settings.developerHongjinTranscreation
    : 'strong';
settings.developerHongjinProfanity = DEVELOPER_HONGJIN_PROFANITY_OPTIONS.some(option => option.value === settings.developerHongjinProfanity)
    ? settings.developerHongjinProfanity
    : 'natural';
settings.developerHongjinTeasing = DEVELOPER_HONGJIN_TEASING_OPTIONS.some(option => option.value === settings.developerHongjinTeasing)
    ? settings.developerHongjinTeasing
    : 'natural';
settings.developerHongjinVulgarity = DEVELOPER_HONGJIN_VULGARITY_OPTIONS.some(option => option.value === settings.developerHongjinVulgarity)
    ? settings.developerHongjinVulgarity
    : 'natural';
settings.developerHongjinPlayfulness = DEVELOPER_HONGJIN_PLAYFULNESS_OPTIONS.some(option => option.value === settings.developerHongjinPlayfulness)
    ? settings.developerHongjinPlayfulness
    : 'natural';
settings.developerHongjinAgeBand = DEVELOPER_HONGJIN_AGE_OPTIONS.some(option => option.value === settings.developerHongjinAgeBand)
    ? settings.developerHongjinAgeBand
    : 'unspecified';
settings.developerHongjinOppaFrequency = DEVELOPER_HONGJIN_OPPA_FREQUENCY_OPTIONS.some(option => option.value === settings.developerHongjinOppaFrequency)
    ? settings.developerHongjinOppaFrequency
    : 'off';
settings.expressionEmphasisTaste = ['default', 'source', 'natural', 'active'].includes(settings.expressionEmphasisTaste)
    ? settings.expressionEmphasisTaste
    : 'default';
settings.expressionDisfluencyTaste = ['default', 'clean', 'natural', 'active'].includes(settings.expressionDisfluencyTaste)
    ? settings.expressionDisfluencyTaste
    : 'default';
settings.expressionIdiomMetaphorTaste = ['default', 'meaning', 'balanced', 'koreanized', 'sourceCulture'].includes(settings.expressionIdiomMetaphorTaste)
    ? settings.expressionIdiomMetaphorTaste
    : 'default';
settings.promptPresets = Array.isArray(settings.promptPresets)
    ? settings.promptPresets
        .map((preset, index) => ({
            id: String(preset?.id || `preset_${index}_${Date.now()}`).slice(0, 120),
            name: String(preset?.name || '').trim().slice(0, 60),
            globalPrompt: String(preset?.globalPrompt || ''),
            globalPromptEnabled: preset?.globalPromptEnabled !== false,
            allDialoguePrompt: String(preset?.allDialoguePrompt || ''),
            allDialoguePromptEnabled: preset?.allDialoguePromptEnabled !== false,
            dialoguePrompt: String(preset?.dialoguePrompt || ''),
            dialoguePromptEnabled: preset?.dialoguePromptEnabled !== false,
            otherDialoguePrompt: String(preset?.otherDialoguePrompt || ''),
            otherDialoguePromptEnabled: preset?.otherDialoguePromptEnabled !== false,
            saveScope: normalizedPromptPresetSaveScope(preset?.saveScope, preset?.translationSettings),
            translationSettings: normalizedPromptPresetSaveScope(preset?.saveScope, preset?.translationSettings) === PROMPT_PRESET_SCOPE_TRANSLATION
                ? normalizedPromptPresetTranslationSettings(preset.translationSettings)
                : null,
            favorite: preset?.favorite === true,
            updatedAt: String(preset?.updatedAt || ''),
        }))
        .filter(preset => preset.name)
        .slice(0, 100)
    : [];
settings.selectedPromptPresetId = typeof settings.selectedPromptPresetId === 'string'
    && settings.promptPresets.some(preset => preset.id === settings.selectedPromptPresetId)
    ? settings.selectedPromptPresetId
    : '';
settings.promptPresetBackups = normalizedPromptPresetBackups(settings.promptPresetBackups);
settings.koreanFlavorEnabled = settings.koreanFlavorEnabled === true;
settings.koreanFlavorDialogueRhythm = ['default', 'short', 'balanced', 'smooth'].includes(settings.koreanFlavorDialogueRhythm)
    ? settings.koreanFlavorDialogueRhythm
    : 'balanced';
settings.koreanFlavorPronounOmission = ['default', 'preserve', 'natural', 'active'].includes(settings.koreanFlavorPronounOmission)
    ? settings.koreanFlavorPronounOmission
    : 'natural';
settings.koreanFlavorProfanityTone = ['default', 'dry', 'blunt', 'lowSlang', 'restrained'].includes(settings.koreanFlavorProfanityTone)
    ? settings.koreanFlavorProfanityTone
    : 'default';
settings.koreanFlavorInterjectionTone = ['default', 'natural', 'restrained', 'lively'].includes(settings.koreanFlavorInterjectionTone)
    ? settings.koreanFlavorInterjectionTone
    : 'natural';
settings.koreanFlavorMemeDensity = ['default', 'light', 'natural', 'active'].includes(settings.koreanFlavorMemeDensity)
    ? settings.koreanFlavorMemeDensity
    : 'default';
settings.koreanFlavorReduceReferentRepetition = settings.koreanFlavorReduceReferentRepetition !== false;
settings.englishFlavorEnabled = settings.englishFlavorEnabled === true;
settings.chuseokGalbwaeScope = normalizedChuseokGalbwaeScope(
    settings.chuseokGalbwaeScope,
    settings.chuseokGalbwaeEnabled,
);
delete settings.chuseokGalbwaeEnabled;
settings.englishFlavorDialogueRhythm = ['default', 'short', 'balanced', 'smooth'].includes(settings.englishFlavorDialogueRhythm)
    ? settings.englishFlavorDialogueRhythm
    : 'balanced';
settings.englishFlavorSlangDensity = ['default', 'low', 'natural', 'active'].includes(settings.englishFlavorSlangDensity)
    ? settings.englishFlavorSlangDensity
    : 'natural';
settings.englishFlavorProfanityTone = ['default', 'dry', 'blunt', 'everyday', 'lowSlang', 'restrained'].includes(settings.englishFlavorProfanityTone)
    ? settings.englishFlavorProfanityTone
    : 'default';
settings.englishFlavorInterjectionTone = ['default', 'natural', 'restrained', 'lively'].includes(settings.englishFlavorInterjectionTone)
    ? settings.englishFlavorInterjectionTone
    : 'natural';
settings.englishFlavorMemeDensity = ['default', 'light', 'natural', 'active'].includes(settings.englishFlavorMemeDensity)
    ? settings.englishFlavorMemeDensity
    : 'default';
settings.englishFlavorReduceReferentRepetition = settings.englishFlavorReduceReferentRepetition !== false;
settings.englishFlavorConversationNaturalization = ['default', 'natural', 'active'].includes(settings.englishFlavorConversationNaturalization)
    ? settings.englishFlavorConversationNaturalization
    : 'natural';
settings.beginnerCharacterGuideEnabled = settings.beginnerCharacterGuideEnabled === true;
settings.beginnerPersonalityTraits = Array.isArray(settings.beginnerPersonalityTraits)
    ? [...new Set(settings.beginnerPersonalityTraits
        .map(String)
        .filter(value => BEGINNER_PERSONALITY_OPTIONS.some(option => option.value === value)))]
    : [];
settings.beginnerPersonalityCustom = typeof settings.beginnerPersonalityCustom === 'string'
    ? settings.beginnerPersonalityCustom.trim().slice(0, 240)
    : '';
settings.beginnerSpeechStyles = Array.isArray(settings.beginnerSpeechStyles)
    ? [...new Set(settings.beginnerSpeechStyles
        .map(String)
        .filter(value => BEGINNER_SPEECH_STYLE_OPTIONS.some(option => option.value === value)))]
    : [];
settings.beginnerSpeechCustom = typeof settings.beginnerSpeechCustom === 'string'
    ? settings.beginnerSpeechCustom.trim().slice(0, 240)
    : '';
settings.beginnerConversationAttitudes = Array.isArray(settings.beginnerConversationAttitudes)
    ? [...new Set(settings.beginnerConversationAttitudes
        .map(String)
        .filter(value => BEGINNER_CONVERSATION_ATTITUDE_OPTIONS.some(option => option.value === value)))]
    : [];
settings.beginnerAgeBand = BEGINNER_AGE_OPTIONS.some(option => option.value === settings.beginnerAgeBand)
    ? settings.beginnerAgeBand
    : 'unspecified';
settings.relationTemperatureEnabled = settings.relationTemperatureEnabled !== false;
settings.selectionQuickCount = Math.min(5, Math.max(2, Number(settings.selectionQuickCount) || 2));
settings.messageLongPressCopyEnabled = settings.messageLongPressCopyEnabled !== false;
settings.globalPrompt = typeof settings.globalPrompt === 'string' ? settings.globalPrompt : '';
settings.globalPromptEnabled = settings.globalPromptEnabled !== false;
settings.dialoguePrompt = typeof settings.dialoguePrompt === 'string' ? settings.dialoguePrompt : '';
settings.dialoguePromptEnabled = settings.dialoguePromptEnabled !== false;
settings.allDialoguePrompt = typeof settings.allDialoguePrompt === 'string' ? settings.allDialoguePrompt : '';
settings.allDialoguePromptEnabled = settings.allDialoguePromptEnabled !== false;
settings.otherDialoguePrompt = typeof settings.otherDialoguePrompt === 'string' ? settings.otherDialoguePrompt : '';
settings.otherDialoguePromptEnabled = settings.otherDialoguePromptEnabled !== false;
settings.promptSlotsCollapsed = settings.promptSlotsCollapsed === true;
settings.dialogueEndingPreferred = typeof settings.dialogueEndingPreferred === 'string' ? settings.dialogueEndingPreferred : '';
settings.dialogueEndingAvoid = typeof settings.dialogueEndingAvoid === 'string' ? settings.dialogueEndingAvoid : '';
settings.dialogueEndingStrength = ['light', 'normal', 'strong'].includes(settings.dialogueEndingStrength)
    ? settings.dialogueEndingStrength
    : 'normal';
settings.dialogueEndingRepetitionReduction = settings.dialogueEndingRepetitionReduction !== false;
settings.previousOutputCompletionAction = ['jump', 'stay'].includes(settings.previousOutputCompletionAction)
    ? settings.previousOutputCompletionAction
    : 'jump';
settings.retranslationInstructionHistory = Array.isArray(settings.retranslationInstructionHistory)
    ? [...new Set(
        settings.retranslationInstructionHistory
            .map(value => String(value || '').trim())
            .filter(Boolean),
    )].slice(0, 5)
    : [];
settings.relationTemperature = RELATION_TEMPERATURE_OPTIONS.some(option => option.value === settings.relationTemperature)
    ? settings.relationTemperature
    : 'default';
settings.narrationLocalizationLevel = LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === previousSettings.narrationLocalizationLevel)
    ? previousSettings.narrationLocalizationLevel
    : previousLocalizationLevel;
settings.dialogueLocalizationLevel = LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === previousSettings.dialogueLocalizationLevel)
    ? previousSettings.dialogueLocalizationLevel
    : previousLocalizationLevel;
if (
    Array.isArray(settings.translationRuleOrder)
    && !settings.translationRuleOrder.includes('otherDialogue')
) {
    const migratedOrder = [...settings.translationRuleOrder];
    const characterIndex = migratedOrder.indexOf('characterDialogue');
    const allDialogueIndex = migratedOrder.indexOf('allDialogue');
    const insertAt = characterIndex >= 0
        ? characterIndex + 1
        : allDialogueIndex >= 0
            ? allDialogueIndex
            : 1;
    migratedOrder.splice(insertAt, 0, 'otherDialogue');
    settings.translationRuleOrder = migratedOrder;
}
settings.translationRuleOrder = normalizeTranslationRuleOrder(settings.translationRuleOrder);
delete settings.localizationLevel;
delete settings.narrationStyle;
delete settings.dialogueStyle;
delete settings.preserveProperNouns;
delete settings.preserveRoles;
delete settings.preserveNumbers;
delete settings.preservePerspective;
delete settings.preserveFormatting;
settings.debugMode = settings.debugMode === true;

const pendingOutputs = new Map();
const pendingSelectionTranslations = new Set();
const pendingSentInputs = new WeakMap();
const pendingInputOriginal = createPendingInputOriginal();
const automaticTranslationTimers = new Map();
const automaticOutputLifecycle = createAutomaticOutputLifecycle({
    getChat: () => liveContext().chat,
    signature: message => messageSource(message).trim() ? messageVersionSignature(message) : '',
    visibility: () => document.visibilityState || 'unknown',
});
const swipeTranslationJobs = new Map();
const renderedTranslationCache = new Map();
const lastRenderedTranslationByMessage = new Map();
const failedOutputSignatures = new Map();
const serverRetryStates = new Map();
const roleTermPlanCache = new Map();
const insteadRevisionTranslationSeen = new Map();

// inSTead/other controllers can replace a message object and discard
// extension-owned extra fields while keeping the same source text. Keep a
// bounded recovery copy so returning to that revision can restore Verba.
const TRANSLATION_RECOVERY_CACHE_LIMIT = 96;
const translationRecoveryCache = new Map();

// Track recent assistant source versions independently of controller-specific
// metadata/event order.
const assistantSourceObservation = new Map();
// Generic fallback must not classify messages as "new" while the current chat
// is still opening/rendering. Otherwise opening Recent/settings/other drawers
// can cause an existing untranslated latest message to be auto-translated.
let assistantObservationReady = false;
let assistantObservedChatLength = 0;
let assistantObservationBaselineToken = 0;
// If chat[] receives a genuinely new assistant before its .mes DOM exists,
// remember that id until it mounts. This prevents the fallback from consuming
// the chat-length growth and then missing automatic translation later.
const pendingFallbackAssistantIds = new Set();

const pendingInputControllers = new Set();
const transientLockedMessages = new Set();
const SCOPED_PARALLEL_REQUEST_LIMIT = 2;
const scopedParallelRequestQueue = [];
let scopedParallelRequestActive = 0;
// Three split-output jobs may each race A/B/C.  Nine slots let every profile
// in that bounded 3 x 3 case actually start instead of leaving B/C queued
// behind the stalled A requests they are supposed to outrun.
const PROFILE_RACE_REQUEST_LIMIT = 9;
const profileRaceRequestQueue = [];
let profileRaceRequestActive = 0;
const enqueueSplitOutputRequest = createSplitRequestQueue(3);
let requestTail = Promise.resolve();
let lastQualityAuditSummary = POST_TRANSLATION_AI_REPAIR_ENABLED ? '아직 실행되지 않음' : '일반 품질 검수 꺼짐';
let chatSaveTimer = null;
let promptEditorBackupTimer = null;
let uiRefreshTimer = null;
let inputBusy = false;
let bypassSendClick = false;
let selectionBusy = false;
let selectionSnapshot = null;
let selectionTimer = null;
let serverRetryNotice = null;
let messageCopyHoldTimer = null;
let messageCopyPointerId = null;
let messageCopyStart = null;
let messageCopyHoldShown = false;
let suppressMessageCopyClickUntil = 0;
let multiSelectionState = null;
let selectionHighlightTimer = null;
let selectionGestureActive = false;
let selectionTouchActive = false;
let selectionNeedsCapture = false;
let selectionPointerType = '';
let preservedGestureSelection = null;
let lastTouchSelectionAt = 0;
let lastDesktopSelectionPlacement = null;
let lastDesktopSelectionAt = 0;
let lastDebugDiagnostic = null;
const outputComparisonStore = createOutputComparisonStore();
const sourceViewDiagnostics = createSourceViewDiagnostics({ enabled: () => settings.debugMode === true, hashText });
const outputTiming = createOutputTiming();
outputTiming.setEnabled(settings.debugMode);
// Diagnostic-only runtime. It remains dormant unless debug mode is enabled.
// Full-text opt-in is persisted locally by source-change-tracer.js, while
// the actual RP text remains memory-only and bounded.
let fullSourceSnapshotsEnabled = false;
const executionTrace = createBrowserExecutionDiagnostics({
    enabled: () => settings.debugMode === true,
    visibility: () => document.visibilityState || 'unknown',
});
const displayStateTrace = createDisplayStateTrace({ enabled: () => settings.debugMode === true });
function traceDisplayForMessage(messageId, message, phase) {
    if (settings.debugMode !== true) return;
    try {
        const record = currentRecord(message, messageId);
        displayStateTrace.observe(Number(messageId), message, record, phase,
            isTranslationExtensionActive(EXTENSION_KEY), sourceViewRequested(message, record));
    } catch { /* Diagnostics cannot interrupt translation or rendering. */ }
}
const sourceChangeTracer = createSourceChangeTracer({
    enabled: () => settings.debugMode === true && isTranslationExtensionActive(EXTENSION_KEY),
    fullTextEnabled: () => fullSourceSnapshotsEnabled,
    readSource: messageSource,
    onChange: meta => executionTrace.trace('source-write-observed', meta.messageId, {
        reason: meta.method,
        beforeLength: Math.max(0, meta.removedLength),
        afterLength: Math.max(0, meta.insertedLength),
    }),
});
function traceSourceForMessage(messageId, phase) {
    if (settings.debugMode !== true) return;
    const id = Number(messageId);
    if (Number.isInteger(id) && id >= 0) {
        const message = liveContext().chat?.[id];
        sourceChangeTracer.observe(id, message, phase);
        if (message) traceDisplayForMessage(id, message, phase);
    }
}
function traceLatestAssistantSource(phase) {
    if (settings.debugMode !== true) return;
    const chat = liveContext().chat;
    if (!Array.isArray(chat)) return;
    for (let id = chat.length - 1; id >= Math.max(0, chat.length - 6); id -= 1) {
        const message = chat[id];
        if (message && !message.is_user && !message.is_system) {
            traceSourceForMessage(id, phase);
            break;
        }
    }
}
let lastFirstTranslationDraft = null;

function renderFirstTranslationDraft() {
    const text = document.querySelector('#verba-first-translation-draft');
    if (text) text.textContent = firstTranslationDraftText(lastFirstTranslationDraft);
    const button = document.querySelector('#verba-copy-first-translation-draft');
    if (button) button.disabled = !settings.debugMode || !lastFirstTranslationDraft;
}

function rememberFirstTranslationDraft(value) {
    if (settings.debugMode !== true) return;
    const record = readFirstTranslationDraft(value);
    if (!record) return;
    // A late server poll must not replace a newer captured draft.
    if (lastFirstTranslationDraft && record.capturedAt < lastFirstTranslationDraft.capturedAt) return;
    lastFirstTranslationDraft = record;
    renderFirstTranslationDraft();
}

let lastSecondTranslationTrace = null;
function rememberSecondTranslationTrace(record) {
    if (settings.debugMode !== true || record?.version !== 1 || !Array.isArray(record.events)) return;
    if (lastSecondTranslationTrace && (record.capturedAt < lastSecondTranslationTrace.capturedAt
        || record.capturedAt === lastSecondTranslationTrace.capturedAt && record.revision <= lastSecondTranslationTrace.revision)) return;
    lastSecondTranslationTrace = record;
}

let lastPromptConflicts = [];


const characterTranslationReference = createCharacterTranslationReference({
    fieldKey: `${CHARACTER_FIELD_KEY}_translation_reference`,
    currentReference: currentCharacterReference,
    notify,
});

const verbaServer = createServerClient({
    variant: EXTENSION_KEY, version: SERVER_ENGINE_VERSION,
    getSettings: () => settings, getContext: liveContext,
    isActive: () => isTranslationExtensionActive(EXTENSION_KEY),
    getSnapshot: () => ({
        settings: { ...settings, profileStats: undefined },
        nameLocks: effectiveNameLocks(),
        translationReference: characterTranslationReference.read(),
        character: { name: currentCharacterReference()?.character?.name || liveContext().name2 || '', gender: detectCharacterGender(currentCharacterReference()?.character) },
        context: { name1: liveContext().name1, name2: liveContext().name2 },
    }),
    getGenerationOptions: type => {
        const chat = liveContext().chat || [];
        const last = chat.at(-1);
        const target = last && !last.is_user ? last : { name: liveContext().name2 };
        const id = last && !last.is_user ? chat.length - 1 : chat.length;
        return {
            prefix: type === 'continue' ? messageSource(last) : '',
            options: {
                speakerIdentity: outputSpeakerIdentity(target),
                previousUserSource: previousUserSource(chat, id, messageSource),
                tuning: { dialogueEndingRepeatHints: recentDialogueEndingRepeatHints(id) },
                stage: 'output-translation',
            },
        };
    },
    onProgress: applyServerTranslationProgress,
    onTiming: (record, options, reused) => outputTiming.attachServer(options?.timing, record, reused),
    onNotice: text => notify(text, 'warning'),
});

function applyServerTranslationProgress(state) {
    const prefix = `server:${state.id}:`;
    for (const event of state.events || []) {
        if (event.kind === 'first-translation-draft') rememberFirstTranslationDraft(event.record);
        if (event.kind === 'second-translation-trace') rememberSecondTranslationTrace({ ...event.record, serverJobId: state.id });
        if (event.kind === 'profile') recordProfileAttempt(event.slot, event);
        if (event.kind === 'notice') notify(event.message, event.type);
        if (event.kind === 'retry') {
            for (const key of serverRetryStates.keys()) if (typeof key === 'string' && key.startsWith(prefix)) serverRetryStates.delete(key);
            (event.requests || []).forEach((entry, index) => {
                const controller = new AbortController();
                controller.signal.addEventListener('abort', () => void verbaServer.cancel(state.id), { once: true });
                serverRetryStates.set(prefix + index, { ...entry, controller });
            });
        }
    }
    if (state.result?.firstTranslationDraft) rememberFirstTranslationDraft(state.result.firstTranslationDraft);
    if (state.result?.secondTranslationTrace) rememberSecondTranslationTrace({ ...state.result.secondTranslationTrace, serverJobId: state.id });
    if (['completed', 'failed', 'cancelled'].includes(state.state)) {
        for (const key of serverRetryStates.keys()) if (typeof key === 'string' && key.startsWith(prefix)) serverRetryStates.delete(key);
    }
    updateServerRetryIndicator();
}

function serverTranslationSettingsMarkup() {
    return `
                    <details id="verba-server-settings" class="verba-tool-details">
                        <summary>서버 번역 <small>선택 설치 · 기본 OFF</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row" for="verba-server-translation">
                                <input type="checkbox" id="verba-server-translation" ${settings.serverTranslation === true ? 'checked' : ''}>
                                <span>서버에서 번역</span>
                            </label>
                            <div class="verba-help">별도 서버 플러그인을 설치한 경우 사용해요. 설치하지 않으면 기존 브라우저 번역을 그대로 이용합니다. 서버는 계속 켜져 있어야 합니다.</div>
                            <div class="verba-help">새 답변의 백그라운드 수신은 채팅 완성 API를 지원합니다. 다른 확장이 답변을 수정하면 최종 원문과 일치하는 번역만 사용합니다. 서버 재시작 시 진행 중인 작업은 복구되지 않습니다.</div>
                            <button type="button" id="verba-server-check" class="menu_button">서버 연결 확인</button>
                            <div id="verba-server-status" class="verba-help" aria-live="polite">${settings.serverTranslation === true ? '서버 번역 켜짐' : '기존 브라우저 번역'}</div>
                        </div>
                    </details>`;
}

function bindServerTranslationSetting(panel) {
    const input = panel.querySelector('#verba-server-translation');
    const status = panel.querySelector('#verba-server-status');
    const check = panel.querySelector('#verba-server-check');
    if (!input || !status || !check) return;
    input.addEventListener('change', async () => {
        if (!input.checked) {
            settings.serverTranslation = false;
            saveSettings();
            status.textContent = '기존 브라우저 번역 · 진행 중인 서버 작업은 계속됩니다.';
            return;
        }
        input.disabled = true;
        try {
            await verbaServer.check(); settings.serverTranslation = true; saveSettings();
            status.textContent = '서버 번역 연결됨 · 다음 요청부터 적용됩니다.';
        } catch (error) { input.checked = false; status.textContent = error.message; }
        finally {
            input.disabled = false;
            const detail = panel.querySelector('#verba-debug-full-source');
            if (detail) detail.disabled = !settings.debugMode;
        }
    });
    check.addEventListener('click', async () => {
        check.disabled = true;
        try { await verbaServer.check(); status.textContent = '서버 플러그인과 버전이 일치합니다.'; }
        catch (error) { status.textContent = error.message; }
        finally { check.disabled = false; }
    });
}

function liveContext() {
    return globalThis.SillyTavern?.getContext?.() || baseContext;
}

function notify(message, type = 'info') {
    if (type === 'error') {
        const diagnostic = settings.debugMode
            ? createDebugDiagnostic('generic-error', null, String(message || '오류가 발생했습니다.'))
            : null;
        if (diagnostic) storeDebugDiagnostic(diagnostic);
        showBottomError(message, diagnostic);
        console.error('[베르바]', message);
        return;
    }
    noticeUI.show(message, { type });
}

function renderOutputTiming() {
    const record = outputTiming.latest();
    const panel = document.querySelector('#verba-output-timing');
    if (panel) panel.textContent = outputTimingText(record);
    const button = document.querySelector('#verba-copy-output-timing');
    if (button) button.disabled = !settings.debugMode || !record;
}

function storeDebugDiagnostic(diagnostic) {
    if (!settings.debugMode) return;
    lastDebugDiagnostic = diagnostic;
    const copy = document.querySelector('#verba-copy-last-debug');
    if (copy) copy.disabled = !settings.debugMode;
}

function recordSegmentRecovery(result, response, options, attempt) {
    if (!settings.debugMode || (!result.parseError && !result.repairs.length)) return null;
    try {
        const error = result.parseError || Object.assign(new Error('AI 응답 형식을 로컬에서 복구했습니다.'), { code: 'VERBA_RESPONSE_FORMAT' });
        rememberRequestError(error, { ...options, stage: 'segment-parse', retryAttempt: attempt }, response);
        const diagnostic = createDebugDiagnostic('segment-parse', error,
            result.parseError ? '응답 형식·구간 문제로 미완료 구간을 재요청합니다.' : '응답 형식을 로컬에서 복구했습니다.');
        diagnostic.recovery = {
            status: result.parseError ? '재시도 예정' : '로컬 복구 완료',
            requestStage: sanitizeDebugValue(options.stage || 'request', 160),
            attempt: attempt + 1,
            recoveredSegments: result.partial.size,
            missingSegmentIds: result.missingIds.slice(0, 200),
            missingSegmentCount: result.missingIds.length,
            issues: result.issues,
            localRepairs: result.repairs,
        };
        storeDebugDiagnostic(diagnostic);
        return diagnostic;
    } catch (error) {
        console.warn('[베르바] 중간 응답 진단 기록 실패', error);
        return null;
    }
}

function finishSegmentRecovery(diagnostic, status = '재시도로 복구 완료') {
    if (!settings.debugMode || !diagnostic || lastDebugDiagnostic !== diagnostic) return;
    if (diagnostic.recovery?.status === '재시도 예정') {
        diagnostic.recovery.status = status;
        diagnostic.displayMessage = status === '재시도로 복구 완료'
            ? '중간 응답 오류가 있었지만 미완료 구간 재요청으로 복구했습니다.'
            : `응답 형식·구간 복구: ${status}`;
    }
}

function recordProtectedRecovery(invalid, segmented, translations, options) {
    if (!settings.debugMode) return null;
    try {
        const diagnostic = createDebugDiagnostic('protected-token-repair', null, '보호 표식 개수가 달라 추가 복구를 요청합니다.');
        diagnostic.classification = { category: '보호 표식 불일치', evidence: '구간별 표식 종류·개수 차이', httpStatus: null };
        diagnostic.privacy = '보호 표식 문제 구간의 원문·번역 일부를 포함합니다. 민감값 마스킹·길이 제한을 적용하며 공유 전 확인하세요.';
        diagnostic.protectedRecovery = {
            status: '복구 중', requestStage: sanitizeDebugValue(options.stage || 'output-translation', 160),
            startedAt: new Date().toISOString(), attempts: 0,
            before: protectedRecoverySnapshot(invalid, segmented, translations),
            limitation: '표식 개수 차이를 기록합니다. 대명사 치환·다른 구간 이동 등 의미상 원인은 자동 확정하지 않습니다.',
        };
        storeDebugDiagnostic(diagnostic);
        return diagnostic;
    } catch (error) {
        console.warn('[베르바] 보호 표식 진단 기록 실패', error);
        return null;
    }
}

function finishProtectedRecovery(diagnostic, status, started, attempts, remaining, segmented, translations, error = null) {
    if (!settings.debugMode || !diagnostic || lastDebugDiagnostic !== diagnostic) return;
    try {
        Object.assign(diagnostic.protectedRecovery, {
            status, attempts, elapsedSeconds: Math.max(0, performance.now() - started) / 1000,
            remaining: protectedRecoverySnapshot(remaining, segmented, translations),
            error: error ? sanitizeDebugValue(error.message || String(error), 1200) : '',
        });
        diagnostic.displayMessage = `보호 표식 복구: ${status}`;
        // Preserve this evidence when the existing final-error UI replaces the log.
        if (error && typeof error === 'object') error.verbaProtectedRecovery = diagnostic.protectedRecovery;
    } catch (diagnosticError) {
        console.warn('[베르바] 보호 표식 결과 기록 실패', diagnosticError);
    }
}

function recentDiagnosticEvents(snapshot, maxEvents = 20) {
    return {
        ...snapshot,
        exportTruncation:{events:Math.max(0,(snapshot?.events?.length||0)-maxEvents),jobs:Math.max(0,(snapshot?.jobs?.length||0)-32),latestJobs:Math.max(0,(snapshot?.latestJobs?.length||0)-32)},
        events: Array.isArray(snapshot?.events) ? snapshot.events.slice(-maxEvents) : [],
        ...(Array.isArray(snapshot?.jobs) ? { jobs: snapshot.jobs.slice(-32) } : {}),
        ...(Array.isArray(snapshot?.latestJobs) ? { latestJobs: snapshot.latestJobs.slice(-32) } : {}),
    };
}

function createDebugDiagnostic(stage = 'unknown', error = null, displayMessage = '') {
    const context = liveContext();
    const latest = (() => {
        const chat = Array.isArray(context.chat) ? context.chat : [];
        for (let id = chat.length - 1; id >= 0; id -= 1) {
            const message = chat[id];
            if (message && !message.is_user && !message.is_system) return { id, message };
        }
        return null;
    })();
    if (latest) traceDisplayForMessage(latest.id, latest.message, 'diagnostic');
    const source = latest ? messageSource(latest.message) : '';
    const configured = configuredProfiles();
    const viewport = globalThis.visualViewport;
    const errorChain = debugErrorChain(error);
    return {
        ...(settings.debugMode === true ? { secondTranslationTrace: lastSecondTranslationTrace } : {}),
        report: 'VERBA_DEBUG_DIAGNOSTIC',
        verbaVersion: EXTENSION_VERSION,
        time: new Date().toISOString(),
        stage: sanitizeDebugValue(stage, 160),
        displayMessage: sanitizeDebugValue(displayMessage, 2200),
        classification: classifyDebugError(errorChain, displayMessage),
        errorChain,
        ...(settings.debugMode && error?.verbaProtectedRecovery ? { protectedRecovery: error.verbaProtectedRecovery } : {}),
        environment: {
            userAgent: sanitizeDebugValue(globalThis.navigator?.userAgent || '', 1000),
            viewport: {
                width: Math.round(viewport?.width || globalThis.innerWidth || 0),
                height: Math.round(viewport?.height || globalThis.innerHeight || 0),
                offsetTop: Math.round(viewport?.offsetTop || 0),
                offsetLeft: Math.round(viewport?.offsetLeft || 0),
            },
            touch: Boolean(globalThis.matchMedia?.('(pointer: coarse)')?.matches),
        },
        profileState: {
            activeSlot: activeProfileSlot(),
            configuredSlots: configured.map(profile => profile.slot),
            autoProfileFallback: settings.autoProfileFallback !== false,
        },
        translationState: latest ? {
            messageId: latest.id,
            swipeId: currentSwipeId(latest.message),
            sourceHash: source ? hashText(source) : '',
            sourceLength: source.length,
            hasStoredTranslation: Boolean(currentRecord(latest.message, latest.id)),
            ...(settings.debugMode === true ? { sourceMap: sourceMapSummary(currentRecord(latest.message, latest.id), hashText) } : {}),
            displayMatchesStored: Boolean(currentRecord(latest.message, latest.id)
                && latest.message.extra?.display_text === currentRecord(latest.message, latest.id).translation),
            sourceViewRequested: Boolean(sourceViewRequested(latest.message, currentRecord(latest.message, latest.id))),
            mounted: Boolean(document.querySelector(`.mes[mesid="${latest.id}"] .mes_text`)),
        } : null,
        automaticOutput: recentDiagnosticEvents(automaticOutputLifecycle.diagnostics(), 256),
        browserExecution: recentDiagnosticEvents(executionTrace.diagnostics(), 256),
        serverTranslation: verbaServer.diagnostics(latest ? {source, translation:currentRecord(latest.message,latest.id)?.translation, relayJobKey:latest.message.extra?.silly_relay_translation?.id, messageId:latest.id, swipeId:currentSwipeId(latest.message)} : null),
        ...(settings.debugMode === true ? {currentBilingualSettings:bilingualSettingsDiagnostic(settings)} : {}),
        outputComparison: settings.debugMode && latest
            ? outputComparisonStore.get(latest.message, hashText(source), currentSwipeId(latest.message)) : null,
        sourceViewTrace: sourceViewDiagnostics.diagnostics(),
        displayStateTrace: displayStateTrace.diagnostics(),
        sourceChangeTrace: recentDiagnosticEvents(sourceChangeTracer.diagnostics(), 16),
        settingsState: {
            secondTranslationEnabled: secondTranslationEnabled(settings),
            developerDeepseekKoreanEnabled: settings.developerDeepseekKoreanEnabled === true,
            developerSecondTranslationEnabled: settings.developerSecondTranslationEnabled === true,
            autoInput: Boolean(settings.autoInput),
            showInputOriginal: Boolean(settings.showInputOriginal),
            autoOutput: settings.autoOutput !== false,
            selectionCandidates: Boolean(settings.selectionCandidates),
            relationTemperatureEnabled: settings.relationTemperatureEnabled !== false,
            relationTemperature: String(settings.relationTemperature || ''),
            narrationLocalizationLevel: String(settings.narrationLocalizationLevel || ''),
            dialogueLocalizationLevel: String(settings.dialogueLocalizationLevel || ''),
            maxTokens: normalizedTranslationMaxTokens(settings.maxTokens),
            timeoutSeconds: null,
            mountedMessageCount: document.querySelectorAll('.mes[mesid]').length,
        },
        privacy: error?.verbaProtectedRecovery ? '보호 표식 문제 구간의 원문·번역 일부를 포함합니다. 민감값 마스킹·길이 제한을 적용하며 공유 전 확인하세요.' : '2차 번역 진단에는 원문·초안·실제 요청과 응답 본문이 포함됩니다. 공유 전 내용을 확인하세요. 후검수 금지어 거부 진단에는 검출된 표현·조건부 규칙의 원문 단어·판정 방식·수정 전 존재 여부가 포함됩니다. 전달된 서버 오류는 민감값을 마스킹하고 길이를 제한함. 서버가 오류에 본문 일부를 포함할 수 있으므로 공유 전 확인하세요.',
        ...(sourceChangeTracer.diagnostics().fullTextEnabled && settings.debugMode === true
            ? { fullSourceWarning: '원문 전체 비교 기록이 활성화되어 있습니다. sourceChangeTrace.events에는 변경 전후의 RP 본문 전체, 삭제/추가된 글이 포함됩니다. 외부 공유 전 반드시 내용을 검토하세요.' } : {}),
        limitation: '숨김은 브라우저 동결의 증거가 아닙니다. freeze 이벤트나 타이머 지연은 참고 정황이며, 실제 동결 중에는 브라우저 로그를 기록할 수 없습니다. 터먹스 로그는 별도입니다.',
    };
}

function debugDiagnosticText(diagnostic) {
    if (!diagnostic) return '';
    return `베르바 번역 진단 (성공·지연·실패)\n${JSON.stringify(diagnostic, null, 2)}`;
}

async function copyDebugDiagnostic(diagnostic = lastDebugDiagnostic, { fileOnly = false } = {}) {
    if (!settings.debugMode) throw new Error('로그를 내보내려면 디버그 모드를 켜 주세요.');
    executionTrace.heartbeat();
    traceLatestAssistantSource('log-copy');
    await verbaServer.refreshDiagnostics();
    const snapshot = createDebugDiagnostic('manual-status', null, '복사 시점의 번역 상태');
    snapshot.firstTranslationDraft = lastFirstTranslationDraft;
    snapshot.firstTranslationDraftNotice = '2차에 전달한 1차 초안 전체를 포함합니다. 구간별 보호 표식도 전달 당시 그대로입니다.';
    snapshot.activeWork = {
        outputMessageIds: [...pendingOutputs.keys()],
        scheduledMessageIds: [...automaticTranslationTimers.keys()],
        swipeMessageIds: [...swipeTranslationJobs.keys()],
        retryRequests: [...serverRetryStates.values()].map(state => ({
            retryCount: state.retryCount,
            maxRetries: state.maxRetries,
            phase: state.delayMs > 0 ? 'retry-wait' : 'request-pending',
            updatedAt: state.updatedAt,
            retryAt: state.delayMs > 0 ? state.updatedAt + state.delayMs : null,
        })),
    };
    if (diagnostic) snapshot.lastRecordedDiagnostic = diagnostic;
    const filename = 'verba-debug-' + new Date().toISOString().replace(/[:.]/g, '-') + '.txt';
    return exportDebugText(debugDiagnosticText(snapshot), { copy: copyText, filename, fileOnly });
}

function reportError(stage, error, displayMessage = '') {
    const message = String(displayMessage || errorText(error) || '오류가 발생했습니다.');
    const diagnostic = settings.debugMode ? createDebugDiagnostic(stage, error, message) : null;
    if (diagnostic) storeDebugDiagnostic(diagnostic);

    // One error notice; retain diagnostics without duplicating a top toastr.
    showBottomError(message, diagnostic);
    console.error(`[베르바] ${stage}`, error || message);
}

function compactPromptConflictExcerpt(value, limit = 72) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    if (!text) return '(감지 문구 없음)';
    return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function configuredPromptConflicts() {
    return findTranslationPromptConflicts({
        settings,
        oneTimeInstruction: '',
        includeDialogue: true,
        includeCharacterDialogue: true,
    });
}

function renderPromptConflictInspector(conflicts = null) {
    const host = document.querySelector('#verba-prompt-conflict-content');
    const badge = document.querySelector('#verba-prompt-conflict-count');
    if (!host) return;

    const rows = Array.isArray(conflicts) ? conflicts : configuredPromptConflicts();
    lastPromptConflicts = rows;

    if (badge) badge.textContent = rows.length ? `${rows.length}건 감지` : '충돌 없음';

    if (!rows.length) {
        host.innerHTML = `
            <div class="verba-conflict-empty">
                현재 저장된 전역·모든 대사 공통·캐릭터 전용·NPC·USER 전용 프롬프트에서는 명백한 충돌이 감지되지 않았어요.
            </div>`;
        return;
    }

    host.innerHTML = rows.map((conflict, index) => `
        <div class="verba-conflict-card">
            <div class="verba-conflict-card-header">
                <b>${index + 1}. ${escapeHtml(conflict.label || '번역 규칙')}</b>
                <small>${escapeHtml(conflict.winner?.label || '')} 우선</small>
            </div>
            <div class="verba-conflict-side">
                <span>${escapeHtml(conflict.left?.label || '')}</span>
                <b>${escapeHtml(conflict.left?.directive || '')}</b>
                <code>${escapeHtml(conflict.left?.excerpt || '')}</code>
            </div>
            <div class="verba-conflict-vs">↕ 서로 상충</div>
            <div class="verba-conflict-side">
                <span>${escapeHtml(conflict.right?.label || '')}</span>
                <b>${escapeHtml(conflict.right?.directive || '')}</b>
                <code>${escapeHtml(conflict.right?.excerpt || '')}</code>
            </div>
        </div>
    `).join('');
}

function warnTranslationPromptConflicts({
    oneTimeInstruction = '',
    includeDialogue = true,
    includeCharacterDialogue = true,
} = {}) {
    const conflicts = findTranslationPromptConflicts({
        settings,
        oneTimeInstruction,
        includeDialogue,
        includeCharacterDialogue,
    });
    if (!conflicts.length) {
        lastPromptConflicts = [];
        renderPromptConflictInspector([]);
        return conflicts;
    }
    lastPromptConflicts = conflicts;
    renderPromptConflictInspector(conflicts);
    const first = conflicts[0];
    const remainder = conflicts.length > 1 ? ` 외 ${conflicts.length - 1}건` : '';
    const leftExcerpt = compactPromptConflictExcerpt(first.left?.excerpt);
    const rightExcerpt = compactPromptConflictExcerpt(first.right?.excerpt);
    notify(
        `번역 규칙 충돌${remainder}: ${first.left.label}의 “${leftExcerpt}” ↔ ${first.right.label}의 “${rightExcerpt}”. 현재 ${first.winner.label} 우선이며, 확장 탭의 ‘프롬프트 충돌 확인’에서 자세히 볼 수 있어요.`,
        'warning',
    );
    return conflicts;
}

function showBottomError(message, diagnostic = null) {
    // Diagnostics are already stored by notify/reportError; presentation never requests AI.
    noticeUI.show(message || '오류가 발생했습니다.', {
        type: 'error', id: 'verba-bottom-error', timeout: 10000,
    });
}

function updateServerRetryIndicator() {
    if (!serverRetryStates.size) {
        serverRetryNotice?.close();
        serverRetryNotice = null;
        return;
    }
    const state = [...serverRetryStates.values()].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const timing = state.delayMs > 0 ? Math.ceil(state.delayMs / 1000) + '초 후 재시도' : '다시 요청 중';
    const attempts = state.maxRetries === 0
        ? `${state.retryCount}회째 · 무제한`
        : `${state.retryCount}/${state.maxRetries}회`;
    const message = '연결이 불안정해 다시 시도할게요.\n' + attempts + ' · ' + timing;
    if (!serverRetryNotice) {
        serverRetryNotice = noticeUI.show(message, {
            type: 'retry', id: 'verba-server-retry-indicator', timeout: 0,
            onCancel: () => {
                for (const retry of serverRetryStates.values()) retry.controller.abort();
                serverRetryNotice?.close();
                notify('번역 자동 재시도를 취소했어요.', 'info');
            },
        });
    } else {
        // A dismissed retry notice stays dismissed while this sequence is running.
        serverRetryNotice.update(message);
    }
}

function showProgress(message, options = {}) {
    return noticeUI.show(message, {
        type: 'progress', timeout: 0,
        onCancel: typeof options.onCancel === 'function' ? options.onCancel : undefined,
    });
}

function showInputProgress(controller) {
    return showProgress('인풋을 영어로 번역 중입니다…', {
        onCancel: () => {
            controller.abort();
            refreshRetranslateButton();
        },
    });
}

function clearProgress(toast) {
    toast?.close?.();
}

function errorText(error) {
    if (!error) return '알 수 없는 오류';
    if (typeof error === 'string') return error;
    const parts = [];
    const seen = new Set();
    let current = error;
    while (current && !seen.has(current) && parts.length < 6) {
        seen.add(current);
        if (current.message && !parts.includes(current.message)) parts.push(current.message);
        if (current.status) parts.push(`상태 ${current.status}`);
        if (current.statusCode) parts.push(`상태 ${current.statusCode}`);
        if (current.code) parts.push(`코드 ${current.code}`);
        if (current.details && !parts.includes(String(current.details))) parts.push(String(current.details));
        if (current.response?.status) parts.push(`상태 ${current.response.status}`);
        if (current.response?.statusText) parts.push(String(current.response.statusText));
        if (current.response?.data?.error?.message) parts.push(String(current.response.data.error.message));
        if (current.response?.data?.message) parts.push(String(current.response.data.message));
        current = current.cause;
    }
    return parts.join(' / ') || String(error);
}

function sameRetranslationWording(left, right) {
    const normalize = value => String(value || '')
        .normalize('NFKC')
        .replace(/\s+/g, ' ')
        .trim()
        .toLocaleLowerCase();
    const leftNormalized = normalize(left);
    const rightNormalized = normalize(right);
    if (leftNormalized === rightNormalized) return true;
    const wordingOnly = value => value.replace(/[\s\p{P}]+/gu, '');
    const leftWording = wordingOnly(leftNormalized);
    return Boolean(leftWording && leftWording === wordingOnly(rightNormalized));
}

function isAbort(error, signal) {
    if (signal?.aborted || error?.name === 'AbortError') return true;
    if (error?.code === 'VERBA_TIMEOUT') return false;
    let current = error?.cause;
    const seen = new Set();
    while (current && !seen.has(current)) {
        seen.add(current);
        if (current.code === 'VERBA_TIMEOUT') return false;
        if (current.name === 'AbortError') return true;
        current = current.cause;
    }
    return false;
}

function saveSettings() {
    liveContext().saveSettingsDebounced?.();
}

function normalizedPromptPresetName(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

function normalizedPromptPresetSaveScope(value, translationSettings = null) {
    return value === PROMPT_PRESET_SCOPE_TRANSLATION
        && translationSettings
        && typeof translationSettings === 'object'
        ? PROMPT_PRESET_SCOPE_TRANSLATION
        : PROMPT_PRESET_SCOPE_PROMPTS;
}

function normalizedPromptPresetDeveloperSettings(value = null) {
    if (!value || typeof value !== 'object') return null;
    const raw = value;
    const valid = (options, candidate, fallback) => (
        options.some(option => option.value === candidate) ? candidate : fallback
    );
    const base = normalizeBaseTranslationCustom(raw.baseTranslationCustom);
    const extremeCompressed = raw.developerExtremeCompressedPromptEnabled === true;

    return {
        developerOutputSplitCount: [2, 3].includes(Number(raw.developerOutputSplitCount)) ? Number(raw.developerOutputSplitCount) : 1,
        developerMinimalPromptEnabled: raw.developerMinimalPromptEnabled === true,
        developerDeepseekKoreanEnabled: raw.developerDeepseekKoreanEnabled === true,
        developerSecondTranslationEnabled: raw.developerSecondTranslationEnabled === true,
        developerMinimalPrompt: typeof raw.developerMinimalPrompt === 'string' ? raw.developerMinimalPrompt : DEFAULT_SETTINGS.developerMinimalPrompt,
        developerCompressedPromptEnabled: raw.developerCompressedPromptEnabled === true && !extremeCompressed,
        developerExtremeCompressedPromptEnabled: extremeCompressed,
        aiPostReview: normalizePostReview(raw.aiPostReview),
        qualityAuditEnabled: raw.qualityAuditEnabled === true,
        qualityAuditMeaning: raw.qualityAuditMeaning !== false,
        qualityAuditReferent: raw.qualityAuditReferent !== false,
        qualityAuditVoice: raw.qualityAuditVoice !== false,
        qualityAuditTranslationese: raw.qualityAuditTranslationese !== false,
        qualityAuditContinuity: raw.qualityAuditContinuity !== false,

        developerRelationshipExperimentEnabled: raw.developerRelationshipExperimentEnabled === true,
        developerSpeechDistance: valid(DEVELOPER_SPEECH_DISTANCE_OPTIONS, raw.developerSpeechDistance, DEFAULT_SETTINGS.developerSpeechDistance),
        developerTargetToUserAddress: String(raw.developerTargetToUserAddress || '').trim().slice(0, 40),
        developerTargetToUserAddressStrength: valid(DEVELOPER_USER_ADDRESS_STRENGTH_OPTIONS, raw.developerTargetToUserAddressStrength, DEFAULT_SETTINGS.developerTargetToUserAddressStrength),
        developerTargetToUserAddressFrequency: valid(DEVELOPER_USER_ADDRESS_FREQUENCY_OPTIONS, raw.developerTargetToUserAddressFrequency, DEFAULT_SETTINGS.developerTargetToUserAddressFrequency),
        developerTargetToUserRegister: valid(DEVELOPER_AUDIENCE_REGISTER_OPTIONS, raw.developerTargetToUserRegister, DEFAULT_SETTINGS.developerTargetToUserRegister),
        developerTargetToOtherRegister: valid(DEVELOPER_AUDIENCE_REGISTER_OPTIONS, raw.developerTargetToOtherRegister, DEFAULT_SETTINGS.developerTargetToOtherRegister),
        developerUserToTargetRegister: valid(DEVELOPER_AUDIENCE_REGISTER_OPTIONS, raw.developerUserToTargetRegister, DEFAULT_SETTINGS.developerUserToTargetRegister),
        developerUserToOtherRegister: valid(DEVELOPER_AUDIENCE_REGISTER_OPTIONS, raw.developerUserToOtherRegister, DEFAULT_SETTINGS.developerUserToOtherRegister),

        developerMadKoreanOutputEnabled: raw.developerMadKoreanOutputEnabled === true,
        developerMadKoreanTargetToUserRegister: valid(DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS, raw.developerMadKoreanTargetToUserRegister, DEFAULT_SETTINGS.developerMadKoreanTargetToUserRegister),
        developerMadKoreanUserToTargetRegister: valid(DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS, raw.developerMadKoreanUserToTargetRegister, DEFAULT_SETTINGS.developerMadKoreanUserToTargetRegister),

        developerHongjinFlavorEnabled: raw.developerHongjinFlavorEnabled === true,
        developerHongjinTranscreation: valid(DEVELOPER_HONGJIN_TRANSCREATION_OPTIONS, raw.developerHongjinTranscreation, DEFAULT_SETTINGS.developerHongjinTranscreation),
        developerHongjinProfanity: valid(DEVELOPER_HONGJIN_PROFANITY_OPTIONS, raw.developerHongjinProfanity, DEFAULT_SETTINGS.developerHongjinProfanity),
        developerHongjinTeasing: valid(DEVELOPER_HONGJIN_TEASING_OPTIONS, raw.developerHongjinTeasing, DEFAULT_SETTINGS.developerHongjinTeasing),
        developerHongjinVulgarity: valid(DEVELOPER_HONGJIN_VULGARITY_OPTIONS, raw.developerHongjinVulgarity, DEFAULT_SETTINGS.developerHongjinVulgarity),
        developerHongjinPlayfulness: valid(DEVELOPER_HONGJIN_PLAYFULNESS_OPTIONS, raw.developerHongjinPlayfulness, DEFAULT_SETTINGS.developerHongjinPlayfulness),
        developerHongjinAgeBand: valid(DEVELOPER_HONGJIN_AGE_OPTIONS, raw.developerHongjinAgeBand, DEFAULT_SETTINGS.developerHongjinAgeBand),
        developerHongjinOppaFrequency: valid(DEVELOPER_HONGJIN_OPPA_FREQUENCY_OPTIONS, raw.developerHongjinOppaFrequency, DEFAULT_SETTINGS.developerHongjinOppaFrequency),

        baseTranslationCustom: {
            enabled: base.enabled,
            prompt: base.prompt,
            draft: base.draft,
            selectedId: String(raw.baseTranslationCustom?.selectedId || ''),
            name: String(raw.baseTranslationCustom?.name || '').slice(0, 60),
        },
    };
}

function currentPromptPresetDeveloperSettingsSnapshot(source = settings) {
    return normalizedPromptPresetDeveloperSettings({
        developerOutputSplitCount: source.developerOutputSplitCount,
        developerMinimalPromptEnabled: source.developerMinimalPromptEnabled,
        developerDeepseekKoreanEnabled: source.developerDeepseekKoreanEnabled,
        developerSecondTranslationEnabled: source.developerSecondTranslationEnabled,
        developerMinimalPrompt: source.developerMinimalPrompt,
        developerCompressedPromptEnabled: source.developerCompressedPromptEnabled,
        developerExtremeCompressedPromptEnabled: source.developerExtremeCompressedPromptEnabled,
        aiPostReview: normalizePostReview(source.aiPostReview),
        qualityAuditEnabled: source.qualityAuditEnabled,
        qualityAuditMeaning: source.qualityAuditMeaning,
        qualityAuditReferent: source.qualityAuditReferent,
        qualityAuditVoice: source.qualityAuditVoice,
        qualityAuditTranslationese: source.qualityAuditTranslationese,
        qualityAuditContinuity: source.qualityAuditContinuity,

        developerRelationshipExperimentEnabled: source.developerRelationshipExperimentEnabled,
        developerSpeechDistance: source.developerSpeechDistance,
        developerTargetToUserAddress: source.developerTargetToUserAddress,
        developerTargetToUserAddressStrength: source.developerTargetToUserAddressStrength,
        developerTargetToUserAddressFrequency: source.developerTargetToUserAddressFrequency,
        developerTargetToUserRegister: source.developerTargetToUserRegister,
        developerTargetToOtherRegister: source.developerTargetToOtherRegister,
        developerUserToTargetRegister: source.developerUserToTargetRegister,
        developerUserToOtherRegister: source.developerUserToOtherRegister,

        developerMadKoreanOutputEnabled: source.developerMadKoreanOutputEnabled,
        developerMadKoreanTargetToUserRegister: source.developerMadKoreanTargetToUserRegister,
        developerMadKoreanUserToTargetRegister: source.developerMadKoreanUserToTargetRegister,

        developerHongjinFlavorEnabled: source.developerHongjinFlavorEnabled,
        developerHongjinTranscreation: source.developerHongjinTranscreation,
        developerHongjinProfanity: source.developerHongjinProfanity,
        developerHongjinTeasing: source.developerHongjinTeasing,
        developerHongjinVulgarity: source.developerHongjinVulgarity,
        developerHongjinPlayfulness: source.developerHongjinPlayfulness,
        developerHongjinAgeBand: source.developerHongjinAgeBand,
        developerHongjinOppaFrequency: source.developerHongjinOppaFrequency,

        baseTranslationCustom: source.baseTranslationCustom,
    });
}

function normalizedPromptPresetTranslationSettings(value = {}) {
    const raw = value && typeof value === 'object' ? value : {};
    const valid = (options, candidate, fallback) => (
        options.includes(candidate) ? candidate : fallback
    );

    return {
        translationRuleOrder: normalizeTranslationRuleOrder(raw.translationRuleOrder),
        developerSettings: normalizedPromptPresetDeveloperSettings(raw.developerSettings),
        translateTaggedContent: raw.translateTaggedContent !== false,

        relationTemperatureEnabled: raw.relationTemperatureEnabled !== false,
        relationTemperature: RELATION_TEMPERATURE_OPTIONS.some(option => option.value === raw.relationTemperature)
            ? raw.relationTemperature
            : DEFAULT_SETTINGS.relationTemperature,
        narrationLocalizationLevel: LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === raw.narrationLocalizationLevel)
            ? raw.narrationLocalizationLevel
            : DEFAULT_SETTINGS.narrationLocalizationLevel,
        dialogueLocalizationLevel: LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === raw.dialogueLocalizationLevel)
            ? raw.dialogueLocalizationLevel
            : DEFAULT_SETTINGS.dialogueLocalizationLevel,

        dialogueEndingPreferred: String(raw.dialogueEndingPreferred || ''),
        dialogueEndingAvoid: String(raw.dialogueEndingAvoid || ''),
        dialogueEndingStrength: valid(['light', 'normal', 'strong'], raw.dialogueEndingStrength, DEFAULT_SETTINGS.dialogueEndingStrength),
        dialogueEndingRepetitionReduction: raw.dialogueEndingRepetitionReduction !== false,

        expressionEmphasisTaste: valid(['default', 'source', 'natural', 'active'], raw.expressionEmphasisTaste, DEFAULT_SETTINGS.expressionEmphasisTaste),
        expressionDisfluencyTaste: valid(['default', 'clean', 'natural', 'active'], raw.expressionDisfluencyTaste, DEFAULT_SETTINGS.expressionDisfluencyTaste),
        expressionIdiomMetaphorTaste: valid(['default', 'meaning', 'balanced', 'koreanized', 'sourceCulture'], raw.expressionIdiomMetaphorTaste, DEFAULT_SETTINGS.expressionIdiomMetaphorTaste),

        koreanFlavorEnabled: raw.koreanFlavorEnabled === true,
        koreanFlavorDialogueRhythm: valid(['default', 'short', 'balanced', 'smooth'], raw.koreanFlavorDialogueRhythm, DEFAULT_SETTINGS.koreanFlavorDialogueRhythm),
        koreanFlavorPronounOmission: valid(['default', 'preserve', 'natural', 'active'], raw.koreanFlavorPronounOmission, DEFAULT_SETTINGS.koreanFlavorPronounOmission),
        koreanFlavorProfanityTone: valid(['default', 'dry', 'blunt', 'lowSlang', 'restrained'], raw.koreanFlavorProfanityTone, DEFAULT_SETTINGS.koreanFlavorProfanityTone),
        koreanFlavorInterjectionTone: valid(['default', 'natural', 'restrained', 'lively'], raw.koreanFlavorInterjectionTone, DEFAULT_SETTINGS.koreanFlavorInterjectionTone),
        koreanFlavorMemeDensity: valid(['default', 'light', 'natural', 'active'], raw.koreanFlavorMemeDensity, DEFAULT_SETTINGS.koreanFlavorMemeDensity),
        koreanFlavorReduceReferentRepetition: raw.koreanFlavorReduceReferentRepetition !== false,

        englishFlavorEnabled: raw.englishFlavorEnabled === true,
        englishFlavorDialogueRhythm: valid(['default', 'short', 'balanced', 'smooth'], raw.englishFlavorDialogueRhythm, DEFAULT_SETTINGS.englishFlavorDialogueRhythm),
        englishFlavorConversationNaturalization: valid(['default', 'natural', 'active'], raw.englishFlavorConversationNaturalization, DEFAULT_SETTINGS.englishFlavorConversationNaturalization),
        englishFlavorSlangDensity: valid(['default', 'low', 'natural', 'active'], raw.englishFlavorSlangDensity, DEFAULT_SETTINGS.englishFlavorSlangDensity),
        englishFlavorProfanityTone: valid(['default', 'dry', 'blunt', 'everyday', 'lowSlang', 'restrained'], raw.englishFlavorProfanityTone, DEFAULT_SETTINGS.englishFlavorProfanityTone),
        englishFlavorInterjectionTone: valid(['default', 'natural', 'restrained', 'lively'], raw.englishFlavorInterjectionTone, DEFAULT_SETTINGS.englishFlavorInterjectionTone),
        englishFlavorMemeDensity: valid(['default', 'light', 'natural', 'active'], raw.englishFlavorMemeDensity, DEFAULT_SETTINGS.englishFlavorMemeDensity),
        englishFlavorReduceReferentRepetition: raw.englishFlavorReduceReferentRepetition !== false,
        chuseokGalbwaeScope: normalizedChuseokGalbwaeScope(
            raw.chuseokGalbwaeScope,
            raw.chuseokGalbwaeEnabled,
        ),
    };
}

function currentPromptPresetTranslationSettingsSnapshot() {
    return normalizedPromptPresetTranslationSettings({
        translationRuleOrder: settings.translationRuleOrder,
        developerSettings: currentPromptPresetDeveloperSettingsSnapshot(),
        translateTaggedContent: settings.translateTaggedContent,

        relationTemperatureEnabled: settings.relationTemperatureEnabled,
        relationTemperature: settings.relationTemperature,
        narrationLocalizationLevel: settings.narrationLocalizationLevel,
        dialogueLocalizationLevel: settings.dialogueLocalizationLevel,

        dialogueEndingPreferred: settings.dialogueEndingPreferred,
        dialogueEndingAvoid: settings.dialogueEndingAvoid,
        dialogueEndingStrength: settings.dialogueEndingStrength,
        dialogueEndingRepetitionReduction: settings.dialogueEndingRepetitionReduction,

        expressionEmphasisTaste: settings.expressionEmphasisTaste,
        expressionDisfluencyTaste: settings.expressionDisfluencyTaste,
        expressionIdiomMetaphorTaste: settings.expressionIdiomMetaphorTaste,

        koreanFlavorEnabled: settings.koreanFlavorEnabled,
        koreanFlavorDialogueRhythm: settings.koreanFlavorDialogueRhythm,
        koreanFlavorPronounOmission: settings.koreanFlavorPronounOmission,
        koreanFlavorProfanityTone: settings.koreanFlavorProfanityTone,
        koreanFlavorInterjectionTone: settings.koreanFlavorInterjectionTone,
        koreanFlavorMemeDensity: settings.koreanFlavorMemeDensity,
        koreanFlavorReduceReferentRepetition: settings.koreanFlavorReduceReferentRepetition,

        englishFlavorEnabled: settings.englishFlavorEnabled,
        englishFlavorDialogueRhythm: settings.englishFlavorDialogueRhythm,
        englishFlavorConversationNaturalization: settings.englishFlavorConversationNaturalization,
        englishFlavorSlangDensity: settings.englishFlavorSlangDensity,
        englishFlavorProfanityTone: settings.englishFlavorProfanityTone,
        englishFlavorInterjectionTone: settings.englishFlavorInterjectionTone,
        englishFlavorMemeDensity: settings.englishFlavorMemeDensity,
        englishFlavorReduceReferentRepetition: settings.englishFlavorReduceReferentRepetition,
        chuseokGalbwaeScope: settings.chuseokGalbwaeScope,
    });
}

function currentPromptPresetSaveSnapshot(saveScope = PROMPT_PRESET_SCOPE_PROMPTS) {
    const scope = saveScope === PROMPT_PRESET_SCOPE_TRANSLATION
        ? PROMPT_PRESET_SCOPE_TRANSLATION
        : PROMPT_PRESET_SCOPE_PROMPTS;
    return {
        ...currentPromptPresetSnapshot(),
        saveScope: scope,
        translationSettings: scope === PROMPT_PRESET_SCOPE_TRANSLATION
            ? currentPromptPresetTranslationSettingsSnapshot()
            : null,
    };
}

function currentPromptPresetSnapshot() {
    return {
        globalPrompt: String(settings.globalPrompt || ''),
        globalPromptEnabled: settings.globalPromptEnabled !== false,
        allDialoguePrompt: String(settings.allDialoguePrompt || ''),
        allDialoguePromptEnabled: settings.allDialoguePromptEnabled !== false,
        dialoguePrompt: String(settings.dialoguePrompt || ''),
        dialoguePromptEnabled: settings.dialoguePromptEnabled !== false,
        otherDialoguePrompt: String(settings.otherDialoguePrompt || ''),
        otherDialoguePromptEnabled: settings.otherDialoguePromptEnabled !== false,
    };
}

function normalizedPromptPresets() {
    const rows = Array.isArray(settings.promptPresets) ? settings.promptPresets : [];
    const seenIds = new Set();
    const result = [];
    for (const [index, raw] of rows.entries()) {
        const name = normalizedPromptPresetName(raw?.name);
        if (!name) continue;
        let id = String(raw?.id || `preset_${index}_${Date.now()}`).slice(0, 120);
        if (!id || seenIds.has(id)) id = `preset_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 8)}`;
        seenIds.add(id);
        result.push({
            id,
            name,
            globalPrompt: String(raw?.globalPrompt || ''),
            globalPromptEnabled: raw?.globalPromptEnabled !== false,
            allDialoguePrompt: String(raw?.allDialoguePrompt || ''),
            allDialoguePromptEnabled: raw?.allDialoguePromptEnabled !== false,
            dialoguePrompt: String(raw?.dialoguePrompt || ''),
            dialoguePromptEnabled: raw?.dialoguePromptEnabled !== false,
            otherDialoguePrompt: String(raw?.otherDialoguePrompt || ''),
            otherDialoguePromptEnabled: raw?.otherDialoguePromptEnabled !== false,
            saveScope: normalizedPromptPresetSaveScope(raw?.saveScope, raw?.translationSettings),
            translationSettings: normalizedPromptPresetSaveScope(raw?.saveScope, raw?.translationSettings) === PROMPT_PRESET_SCOPE_TRANSLATION
                ? normalizedPromptPresetTranslationSettings(raw.translationSettings)
                : null,
            favorite: raw?.favorite === true,
            updatedAt: String(raw?.updatedAt || ''),
        });
        if (result.length >= 100) break;
    }
    settings.promptPresets = result;
    return result;
}


function normalizedPromptEditorSnapshot(value = {}) {
    return {
        globalPrompt: String(value?.globalPrompt || ''),
        globalPromptEnabled: value?.globalPromptEnabled !== false,
        allDialoguePrompt: String(value?.allDialoguePrompt || ''),
        allDialoguePromptEnabled: value?.allDialoguePromptEnabled !== false,
        dialoguePrompt: String(value?.dialoguePrompt || ''),
        dialoguePromptEnabled: value?.dialoguePromptEnabled !== false,
        otherDialoguePrompt: String(value?.otherDialoguePrompt || ''),
        otherDialoguePromptEnabled: value?.otherDialoguePromptEnabled !== false,
    };
}

function promptEditorSnapshotHasContent(snapshot = {}) {
    const normalized = normalizedPromptEditorSnapshot(snapshot);
    return [
        normalized.globalPrompt,
        normalized.allDialoguePrompt,
        normalized.dialoguePrompt,
        normalized.otherDialoguePrompt,
    ].some(value => String(value || '').trim().length > 0);
}

function normalizedPromptPresetBackups(value = settings?.promptPresetBackups) {
    const rows = Array.isArray(value) ? value : [];
    return rows.map((raw, index) => {
        // v0.4.12 stored whole preset-list backups. Those old rows have no
        // editor snapshot and are intentionally skipped by the new editor backup system.
        const snapshotSource = raw?.snapshot && typeof raw.snapshot === 'object'
            ? raw.snapshot
            : raw?.editor && typeof raw.editor === 'object'
                ? raw.editor
                : null;
        if (!snapshotSource) return null;

        const createdAt = Number(raw?.createdAt);
        const snapshot = normalizedPromptEditorSnapshot(snapshotSource);
        if (!promptEditorSnapshotHasContent(snapshot)) return null;

        return {
            id: String(raw?.id || `editor_backup_${Date.now()}_${index}`).slice(0, 140),
            createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now(),
            reason: String(raw?.reason || '자동 백업').trim().slice(0, 80) || '자동 백업',
            snapshot,
        };
    })
        .filter(Boolean)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5);
}

function promptEditorBackupSignature(snapshot = currentPromptPresetSnapshot()) {
    return JSON.stringify(normalizedPromptEditorSnapshot(snapshot));
}

function createPromptEditorBackup(reason = '자동 백업', { force = false } = {}) {
    const snapshot = normalizedPromptEditorSnapshot(currentPromptPresetSnapshot());
    const backups = normalizedPromptPresetBackups(settings.promptPresetBackups);

    // Never keep a backup whose four prompt fields are all empty.
    // ON/OFF state by itself is not useful enough to create a backup.
    if (!promptEditorSnapshotHasContent(snapshot)) {
        settings.promptPresetBackups = backups;
        return false;
    }

    const signature = promptEditorBackupSignature(snapshot);

    if (!force && backups[0] && promptEditorBackupSignature(backups[0].snapshot) === signature) {
        return false;
    }

    const backup = {
        id: `prompt_editor_backup_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        createdAt: Date.now(),
        reason: String(reason || '자동 백업').trim().slice(0, 80) || '자동 백업',
        snapshot,
    };
    settings.promptPresetBackups = [backup, ...backups].slice(0, 5);
    return true;
}

function schedulePromptEditorBackup(delay = 10 * 60 * 1000) {
    clearTimeout(promptEditorBackupTimer);
    promptEditorBackupTimer = setTimeout(() => {
        promptEditorBackupTimer = null;
        if (!createPromptEditorBackup('10분 입력 멈춤 자동 백업')) return;
        saveSettings();
        renderPromptPresetBackups();
    }, Math.max(1000, Number(delay) || 10 * 60 * 1000));
}

function formatPromptPresetBackupTime(timestamp) {
    const date = new Date(Number(timestamp) || Date.now());
    try {
        return date.toLocaleString('ko-KR', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return date.toISOString().slice(5, 16).replace('T', ' ');
    }
}

function promptPresetBackupById(id) {
    const key = String(id || '');
    return normalizedPromptPresetBackups(settings.promptPresetBackups)
        .find(backup => backup.id === key) || null;
}

function applyPromptEditorSnapshot(snapshot) {
    const next = normalizedPromptEditorSnapshot(snapshot);
    settings.globalPrompt = next.globalPrompt;
    settings.globalPromptEnabled = next.globalPromptEnabled;
    settings.allDialoguePrompt = next.allDialoguePrompt;
    settings.allDialoguePromptEnabled = next.allDialoguePromptEnabled;
    settings.dialoguePrompt = next.dialoguePrompt;
    settings.dialoguePromptEnabled = next.dialoguePromptEnabled;
    settings.otherDialoguePrompt = next.otherDialoguePrompt;
    settings.otherDialoguePromptEnabled = next.otherDialoguePromptEnabled;

    const values = {
        '#verba-global-prompt': settings.globalPrompt,
        '#verba-all-dialogue-prompt': settings.allDialoguePrompt,
        '#verba-dialogue-prompt': settings.dialoguePrompt,
        '#verba-other-dialogue-prompt': settings.otherDialoguePrompt,
    };
    for (const [selector, value] of Object.entries(values)) {
        const field = document.querySelector(selector);
        if (field) field.value = value;
    }

    syncPromptSlotUi();
    saveSettings();
    renderPromptConflictInspector();
}

function promptBackupPreviewSlotMarkup(label, text, enabled) {
    return `<section class="verba-backup-preview-slot">
        <div class="verba-backup-preview-slot-head">
            <b>${escapeHtml(label)}</b>
            <span class="verba-backup-preview-state ${enabled ? 'is-on' : 'is-off'}">${enabled ? 'ON' : 'OFF'}</span>
        </div>
        <pre>${escapeHtml(String(text || '').trim() || '(비어 있음)')}</pre>
    </section>`;
}

function togglePromptEditorBackupPreview(row, backup, button) {
    if (!row || !backup?.snapshot) {
        notify('미리볼 프롬프트 백업을 찾지 못했어요.', 'warning');
        return;
    }

    const existing = row.querySelector('.verba-prompt-preset-backup-inline-preview');
    if (existing) {
        existing.remove();
        if (button) button.textContent = '미리보기';
        return;
    }

    // 한 번에 하나의 백업만 펼칩니다.
    document.querySelectorAll('.verba-prompt-preset-backup-inline-preview').forEach(preview => {
        const otherRow = preview.closest('.verba-prompt-preset-backup-row');
        const otherButton = otherRow?.querySelector('.verba-prompt-preset-backup-preview');
        if (otherButton) otherButton.textContent = '미리보기';
        preview.remove();
    });

    const snapshot = normalizedPromptEditorSnapshot(backup.snapshot);
    const preview = document.createElement('div');
    preview.className = 'verba-prompt-preset-backup-inline-preview';
    preview.innerHTML = `
        <div class="verba-backup-inline-preview-head">
            <b>백업 내용</b>
            <small>${escapeHtml(formatPromptPresetBackupTime(backup.createdAt))} · ${escapeHtml(backup.reason)}</small>
        </div>
        <div class="verba-backup-preview-list">
            ${promptBackupPreviewSlotMarkup('전체 번역 전역 프롬프트', snapshot.globalPrompt, snapshot.globalPromptEnabled)}
            ${promptBackupPreviewSlotMarkup('모든 대사 공통 프롬프트', snapshot.allDialoguePrompt, snapshot.allDialoguePromptEnabled)}
            ${promptBackupPreviewSlotMarkup('캐릭터 대사 전용 프롬프트', snapshot.dialoguePrompt, snapshot.dialoguePromptEnabled)}
            ${promptBackupPreviewSlotMarkup('NPC·USER 대사 전용 프롬프트', snapshot.otherDialoguePrompt, snapshot.otherDialoguePromptEnabled)}
        </div>`;

    row.append(preview);
    if (button) button.textContent = '미리보기 닫기';
}

function renderPromptPresetBackups() {
    const list = document.querySelector('#verba-prompt-preset-backup-list');
    const count = document.querySelector('#verba-prompt-preset-backup-count');
    const backups = normalizedPromptPresetBackups(settings.promptPresetBackups);
    settings.promptPresetBackups = backups;

    if (count) count.textContent = `${backups.length}/5`;
    if (!list) return;

    list.innerHTML = backups.length
        ? backups.map(backup => `
            <div class="verba-prompt-preset-backup-row" data-backup-id="${escapeHtml(backup.id)}">
                <div class="verba-prompt-preset-backup-meta">
                    <b>${escapeHtml(formatPromptPresetBackupTime(backup.createdAt))}</b>
                    <small>${escapeHtml(backup.reason)}</small>
                </div>
                <div class="verba-prompt-preset-backup-actions">
                    <button type="button" class="menu_button verba-prompt-preset-backup-preview">미리보기</button>
                    <button type="button" class="menu_button verba-prompt-preset-backup-restore">복원</button>
                    <button type="button" class="menu_button verba-prompt-preset-backup-delete">삭제</button>
                </div>
            </div>
        `).join('')
        : '<div class="verba-prompt-preset-backup-empty">아직 자동 백업이 없어요.</div>';

    list.querySelectorAll('.verba-prompt-preset-backup-preview').forEach(button => {
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            const row = button.closest('[data-backup-id]');
            const backup = promptPresetBackupById(row?.dataset?.backupId);
            if (!backup) {
                notify('미리볼 프롬프트 백업을 찾지 못했어요.', 'warning');
                renderPromptPresetBackups();
                return;
            }
            togglePromptEditorBackupPreview(row, backup, button);
        });
    });

    list.querySelectorAll('.verba-prompt-preset-backup-restore').forEach(button => {
        button.addEventListener('click', () => {
            const row = button.closest('[data-backup-id]');
            const backup = promptPresetBackupById(row?.dataset?.backupId);
            if (!backup) {
                notify('복원할 프롬프트 백업을 찾지 못했어요.', 'warning');
                renderPromptPresetBackups();
                return;
            }
            if (!globalThis.confirm?.(
                `${formatPromptPresetBackupTime(backup.createdAt)} 백업으로 현재 4개 프롬프트를 복원할까요?\n현재 상태는 복원 직전에 한 번 더 백업됩니다.`,
            )) return;

            clearTimeout(promptEditorBackupTimer);
            promptEditorBackupTimer = null;
            createPromptEditorBackup('백업 복원 전', { force: true });
            applyPromptEditorSnapshot(backup.snapshot);
            saveSettings();
            renderPromptPresetBackups();
            notify('현재 프롬프트를 백업 상태로 복원했어요.', 'success');
        });
    });

    list.querySelectorAll('.verba-prompt-preset-backup-delete').forEach(button => {
        button.addEventListener('click', () => {
            const row = button.closest('[data-backup-id]');
            const backup = promptPresetBackupById(row?.dataset?.backupId);
            if (!backup) {
                notify('삭제할 프롬프트 백업을 찾지 못했어요.', 'warning');
                renderPromptPresetBackups();
                return;
            }
            if (!globalThis.confirm?.(
                `${formatPromptPresetBackupTime(backup.createdAt)} 프롬프트 백업을 삭제할까요?`,
            )) return;

            settings.promptPresetBackups = normalizedPromptPresetBackups(settings.promptPresetBackups)
                .filter(item => item.id !== backup.id);
            saveSettings();
            renderPromptPresetBackups();
            notify('프롬프트 백업을 삭제했어요.', 'success');
        });
    });
}

function promptPresetById(id) {
    const key = String(id || '');
    return normalizedPromptPresets().find(preset => preset.id === key) || null;
}

function promptPresetDisplayRows() {
    return normalizedPromptPresets()
        .map((preset, index) => ({ preset, index }))
        .sort((left, right) => {
            const favoriteDiff = Number(right.preset.favorite === true) - Number(left.preset.favorite === true);
            return favoriteDiff || left.index - right.index;
        })
        .map(entry => entry.preset);
}

function promptPresetSelectMarkup(selectedId = settings.selectedPromptPresetId) {
    const selected = String(selectedId || '');
    const rows = promptPresetDisplayRows();
    return [
        '<option value="">저장된 프롬프트 프리셋 선택</option>',
        ...rows.map(preset => (
            `<option value="${escapeHtml(preset.id)}" ${preset.id === selected ? 'selected' : ''}>${preset.favorite ? '★ ' : ''}${escapeHtml(preset.name)}${preset.saveScope === PROMPT_PRESET_SCOPE_TRANSLATION ? ' · 설정 포함' : ''}</option>`
        )),
    ].join('');
}

function renderPromptPresetManager(selectedId = null) {
    const select = document.querySelector('#verba-prompt-preset-select');
    if (!select) return;
    const requested = selectedId === null
        ? String(select.value || settings.selectedPromptPresetId || '')
        : String(selectedId || '');
    const keep = promptPresetById(requested)?.id || '';
    select.innerHTML = promptPresetSelectMarkup(keep);
    select.value = keep;
    settings.selectedPromptPresetId = keep;

    const count = document.querySelector('#verba-prompt-preset-count');
    if (count) count.textContent = `${normalizedPromptPresets().length}개 저장`;

    const selectedPreset = promptPresetById(select.value);
    const hasSelection = Boolean(selectedPreset);
    const nameField = document.querySelector('#verba-prompt-preset-name');
    if (
        nameField instanceof HTMLInputElement
        || nameField instanceof HTMLTextAreaElement
    ) {
        nameField.value = selectedPreset?.name || '';
    }
    [
        '#verba-prompt-preset-rename',
        '#verba-prompt-preset-favorite',
        '#verba-prompt-preset-delete',
    ].forEach(selector => {
        const button = document.querySelector(selector);
        if (button) button.disabled = !hasSelection;
    });

    const saveScopeSelect = document.querySelector('#verba-prompt-preset-save-scope');
    if (saveScopeSelect instanceof HTMLSelectElement) {
        saveScopeSelect.value = selectedPreset?.saveScope === PROMPT_PRESET_SCOPE_TRANSLATION
            ? PROMPT_PRESET_SCOPE_TRANSLATION
            : PROMPT_PRESET_SCOPE_PROMPTS;
    }

    const favoriteButton = document.querySelector('#verba-prompt-preset-favorite');
    if (favoriteButton) {
        favoriteButton.textContent = selectedPreset?.favorite ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기';
        favoriteButton.classList.toggle('is-favorite', selectedPreset?.favorite === true);
    }

    renderPromptPresetBackups();
}

function syncBeginnerCharacterGuideUi(root = document) {
    const master = root?.querySelector?.('#verba-beginner-character-enabled');
    const controls = root?.querySelector?.('#verba-beginner-character-controls');
    if (!controls) return;
    const enabled = Boolean(master?.checked);
    controls.classList.toggle('verba-control-disabled', !enabled);
    controls.querySelectorAll('input, select').forEach(control => {
        control.disabled = !enabled;
    });
}

function syncPromptSlotUi() {
    const slots = [
        ['global', 'globalPromptEnabled'],
        ['all-dialogue', 'allDialoguePromptEnabled'],
        ['dialogue', 'dialoguePromptEnabled'],
        ['other-dialogue', 'otherDialoguePromptEnabled'],
    ];
    for (const [slot, key] of slots) {
        const wrapper = document.querySelector(`[data-verba-prompt-slot="${slot}"]`);
        const checkbox = document.querySelector(`#verba-${slot}-prompt-enabled`);
        const enabled = settings[key] !== false;
        if (wrapper) wrapper.classList.toggle('verba-prompt-slot-off', !enabled);
        if (checkbox) {
            checkbox.checked = enabled;
            const label = checkbox.closest('.verba-prompt-slot-toggle')?.querySelector('span');
            if (label) label.textContent = enabled ? 'ON' : 'OFF';
        }
    }
}

function setCheckedValue(selector, checked) {
    const field = document.querySelector(selector);
    if (field instanceof HTMLInputElement) field.checked = Boolean(checked);
}

function setControlValue(selector, value) {
    const field = document.querySelector(selector);
    if (
        field instanceof HTMLInputElement
        || field instanceof HTMLTextAreaElement
        || field instanceof HTMLSelectElement
    ) {
        field.value = String(value ?? '');
    }
}

function setRadioGroupValue(name, value) {
    document.querySelectorAll(`input[name="${name}"]`).forEach(input => {
        if (input instanceof HTMLInputElement) input.checked = input.value === String(value);
    });
}

function applyPromptPresetDeveloperSettings(value) {
    const next = normalizedPromptPresetDeveloperSettings(value);
    if (!next) return false;

    settings.developerOutputSplitCount = next.developerOutputSplitCount;
    settings.developerMinimalPromptEnabled = false;
    settings.developerDeepseekKoreanEnabled = next.developerDeepseekKoreanEnabled;
    settings.developerSecondTranslationEnabled = next.developerSecondTranslationEnabled;
    settings.developerMinimalPrompt = next.developerMinimalPrompt;
    settings.aiPostReview = normalizePostReview(next.aiPostReview);
    settings.qualityAuditEnabled = false;
    settings.developerCompressedPromptEnabled = false;
    settings.developerExtremeCompressedPromptEnabled = false;
    if (settings.developerExtremeCompressedPromptEnabled) settings.developerCompressedPromptEnabled = false;
    settings.qualityAuditMeaning = next.qualityAuditMeaning;
    settings.qualityAuditReferent = next.qualityAuditReferent;
    settings.qualityAuditVoice = next.qualityAuditVoice;
    settings.qualityAuditTranslationese = next.qualityAuditTranslationese;
    settings.qualityAuditContinuity = next.qualityAuditContinuity;

    settings.developerRelationshipExperimentEnabled = next.developerRelationshipExperimentEnabled;
    settings.developerSpeechDistance = next.developerSpeechDistance;
    settings.developerTargetToUserAddress = next.developerTargetToUserAddress;
    settings.developerTargetToUserAddressStrength = next.developerTargetToUserAddressStrength;
    settings.developerTargetToUserAddressFrequency = next.developerTargetToUserAddressFrequency;
    settings.developerTargetToUserRegister = next.developerTargetToUserRegister;
    settings.developerTargetToOtherRegister = next.developerTargetToOtherRegister;
    settings.developerUserToTargetRegister = next.developerUserToTargetRegister;
    settings.developerUserToOtherRegister = next.developerUserToOtherRegister;

    settings.developerMadKoreanOutputEnabled = next.developerMadKoreanOutputEnabled;
    settings.developerMadKoreanTargetToUserRegister = next.developerMadKoreanTargetToUserRegister;
    settings.developerMadKoreanUserToTargetRegister = next.developerMadKoreanUserToTargetRegister;

    settings.developerHongjinFlavorEnabled = next.developerHongjinFlavorEnabled;
    settings.developerHongjinTranscreation = next.developerHongjinTranscreation;
    settings.developerHongjinProfanity = next.developerHongjinProfanity;
    settings.developerHongjinTeasing = next.developerHongjinTeasing;
    settings.developerHongjinVulgarity = next.developerHongjinVulgarity;
    settings.developerHongjinPlayfulness = next.developerHongjinPlayfulness;
    settings.developerHongjinAgeBand = next.developerHongjinAgeBand;
    settings.developerHongjinOppaFrequency = next.developerHongjinOppaFrequency;

    const currentBase = normalizeBaseTranslationCustom(settings.baseTranslationCustom);
    const matchingBasePreset = currentBase.presets.find(row => (
        row.id === next.baseTranslationCustom.selectedId
        && row.prompt === next.baseTranslationCustom.prompt
    ));
    settings.baseTranslationCustom = normalizeBaseTranslationCustom({
        ...currentBase,
        enabled: false,
        prompt: next.baseTranslationCustom.prompt,
        draft: next.baseTranslationCustom.draft,
        selectedId: matchingBasePreset?.id || '',
        name: next.baseTranslationCustom.name,
        presets: currentBase.presets,
    });

    return true;
}

function applyPromptPresetTranslationSettings(value) {
    const next = normalizedPromptPresetTranslationSettings(value);
    const appliedDeveloperSettings = applyPromptPresetDeveloperSettings(next.developerSettings);

    settings.translationRuleOrder = [...next.translationRuleOrder];
    settings.translateTaggedContent = next.translateTaggedContent;

    settings.relationTemperatureEnabled = next.relationTemperatureEnabled;
    settings.relationTemperature = next.relationTemperature;
    settings.narrationLocalizationLevel = next.narrationLocalizationLevel;
    settings.dialogueLocalizationLevel = next.dialogueLocalizationLevel;

    settings.dialogueEndingPreferred = next.dialogueEndingPreferred;
    settings.dialogueEndingAvoid = next.dialogueEndingAvoid;
    settings.dialogueEndingStrength = next.dialogueEndingStrength;
    settings.dialogueEndingRepetitionReduction = next.dialogueEndingRepetitionReduction;

    settings.expressionEmphasisTaste = next.expressionEmphasisTaste;
    settings.expressionDisfluencyTaste = next.expressionDisfluencyTaste;
    settings.expressionIdiomMetaphorTaste = next.expressionIdiomMetaphorTaste;

    settings.koreanFlavorEnabled = next.koreanFlavorEnabled;
    settings.koreanFlavorDialogueRhythm = next.koreanFlavorDialogueRhythm;
    settings.koreanFlavorPronounOmission = next.koreanFlavorPronounOmission;
    settings.koreanFlavorProfanityTone = next.koreanFlavorProfanityTone;
    settings.koreanFlavorInterjectionTone = next.koreanFlavorInterjectionTone;
    settings.koreanFlavorMemeDensity = next.koreanFlavorMemeDensity;
    settings.koreanFlavorReduceReferentRepetition = next.koreanFlavorReduceReferentRepetition;

    settings.englishFlavorEnabled = next.englishFlavorEnabled;
    settings.englishFlavorDialogueRhythm = next.englishFlavorDialogueRhythm;
    settings.englishFlavorConversationNaturalization = next.englishFlavorConversationNaturalization;
    settings.englishFlavorSlangDensity = next.englishFlavorSlangDensity;
    settings.englishFlavorProfanityTone = next.englishFlavorProfanityTone;
    settings.englishFlavorInterjectionTone = next.englishFlavorInterjectionTone;
    settings.englishFlavorMemeDensity = next.englishFlavorMemeDensity;
    settings.englishFlavorReduceReferentRepetition = next.englishFlavorReduceReferentRepetition;
    settings.chuseokGalbwaeScope = next.chuseokGalbwaeScope;

    renderTranslationRuleOrder();

    setCheckedValue('#verba-translate-tagged-content', settings.translateTaggedContent);
    const taggedContentStatus = document.querySelector('#verba-translate-tagged-content-status');
    if (taggedContentStatus) taggedContentStatus.textContent = settings.translateTaggedContent ? 'ON' : 'OFF';

    setCheckedValue('#verba-relation-temperature-enabled', settings.relationTemperatureEnabled);
    setRadioGroupValue('verba-relation-temperature', settings.relationTemperature);
    setRadioGroupValue('verba-narration-localization-level', settings.narrationLocalizationLevel);
    setRadioGroupValue('verba-dialogue-localization-level', settings.dialogueLocalizationLevel);
    const fineTuningControls = document.querySelector('#verba-fine-tuning-controls');
    fineTuningControls?.classList.toggle('verba-control-disabled', !settings.relationTemperatureEnabled);
    fineTuningControls?.querySelectorAll('input').forEach(input => {
        input.disabled = !settings.relationTemperatureEnabled;
    });

    setControlValue('#verba-dialogue-ending-preferred', settings.dialogueEndingPreferred);
    setControlValue('#verba-dialogue-ending-avoid', settings.dialogueEndingAvoid);
    setControlValue('#verba-dialogue-ending-strength', settings.dialogueEndingStrength);
    setCheckedValue('#verba-dialogue-ending-repetition-reduction', settings.dialogueEndingRepetitionReduction);

    setControlValue('#verba-expression-emphasis', settings.expressionEmphasisTaste);
    setControlValue('#verba-expression-disfluency', settings.expressionDisfluencyTaste);
    setControlValue('#verba-expression-idiom', settings.expressionIdiomMetaphorTaste);

    setCheckedValue('#verba-korean-flavor-enabled', settings.koreanFlavorEnabled);
    setControlValue('#verba-korean-flavor-rhythm', settings.koreanFlavorDialogueRhythm);
    setControlValue('#verba-korean-flavor-pronoun', settings.koreanFlavorPronounOmission);
    setControlValue('#verba-korean-flavor-profanity', settings.koreanFlavorProfanityTone);
    setControlValue('#verba-korean-flavor-interjection', settings.koreanFlavorInterjectionTone);
    setControlValue('#verba-korean-flavor-meme', settings.koreanFlavorMemeDensity);
    setCheckedValue('#verba-korean-flavor-referent-repeat', settings.koreanFlavorReduceReferentRepetition);

    setCheckedValue('#verba-english-flavor-enabled', settings.englishFlavorEnabled);
    setControlValue('#verba-english-flavor-rhythm', settings.englishFlavorDialogueRhythm);
    setControlValue('#verba-english-flavor-conversation', settings.englishFlavorConversationNaturalization);
    setControlValue('#verba-english-flavor-slang', settings.englishFlavorSlangDensity);
    setControlValue('#verba-english-flavor-profanity', settings.englishFlavorProfanityTone);
    setControlValue('#verba-english-flavor-interjection', settings.englishFlavorInterjectionTone);
    setControlValue('#verba-english-flavor-meme', settings.englishFlavorMemeDensity);
    setCheckedValue('#verba-english-flavor-referent-repeat', settings.englishFlavorReduceReferentRepetition);
    setCheckedValue('#verba-chuseok-galbwae-all', settings.chuseokGalbwaeScope === 'all');
    setCheckedValue('#verba-chuseok-galbwae-dialogue-inner', settings.chuseokGalbwaeScope === 'dialogueInner');

    // Sync moved general controls explicitly; developer refresh only rebuilds its own panel.
    setCheckedValue('#verba-developer-mad-korean-enabled', settings.developerMadKoreanOutputEnabled);
    setCheckedValue('#verba-developer-hongjin-enabled', settings.developerHongjinFlavorEnabled);
    setControlValue('#verba-developer-mad-korean-target-user-register', settings.developerMadKoreanTargetToUserRegister);
    setControlValue('#verba-developer-mad-korean-user-target-register', settings.developerMadKoreanUserToTargetRegister);
    setControlValue('#verba-developer-hongjin-transcreation', settings.developerHongjinTranscreation);
    setControlValue('#verba-developer-hongjin-profanity', settings.developerHongjinProfanity);
    setControlValue('#verba-developer-hongjin-teasing', settings.developerHongjinTeasing);
    setControlValue('#verba-developer-hongjin-vulgarity', settings.developerHongjinVulgarity);
    setControlValue('#verba-developer-hongjin-playfulness', settings.developerHongjinPlayfulness);
    setControlValue('#verba-developer-hongjin-age-band', settings.developerHongjinAgeBand);
    setControlValue('#verba-developer-hongjin-oppa-frequency', settings.developerHongjinOppaFrequency);

    setControlValue('#verba-developer-output-split-count', settings.developerOutputSplitCount);
    setCheckedValue('#verba-developer-relationship-enabled', settings.developerRelationshipExperimentEnabled);
    setControlValue('#verba-developer-speech-distance', settings.developerSpeechDistance);
    setControlValue('#verba-developer-target-user-register', settings.developerTargetToUserRegister);
    setControlValue('#verba-developer-target-other-register', settings.developerTargetToOtherRegister);
    setControlValue('#verba-developer-user-target-register', settings.developerUserToTargetRegister);
    setControlValue('#verba-developer-user-other-register', settings.developerUserToOtherRegister);
    setControlValue('#verba-developer-target-user-address', settings.developerTargetToUserAddress);
    setControlValue('#verba-developer-target-user-address-strength', settings.developerTargetToUserAddressStrength);
    setControlValue('#verba-developer-target-user-address-frequency', settings.developerTargetToUserAddressFrequency);

    if (appliedDeveloperSettings) setCheckedValue('#verba-deepseek-enabled', settings.developerDeepseekKoreanEnabled);
    if (appliedDeveloperSettings) setCheckedValue('#verba-second-translation-enabled', settings.developerSecondTranslationEnabled);
    syncDeveloperQualityControls(document.querySelector('#verba-settings'));
    if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
}

function defaultPromptPresetTranslationSettingsSnapshot() {
    return normalizedPromptPresetTranslationSettings({
        ...DEFAULT_SETTINGS,
        developerSettings: currentPromptPresetDeveloperSettingsSnapshot(DEFAULT_SETTINGS),
    });
}

function resetPromptPresetWorkspace(scope = PROMPT_PRESET_SCOPE_PROMPTS) {
    const resetScope = scope === PROMPT_PRESET_SCOPE_TRANSLATION
        ? PROMPT_PRESET_SCOPE_TRANSLATION
        : PROMPT_PRESET_SCOPE_PROMPTS;

    clearTimeout(promptEditorBackupTimer);
    promptEditorBackupTimer = null;

    const resetPreset = {
        globalPrompt: '',
        globalPromptEnabled: DEFAULT_SETTINGS.globalPromptEnabled !== false,
        allDialoguePrompt: '',
        allDialoguePromptEnabled: DEFAULT_SETTINGS.allDialoguePromptEnabled !== false,
        dialoguePrompt: '',
        dialoguePromptEnabled: DEFAULT_SETTINGS.dialoguePromptEnabled !== false,
        otherDialoguePrompt: '',
        otherDialoguePromptEnabled: DEFAULT_SETTINGS.otherDialoguePromptEnabled !== false,
        saveScope: resetScope,
        translationSettings: resetScope === PROMPT_PRESET_SCOPE_TRANSLATION
            ? defaultPromptPresetTranslationSettingsSnapshot()
            : null,
    };

    settings.selectedPromptPresetId = '';
    setPromptFieldsFromPreset(resetPreset);

    const select = document.querySelector('#verba-prompt-preset-select');
    if (select instanceof HTMLSelectElement) select.value = '';

    const name = document.querySelector('#verba-prompt-preset-name');
    if (
        name instanceof HTMLInputElement
        || name instanceof HTMLTextAreaElement
    ) {
        name.value = '';
    }

    const scopeSelect = document.querySelector('#verba-prompt-preset-save-scope');
    if (scopeSelect instanceof HTMLSelectElement) scopeSelect.value = resetScope;

    renderPromptPresetManager('');
    renderPromptConflictInspector();
    if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();

    notify(
        resetScope === PROMPT_PRESET_SCOPE_TRANSLATION
            ? '새로 시작했어요. 프롬프트와 번역 설정을 기본값으로 초기화했습니다.'
            : '새로 시작했어요. 프롬프트만 비우고 번역 설정은 그대로 유지했습니다.',
        'success',
    );
}

function requestPromptPresetNewStartScope() {
    if (document.querySelector('#verba-prompt-new-start-overlay')) return Promise.resolve(null);

    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.id = 'verba-prompt-new-start-overlay';
        overlay.className = 'verba-overlay verba-prompt-new-start-overlay';
        if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');

        overlay.innerHTML = `
            <section class="verba-modal verba-prompt-new-start-modal" role="dialog" aria-modal="true" aria-labelledby="verba-prompt-new-start-title">
                <header class="verba-modal-header">
                    <strong id="verba-prompt-new-start-title">새로 시작</strong>
                    <button type="button" class="verba-close" aria-label="닫기">✕</button>
                </header>

                <div class="verba-help verba-prompt-new-start-help">
                    현재 편집 중인 값을 기본 상태로 되돌립니다.<br>
                    저장된 프리셋 자체는 삭제하거나 수정하지 않습니다.
                </div>

                <div class="verba-prompt-new-start-actions">
                    <button type="button" class="menu_button" data-verba-new-start-scope="prompts">
                        <b>프롬프트만 초기화</b>
                        <small>4개 프롬프트를 비우고 슬롯 ON/OFF만 기본값으로 복원<br>번역 설정은 현재 값 유지</small>
                    </button>

                    <button type="button" class="menu_button" data-verba-new-start-scope="prompts_translation">
                        <b>프롬프트 + 번역 설정 초기화</b>
                        <small>프롬프트 + 번역 스타일 · 개발자 기능 · 현재 기본 번역 지침을 기본값으로 복원<br>개발자 잠금과 기본 지침 전용 프리셋 목록은 유지</small>
                    </button>
                </div>
            </section>`;

        document.documentElement.append(overlay);

        const forcedOverlayStyles = {
            position: 'fixed',
            inset: '0',
            width: '100vw',
            height: '100dvh',
            margin: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: 'none',
            zIndex: '2147483646',
        };
        Object.entries(forcedOverlayStyles).forEach(([property, value]) => {
            overlay.style.setProperty(
                property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`),
                value,
                'important',
            );
        });

        try {
            overlay.showPopover?.();
        } catch {
            // Fixed-position fallback.
        }

        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            try {
                overlay.hidePopover?.();
            } catch {
                // It may already be outside the popover top layer.
            }
            overlay.remove();
            resolve(value);
        };

        overlay.querySelector('.verba-close')?.addEventListener('click', () => finish(null));
        overlay.querySelectorAll('[data-verba-new-start-scope]').forEach(button => {
            button.addEventListener('click', () => {
                const value = button.dataset.verbaNewStartScope === PROMPT_PRESET_SCOPE_TRANSLATION
                    ? PROMPT_PRESET_SCOPE_TRANSLATION
                    : PROMPT_PRESET_SCOPE_PROMPTS;
                finish(value);
            });
        });
        overlay.addEventListener('click', event => {
            if (event.target === overlay) finish(null);
        });
        overlay.addEventListener('keydown', event => {
            if (event.key === 'Escape') finish(null);
        });
    });
}

function setPromptFieldsFromPreset(preset) {
    if (!preset) return;
    settings.globalPrompt = String(preset.globalPrompt || '');
    settings.globalPromptEnabled = preset.globalPromptEnabled !== false;
    settings.allDialoguePrompt = String(preset.allDialoguePrompt || '');
    settings.allDialoguePromptEnabled = preset.allDialoguePromptEnabled !== false;
    settings.dialoguePrompt = String(preset.dialoguePrompt || '');
    settings.dialoguePromptEnabled = preset.dialoguePromptEnabled !== false;
    settings.otherDialoguePrompt = String(preset.otherDialoguePrompt || '');
    settings.otherDialoguePromptEnabled = preset.otherDialoguePromptEnabled !== false;

    const values = {
        '#verba-global-prompt': settings.globalPrompt,
        '#verba-all-dialogue-prompt': settings.allDialoguePrompt,
        '#verba-dialogue-prompt': settings.dialoguePrompt,
        '#verba-other-dialogue-prompt': settings.otherDialoguePrompt,
    };
    for (const [selector, value] of Object.entries(values)) {
        const field = document.querySelector(selector);
        if (field) field.value = value;
    }
    syncPromptSlotUi();

    const saveScope = normalizedPromptPresetSaveScope(preset.saveScope, preset.translationSettings);
    const scopeSelect = document.querySelector('#verba-prompt-preset-save-scope');
    if (scopeSelect instanceof HTMLSelectElement) scopeSelect.value = saveScope;

    if (saveScope === PROMPT_PRESET_SCOPE_TRANSLATION && preset.translationSettings) {
        applyPromptPresetTranslationSettings(preset.translationSettings);
    }

    saveSettings();
    renderPromptConflictInspector();
}

function optionLabel(options, value, fallback = '기본') {
    return options.find(option => option.value === value)?.label || fallback;
}

function compactLines(value) {
    return String(value || '')
        .split(/\r?\n/u)
        .map(line => line.trim())
        .filter(Boolean);
}

function currentRulesPromptSlotMarkup(label, text, enabled) {
    const content = String(text || '').trim();
    const actuallyApplied = enabled && Boolean(content);
    const state = !enabled ? 'OFF · 제외' : content ? 'ON · 적용' : 'ON · 비어 있음';
    return `<section class="verba-current-rule-card ${actuallyApplied ? 'is-active' : 'is-muted'}">
        <div class="verba-current-rule-card-head">
            <b>${escapeHtml(label)}</b>
            <span>${escapeHtml(state)}</span>
        </div>
        ${content ? `<pre>${escapeHtml(content)}</pre>` : ''}
    </section>`;
}

function currentRulesSimpleCard(title, rows = []) {
    const valid = rows.filter(row => row && row[1] !== undefined && row[1] !== null && String(row[1]) !== '');
    return `<section class="verba-current-rule-card">
        <div class="verba-current-rule-card-head"><b>${escapeHtml(title)}</b></div>
        <div class="verba-current-rule-lines">
            ${valid.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join('')}
        </div>
    </section>`;
}

function renderCurrentAppliedRules() {
    const host = document.querySelector('#verba-current-rules-content');
    if (!host) return;

    if (minimalOutputEnabled(settings)) {
        host.innerHTML = currentRulesSimpleCard('최소 프롬프트 실험 · 출력/전체 재번역', [
            ['처리 방식', outputSplitCount(settings) > 1 ? `${outputSplitCount(settings)}분할 동시 번역` : '분할 안 함'],
            ['직접 지침', settings.developerMinimalPrompt.trim() || '자연스럽게 한국어로 번역하라.'],
            ['함께 전송', '최소 JSON·구간·보호 토큰 규칙, 원문, 이름 토큰 대응표(있을 때), 이번 재번역 요구사항(있을 때)'],
            ['일시 제외', '기존 프롬프트·한출/홍진·미세조정·금지어·화자 분류·용어 계획·AI 검수'],
            ['유지', '이름 고정·원문 연결·코드 보호·형식 오류 복구. 인풋/선택 재번역은 기존 설정 적용'],
        ]);
        return;
    }

    const relationEnabled = settings.relationTemperatureEnabled !== false;
    const relationLabel = optionLabel(RELATION_TEMPERATURE_OPTIONS, settings.relationTemperature);
    const narrationLocalization = optionLabel(LOCALIZATION_LEVEL_OPTIONS, settings.narrationLocalizationLevel);
    const dialogueLocalization = optionLabel(LOCALIZATION_LEVEL_OPTIONS, settings.dialogueLocalizationLevel);

    const emphasisLabels = {
        default: '기본 · 추가 지시 없음',
        source: '원문대로',
        natural: '자연스럽게',
        active: '적극적으로',
    };
    const disfluencyLabels = {
        default: '기본 · 추가 지시 없음',
        clean: '정리해서 번역',
        natural: '자연스럽게 보존',
        active: '적극 보존',
    };
    const idiomLabels = {
        default: '기본 · 추가 지시 없음',
        meaning: '뜻 중심',
        balanced: '균형',
        koreanized: '한국식 네이티브화',
        sourceCulture: '원문화·비유 결 보존',
    };

    const koreanRhythm = { default: '기본', short: '짧고 툭툭', balanced: '자연스러운 보통', smooth: '길고 매끄럽게' };
    const koreanPronoun = { default: '기본', preserve: '원문 지칭 비교적 유지', natural: '자연스러우면 생략', active: '한국어답게 적극 생략' };
    const koreanProfanity = { default: '기본', dry: '건조하게', blunt: '직설적·거칠게', lowSlang: '인터넷식 표현 적게', restrained: '비속어 최소화' };
    const interjection = { default: '기본', natural: '자연스럽게', restrained: '담백하게', lively: '생동감 있게' };
    const meme = { default: '기본', light: '살짝', natural: '자연스럽게', active: '적극적으로' };

    const englishRhythm = { default: '기본', short: '짧고 툭툭', balanced: '자연스러운 보통', smooth: '길고 매끄럽게' };
    const englishConversation = { default: '기본', natural: '자연스럽게', active: '적극적으로' };
    const englishSlang = { default: '기본', low: '적게', natural: '자연스럽게', active: '적극적으로' };
    const englishProfanity = { default: '기본', dry: '건조하게', blunt: '직설적·거칠게', everyday: '일상적인 영어권 느낌', lowSlang: '인터넷·밈식 표현 적게', restrained: '비속어 최소화' };

    const endingPreferred = compactLines(settings.dialogueEndingPreferred);
    const endingAvoid = compactLines(settings.dialogueEndingAvoid);
    const banned = compactLines(settings.bannedWords);
    const priority = normalizeTranslationRuleOrder(settings.translationRuleOrder)
        .map(key => TRANSLATION_RULE_DEFINITIONS.find(item => item.key === key)?.label || key)
        .join(' → ');

    host.innerHTML = `
        <div class="verba-current-rules-note">현재 아웃풋 E→K 번역에 적용되는 사용자 규칙을 정리해서 보여줍니다. 인풋 K→E 자동번역 규칙은 포함하지 않으며 API 호출도 하지 않습니다.</div>

        ${deepseekKoreanEnabled(settings) ? currentRulesSimpleCard('딥식 번역 지침 · 일반 설정 함께 적용', [
            ['번역 지침', deepseekKoreanPrompt(settings)],
            ['함께 적용', '일반 베르바의 활성 프롬프트·맛·미세조정·금지어·일회성 요구사항·AI 후검수'],
            ['우선순위', '기존 적용 범위와 우선순위 유지 · 미친 한출/갈봬의 한국어 전용 규칙도 유지'],
        ]) : ''}
        <div class="verba-current-rule-grid">
            ${currentRulesPromptSlotMarkup('전체 번역 전역 프롬프트', settings.globalPrompt, settings.globalPromptEnabled !== false)}
            ${currentRulesPromptSlotMarkup('모든 대사 공통 프롬프트', settings.allDialoguePrompt, settings.allDialoguePromptEnabled !== false)}
            ${currentRulesPromptSlotMarkup('캐릭터 대사 전용 프롬프트', settings.dialoguePrompt, settings.dialoguePromptEnabled !== false)}
            ${currentRulesPromptSlotMarkup('NPC·USER 대사 전용 프롬프트', settings.otherDialoguePrompt, settings.otherDialoguePromptEnabled !== false)}

            ${currentRulesSimpleCard('관계·현지화', [
                ['상태', relationEnabled ? 'ON' : 'OFF'],
                ['관계 온도', relationEnabled ? relationLabel : '적용 안 함'],
                ['서술 현지화', relationEnabled ? narrationLocalization : '적용 안 함'],
                ['대사 현지화', relationEnabled ? dialogueLocalization : '적용 안 함'],
            ])}

            ${currentRulesSimpleCard('대사 말끝 취향 · 캐릭터 대사', [
                ['선호 표현', endingPreferred.length ? endingPreferred.join(' / ') : '없음'],
                ['회피 표현', endingAvoid.length ? endingAvoid.join(' / ') : '없음'],
                ['적용 강도', ({ light: '약하게', normal: '보통', strong: '강하게' })[settings.dialogueEndingStrength] || '보통'],
                ['반복 줄이기', settings.dialogueEndingRepetitionReduction !== false ? 'ON' : 'OFF'],
            ])}

            ${currentRulesSimpleCard('표현 디테일', [
                ['강조 표현', emphasisLabels[settings.expressionEmphasisTaste] || '기본 · 추가 지시 없음'],
                ['말더듬·늘임·끊김', disfluencyLabels[settings.expressionDisfluencyTaste] || '기본 · 추가 지시 없음'],
                ['관용구·비유', idiomLabels[settings.expressionIdiomMetaphorTaste] || '기본 · 추가 지시 없음'],
            ])}

            ${currentRulesSimpleCard('한캐의 맛', settings.koreanFlavorEnabled === true ? [
                ['상태', 'ON'],
                ['대사 호흡', koreanRhythm[settings.koreanFlavorDialogueRhythm] || '기본'],
                ['주어·대명사', koreanPronoun[settings.koreanFlavorPronounOmission] || '기본'],
                ['욕설 결', koreanProfanity[settings.koreanFlavorProfanityTone] || '기본'],
                ['감탄사', interjection[settings.koreanFlavorInterjectionTone] || '기본'],
                ['인터넷 밈', meme[settings.koreanFlavorMemeDensity] || '기본'],
                ['반복 지칭 줄이기', settings.koreanFlavorReduceReferentRepetition !== false ? 'ON' : 'OFF'],
            ] : [['상태', 'OFF']])}

            ${currentRulesSimpleCard('영캐의 맛', settings.englishFlavorEnabled === true ? [
                ['상태', 'ON'],
                ['대사 호흡', englishRhythm[settings.englishFlavorDialogueRhythm] || '기본'],
                ['영어권 회화 자연화', englishConversation[settings.englishFlavorConversationNaturalization] || '기본'],
                ['슬랭·구어체', englishSlang[settings.englishFlavorSlangDensity] || '기본'],
                ['욕설 결', englishProfanity[settings.englishFlavorProfanityTone] || '기본'],
                ['감탄사', interjection[settings.englishFlavorInterjectionTone] || '기본'],
                ['인터넷 밈', meme[settings.englishFlavorMemeDensity] || '기본'],
                ['지칭 반복 줄이기', settings.englishFlavorReduceReferentRepetition !== false ? 'ON' : 'OFF'],
            ] : [['상태', 'OFF']])}

            ${currentRulesSimpleCard('추석 갈봬체', [
                ['상태', settings.developerMode && settings.chuseokGalbwaeScope !== 'off' ? 'ON' : 'OFF'],
                ['적용 범위', !settings.developerMode
                    ? '개발자 모드 꺼짐'
                    : settings.chuseokGalbwaeScope === 'all'
                    ? '일반 서술 + 직접 대사 + Inner_Info 속마음'
                    : settings.chuseokGalbwaeScope === 'dialogueInner'
                        ? '직접 대사 + Inner_Info 속마음'
                        : '적용 안 함'],
                ['제외', 'Info_panel · 날짜 · 날씨 · 장소 · 이름 · 숫자 · 코드'],
            ])}

            ${currentRulesSimpleCard('신입 챗시 전용', [
                ['상태', settings.beginnerCharacterGuideEnabled ? 'ON' : 'OFF'],
                ['성격', settings.beginnerCharacterGuideEnabled
                    ? ([
                        settings.beginnerPersonalityTraits
                            .map(value => BEGINNER_PERSONALITY_OPTIONS.find(option => option.value === value)?.label)
                            .filter(Boolean).join(' · '),
                        settings.beginnerPersonalityCustom ? `직접 입력: ${settings.beginnerPersonalityCustom}` : '',
                    ].filter(Boolean).join(' / ') || '선택 없음')
                    : '적용 안 함'],
                ['말투', settings.beginnerCharacterGuideEnabled
                    ? ([
                        settings.beginnerSpeechStyles
                            .map(value => BEGINNER_SPEECH_STYLE_OPTIONS.find(option => option.value === value)?.label)
                            .filter(Boolean).join(' · '),
                        settings.beginnerSpeechCustom ? `직접 입력: ${settings.beginnerSpeechCustom}` : '',
                    ].filter(Boolean).join(' / ') || '선택 없음')
                    : '적용 안 함'],
                ['대화 태도', settings.beginnerCharacterGuideEnabled
                    ? (settings.beginnerConversationAttitudes
                        .map(value => BEGINNER_CONVERSATION_ATTITUDE_OPTIONS.find(option => option.value === value)?.label)
                        .filter(Boolean).join(' · ') || '선택 없음')
                    : '적용 안 함'],
                ['연령대', settings.beginnerCharacterGuideEnabled
                    ? (BEGINNER_AGE_OPTIONS.find(option => option.value === settings.beginnerAgeBand)?.label || '미지정')
                    : '적용 안 함'],
                ['적용 범위', settings.beginnerCharacterGuideEnabled ? '현재 캐릭터 직접 대사만' : '적용 안 함'],
            ])}

            ${currentRulesSimpleCard('기타 적용 규칙', [
                ['인풋 회화 자연화', '기본 적용'],
                ['금지어', banned.length ? `${banned.length}개 · ${banned.join(' / ')}` : '없음'],
                ['우선순위', priority],
                ['AI 후검수', POST_REVIEW_CHECKS.filter(x => normalizePostReview(settings.aiPostReview)[x.key]).map(x => x.label).join(' · ') || 'OFF'],
                ['압축 프롬프트 테스트', settings.developerMode && settings.developerCompressedPromptEnabled === true ? 'ON' : 'OFF'],
                ['xxx미친압축xxx', settings.developerMode && settings.developerExtremeCompressedPromptEnabled === true ? 'ON' : 'OFF'],
                ['미친 한출의 맛', settings.developerMadKoreanOutputEnabled ? 'ON' : 'OFF'],
                ['캐릭터 → USER 말투', madKoreanExclusiveMode()
                    ? (DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.find(option => option.value === settings.developerMadKoreanTargetToUserRegister)?.label || '원문·문맥')
                    : '적용 안 함'],
                ['USER → 캐릭터 말투', madKoreanExclusiveMode()
                    ? (DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.find(option => option.value === settings.developerMadKoreanUserToTargetRegister)?.label || '원문·문맥')
                    : '적용 안 함'],
                ['김홍진의 맛', settings.developerHongjinFlavorEnabled ? 'ON' : 'OFF'],
                ['김홍진 연령대', settings.developerHongjinFlavorEnabled
                    ? (DEVELOPER_HONGJIN_AGE_OPTIONS.find(option => option.value === settings.developerHongjinAgeBand)?.label || '미지정')
                    : '적용 안 함'],
                ['김홍진 오빠 자칭', settings.developerHongjinFlavorEnabled
                    ? (DEVELOPER_HONGJIN_OPPA_FREQUENCY_OPTIONS.find(option => option.value === settings.developerHongjinOppaFrequency)?.label || '사용 안 함')
                    : '적용 안 함'],
                ['E→K 프롬프트 전송', madKoreanExclusiveMode()
                    ? `미친 한출${settings.developerHongjinFlavorEnabled ? ' + 김홍진의 맛' : ''}${settings.koreanFlavorEnabled ? ' + 한캐의 맛' : ''} · 체크된 프롬프트·설정 함께 적용${settings.developerMode && settings.developerExtremeCompressedPromptEnabled ? ' · 미친압축' : settings.developerMode && settings.developerCompressedPromptEnabled ? ' · 압축 테스트' : ''}`
                    : (settings.developerMode && (settings.developerCompressedPromptEnabled || settings.developerExtremeCompressedPromptEnabled)
                        ? `기존 설정 전체 적용 · ${settings.developerExtremeCompressedPromptEnabled ? '미친압축' : '압축 테스트'}`
                        : '기존 설정 전체 적용')],
            ])}
        </div>`;
}

function currentCharacterReference() {
    const context = liveContext();
    if (context.characterId === undefined || context.characterId === null || context.characterId === '') return null;
    const characterId = Number(context.characterId);
    if (!Number.isInteger(characterId) || characterId < 0) return null;
    const character = context.characters?.[characterId];
    return character ? { context, characterId, character } : null;
}

function allCharacterNameLockGroups() {
    const context = liveContext();
    const characters = Array.isArray(context.characters) ? context.characters : [];
    return characters.flatMap((character, characterId) => {
        if (!character) return [];
        const rows = normalizedCharacterNameLocks(character);
        if (!rows.length) return [];
        return [{
            reference: { context, characterId, character },
            characterName: String(character.name ?? character.data?.name ?? `캐릭터 ${characterId + 1}`),
            rows,
        }];
    });
}

function normalizedCharacterNameLocks(character = currentCharacterReference()?.character) {
    const rows = character?.data?.extensions?.[CHARACTER_FIELD_KEY]?.nameLocks;
    if (!Array.isArray(rows)) return [];
    const result = [];
    const seen = new Set();
    for (const row of rows) {
        const source = String(row?.source || '').trim();
        const target = String(row?.target || '').trim();
        if (!source || !target || source.length > 120 || target.length > 120) continue;
        const key = source.toLocaleLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({ source, target });
    }
    return result;
}

function effectiveNameLocks(character = currentCharacterReference()?.character) {
    return mergeNameLocks(settings.globalNameLocks, normalizedCharacterNameLocks(character));
}

async function saveGlobalNameLock(source, target) {
    settings.globalNameLocks = upsertGlobalNameLock(settings.globalNameLocks, source, target);
    saveSettings();
}

async function deleteGlobalNameLock(source) {
    settings.globalNameLocks = mergeNameLocks(settings.globalNameLocks)
        .filter(row => row.source.toLocaleLowerCase() !== String(source).trim().toLocaleLowerCase());
    saveSettings();
}

async function writeCharacterNameLocks(reference, rows) {
    if (!reference) throw new Error('개별 캐릭터 채팅에서만 이름을 고정할 수 있습니다.');
    if (typeof reference.context.writeExtensionField !== 'function') {
        throw new Error('현재 SillyTavern에서 캐릭터 확장 데이터 저장을 지원하지 않습니다.');
    }

    const existing = reference.character.data?.extensions?.[CHARACTER_FIELD_KEY];
    const field = existing && typeof existing === 'object' && !Array.isArray(existing)
        ? { ...existing }
        : {};
    field.nameLocks = rows;
    await reference.context.writeExtensionField(reference.characterId, CHARACTER_FIELD_KEY, field);

    if (!reference.character.data || typeof reference.character.data !== 'object') reference.character.data = {};
    if (!reference.character.data.extensions || typeof reference.character.data.extensions !== 'object') {
        reference.character.data.extensions = {};
    }
    reference.character.data.extensions[CHARACTER_FIELD_KEY] = field;
}

async function saveCharacterNameLock(source, target, reference = currentCharacterReference()) {
    if (!reference) throw new Error('개별 캐릭터 채팅에서만 이름을 고정할 수 있습니다.');
    const sourceName = String(source || '').trim();
    const targetName = String(target || '').trim();
    if (!sourceName || !targetName) throw new Error('원문 이름과 고정 표기를 모두 입력해 주세요.');
    if (sourceName.length > 120 || targetName.length > 120 || /[\r\n]/.test(sourceName + targetName)) {
        throw new Error('이름은 줄바꿈 없이 120자 이내로 입력해 주세요.');
    }

    const rows = normalizedCharacterNameLocks(reference.character)
        .filter(row => row.source.toLocaleLowerCase() !== sourceName.toLocaleLowerCase());
    rows.push({ source: sourceName, target: targetName });
    await writeCharacterNameLocks(reference, rows);
}

async function deleteCharacterNameLock(source, reference = currentCharacterReference()) {
    const sourceName = String(source || '').trim();
    if (!sourceName) throw new Error('삭제할 원문 이름이 없습니다.');
    const rows = normalizedCharacterNameLocks(reference?.character)
        .filter(row => row.source.toLocaleLowerCase() !== sourceName.toLocaleLowerCase());
    await writeCharacterNameLocks(reference, rows);
}

function scheduleChatSave(chatReference) {
    clearTimeout(chatSaveTimer);
    chatSaveTimer = setTimeout(() => {
        chatSaveTimer = null;
        const context = liveContext();
        if (context.chat !== chatReference) return;
        try {
            context.saveChat?.()?.catch?.(error => console.warn('[베르바] 채팅 저장 실패', error));
        } catch (error) {
            console.warn('[베르바] 채팅 저장 실패', error);
        }
    }, 250);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function normalizedTranslationTuning(value = {}) {
    const relationTemperatureEnabled = typeof value.relationTemperatureEnabled === 'boolean'
        ? value.relationTemperatureEnabled
        : settings.relationTemperatureEnabled !== false;
    const relationTemperature = RELATION_TEMPERATURE_OPTIONS.some(option => option.value === value.relationTemperature)
        ? value.relationTemperature
        : settings.relationTemperature;
    const legacyLocalizationLevel = LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === value.localizationLevel)
        ? value.localizationLevel
        : null;
    const narrationLocalizationLevel = LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === value.narrationLocalizationLevel)
        ? value.narrationLocalizationLevel
        : legacyLocalizationLevel || settings.narrationLocalizationLevel;
    const dialogueLocalizationLevel = LOCALIZATION_LEVEL_OPTIONS.some(option => option.value === value.dialogueLocalizationLevel)
        ? value.dialogueLocalizationLevel
        : legacyLocalizationLevel || settings.dialogueLocalizationLevel;
    return {
        relationTemperatureEnabled,
        relationTemperature,
        narrationLocalizationLevel,
        dialogueLocalizationLevel,
    };
}

function tuningChoiceMarkup(name, options, selected) {
    return `<div class="verba-tuning-options" role="radiogroup">
        ${options.map(option => `
            <label>
                <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(option.value)}" ${option.value === selected ? 'checked' : ''}>
                <span>${escapeHtml(option.label)}</span>
            </label>
        `).join('')}
    </div>`;
}

function normalizeTranslationRuleOrder(value) {
    const allowed = new Set(DEFAULT_TRANSLATION_RULE_ORDER);
    const ordered = [];
    for (const key of Array.isArray(value) ? value : []) {
        const normalized = String(key || '');
        if (!allowed.has(normalized) || ordered.includes(normalized)) continue;
        ordered.push(normalized);
    }
    for (const key of DEFAULT_TRANSLATION_RULE_ORDER) {
        if (!ordered.includes(key)) ordered.push(key);
    }
    return ordered;
}

function renderTranslationRuleOrder() {
    const host = document.querySelector('#verba-rule-priority-list');
    if (!host) return;
    settings.translationRuleOrder = normalizeTranslationRuleOrder(settings.translationRuleOrder);
    host.innerHTML = settings.translationRuleOrder.map((key, index, order) => {
        const definition = TRANSLATION_RULE_DEFINITIONS.find(item => item.key === key);
        return `<div class="verba-rule-priority-row" data-rule-key="${escapeHtml(key)}">
            <b>${index + 1}</b>
            <span>${escapeHtml(definition?.label || key)}</span>
            <div class="verba-rule-priority-actions">
                <button type="button" class="menu_button verba-rule-move-up" aria-label="위로 이동" ${index === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="menu_button verba-rule-move-down" aria-label="아래로 이동" ${index === order.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
        </div>`;
    }).join('');
}

function emptyProfileStat() {
    return {
        requests: 0,
        successes: 0,
        failures: 0,
        totalMs: 0,
        retries: 0,
        fallbacks: 0,
        outputJobs: 0,
        outputSuccesses: 0,
        outputFailures: 0,
        outputTotalMs: 0,
        lastOutputMs: 0,
    };
}

function normalizeProfileStats(value) {
    const source = value && typeof value === 'object' ? value : {};
    return Object.fromEntries(['A', 'B', 'C'].map(slot => {
        const raw = source[slot] && typeof source[slot] === 'object' ? source[slot] : {};
        const stat = emptyProfileStat();
        for (const key of Object.keys(stat)) {
            stat[key] = Math.max(0, Number(raw[key]) || 0);
        }
        return [slot, stat];
    }));
}

function loadLocalProfileStats(fallback = null) {
    let stored = null;
    try {
        const raw = globalThis.localStorage?.getItem(PROFILE_STATS_STORAGE_KEY);
        if (raw) stored = JSON.parse(raw);
    } catch (error) {
        console.warn('[베르바] 프로필 성능 기록 로컬 불러오기 실패', error);
    }

    const normalized = normalizeProfileStats(stored ?? fallback);
    try {
        globalThis.localStorage?.setItem(PROFILE_STATS_STORAGE_KEY, JSON.stringify(normalized));
    } catch (error) {
        console.warn('[베르바] 프로필 성능 기록 로컬 저장 실패', error);
    }
    return normalized;
}

function saveLocalProfileStats() {
    profileStatsState = normalizeProfileStats(profileStatsState);
    try {
        globalThis.localStorage?.setItem(PROFILE_STATS_STORAGE_KEY, JSON.stringify(profileStatsState));
    } catch (error) {
        console.warn('[베르바] 프로필 성능 기록 로컬 저장 실패', error);
    }
}

function profileSlotForId(profileId) {
    const id = String(profileId || '');
    return configuredProfiles().find(profile => profile.id === id)?.slot || 'A';
}

function recordProfileAttempt(slot, { success, elapsedMs, retry = false, fallback = false } = {}) {
    const normalizedSlot = ['A', 'B', 'C'].includes(slot) ? slot : 'A';
    profileStatsState = normalizeProfileStats(profileStatsState);
    const stat = profileStatsState[normalizedSlot];
    stat.requests += 1;
    stat.totalMs += Math.max(0, Math.round(Number(elapsedMs) || 0));
    if (success) stat.successes += 1;
    else stat.failures += 1;
    if (retry) stat.retries += 1;
    if (fallback && success) stat.fallbacks += 1;
    saveLocalProfileStats();
    renderProfileStats();
}

function recordOutputTranslation(slot, { success, elapsedMs } = {}) {
    const normalizedSlot = ['A', 'B', 'C'].includes(slot) ? slot : 'A';
    profileStatsState = normalizeProfileStats(profileStatsState);
    const stat = profileStatsState[normalizedSlot];
    const measuredMs = Math.max(0, Math.round(Number(elapsedMs) || 0));
    stat.outputJobs += 1;
    stat.outputTotalMs += measuredMs;
    stat.lastOutputMs = measuredMs;
    if (success) stat.outputSuccesses += 1;
    else stat.outputFailures += 1;
    saveLocalProfileStats();
    renderProfileStats();
}

async function copyText(value) {
    const text = String(value ?? '');
    let clipboardError = null;
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return;
        } catch (error) {
            clipboardError = error;
        }
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '0';
    textarea.style.top = '0';
    textarea.style.width = '1px';
    textarea.style.height = '1px';
    textarea.style.padding = '0';
    textarea.style.border = '0';
    textarea.style.opacity = '0.01';
    textarea.style.pointerEvents = 'none';
    textarea.style.fontSize = '16px';
    document.documentElement.append(textarea);
    try {
        textarea.focus({ preventScroll: true });
    } catch {
        textarea.focus();
    }
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    let copied = false;
    try {
        copied = Boolean(document.execCommand?.('copy'));
    } catch {
        copied = false;
    }
    textarea.remove();
    if (!copied) {
        throw new Error(
            clipboardError
                ? `클립보드 권한이 거부되었고 호환 복사도 실패했습니다: ${errorText(clipboardError)}`
                : '클립보드 복사를 지원하지 않는 환경입니다.',
        );
    }
}

function renderProfileStats() {
    const content = document.querySelector('#verba-profile-stats-content');
    if (!content) return;
    profileStatsState = normalizeProfileStats(profileStatsState);
    content.innerHTML = ['A', 'B', 'C'].map(slot => {
        const stat = profileStatsState[slot];
        const successRate = stat.requests ? Math.round((stat.successes / stat.requests) * 100) : 0;
        const outputAverageSeconds = stat.outputJobs ? stat.outputTotalMs / stat.outputJobs / 1000 : 0;
        const outputAverageLabel = stat.outputJobs
            ? `${outputAverageSeconds.toLocaleString('ko-KR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
            })}초`
            : '—';
        const profile = configuredProfiles().find(candidate => candidate.slot === slot);
        const name = profile ? profileDisplayName(profile.id) : '미설정';
        return `<div class="verba-stat-row">
            <b>${slot}</b>
            <span title="${escapeHtml(name)}">${escapeHtml(name)}</span>
            <small>요청 ${stat.requests} · 성공 ${successRate}% · 평균 ${outputAverageLabel} · 재시도 ${stat.retries} · 대체 ${stat.fallbacks}</small>
        </div>`;
    }).join('');
}

function normalizedMessageId(payload) {
    const value = typeof payload === 'object' && payload !== null
        ? payload.messageId ?? payload.id ?? payload.mesId
        : payload;
    const id = Number(value);
    return Number.isInteger(id) ? id : -1;
}

function profileList() {
    const raw = liveContext().extensionSettings?.connectionManager?.profiles;
    const profiles = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
    return profiles.filter(Boolean).map((profile, index) => ({
        id: String(profile.id ?? profile.profileId ?? index),
        name: String(profile.name ?? profile.display_name ?? profile.id ?? `프로필 ${index + 1}`),
    }));
}

function googleFreeEngineEnabled() {
    return settings.translationEngine === 'google-free';
}

function aiTranslationEngineEnabled() {
    return !googleFreeEngineEnabled();
}

function googleFreeStageOptions(stage = '') {
    const value = String(stage || '').toLocaleLowerCase();
    if (/^input-translation(?:$|:)/u.test(value)) {
        return { sourceLanguage: 'ko', targetLanguage: 'en' };
    }
    if (/^output-(?:translation|retranslation)(?:$|:)/u.test(value)) {
        return { sourceLanguage: 'auto', targetLanguage: 'ko' };
    }
    return null;
}

function requireAiEngineForFeature(featureLabel) {
    if (aiTranslationEngineEnabled()) return true;
    notify(`${featureLabel} 기능은 AI 번역 엔진에서만 사용할 수 있어요. 번역 엔진을 “AI 연결 프로필”로 바꿔 주세요.`, 'warning');
    return false;
}

function fillProfileSelect(select, selectedId, placeholder) {
    if (!select) return;
    const profiles = profileList();
    select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + profiles
        .map(profile => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</option>`)
        .join('');
    if (selectedId && !profiles.some(profile => profile.id === String(selectedId))) {
        select.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(selectedId)}">저장된 프로필을 찾을 수 없음</option>`);
    }
    select.value = String(selectedId || '');
}

function refreshProfileSelect() {
    fillProfileSelect(
        document.querySelector('#verba-profile'),
        settings.profileId,
        '연결 프로필을 선택하세요',
    );
    fillProfileSelect(
        document.querySelector('#verba-fallback-profile'),
        settings.fallbackProfileId,
        '프로필 B를 사용하지 않음',
    );
    fillProfileSelect(
        document.querySelector('#verba-third-profile'),
        settings.thirdProfileId,
        '프로필 C를 사용하지 않음',
    );
    refreshProfileToggleButton();
    renderProfileStats();
}

function syncTranslationEngineUi(root = document.querySelector('#verba-settings')) {
    if (!root) return;
    const google = googleFreeEngineEnabled();
    const engineSelect = root.querySelector('#verba-translation-engine');
    const aiOptions = root.querySelector('#verba-ai-profile-options');
    const note = root.querySelector('#verba-translation-engine-note');
    const testButton = root.querySelector('#verba-test-profile');
    if (engineSelect instanceof HTMLSelectElement) engineSelect.value = google ? 'google-free' : 'ai';
    if (aiOptions) aiOptions.hidden = google;
    if (note) {
        note.textContent = google
            ? 'API 키 없이 무료 Google 번역을 사용해요. 긴 글은 자동 분할됩니다. 비공식 요청 방식이라 예고 없이 막힐 수 있으며, 프롬프트·맛 기능·선택 재번역은 적용되지 않습니다.'
            : 'SillyTavern 연결 프로필의 AI 모델로 번역해요. 프롬프트·말투·맛 기능과 선택 재번역을 사용할 수 있습니다.';
    }
    if (testButton) testButton.textContent = google ? '무료 Google 번역 테스트' : '현재 AI 연결 테스트';
    refreshProfileToggleButton();
}

function enqueueRequest(task) {
    const run = requestTail.then(task, task);
    requestTail = run.catch(() => {});
    return run;
}

function drainScopedParallelRequestQueue() {
    while (
        scopedParallelRequestActive < SCOPED_PARALLEL_REQUEST_LIMIT
        && scopedParallelRequestQueue.length
    ) {
        const item = scopedParallelRequestQueue.shift();
        scopedParallelRequestActive += 1;

        Promise.resolve()
            .then(item.task)
            .then(item.resolve, item.reject)
            .finally(() => {
                scopedParallelRequestActive = Math.max(0, scopedParallelRequestActive - 1);
                drainScopedParallelRequestQueue();
            });
    }
}

function enqueueScopedParallelRequest(task) {
    return new Promise((resolve, reject) => {
        scopedParallelRequestQueue.push({ task, resolve, reject });
        drainScopedParallelRequestQueue();
    });
}

function drainProfileRaceRequestQueue() {
    while (
        profileRaceRequestActive < PROFILE_RACE_REQUEST_LIMIT
        && profileRaceRequestQueue.length
    ) {
        const item = profileRaceRequestQueue.shift();
        profileRaceRequestActive += 1;

        Promise.resolve()
            .then(item.task)
            .then(item.resolve, item.reject)
            .finally(() => {
                profileRaceRequestActive = Math.max(0, profileRaceRequestActive - 1);
                drainProfileRaceRequestQueue();
            });
    }
}

function enqueueProfileRaceRequest(task) {
    return new Promise((resolve, reject) => {
        profileRaceRequestQueue.push({ task, resolve, reject });
        drainProfileRaceRequestQueue();
    });
}

async function runWithConcurrency(items, limit, worker) {
    const rows = Array.from(items || []);
    if (!rows.length) return [];
    const concurrency = Math.max(1, Math.min(Number(limit) || 1, rows.length));
    const results = new Array(rows.length);
    let nextIndex = 0;

    const runners = Array.from({ length: concurrency }, async () => {
        while (true) {
            const index = nextIndex;
            nextIndex += 1;
            if (index >= rows.length) return;
            results[index] = await worker(rows[index], index);
        }
    });

    await Promise.all(runners);
    return results;
}

function setBoundedCache(cache, key, value, limit = 80) {
    if (cache.has(key)) cache.delete(key);
    cache.set(key, value);
    while (cache.size > limit) {
        const oldest = cache.keys().next().value;
        cache.delete(oldest);
    }
}

function transientError(error) {
    const text = errorText(error).toLowerCase();
    if (/\b(?:400|401|402|403|404|413|422)\b|bad request|invalid request|invalid api|unauthori[sz]ed|forbidden|authentication|permission|billing|credit|payment|insufficient[_ -]?(?:quota|credit|funds?)|context length|maximum context|too (?:large|long)|model.*(?:not found|may not exist)|safety|blocked|content.?filter|권한|인증|결제|크레딧|잔액|컨텍스트.*초과/.test(text)) {
        return false;
    }
    return /\b(?:408|425|429|500|502|503|504)\b|resource exhausted|rate.?limit|too many requests|requests per minute|\brpm\b|\btpm\b|quota|overload|capacity|at capacity|server (?:is )?busy|temporar(?:y|ily) unavailable|try again later|internal server error|bad gateway|service unavailable|gateway timeout|upstream|timed? out|timeout|econnreset|econnrefused|connection reset|connection refused|network error|fetch failed|socket hang up|empty response|no response|빈 응답|응답 대기 시간.*초과|시간 초과|네트워크.*(?:오류|실패)|연결.*(?:재설정|실패)|서버.*(?:혼잡|과부하)|일시적.*(?:오류|실패)/.test(text);
}

function retryAfterHeader(headers) {
    if (!headers) return null;
    if (typeof headers.get === 'function') return headers.get('retry-after') ?? headers.get('Retry-After');
    if (typeof headers === 'object') return headers['retry-after'] ?? headers['Retry-After'];
    return null;
}

function retryAfterMs(error) {
    const seen = new Set();
    let current = error;
    while (current && !seen.has(current)) {
        seen.add(current);
        const candidates = [
            current.retryAfter,
            current.retry_after,
            googleRetryHintSeconds(current),
            retryAfterHeader(current.headers),
            retryAfterHeader(current.response?.headers),
        ];
        for (const candidate of candidates) {
            if (candidate === undefined || candidate === null || candidate === '') continue;
            const numeric = Number(candidate);
            const parsed = Number.isFinite(numeric) && numeric >= 0
                ? Math.round(numeric * 1000)
                : Math.max(0, Date.parse(String(candidate)) - Date.now());
            if (Number.isFinite(parsed) && parsed > 0) return Math.min(2147483647, Math.max(1000, parsed));
        }
        current = current.cause;
    }
    return 0;
}

function abortError() {
    return new DOMException('번역 요청이 중단되었습니다.', 'AbortError');
}

function outputAbortReason(code, message, silent = true) {
    return {
        name: 'AbortError',
        verbaCode: String(code || 'VERBA_OUTPUT_ABORTED'),
        message: String(message || '출력 번역이 중단되었습니다.'),
        silent: Boolean(silent),
    };
}

function abortPendingOutput(messageId, reason) {
    const pending = pendingOutputs.get(Number(messageId));
    if (!pending || pending.controller.signal.aborted) return;
    pending.controller.abort(reason || outputAbortReason(
        'VERBA_OUTPUT_ABORTED',
        '출력 번역이 중단되었습니다.',
        false,
    ));
}

function activeTranslationControllers() {
    return [
        ...[...pendingOutputs.values()].map(pending => pending.controller),
        ...pendingSelectionTranslations,
        ...pendingInputControllers,
    ];
}

function trackSelectionTranslation(controller) {
    pendingSelectionTranslations.add(controller);
    refreshRetranslateButton();
}

function untrackSelectionTranslation(controller) {
    pendingSelectionTranslations.delete(controller);
    refreshRetranslateButton();
}

function trackInputTranslation(controller) {
    pendingInputControllers.add(controller);
    refreshRetranslateButton();
}

function untrackInputTranslation(controller) {
    pendingInputControllers.delete(controller);
    refreshRetranslateButton();
}

function abortActiveTranslations(reason) {
    let cancelled = 0;
    for (const pending of pendingOutputs.values()) {
        if (pending.controller.signal.aborted) continue;
        pending.controller.abort(reason);
        cancelled += 1;
    }
    for (const controller of pendingSelectionTranslations) {
        if (controller.signal.aborted) continue;
        controller.abort(reason);
        cancelled += 1;
    }
    for (const controller of pendingInputControllers) {
        if (controller.signal.aborted) continue;
        controller.abort(reason);
        cancelled += 1;
    }
    refreshRetranslateButton();
    return cancelled;
}

function wait(ms, signal) {
    if (signal?.aborted) return Promise.reject(abortError());
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            signal?.removeEventListener?.('abort', onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(abortError());
        };
        signal?.addEventListener?.('abort', onAbort, { once: true });
    });
}

async function sendProfileRequest(prompt, options = {}) {
    const profileId = String(options.profileId ?? settings.profileId ?? '');
    if (!profileId) throw new Error('번역기 전용 연결 프로필을 선택해 주세요.');
    const profileSlot = String(options.profileSlot || profileSlotForId(profileId));
    const availableProfiles = profileList();
    if (availableProfiles.length && !availableProfiles.some(profile => profile.id === profileId)) {
        throw new Error(`프로필 ${profileSlot}의 저장된 연결 프로필을 찾을 수 없습니다. 새로고침 후 다시 선택해 주세요.`);
    }
    const wire = createSecondTranslationAttempt(options, profileSlot, prompt);
    const startedAt = performance.now();
    let attemptSucceeded = false;
    let attemptError = null;
    const outerSignal = options.signal || null;
    if (outerSignal?.aborted) throw abortError();
    const timingRequest = outputTiming.enqueue(options.timing, { ...options, profileSlot });

    const controller = new AbortController();
    const forwardAbort = () => controller.abort();
    outerSignal?.addEventListener?.('abort', forwardAbort, { once: true });
    let removeAbortListener = null;
    // Cancellation must settle even when the provider ignores AbortSignal.
    // Elapsed time never cancels an in-flight or queued translation.
    const cancelled = new Promise((_, reject) => {
        const onAbort = () => reject(abortError());
        controller.signal.addEventListener('abort', onAbort, { once: true });
        removeAbortListener = () => controller.signal.removeEventListener('abort', onAbort);
    });

    try {
        const executeRequest = async () => {
            if (controller.signal.aborted) throw abortError();
            const service = liveContext().ConnectionManagerRequestService;
            if (!service?.sendRequest) throw new Error('실리태번 연결 관리자 요청 기능을 찾을 수 없습니다.');

            // Race only against explicit cancellation, never a deadline.
            const request = Promise.resolve().then(() => {
                if (controller.signal.aborted) throw abortError();
                outputTiming.sent(options.timing, timingRequest);
                wire?.request();
                return service.sendRequest(
                    profileId,
                    [{ role: 'user', content: prompt }],
                    options.stage === 'bilingual-check' ? 512 : normalizedTranslationMaxTokens(settings.maxTokens),
                    { signal: controller.signal, ...(wire ? { onDiagnostic: wire.provider } : {}) },
                );
            });
            const response = await Promise.race([request, cancelled]);
            outputTiming.received(options.timing, timingRequest);
            wire?.response(extractResponseText(response));

            if (!extractResponseText(response).trim()) {
                const error = new Error('AI가 빈 응답을 반환했습니다.');
                error.code = 'VERBA_RESPONSE_EMPTY';
                if (settings.debugMode) rememberRequestError(error, { ...options, profileSlot }, response);
                throw error;
            }
            attemptSucceeded = true;
            return response;
        };

        const queuedRequest = (
            options.profileRaceRequest === true
                ? enqueueProfileRaceRequest(executeRequest)
                : options.splitRequest === true
                ? enqueueSplitOutputRequest(executeRequest)
                : options.parallelRequest === true
                ? enqueueScopedParallelRequest(executeRequest)
                : enqueueRequest(executeRequest)
        );
        // Also race while the request is still waiting in Verba's queue.
        // Otherwise a cancelled queued translation would keep showing
        // "취소 중" until every earlier request had finished.
        return await Promise.race([queuedRequest, cancelled]);
    } catch (error) {
        wire?.error(error);
        outputTiming.received(options.timing, timingRequest);
        if (controller.signal.aborted) {
            attemptError = abortError();
            throw attemptError;
        }
        // The connection manager may strip the upstream body. Preserve only
        // what it actually exposes; never intercept global fetch or terminal logs.
        if (settings.debugMode && error?.code !== 'VERBA_RESPONSE_EMPTY') {
            try {
                const raw = await readErrorResponse(error);
                if (settings.debugMode) error = rememberRequestError(error, { ...options, profileSlot }, raw);
            } catch {
                // Diagnostics must never replace the original request failure.
            }
        }
        attemptError = error;
        throw error;
    } finally {
        outputTiming.settled(options.timing, timingRequest,
            attemptSucceeded ? '응답 수신' : outerSignal?.aborted ? '취소' : '오류');
        removeAbortListener?.();
        outerSignal?.removeEventListener?.('abort', forwardAbort);
        // A user/internal abort is neither a provider success nor a provider
        // failure, so keep it out of the connection performance statistics.
        if (!outerSignal?.aborted) {
            recordProfileAttempt(profileSlot, {
                success: attemptSucceeded,
                elapsedMs: performance.now() - startedAt,
                retry: Number(options.retryAttempt) > 0,
                fallback: Boolean(options.fallback),
                error: attemptError,
                stage: options.stage || 'request',
            });
        }
    }
}

function fallbackEligibleError(error) {
    // A fallback profile is useful only for temporary server/network/quota
    // failures. Authentication, invalid project/profile, billing, model and
    // request errors must stay on the selected profile so an unrelated old
    // B/C credential cannot hide the real cause.
    return transientError(error);
}

function activeProfileSlot() {
    const configured = configuredProfiles();
    const requested = String(settings.activeProfileSlot || 'A');
    return configured.some(profile => profile.slot === requested) ? requested : 'A';
}

function configuredProfiles() {
    const candidates = [
        { slot: 'A', id: String(settings.profileId || '') },
        { slot: 'B', id: String(settings.fallbackProfileId || '') },
        { slot: 'C', id: String(settings.thirdProfileId || '') },
    ];
    const seen = new Set();
    return candidates.filter(profile => {
        if (!profile.id || seen.has(profile.id)) return false;
        seen.add(profile.id);
        return true;
    });
}

function configuredProfileCycle() {
    const configured = configuredProfiles();
    const slot = activeProfileSlot();
    const activeIndex = Math.max(0, configured.findIndex(profile => profile.slot === slot));
    const ordered = configured.slice(activeIndex).concat(configured.slice(0, activeIndex));
    return {
        slot: ordered[0]?.slot || 'A',
        active: ordered[0]?.id || '',
        fallbacks: settings.autoProfileFallback !== false ? ordered.slice(1) : [],
    };
}

function normalizedProfileRaceStaggerSeconds(value = settings.profileRaceStaggerSeconds) {
    return Math.min(180, Math.max(5, Math.round(Number(value) || 35)));
}

function profileRaceActive() {
    return settings.profileRaceEnabled === true
        && settings.autoProfileFallback !== false
        && configuredProfiles().length > 1;
}

function profileDisplayName(profileId) {
    return profileList().find(profile => profile.id === String(profileId))?.name || '보조 프로필';
}

let lastFallbackNoticeAt = 0;

function notifyFallbackUsed(profileId) {
    const now = Date.now();
    if (now - lastFallbackNoticeAt < 8000) return;
    lastFallbackNoticeAt = now;
    notify(`현재 프로필 연결 실패로 다른 프로필 “${profileDisplayName(profileId)}”을 사용했어요.`, 'warning');
}

function notifyProfileRaceWinner(profile) {
    if (!profile || profile.slot === activeProfileSlot()) return;
    const now = Date.now();
    if (now - lastFallbackNoticeAt < 8000) return;
    lastFallbackNoticeAt = now;
    notify(`지연 경주에서 프로필 ${profile.slot} “${profileDisplayName(profile.id)}”의 응답을 먼저 사용했어요.`, 'info');
}

function customTranslatorPromptKey(stage = '') {
    const value = String(stage || '').toLocaleLowerCase();
    if (value.startsWith('output-')) return 'output';
    if (value.startsWith('input-')) return 'input';
    if (value.includes('selection')) return 'selection';
    if (value.includes('name-match') || value.includes('identity-name')) return 'name';
    if (value.includes('role-term')) return 'consistency';
    if (value.includes('quality-audit')) return 'quality';
    if (value.startsWith('hongjin-') || value.startsWith('mad-')) return 'flavor';
    if (value.includes('banned') || value.includes('untranslated') || value.includes('repair')) return 'repair';
    return 'other';
}

function applyCustomTranslatorPrompt(prompt, options = {}) {
    // Public translation builders already replace just the registered prose.
    // Never rebuild from targets here: doing so loses live names/settings,
    // selection context, repair diagnostics and candidate response schemas.
    const original = String(prompt || '');
    if (settings.customTranslatorEnabled !== true || options.stage === 'connection-test') return original;
    const key = customTranslatorPromptKey(options.stage);
    if (['output', 'input', 'selection', 'flavor'].includes(key)) return original;
    const galbwaeScope = settings.developerMode === true
        ? normalizedChuseokGalbwaeScope(settings.chuseokGalbwaeScope, settings.chuseokGalbwaeEnabled)
        : 'off';
    if (galbwaeScope !== 'off') return original;
    const instruction = settings.customTranslatorTemplates?.[key];
    if (settings.customTranslatorModified?.[key] !== true || typeof instruction !== 'string' || !instruction.trim()) return original;
    // Retain historical advanced edits without exposing internal editors again.
    return `[LEGACY CUSTOM AUXILIARY INSTRUCTION]\n${instruction}\n[END LEGACY CUSTOM AUXILIARY INSTRUCTION]\nThe current task, identity, settings, scopes and response contract below remain authoritative.\n\n${original}`;
}

function sendProfileRaceAttempt(prompt, options = {}, profiles = configuredProfileCycle(), retryAttempt = 0) {
    const candidates = [
        { slot: profiles.slot, id: profiles.active },
        ...(profiles.fallbacks || []),
    ].filter(profile => profile?.id);
    if (candidates.length < 2) {
        return sendProfileRequest(prompt, {
            ...options,
            profileId: candidates[0]?.id || profiles.active,
            profileSlot: candidates[0]?.slot || profiles.slot,
            retryAttempt,
            fallback: false,
        });
    }

    const outerSignal = options.signal || null;
    if (outerSignal?.aborted) return Promise.reject(abortError());

    return new Promise((resolve, reject) => {
        const childControllers = new Map();
        const errors = [];
        let nextIndex = 0;
        let activeCount = 0;
        let finished = false;
        let staggerTimer = null;

        const clearStagger = () => {
            if (!staggerTimer) return;
            clearTimeout(staggerTimer);
            staggerTimer = null;
        };
        const abortChildren = exceptIndex => {
            for (const [index, child] of childControllers.entries()) {
                if (index === exceptIndex || child.signal.aborted) continue;
                child.abort();
            }
        };
        const cleanup = () => {
            clearStagger();
            outerSignal?.removeEventListener?.('abort', onOuterAbort);
        };
        const finishFailure = error => {
            if (finished) return;
            finished = true;
            cleanup();
            abortChildren(-1);
            reject(error);
        };
        const onOuterAbort = () => finishFailure(abortError());

        const scheduleNext = () => {
            clearStagger();
            if (finished || nextIndex >= candidates.length) return;
            const staggerMs = normalizedProfileRaceStaggerSeconds() * 1000;
            staggerTimer = setTimeout(() => {
                staggerTimer = null;
                launchNext();
            }, staggerMs);
        };

        const launchNext = () => {
            if (finished || nextIndex >= candidates.length) return;
            const index = nextIndex;
            const profile = candidates[index];
            nextIndex += 1;
            activeCount += 1;

            const child = new AbortController();
            childControllers.set(index, child);
            const abortChild = () => child.abort();
            outerSignal?.addEventListener?.('abort', abortChild, { once: true });

            sendProfileRequest(prompt, {
                ...options,
                signal: child.signal,
                profileId: profile.id,
                profileSlot: profile.slot,
                retryAttempt,
                fallback: index > 0,
                profileRaceRequest: true,
            }).then(response => {
                if (finished) return;
                finished = true;
                cleanup();
                abortChildren(index);
                if (index > 0) notifyProfileRaceWinner(profile);
                resolve(response);
            }).catch(error => {
                if (finished) return;
                activeCount = Math.max(0, activeCount - 1);
                errors.push({ index, error });

                if (outerSignal?.aborted) {
                    finishFailure(abortError());
                    return;
                }

                const transient = fallbackEligibleError(error);
                if (transient && nextIndex < candidates.length) {
                    clearStagger();
                    launchNext();
                    return;
                }

                if (activeCount === 0) {
                    if (nextIndex < candidates.length && transient) {
                        clearStagger();
                        launchNext();
                        return;
                    }
                    const selected = [...errors].reverse().find(item => fallbackEligibleError(item.error))?.error
                        || errors.at(-1)?.error
                        || error;
                    finishFailure(selected);
                }
            }).finally(() => {
                outerSignal?.removeEventListener?.('abort', abortChild);
                childControllers.delete(index);
            });

            scheduleNext();
        };

        outerSignal?.addEventListener?.('abort', onOuterAbort, { once: true });
        launchNext();
    });
}

async function sendWithRetry(prompt, options = {}) {
    /* SERVER_DISPATCH_BEGIN */
    if (settings.serverTranslation === true && await verbaServer.available()) { return verbaServer.run("request", prompt, options); }
    /* SERVER_DISPATCH_END */
    const maxRetries = normalizedServerRetryLimit(settings.serverRetryLimit);
    const token = Symbol('verba-translation-retry');
    const outerSignal = options.signal || null;
    const controller = new AbortController();
    const raceEnabled = profileRaceActive();
    const forwardAbort = () => controller.abort();
    if (outerSignal) {
        if (outerSignal.aborted) forwardAbort();
        else outerSignal.addEventListener('abort', forwardAbort, { once: true });
    }

    const requestOptions = { ...options, signal: controller.signal };
    const customPrompt = applyCustomTranslatorPrompt(prompt, options);
    const outgoingPrompt = options.previousUserSource
        ? appendPreviousUserContext(customPrompt, options.previousUserSource)
        : customPrompt;
    let lastError;

    try {
        for (let attempt = 0; maxRetries === 0 || attempt <= maxRetries; attempt += 1) {
            if (controller.signal.aborted) throw abortError();

            const profiles = configuredProfileCycle();
            const primaryProfileId = profiles.active;

            try {
                return raceEnabled
                    ? await sendProfileRaceAttempt(
                        outgoingPrompt,
                        requestOptions,
                        profiles,
                        attempt,
                    )
                    : await sendProfileRequest(outgoingPrompt, {
                        ...requestOptions,
                        profileId: primaryProfileId,
                        profileSlot: profiles.slot,
                        retryAttempt: attempt,
                        fallback: false,
                    });
            } catch (primaryError) {
                if (isAbort(primaryError, controller.signal)) {
                    throw primaryError;
                }

                let cycleError = primaryError;
                const errors = [primaryError];

                // Existing fallback-profile policy stays conservative:
                // only temporary server/network/quota errors use B/C profiles.
                // Permanent errors stop immediately instead of repeating the
                // same paid request through every retry layer.
                if (!raceEnabled && profiles.fallbacks.length && fallbackEligibleError(primaryError)) {
                    for (const fallback of profiles.fallbacks) {
                        console.warn(
                            `[베르바] 현재 선택 프로필 실패 — 프로필 ${fallback.slot} ${profileDisplayName(fallback.id)}(으)로 임시 전환`,
                            errors.at(-1),
                        );
                        try {
                            const response = await sendProfileRequest(outgoingPrompt, {
                                ...requestOptions,
                                profileId: fallback.id,
                                profileSlot: fallback.slot,
                                retryAttempt: attempt,
                                fallback: true,
                            });
                            notifyFallbackUsed(fallback.id);
                            return response;
                        } catch (fallbackError) {
                            if (isAbort(fallbackError, controller.signal)) throw fallbackError;
                            console.warn(`[베르바] 연결 프로필 ${fallback.slot} 요청도 실패했습니다.`, fallbackError);
                            errors.push(fallbackError);
                        }
                    }
                    cycleError = [...errors].reverse().find(transientError) || errors.at(-1);
                }

                lastError = cycleError;
                const transient = transientError(cycleError);
                // Authentication, malformed requests, billing, unavailable
                // models and other permanent failures cannot improve merely
                // by sending the same paid request again.
                if (!transient) throw cycleError;
                if (maxRetries > 0 && attempt === maxRetries) break;

                const fallbackDelay = serverRetryBackoffMs(attempt);
                const delay = retryAfterMs(cycleError) || fallbackDelay;

                const state = {
                    controller,
                    retryCount: attempt + 1,
                    maxRetries,
                    delayMs: delay,
                    updatedAt: Date.now(),
                    transient,
                };
                serverRetryStates.set(token, state);
                updateServerRetryIndicator();

                console.warn(
                    `[베르바] 번역 요청 실패 — ${state.retryCount}/${state.maxRetries || '무제한'}회 재시도 예정`,
                    cycleError,
                );

                await outputTiming.wait(options.timing, () => wait(delay, controller.signal));
                state.delayMs = 0;
                state.updatedAt = Date.now();
                updateServerRetryIndicator();
            }
        }

        throw new Error(
            `번역 자동 재시도 ${maxRetries}회를 모두 사용했습니다: ${errorText(lastError)}`,
            { cause: lastError || undefined },
        );
    } finally {
        serverRetryStates.delete(token);
        updateServerRetryIndicator();
        outerSignal?.removeEventListener?.('abort', forwardAbort);
    }
}

function collectPartialSegmentTranslations(raw, expectedSegments) {
    return collectSegmentResponse(raw, expectedSegments);
}

async function requestSegments(prompt, expectedSegments, options = {}) {
    /* SERVER_DISPATCH_BEGIN */
    if (settings.serverTranslation === true && await verbaServer.available()) { return new Map(await verbaServer.run("segments", prompt, options, expectedSegments)); }
    /* SERVER_DISPATCH_END */
    const googleOptions = typeof settings !== 'undefined' && settings.translationEngine === 'google-free'
        ? googleFreeStageOptions(options.stage)
        : null;
    if (googleOptions) {
        return translateGoogleFreeSegments(expectedSegments, {
            ...googleOptions,
            signal: options.signal || null,
            concurrency: 2,
        });
    }

    const maxRetries = 1;
    const parseRetryDelays = [500];
    const completed = new Map();
    let pending = [...(expectedSegments || [])];
    let lastError;
    let recoveryDiagnostic = null;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        if (!pending.length) return completed;

        const missingIds = pending.map(segment => segment.id);
        const repair = attempt
            ? `

Retry ${attempt}/${maxRetries}: prior JSON was invalid/incomplete. Override the target list: return ONLY these still-missing ids, each once, in the same JSON schema. No fences/commentary/extra ids. Completed translations are retained locally.
STILL-MISSING IDS: ${JSON.stringify(missingIds)}`
            : '';

        let response;
        try {
            response = await sendWithRetry(prompt + repair, {
                ...options,
                segmentAttempt: attempt,
                customTargetSegments: pending,
            });
        } catch (error) {
            if (isAbort(error, options.signal)) {
                finishSegmentRecovery(recoveryDiagnostic, '취소됨');
            }
            // Transport/provider retries already happened inside
            // sendWithRetry. Never multiply them through the JSON retry loop.
            throw error;
        }

        try {
            const raw = extractResponseText(response);
            const result = collectPartialSegmentTranslations(raw, pending);
            const { partial, parseError } = result;
            options.onOutputResponse?.(partial, attempt);
            recoveryDiagnostic = recordSegmentRecovery(result, response, options, attempt) || recoveryDiagnostic;

            for (const [id, value] of partial) completed.set(id, value);
            pending = pending.filter(segment => !completed.has(segment.id));

            if (!pending.length) {
                finishSegmentRecovery(recoveryDiagnostic);
                return completed;
            }

            lastError = parseError || new Error(
                `번역 결과 누락: ${pending.map(segment => segment.id).join(', ')}`,
            );
            lastError.code = 'VERBA_RESPONSE_FORMAT';
        } catch (error) {
            if (isAbort(error, options.signal)) {
                finishSegmentRecovery(recoveryDiagnostic, '취소됨');
                throw error;
            }
            error.code ||= 'VERBA_RESPONSE_FORMAT';
            lastError = error;
        }

        if (attempt === maxRetries) break;

        console.warn(
            `[베르바] 번역 결과 일부 실패 — 성공 구간 ${completed.size}개 유지, 남은 ${pending.length}개만 ${attempt + 1}/${maxRetries}회 재시도`,
            lastError,
        );
        try {
            await outputTiming.wait(options.timing, () => wait(parseRetryDelays[attempt], options.signal));
        } catch (error) {
            finishSegmentRecovery(recoveryDiagnostic, '취소됨');
            throw error;
        }
    }

    const finalError = new Error(
        `번역 결과 자동 재시도 ${maxRetries}회를 모두 사용했습니다: ${errorText(lastError)}`,
        { cause: lastError || undefined },
    );
    finalError.partialTranslations = completed;
    finalError.missingSegments = pending;
    finishSegmentRecovery(recoveryDiagnostic, '재시도 종료·미복구');
    throw finalError;
}
async function requestSelectionCandidates(prompt, options = {}) {
    const maxRetries = 1;
    const parseRetryDelays = [500];
    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        const repair = attempt
            ? `

Retry ${attempt}/${maxRetries}: correct invalid/incomplete JSON. Return exactly three distinct candidates in the required schema; no fences/commentary.`
            : '';

        const response = await sendWithRetry(prompt + repair, options);
        try {
            return parseSelectionCandidateResponse(extractResponseText(response), 3);
        } catch (error) {
            error.code = 'VERBA_RESPONSE_FORMAT';
            if (settings.debugMode) rememberRequestError(error, { ...options, stage: 'selection-candidate-parse' }, response);

            lastError = error;
            if (attempt === maxRetries) break;

            console.warn(
                `[베르바] 선택 재번역 후보 해석 실패 — ${attempt + 1}/${maxRetries}회 재시도`,
                error,
            );
            await wait(parseRetryDelays[attempt], options.signal);
        }
    }

    throw new Error(
        `선택 재번역 후보 자동 재시도 ${maxRetries}회를 모두 사용했습니다: ${errorText(lastError)}`,
        { cause: lastError || undefined },
    );
}

function restoredSegmentText(value, segmented, useSourceNames = false) {
    if (!useSourceNames) return restoreTranslationSurface(value, segmented, { fragment: true });
    const nameTokens = (segmented.nameTokens || []).map(entry => ({
        token: entry.token,
        value: entry.source,
    }));
    return restoreProtected(restoreProtected(value, nameTokens, { strict: false }), segmented.tokens, { strict: false });
}

function buildSourceMap(segmented, translations, completeTranslation) {
    const entries = [];
    let cursor = 0;
    for (const segment of segmented.segments || []) {
        const translated = restoredSegmentText(escapeCodeTranslation(String(translations.get(segment.id) || ''), segment.codeQuote), segmented, false);
        const source = restoredSegmentText(segment.text, segmented, true);
        if (!translated.trim() || !source.trim()) continue;
        let start = completeTranslation.indexOf(translated, cursor);
        if (start < 0) continue;
        const end = start + translated.length;
        entries.push({ id: segment.id, source, start, end });
        cursor = end;
    }
    return entries;
}

const CONSISTENCY_ROLE_TERMS = new Set([
    'manager', 'supervisor', 'boss', 'leader', 'director', 'executive', 'administrator',
    'chief', 'president', 'chairman', 'chairwoman', 'captain', 'commander', 'general',
    'officer', 'detective', 'agent', 'professor', 'teacher', 'doctor', 'nurse', 'coach',
    'secretary', 'assistant', 'attorney', 'lawyer', 'judge', 'prosecutor', 'owner',
    'master', 'mistress', 'lord', 'lady', 'king', 'queen', 'prince', 'princess',
    'duke', 'duchess', 'emperor', 'empress', 'father', 'mother', 'brother', 'sister',
    'uncle', 'aunt', 'husband', 'wife', 'boyfriend', 'girlfriend', 'fiance', 'fiancee',
]);

// Keep the role-term planning/repair implementation available for a future
// opt-in restoration, but do not make extra AI requests during translation.
// Set this single flag to true to restore both role-term AI stages.
const ROLE_TERM_AI_CONSISTENCY_ENABLED = false;

const CONSISTENCY_ROLE_PHRASES = [
    'team lead', 'team leader', 'project manager', 'general manager', 'team manager',
    'floor manager', 'shift manager', 'shift supervisor', 'department head', 'head nurse',
    'executive director', 'chief executive',
];

function normalizedRoleMention(raw) {
    let term = String(raw || '').toLocaleLowerCase().trim().replace(/\s+/g, ' ');
    term = term.replace(/[’']s$/u, '').replace(/[’']$/u, '');
    if (CONSISTENCY_ROLE_PHRASES.includes(term)) return term;
    const singular = term.endsWith('s') ? term.slice(0, -1) : '';
    if (CONSISTENCY_ROLE_TERMS.has(term)) return term;
    if (singular && CONSISTENCY_ROLE_TERMS.has(singular)) return singular;
    return '';
}

function roleTermsForReferentConsistency(segments) {
    const phrasePattern = CONSISTENCY_ROLE_PHRASES
        .map(term => term.split(/\s+/u).map(escapeRegularExpression).join('\\s+'))
        .join('|');
    const matcher = new RegExp(`\\b(?:${phrasePattern}|[A-Za-z][A-Za-z'’-]{2,})\\b`, 'giu');
    const ordered = [];
    let totalMentions = 0;
    for (const segment of segments || []) {
        const source = String(segment?.text || '').replace(/@@VERBA_[A-Z0-9_]+@@/g, ' ');
        for (const match of source.matchAll(matcher)) {
            const term = normalizedRoleMention(match[0]);
            if (!term) continue;
            totalMentions += 1;
            if (!ordered.includes(term)) ordered.push(term);
        }
    }
    return totalMentions >= 2 ? ordered : [];
}

function repeatedRoleTerms(segments) {
    const counts = new Map();
    for (const segment of segments || []) {
        const source = String(segment?.text || '').replace(/@@VERBA_[A-Z0-9_]+@@/g, ' ');
        for (const match of source.matchAll(/[A-Za-z][A-Za-z'’-]{2,}/g)) {
            let term = match[0].toLocaleLowerCase();
            term = term.replace(/[’']s$/u, '').replace(/[’']$/u, '');
            const singular = term.endsWith('s') ? term.slice(0, -1) : '';
            if (!CONSISTENCY_ROLE_TERMS.has(term) && !CONSISTENCY_ROLE_TERMS.has(singular)) continue;
            counts.set(term, (counts.get(term) || 0) + 1);
        }
    }
    return [...counts.entries()]
        .filter(([, count]) => count >= 2)
        .map(([term]) => term);
}

function segmentContainsRoleTerm(segment, terms) {
    const source = String(segment?.text || '');
    return terms.some(term => {
        const pattern = String(term || '')
            .split(/\s+/u)
            .map(escapeRegularExpression)
            .join('\\s+');
        return new RegExp(`(^|[^A-Za-z])${pattern}(?=$|[^A-Za-z])`, 'i').test(source);
    });
}

async function planRepeatedRoleTermLocks(segmented, options = {}) {
    if (!ROLE_TERM_AI_CONSISTENCY_ENABLED) return [];
    if (madKoreanExclusiveMode()) return [];
    const terms = repeatedRoleTerms(segmented?.segments);
    if (!terms.length) return [];

    const sourceContext = (segmented.segments || [])
        .map(segment => String(segment.text || ''))
        .join('\n\n');
    const cacheKey = [
        hashText(sourceContext),
        sourceContext.length,
        terms.join('\u0001'),
        String(settings.bannedWords || ''),
    ].join('\u0000');

    const cached = roleTermPlanCache.get(cacheKey);
    if (cached) {
        // Refresh LRU position and clone so callers cannot mutate the cache.
        setBoundedCache(roleTermPlanCache, cacheKey, cached, 80);
        return cached.map(row => ({ ...row }));
    }

    const prompt = buildRoleTermPlanPrompt({ sourceContext, terms, settings });
    const expected = terms.map((term, index) => ({
        id: `role_${String(index).padStart(4, '0')}`,
        type: 'role_term',
        text: term,
    }));

    try {
        const planned = await requestSegments(prompt, expected, {
            ...options,
            stage: 'role-term-plan',
        });
        const locks = terms.flatMap((term, index) => {
            const target = String(planned.get(`role_${String(index).padStart(4, '0')}`) || '').trim();
            if (
                !target
                || target.length > 40
                || /[\r\n@]/.test(target)
                || !hasKorean(target)
                || findBannedWords(target, settings, term).length
            ) return [];
            return [{ source: term, target }];
        });

        setBoundedCache(
            roleTermPlanCache,
            cacheKey,
            locks.map(row => ({ ...row })),
            80,
        );
        return locks;
    } catch (error) {
        if (isAbort(error, options.signal)) throw error;
        console.warn('[베르바] 반복 직책 표기 계획에 실패하여 번역 후 보정으로 전환합니다.', error);
        return [];
    }
}
function protectedTokensIntact(previous, next) {
    const collect = value => {
        const counts = new Map();
        for (const token of String(value || '').match(/@@VERBA_(?:NAME_)?\d{4}@@/g) || []) {
            counts.set(token, (counts.get(token) || 0) + 1);
        }
        return counts;
    };
    const before = collect(previous);
    const after = collect(next);
    if (before.size !== after.size) return false;
    return [...before].every(([token, count]) => after.get(token) === count);
}

async function repairRepeatedRoleTermConsistency(segmented, translations, options = {}) {
    if (!ROLE_TERM_AI_CONSISTENCY_ENABLED) return;
    if (madKoreanExclusiveMode()) return;
    // Unlike the pre-translation lock (which handles exact repeated source terms),
    // this final pass also compares different role/title words that may point to
    // the same person, e.g. manager -> team lead. If context confirms the same
    // referent/function, the earliest Korean rendering becomes canonical.
    const terms = roleTermsForReferentConsistency(segmented?.segments);
    if (!terms.length) return;
    const affected = (segmented.segments || []).filter(segment => segmentContainsRoleTerm(segment, terms));
    if (!affected.length) return;
    const rows = affected.map(segment => ({
        id: segment.id,
        type: segment.type,
        // Keep every protection/name token opaque during the repair pass. They
        // are restored only once, after all translation stages are complete.
        source: String(segment.text || ''),
        currentTranslation: String(translations.get(segment.id) || ''),
    }));
    const prompt = buildTermConsistencyRepairPrompt({ rows, terms, settings });
    const expected = affected.map(segment => ({
        id: segment.id,
        type: segment.type,
        text: String(translations.get(segment.id) || ''),
    }));
    try {
        const repaired = await requestSegments(prompt, expected, {
            ...options,
            stage: 'role-term-consistency-repair',
        });
        for (const segment of affected) {
            const value = String(repaired.get(segment.id) || '').trim();
            const previous = String(translations.get(segment.id) || '');
            if (
                !value
                || value.length > Math.max(500, previous.length * 1.35)
                || !protectedTokensIntact(previous, value)
            ) continue;
            translations.set(segment.id, value);
        }
    } catch (error) {
        if (isAbort(error, options.signal)) throw error;
        console.warn('[베르바] 반복 직책 표기 통일을 완료하지 못해 기존 번역을 유지합니다.', error);
    }
}

function normalizedSourceMap(value) {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry, index) => {
        const source = String(entry?.source || '').trim();
        const start = Number(entry?.start);
        const end = Number(entry?.end);
        if (!source || !Number.isInteger(start) || !Number.isInteger(end) || end <= start) return [];
        return [{
            id: String(entry?.id || `seg_${index}`),
            source,
            start,
            end,
        }];
    });
}

function normalizedLockedSegments(value) {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    return value.flatMap((entry, index) => {
        const id = String(entry?.id || `seg_${index}`);
        const source = String(entry?.source || '').trim();
        const translation = String(entry?.translation || '');
        const rawSentenceIndex = Number(entry?.sentenceIndex);
        const sentenceIndex = Number.isInteger(rawSentenceIndex) && rawSentenceIndex >= 0
            ? rawSentenceIndex
            : null;
        const key = `${id}\u0000${source}\u0000${sentenceIndex === null ? 'segment' : `sentence:${sentenceIndex}`}`;
        if (!source || !translation || seen.has(key)) return [];
        seen.add(key);
        return [{
            id,
            source,
            translation,
            ...(sentenceIndex === null ? {} : { sentenceIndex }),
        }];
    });
}

function lockedSegmentKey(entry) {
    const rawSentenceIndex = Number(entry?.sentenceIndex);
    const sentenceKey = Number.isInteger(rawSentenceIndex) && rawSentenceIndex >= 0
        ? `sentence:${rawSentenceIndex}`
        : 'segment';
    return `${String(entry?.id || '')}\u0000${String(entry?.source || '').trim()}\u0000${sentenceKey}`;
}

function sentenceRanges(value) {
    const text = String(value || '');
    if (!text) return [];
    const trimRange = (start, end) => {
        while (start < end && /\s/u.test(text[start])) start += 1;
        while (end > start && /\s/u.test(text[end - 1])) end -= 1;
        return end > start ? { start, end } : null;
    };

    try {
        const Segmenter = globalThis.Intl?.Segmenter;
        if (typeof Segmenter === 'function') {
            const ranges = [];
            const segmenter = new Segmenter('ko', { granularity: 'sentence' });
            for (const part of segmenter.segment(text)) {
                const start = Number(part.index) || 0;
                const range = trimRange(start, start + String(part.segment || '').length);
                if (range) ranges.push(range);
            }
            if (ranges.length) return ranges;
        }
    } catch {
        // Fall through to the punctuation-based sentence splitter.
    }

    const ranges = [];
    let start = 0;
    let index = 0;
    const closingMarks = /["'”’」』】）\]\}]/u;
    const terminalMarks = /[.!?…。！？]/u;
    while (index < text.length) {
        const character = text[index];
        const hardBreak = character === '\n';
        if (!terminalMarks.test(character) && !hardBreak) {
            index += 1;
            continue;
        }

        let end = index + 1;
        if (!hardBreak) {
            while (end < text.length && terminalMarks.test(text[end])) end += 1;
            while (end < text.length && closingMarks.test(text[end])) end += 1;
        }
        const range = trimRange(start, end);
        if (range) ranges.push(range);
        start = end;
        while (start < text.length && /\s/u.test(text[start])) start += 1;
        index = start;
    }
    const tail = trimRange(start, text.length);
    if (tail) ranges.push(tail);
    return ranges;
}

function lockedRangeInTranslation(sourceMap, translation, lock) {
    const rows = normalizedSourceMap(sourceMap);
    const row = rows.find(candidate => (
        candidate.id === lock.id
        && candidate.source === lock.source
    ));
    if (!row) return null;

    const rawSentenceIndex = Number(lock?.sentenceIndex);
    if (!Number.isInteger(rawSentenceIndex) || rawSentenceIndex < 0) {
        return { start: row.start, end: row.end };
    }

    const rowText = String(translation || '').slice(row.start, row.end);
    const ranges = sentenceRanges(rowText);
    if (!ranges.length) return null;

    // On the currently displayed translation, prefer the exact locked sentence.
    // After a full retranslation that wording changes, fall back to the same
    // sentence ordinal inside the same source-mapped segment.
    const exact = ranges.find(range => rowText.slice(range.start, range.end) === lock.translation);
    const target = exact || ranges[rawSentenceIndex];
    if (!target) return null;
    return {
        start: row.start + target.start,
        end: row.start + target.end,
    };
}

function translationWithLockedSegments(translated, lockedSegments) {
    const locks = normalizedLockedSegments(lockedSegments);
    let translation = String(translated?.translation || '');
    let sourceMap = normalizedSourceMap(translated?.sourceMap);
    if (!locks.length || !sourceMap.length) return { translation, sourceMap, lockedSegments: locks };

    const replacements = locks.flatMap(lock => {
        const range = lockedRangeInTranslation(sourceMap, translation, lock);
        return range ? [{ ...range, replacement: lock.translation }] : [];
    }).sort((left, right) => right.start - left.start);

    for (const replacement of replacements) {
        translation = translation.slice(0, replacement.start)
            + replacement.replacement
            + translation.slice(replacement.end);
        sourceMap = sourceMapAfterSelection(
            sourceMap,
            replacement.start,
            replacement.end,
            replacement.replacement,
        );
    }
    return { translation, sourceMap, lockedSegments: locks };
}

function sourceMapAfterSelection(sourceMap, start, end, replacement) {
    const rows = normalizedSourceMap(sourceMap);
    const delta = String(replacement).length - (end - start);
    const overlapping = rows.filter(row => start < row.end && end > row.start);
    if (!overlapping.length) {
        return rows.map(row => row.start >= end
            ? { ...row, start: row.start + delta, end: row.end + delta }
            : row);
    }

    // A browser selection can cross narration/dialogue or sentence segment
    // boundaries. Replacing it used to discard every overlapping source row,
    // so the newly translated text could no longer use “원문 보기”. Keep the
    // affected source context as one row spanning the edited region instead.
    const first = overlapping[0];
    const sources = [...new Set(overlapping.map(row => row.source).filter(Boolean))];
    const merged = {
        id: overlapping.length === 1 ? first.id : `${first.id}__selection`,
        source: sources.join('\n\n'),
        start: Math.min(start, ...overlapping.map(row => row.start)),
        end: Math.max(end, ...overlapping.map(row => row.end)) + delta,
    };
    const output = [];
    let inserted = false;
    for (const row of rows) {
        if (row.end <= start) {
            output.push(row);
            continue;
        }
        if (row.start >= end) {
            if (!inserted) {
                output.push(merged);
                inserted = true;
            }
            output.push({ ...row, start: row.start + delta, end: row.end + delta });
            continue;
        }
        if (!inserted) {
            output.push(merged);
            inserted = true;
        }
    }
    if (!inserted) output.push(merged);
    return output;
}

function refreshedSourceMap(sourceMap, translation) {
    const rows = Array.isArray(sourceMap) ? sourceMap : [];
    let cursor = 0;
    return rows.flatMap(row => {
        const translatedSegment = String(row?.translation || '');
        const source = String(row?.source || '').trim();
        if (!translatedSegment || !source) return [];
        let start = String(translation).indexOf(translatedSegment, cursor);
        if (start < 0) start = String(translation).indexOf(translatedSegment);
        if (start < 0) return [];
        const end = start + translatedSegment.length;
        cursor = end;
        return [{ id: String(row?.id || `seg_${cursor}`), source, start, end }];
    });
}

function sourceMapAfterGlobalReplacements(sourceMap, previousTranslation, nextTranslation, replacements) {
    const rows = normalizedSourceMap(sourceMap).map(row => {
        let translated = String(previousTranslation).slice(row.start, row.end);
        for (const replacement of replacements || []) {
            const search = String(replacement?.search || '');
            if (search) translated = replaceOutsideProtected(translated, search, replacement?.value || '');
        }
        return { ...row, translation: translated };
    });
    return refreshedSourceMap(rows, nextTranslation);
}

const KOREAN_NAME_PARTICLE_LIKE_ENDINGS = new Set(['은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '와', '과', '로']);

function escapeRegularExpression(value) {
    return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Korean names such as "혜담은" are sometimes misread by a model as
 * "혜담" + topic particle "은". Protect already-correct full spellings, then
 * repair only a standalone shortened form followed by a Korean particle,
 * vocative ending, whitespace, punctuation, or the end of the segment.
 */
function repairIndivisibleIdentityNames(value, speakerIdentity = {}) {
    let result = String(value || '');
    const names = [...new Set([
        String(speakerIdentity.userName || '').trim(),
        String(speakerIdentity.characterName || '').trim(),
    ])].filter(name => /^[가-힣]{3,6}$/u.test(name) && KOREAN_NAME_PARTICLE_LIKE_ENDINGS.has(name.slice(-1)));

    names.forEach((name, index) => {
        const shortened = name.slice(0, -1);
        if (!shortened || !result.includes(shortened)) return;
        const token = `\uE000VERBA_IDENTITY_${index}\uE001`;
        result = result.split(name).join(token);
        const suffix = '(?:에게서|에게|한테서|한테|께서|께|으로부터|으로|로부터|로|에서|보다|처럼|만큼|까지|부터|하고|이랑|랑|과|와|의|은|는|이|가|을|를|도|만|아|야)?';
        const shortenedPattern = new RegExp(`${escapeRegularExpression(shortened)}(?=${suffix}(?:[^가-힣]|$))`, 'gu');
        result = result.replace(shortenedPattern, name);
        result = result.split(token).join(name);
    });
    return result;
}

function hasKoreanFinalConsonant(value) {
    const chars = [...String(value || '').trim()];
    const last = chars.at(-1) || '';
    const code = last.charCodeAt(0);
    if (code < 0xAC00 || code > 0xD7A3) return null;
    return (code - 0xAC00) % 28 !== 0;
}

function repairKoreanParticleAlternatives(value) {
    const particlePairs = [
        ['이랑', '랑'],
        ['으로', '로'],
        ['과', '와'],
        ['을', '를'],
        ['은', '는'],
        ['이', '가'],
    ];
    let result = String(value || '');

    const desiredParticle = (noun, withBatchim, withoutBatchim) => {
        const hasBatchim = hasKoreanFinalConsonant(noun);
        if (hasBatchim === null) return null;
        if (withBatchim === '으로' && withoutBatchim === '로') {
            const last = [...noun].at(-1);
            const jong = (last.charCodeAt(0) - 0xAC00) % 28;
            return jong === 0 || jong === 8 ? '로' : '으로';
        }
        return hasBatchim ? withBatchim : withoutBatchim;
    };

    // Resolve malformed cross-pair notation such as 담은(이)는. Treat its two
    // visible choices as alternatives; this cleanup is shared by selection,
    // candidate, and bundled retranslation.
    result = result.replace(
        /([가-힣]+)\s*\(\s*이\s*\)\s*는(?=$|[\s\p{P}\p{S}])/gu,
        (whole, noun) => {
            const desired = desiredParticle(noun, '이', '는');
            return desired ? noun + desired : whole;
        },
    );

    for (const [withBatchim, withoutBatchim] of particlePairs) {
        const left = escapeRegularExpression(withBatchim);
        const right = escapeRegularExpression(withoutBatchim);

        // Models sometimes return grammar placeholders literally:
        // 담은이(가), 매니저은(는), 담은(은)는, 매니저(은)는,
        // or slash variants such as 담은(은/는).
        const variants = [
            new RegExp(`([가-힣]+)\\s*${left}\\s*\\(\\s*${right}\\s*\\)`, 'gu'),
            new RegExp(`([가-힣]+)\\s*${right}\\s*\\(\\s*${left}\\s*\\)`, 'gu'),
            new RegExp(`([가-힣]+)\\s*\\(\\s*${left}\\s*\\)\\s*${right}`, 'gu'),
            new RegExp(`([가-힣]+)\\s*\\(\\s*${right}\\s*\\)\\s*${left}`, 'gu'),
            new RegExp(`([가-힣]+)\\s*${left}\\s*\\/\\s*${right}`, 'gu'),
            new RegExp(`([가-힣]+)\\s*${right}\\s*\\/\\s*${left}`, 'gu'),
            new RegExp(`([가-힣]+)\\s*\\(\\s*${left}\\s*\\/\\s*${right}\\s*\\)`, 'gu'),
            new RegExp(`([가-힣]+)\\s*\\(\\s*${right}\\s*\\/\\s*${left}\\s*\\)`, 'gu'),
        ];

        for (const pattern of variants) {
            result = result.replace(pattern, (whole, noun) => {
                const desired = desiredParticle(noun, withBatchim, withoutBatchim);
                return desired ? noun + desired : whole;
            });
        }
    }

    return result;
}


function outputScopeForSegment(segment, speakerScopes = {}) {
    if (segment?.type === 'tagged_content') return 'tagged_content';
    if (segment?.type !== 'dialogue_candidate') return 'narration';
    return speakerScopes?.[segment.id] === 'target_dialogue'
        ? 'target_dialogue'
        : 'other_dialogue';
}

function segmentsGroupedByOutputScope(segments, speakerScopes = {}) {
    const groups = new Map();
    for (const segment of segments || []) {
        const scope = outputScopeForSegment(segment, speakerScopes);
        if (!groups.has(scope)) groups.set(scope, []);
        groups.get(scope).push(segment);
    }
    return groups;
}

function nameTokensForSegments(segmented, segments) {
    const source = (segments || []).map(segment => String(segment?.text || '')).join('\n');
    return (segmented?.nameTokens || []).filter(entry => source.includes(String(entry?.token || '')));
}

async function requestScopedOutputTranslations(segmented, speakerScopes, options = {}) {
    // One unified prompt per selected split: source segments are never repeated
    // across narration/TARGET/OTHER requests. Speaker hints travel with rows.
    const splitCount = settings.translationEngine === 'google-free' ? 1 : outputSplitCount(settings);
    if (splitCount > 1 && !options.splitBatchCount) {
        return runOutputBatches(segmented, splitCount, options, (segments, batchOptions) =>
            requestScopedOutputTranslations({
                ...segmented,
                segments,
                nameTokens: nameTokensForSegments(segmented, segments),
            }, speakerScopes, batchOptions));
    }
    const prompt = buildOutputPrompt(
        segmented,
        settings,
        options.oneTimeInstruction || '',
        options.speakerIdentity || {},
        options.tuning || null,
        speakerScopes,
    );
    return requestSegments(prompt, segmented.segments, {
        ...options,
        stage: options.stage || 'output-translation',
    });
}

function normalizeTaggedOutputTranslations(segmented, translations) {
    for (const segment of segmented?.segments || []) {
        if (segment.type !== 'tagged_content' || !translations.has(segment.id)) continue;
        translations.set(
            segment.id,
            normalizeStructuredMetadataTranslation(translations.get(segment.id)),
        );
    }
    return translations;
}

function restoreTranslationSnapshot(translations, snapshot) {
    translations.clear();
    for (const [id, value] of snapshot || []) translations.set(id, value);
}

async function repairSegmentsByOutputScope({
    invalid,
    segmented,
    translations,
    speakerScopes,
    options,
    buildPrompt,
    stage,
}) {
    const groups = [...segmentsGroupedByOutputScope(invalid, speakerScopes).entries()]
        .filter(([, segments]) => segments.length);

    const results = await runWithConcurrency(
        groups,
        SCOPED_PARALLEL_REQUEST_LIMIT,
        async ([scope, segments]) => {
            const prompt = buildPrompt(
                segments,
                translations,
                settings,
                options.speakerIdentity || {},
                nameTokensForSegments(segmented, segments),
                options.tuning || null,
                scope,
            );
            const repaired = await requestSegments(prompt, segments, {
                ...options,
                parallelRequest: true,
                stage: `${stage}:${scope}`,
            });
            return [segments, repaired];
        },
    );

    for (const [segments, repaired] of results) {
        for (const segment of segments) {
            const value = repaired.get(segment.id);
            translations.set(
                segment.id,
                segment.type === 'tagged_content'
                    ? normalizeStructuredMetadataTranslation(value)
                    : value,
            );
        }
    }
}

/**
 * Narrow, always-on recovery for visible natural language inside paired tags.
 * Detection is local and synchronous. When a strong untranslated signal is
 * found, every affected tag row is sent in one additional request at most.
 * Invalid repair output never replaces the first successful translation.
 */
async function repairUntranslatedTaggedContentOnce({
    segmented,
    translations,
    speakerScopes,
    speakerIdentity,
    options,
}) {
    // The free Google route must never wake an AI connection profile behind
    // the user's back. Its initial tag translation and local normalization are
    // retained without an AI-only retry.
    if (googleFreeEngineEnabled()) return { detected: 0, repaired: 0 };

    const invalid = findUntranslatedTaggedContentSegments(
        segmented.segments,
        translations,
        settings,
        speakerScopes,
    );
    if (!invalid.length) return { detected: 0, repaired: 0 };

    const originals = new Map(invalid.map(segment => [segment.id, translations.get(segment.id)]));
    try {
        const prompt = buildUntranslatedRepairPrompt(
            invalid,
            translations,
            settings,
            speakerIdentity,
            nameTokensForSegments(segmented, invalid),
            options.tuning || null,
            'tagged_content',
        );
        const repaired = await requestSegments(prompt, invalid, {
            ...options,
            parallelRequest: false,
            stage: 'tagged-content-untranslated-repair',
        });

        const candidates = new Map(translations);
        for (const segment of invalid) {
            const replacement = String(repaired.get(segment.id) || '');
            if (replacement.trim()) candidates.set(
                segment.id,
                normalizeStructuredMetadataTranslation(replacement),
            );
        }
        normalizeLocallyRecoverableProtectedTokens(segmented, candidates, settings, speakerScopes);

        const stillUntranslated = new Set(findUntranslatedTaggedContentSegments(
            invalid,
            candidates,
            settings,
            speakerScopes,
        ).map(segment => segment.id));
        const damaged = new Set(findProtectedTokenIntegrityProblems(invalid, candidates).map(segment => segment.id));
        let accepted = 0;
        for (const segment of invalid) {
            const replacement = String(candidates.get(segment.id) || '');
            if (!replacement.trim() || stillUntranslated.has(segment.id) || damaged.has(segment.id)) {
                translations.set(segment.id, originals.get(segment.id));
                continue;
            }
            translations.set(segment.id, replacement);
            accepted += 1;
        }
        console.info(`[베르바] 태그 미번역 복구: 감지 ${invalid.length}구간 · 적용 ${accepted}구간`);
        return { detected: invalid.length, repaired: accepted };
    } catch (error) {
        for (const segment of invalid) translations.set(segment.id, originals.get(segment.id));
        if (isAbort(error, options.signal)) throw error;
        console.warn('[베르바] 태그 미번역 1회 복구 실패 — 최초 번역을 유지합니다.', error);
        return { detected: invalid.length, repaired: 0, error };
    }
}

async function repairProtectedTokenIntegrity(segmented, translations, options = {}) {
    const speakerIdentity = options.speakerIdentity || {};
    const speakerScopes = options.speakerScopes || {};
    normalizeLocallyRecoverableProtectedTokens(segmented, translations, settings, speakerScopes);
    let invalid = findProtectedTokenIntegrityProblems(segmented.segments, translations);
    if (!invalid.length) return;
    const started = performance.now();
    const diagnostic = recordProtectedRecovery(invalid, segmented, translations, options);
    let attempts = 0;
    try {
        for (; attempts < 2;) {
            attempts += 1;
            await repairSegmentsByOutputScope({
                invalid, segmented, translations, speakerScopes,
                options: { ...options, speakerIdentity },
                buildPrompt: buildProtectedTokenRepairPrompt,
                stage: 'protected-token-repair',
            });
            normalizeLocallyRecoverableProtectedTokens(segmented, translations, settings, speakerScopes);
            invalid = findProtectedTokenIntegrityProblems(segmented.segments, translations);
            if (!invalid.length) {
                finishProtectedRecovery(diagnostic, '복구 완료', started, attempts, invalid, segmented, translations);
                return;
            }
        }
        console.error('[베르바] 보호 요소 자동 복구 실패', invalid.map(row => row.id));
        throw new Error('보호 요소 자동 복구에 실패했습니다. 다시 번역해 주세요.');
    } catch (error) {
        const remaining = findProtectedTokenIntegrityProblems(segmented.segments, translations);
        finishProtectedRecovery(diagnostic, isAbort(error) ? '취소됨' : '복구 실패', started, attempts, remaining, segmented, translations, error);
        throw error;
    }
}


function normalizedNumberTokens(value) {
    return (String(value || '').match(/(?<![\p{L}\p{N}_])[-+]?\d+(?:[.,]\d+)*(?![\p{L}\p{N}_])/gu) || [])
        .map(item => item.replace(/,/g, ''))
        .sort();
}

function sameStringArray(left, right) {
    return left.length === right.length && left.every((value, index) => value === right[index]);
}

function addQualitySuspicion(map, segment, check, reason) {
    if (!segment?.id) return;
    if (!map.has(segment.id)) {
        map.set(segment.id, {
            segment,
            checks: new Set(),
            reasons: [],
        });
    }
    const row = map.get(segment.id);
    row.checks.add(check);
    if (reason && !row.reasons.includes(reason)) row.reasons.push(reason);
}

function koreanPoliteEndingCount(value) {
    return (String(value || '').match(/(?:요|습니다|습니까|세요|십시오)(?=[.!?…。？！"'”’)\]}]*\s*(?:$|\n))/gmu) || []).length;
}

function koreanCasualEndingCount(value) {
    return (String(value || '').match(/(?:잖아|거든|구나|군|냐|니|네|지|어|아|야|해|래|대|데|거야|겠어)(?=[.!?…。？！"'”’)\]}]*\s*(?:$|\n))/gmu) || []).length;
}

function localQualityAuditCandidates(segmented, translations, speakerScopes) {
    const enabled = new Set(enabledQualityAuditChecks());
    const suspects = new Map();
    if (!enabled.size) return suspects;

    const charStyle = `${settings.dialoguePrompt || ''}\n${settings.allDialoguePrompt || ''}`.toLocaleLowerCase();

    for (const segment of segmented.segments || []) {
        const source = String(segment.text || '');
        const translation = String(translations.get(segment.id) || '');
        const scope = speakerScopes?.[segment.id] || (
            segment.type === 'dialogue_candidate' ? 'other_dialogue' : 'narration'
        );

        if (enabled.has('meaning')) {
            const sourceNumbers = normalizedNumberTokens(source);
            const targetNumbers = normalizedNumberTokens(translation);
            if (!sameStringArray(sourceNumbers, targetNumbers)) {
                addQualitySuspicion(suspects, segment, 'meaning', '숫자/수치 대응 확인 필요');
            }

            const strongNegation = /\b(?:not|never|no|nothing|nobody|nowhere|without|cannot|can't|won't|wouldn't|shouldn't|mustn't|don't|doesn't|didn't|isn't|aren't|wasn't|weren't|refuse(?:d|s|ing)?|forbid(?:den|s|ding)?)\b/iu.test(source);
            const koreanNegation = /(?:안\s|않|못\s|없|아니|말(?:아|라고|라|자|지)|금지|거절|절대)/u.test(translation);
            if (strongNegation && !koreanNegation) {
                addQualitySuspicion(suspects, segment, 'meaning', '부정/금지 극성 확인 필요');
            }

            if (/\b(?:allow|permission|permit|consent|refuse|forbid|don't dare|do not dare|must not|mustn't)\b/iu.test(source)) {
                addQualitySuspicion(suspects, segment, 'meaning', '허락·거절·금지 발화 의도 확인 필요');
            }
        }

        if (enabled.has('referent')) {
            const hasHe = /\b(?:he|him|his|himself)\b/iu.test(source);
            const hasShe = /\b(?:she|her|hers|herself)\b/iu.test(source);
            const hasThey = /\b(?:they|them|their|theirs|themselves)\b/iu.test(source);
            const distinctPronounGroups = [hasHe, hasShe, hasThey].filter(Boolean).length;
            const properNames = new Set(
                (source.match(/\b[A-Z][a-z]{2,}\b/g) || [])
                    .filter(name => !/^(?:The|This|That|When|Then|But|And|He|She|They|His|Her|Their)$/u.test(name)),
            );

            if (
                distinctPronounGroups >= 2
                || (properNames.size >= 2 && (hasHe || hasShe || hasThey))
            ) {
                addQualitySuspicion(suspects, segment, 'referent', '여러 인물·대명사 지칭 확인 필요');
            }
        }

        if (enabled.has('voice') && scope === 'target_dialogue') {
            const polite = koreanPoliteEndingCount(translation);
            const casual = koreanCasualEndingCount(translation);
            const wantsBanmal = /(?:\bbanmal\b|반말|casual\s+korean)/iu.test(charStyle);
            const wantsPolite = /(?:존댓말|\bjondaetmal\b|polite\s+(?:speech|korean)|honorific)/iu.test(charStyle);

            if (wantsBanmal && polite >= 2) {
                addQualitySuspicion(suspects, segment, 'voice', '반말 지시 대비 존댓말 종결 다수');
            } else if (wantsPolite && casual >= 2 && polite === 0) {
                addQualitySuspicion(suspects, segment, 'voice', '존댓말 지시 대비 반말 종결 다수');
            } else if (polite >= 2 && casual >= 2) {
                addQualitySuspicion(suspects, segment, 'voice', '대사 안 존댓말·반말 혼재');
            }
        }

        if (enabled.has('translationese')) {
            const patterns = [
                /그것에\s*대해/u,
                /그것은\s+내가/u,
                /나는\s+.+?(?:하기를|되는\s*것을)\s*원/u,
                /무엇을\s+.+?원하/u,
                /그가\s+그녀를\s+바라보/u,
                /그녀가\s+그를\s+바라보/u,
                /(?:것이다|것이었다)(?:[.!?…。？！]|$)/u,
            ];
            if (patterns.some(pattern => pattern.test(translation))) {
                addQualitySuspicion(suspects, segment, 'translationese', '직역투/영어식 문장 구조 의심');
            }
        }

        if (enabled.has('continuity')) {
            const checks = [
                [/\bleft\b/iu, /왼/u, 'left/왼쪽'],
                [/\bright\b/iu, /오른/u, 'right/오른쪽'],
                [/\binside\b/iu, /(?:안|속|내부)/u, 'inside/안쪽'],
                [/\boutside\b/iu, /(?:밖|바깥|외부)/u, 'outside/바깥'],
                [/\bbefore\b/iu, /(?:전|앞서|이전)/u, 'before/이전'],
                [/\bafter\b/iu, /(?:후|뒤|나서|이후)/u, 'after/이후'],
                [/\bopen(?:ed|ing)?\b/iu, /(?:열|벌어)/u, 'open/열림'],
                [/\bclos(?:e|ed|ing)\b/iu, /(?:닫|감)/u, 'close/닫힘'],
            ];
            for (const [sourcePattern, targetPattern, label] of checks) {
                if (sourcePattern.test(source) && !targetPattern.test(translation)) {
                    addQualitySuspicion(suspects, segment, 'continuity', `${label} 방향·상태 확인 필요`);
                    break;
                }
            }
        }
    }

    return suspects;
}

async function runExperimentalQualityAudit({
    segmented,
    translations,
    speakerScopes,
    speakerIdentity,
    options,
}) {
    if (madKoreanExclusiveMode() || !settings.developerMode || !settings.qualityAuditEnabled) {
        return { checked: 0, changed: 0 };
    }

    const suspects = localQualityAuditCandidates(segmented, translations, speakerScopes);
    if (!suspects.size) {
        lastQualityAuditSummary = '로컬 이상 없음 · AI 검수 생략';
        renderQualityAuditStatus();
        return { checked: 0, changed: 0 };
    }

    const rows = [...suspects.values()];
    const candidates = rows.map(row => ({
        ...row.segment,
        qualityChecks: [...row.checks],
        qualityReasons: [...row.reasons],
        outputScope: speakerScopes?.[row.segment.id] || (
            row.segment.type === 'dialogue_candidate' ? 'other_dialogue' : 'narration'
        ),
    }));
    const categories = [...new Set(rows.flatMap(row => [...row.checks]))];

    lastQualityAuditSummary = `의심 ${candidates.length}구간 · ${categories.join('/')}`;
    renderQualityAuditStatus();
    const beforeAudit = new Map(translations);

    try {
        const prompt = buildQualityAuditPrompt({
            segments: candidates,
            currentTranslations: translations,
            sourceContext: segmented.protectedText,
            settings,
            speakerIdentity,
            nameTokens: nameTokensForSegments(segmented, candidates),
            tuning: options.tuning || null,
            enabledChecks: enabledQualityAuditChecks(),
        });
        const reviewed = await requestSegments(prompt, candidates, {
            ...options,
            stage: 'quality-audit',
        });

        const changed = [];
        for (const segment of candidates) {
            const before = String(translations.get(segment.id) || '');
            const after = String(reviewed.get(segment.id) || '');
            if (!after.trim() || after === before) continue;
            translations.set(segment.id, after);
            changed.push(segment);
        }

        if (changed.length) {
            for (const [id, translation] of translations) {
                translations.set(
                    id,
                    repairKoreanParticleAlternatives(
                        repairIndivisibleIdentityNames(translation, speakerIdentity),
                    ),
                );
            }

            const banned = changed.filter(segment =>
                findBannedWords(translations.get(segment.id), settings, segment.text).length,
            );
            if (banned.length) {
                await repairSegmentsByOutputScope({
                    invalid: banned,
                    segmented,
                    translations,
                    speakerScopes,
                    options: { ...options, speakerIdentity },
                    buildPrompt: buildBannedRepairPrompt,
                    stage: 'quality-audit-banned-repair',
                });
            }

            const untranslated = findUntranslatedSegments(changed, translations, settings, speakerScopes);
            if (untranslated.length) {
                await repairSegmentsByOutputScope({
                    invalid: untranslated,
                    segmented,
                    translations,
                    speakerScopes,
                    options: { ...options, speakerIdentity },
                    buildPrompt: buildUntranslatedRepairPrompt,
                    stage: 'quality-audit-untranslated-repair',
                });
            }

            await repairProtectedTokenIntegrity(segmented, translations, {
                ...options,
                speakerIdentity,
                speakerScopes,
            });

            const auditStillInvalid = changed.some(segment =>
                findBannedWords(translations.get(segment.id), settings, segment.text).length,
            ) || findUntranslatedSegments(changed, translations, settings, speakerScopes).length
                || findProtectedTokenIntegrityProblems(segmented.segments, translations).length;
            if (auditStillInvalid) {
                throw new Error('품질 검수 후 보정되지 않은 문제가 남았습니다.');
            }
        }

        lastQualityAuditSummary = `AI 통합 검수 ${candidates.length}구간 · 수정 ${changed.length}구간 · ${categories.join('/')}`;
        renderQualityAuditStatus();
        console.info(`[베르바] 품질 검수 완료: ${lastQualityAuditSummary}`);
        return { checked: candidates.length, changed: changed.length };
    } catch (error) {
        if (isAbort(error, options.signal)) throw error;
        restoreTranslationSnapshot(translations, beforeAudit);
        lastQualityAuditSummary = '검수 실패 · 원래 번역 유지';
        renderQualityAuditStatus();
        console.warn('[베르바] 개발자 품질 검수 실패 — 기존 번역을 그대로 유지합니다.', error);
        return { checked: candidates.length, changed: 0, error };
    }
}

// All selected output checks share one cancellable request, never the retry/race loop.
async function reviewFinalOutput({ segmented, translations, speakerIdentity = {}, speakerScopes = inferLocalTargetDialogueScopes(segmented, speakerIdentity), reviewSettings, options = {} }) {
    const before = new Map(translations);
    try {
        const config = { ...(reviewSettings || settings), aiPostReview: normalizePostReview(settings.aiPostReview) };
        const selected = config.aiPostReview;
        if (options.secondTranslationCompleted === true) {
            // General Korean fluency review still applies to the rewritten result.
            selected.deepseekTranslationese = false;
        }
        const reference = selected.voice || selected.mad || selected.hongjin || (config.developerMode === true && selected.deepseekTranslationese && deepseekKoreanEnabled(config))
            ? buildOutputPrompt({ ...segmented, segments: [], protectedText: '' }, config,
                options.oneTimeInstruction || '', { ...speakerIdentity, omitTranslationContext: true }, options.tuning || null, speakerScopes)
            : '';
        const result = await reviewOutputOnce({ segmented, translations, settings: config, speakerScopes, reference, options,
            request: async (prompt, targets, requestOptions) => {
                const profiles = configuredProfileCycle();
                const response = await sendProfileRequest(prompt, {
                    ...requestOptions, profileId: profiles.active, profileSlot: profiles.slot,
                    stage: 'output-post-review',
                });
                const parsed = collectPartialSegmentTranslations(extractResponseText(response), targets);
                if (parsed.parseError || parsed.partial.size !== targets.length) {
                    const malformed = parsed.issues?.some(issue => ['JSON 문법 오류·응답 잘림','segments 배열 없음'].includes(issue));
                    throw Object.assign(new Error('AI 후검수 응답 형식이 불완전합니다.'), {
                        code:malformed ? 'VERBA_REVIEW_FORMAT' : 'VERBA_REVIEW_INCOMPLETE',
                        receivedUnits:targets.filter(target=>parsed.partial.has(target.id)).length,
                    });
                }
                return parsed.partial;
            },
        });
        if (result.status === 'failed' || result.status === 'limit') console.warn('[Verba] AI 후검수 미적용 — 최초 번역본 유지', result.status);
        if (result.status === 'partial') console.warn('[Verba] AI 후검수 일부 적용 — 거부된 구간은 기존 번역 유지', result.changed, result.rejected);
        return result;
    } catch (error) {
        if (options.signal?.aborted) throw error;
        translations.clear();
        for (const [id, text] of before) translations.set(id, text);
        return { checked:0, changed:0, rejected:0, skipped:0, status:'failed', checks:[], ...(settings.debugMode===true?{reviewReason:'setup-failed'}:{}) };
    }
}

// One bounded provider attempt; no normal retry/race/fallback pipeline.
async function reviewFinalBilingual({ segmented, translations, options = {} }) {
    const result = await reviewBilingualOutput({
        segmented, translations, settings, options,
        request: async (prompt, targets, requestOptions) => {
            const profiles = configuredProfileCycle();
            const response = await sendProfileRequest(prompt, {
                ...requestOptions,
                profileId: profiles.active,
                profileSlot: profiles.slot,
                stage: 'final-bilingual-review',
            });
            const parsed = collectPartialSegmentTranslations(extractResponseText(response), targets);
            if (parsed.parseError || parsed.partial.size !== targets.length) {
                throw new Error('병기 검수 응답 형식이 불완전합니다.');
            }
            return parsed.partial;
        },
    });
    if (result.status === 'failed') console.warn('[Verba] 병기 AI 검수 실패 — 검수 전 번역을 유지합니다.');
    return result;
}

async function reviewFinalEnglish({ segmented, translations, speakerIdentity = {}, options = {} }) {
    const result = await reviewEnglishLeftovers({
        segmented, translations, settings, identity: speakerIdentity, options,
        request: async (prompt, targets, requestOptions) => {
            const profiles = configuredProfileCycle();
            // A final review must not enter the normal unlimited retry/race loop.
            const response = await sendProfileRequest(prompt, {
                ...requestOptions,
                profileId: profiles.active,
                profileSlot: profiles.slot,
                stage: 'final-english-review',
            });
            const parsed = collectPartialSegmentTranslations(extractResponseText(response), targets);
            if (parsed.parseError || parsed.partial.size !== targets.length) {
                throw parsed.parseError || new Error('영어 잔여 검수 결과가 불완전합니다.');
            }
            return parsed.partial;
        },
    });
    if (result.error) console.warn('[베르바] 영어 잔여 검수 실패 — 기존 번역을 유지합니다.', result.error);
    return result;
}

/**
 * Optional bilingual-intent check. Only uncertain direct-dialogue formatting
 * requests reach the AI, with one provider attempt and a bounded
 * 20-second / 512-token decision request.
 */
async function planBilingualDialogueVerdicts(segmented, options = {}) {
    if (settings.translationEngine === 'google-free') return;
    if (!segmented?.segments?.some(item => item.type === 'dialogue_candidate')) return;
    const pending = bilingualPromptsNeedingVerdict(settings)
        .filter(prompt => !hasExplicitNonDialogueBilingualScope(prompt));
    if (!pending.length) return;
    const profiles = configuredProfileCycle();
    if (!profiles.active) return;
    for (const prompt of pending) {
        if (options.signal?.aborted) throw abortError();
        await resolveBilingualIntent(prompt, async (text, sharedSignal) => {
            const expected = [{ id: 'bilingual_0000', type: 'bilingual_check', text }];
            const response = await sendProfileRequest(buildBilingualVerdictPrompt({ prompt: text }), {
                profileId: profiles.active,
                profileSlot: profiles.slot,
                signal: sharedSignal,
                stage: 'bilingual-check',
                timing: options.timing,
            });
            const result = collectPartialSegmentTranslations(extractResponseText(response), expected);
            if (result.parseError || result.partial.size !== 1) return null;
            const verdict = String(result.partial.get('bilingual_0000') ?? '').trim().toLowerCase();
            return verdict === 'true' ? true : verdict === 'false' ? false : null;
        }, options.signal);
    }
}

async function translateOutputText(source, options = {}) {
    /* SERVER_DISPATCH_BEGIN */
    if (!options.browserLocal && (settings.serverTranslation === true || verbaServer.hasPendingGeneration())) { return verbaServer.output(source, options, (currentSource = source) => translateOutputText(currentSource, { ...options, browserLocal: true })); }
    /* SERVER_DISPATCH_END */
    const characterNameLocks = effectiveNameLocks();
    const segmentationOptions = {
        translateTaggedContent: settings.translateTaggedContent !== false,
        speakerIdentity: options.speakerIdentity || {},
    };
    const initialSegmented = segmentSource(source, characterNameLocks, segmentationOptions);
    await planBilingualDialogueVerdicts(initialSegmented, { signal: options.signal, timing: options.timing });
    if (minimalOutputEnabled(settings)) {
        return translateMinimalOutput(initialSegmented, settings, { ...options, diagnosticBinding:outputBinding(source,options, options.diagnosticRuntime || 'browser') }, { requestSegments, buildSourceMap, reviewOutput: reviewFinalOutput });
    }
    const roleTermLocks = await planRepeatedRoleTermLocks(initialSegmented, {
        signal: options.signal,
        timing: options.timing,
    });
    const segmented = roleTermLocks.length
        ? segmentSource(source, [...characterNameLocks, ...roleTermLocks], segmentationOptions)
        : initialSegmented;
    if (!segmented.segments.length) {
        const translation = assembleTranslation(segmented, new Map(), { settings });
        return { translation, sourceMap: [] };
    }
    const speakerIdentity = options.speakerIdentity || {};
    const speakerScopes = inferLocalTargetDialogueScopes(segmented, speakerIdentity);
    const comparison = createOutputComparison(segmented, settings.debugMode === true, settings, outputBinding(source, options, options.diagnosticRuntime || 'browser'));
    const translations = await requestScopedOutputTranslations(segmented, speakerScopes, {
        ...options,
        speakerIdentity,
        stage: options.stage || 'output-translation',
        onOutputResponse: comparison.response,
    });
    comparison.initial(translations);
    normalizeTaggedOutputTranslations(segmented, translations);
    comparison.capture('tag-normalization', translations);

    // Deterministic cleanup is local and does not call the provider.
    normalizeLocallyRecoverableProtectedTokens(segmented, translations, settings, speakerScopes);
    comparison.capture('local-normalization', translations);

    let firstTranslationDraft = null;
    let secondTranslationTrace = null;
    if (secondTranslationEnabled(settings)) {
        const rewritten = await requestSecondTranslation({
            segmented, translations,
            basePrompt: buildOutputPrompt(segmented, settings, options.oneTimeInstruction || '',
                speakerIdentity, options.tuning || null, speakerScopes),
            options: { ...options, speakerIdentity }, request: requestSegments,
            binding: outputBinding(source, options, options.diagnosticRuntime || 'browser'),
            onDiagnostic: settings.debugMode === true ? record => {
                secondTranslationTrace = record;
                rememberSecondTranslationTrace(record);
            } : undefined,
            onDraft: settings.debugMode === true ? drafts => {
                firstTranslationDraft = firstTranslationDraftSnapshot(drafts, outputBinding(source, options, options.diagnosticRuntime || 'browser'));
                rememberFirstTranslationDraft(firstTranslationDraft);
            } : undefined,
        });
        translations.clear();
        for (const [id, text] of rewritten) translations.set(id, text);
        normalizeTaggedOutputTranslations(segmented, translations);
        normalizeLocallyRecoverableProtectedTokens(segmented, translations, settings, speakerScopes);
        options = { ...options, secondTranslationCompleted: true };
        comparison.capture('second-translation', translations);
    }

    // All optional AI output repairs are handled once by reviewFinalOutput.
    const initialSuccessfulTranslations = new Map(translations);
    let useInitialSuccessfulTranslation = false;
    const fallBackToInitialTranslation = (stage, error = null) => {
        restoreTranslationSnapshot(translations, initialSuccessfulTranslations);
        useInitialSuccessfulTranslation = true;
        console.warn(
            `[베르바] ${stage} 보정이 완료되지 않아 최초 전체 번역본을 적용합니다.`,
            error || '',
        );
    };

    const banned = segmented.segments.filter(segment =>
        findBannedWords(translations.get(segment.id), settings, segment.text).length,
    );
    if (POST_TRANSLATION_AI_REPAIR_ENABLED && banned.length) {
        try {
            await repairSegmentsByOutputScope({
                invalid: banned,
                segmented,
                translations,
                speakerScopes,
                options: { ...options, speakerIdentity },
                buildPrompt: buildBannedRepairPrompt,
                stage: 'banned-word-repair',
            });
            const remainingBanned = segmented.segments.some(segment =>
                findBannedWords(translations.get(segment.id), settings, segment.text).length,
            );
            if (remainingBanned) fallBackToInitialTranslation('금지어');
        } catch (error) {
            if (isAbort(error, options.signal)) throw error;
            fallBackToInitialTranslation('금지어', error);
        }
    }

    if (POST_TRANSLATION_AI_REPAIR_ENABLED && !useInitialSuccessfulTranslation) {
        const untranslated = findUntranslatedSegments(segmented.segments, translations, settings, speakerScopes);
        if (untranslated.length) {
            try {
                await repairSegmentsByOutputScope({
                    invalid: untranslated,
                    segmented,
                    translations,
                    speakerScopes,
                    options: { ...options, speakerIdentity },
                    buildPrompt: buildUntranslatedRepairPrompt,
                    stage: 'untranslated-repair',
                });
                if (findUntranslatedSegments(segmented.segments, translations, settings, speakerScopes).length) {
                    fallBackToInitialTranslation('미번역');
                }
            } catch (error) {
                if (isAbort(error, options.signal)) throw error;
                fallBackToInitialTranslation('미번역', error);
            }
        }
    }

    if (POST_TRANSLATION_AI_REPAIR_ENABLED && !useInitialSuccessfulTranslation) {
        // The implementation remains available behind its reversible flag.
        await repairRepeatedRoleTermConsistency(segmented, translations, {
            signal: options.signal,
            timing: options.timing,
        });

        // Protected markers get two targeted attempts. Failure no longer
        // discards a complete initial translation.
        try {
            await repairProtectedTokenIntegrity(segmented, translations, {
                ...options,
                speakerIdentity,
                speakerScopes,
            });
        } catch (error) {
            if (isAbort(error, options.signal)) throw error;
            fallBackToInitialTranslation('보호 요소', error);
        }
    }

    for (const [id, translation] of translations) {
        translations.set(id, repairKoreanParticleAlternatives(repairIndivisibleIdentityNames(translation, speakerIdentity)));
    }

    if (POST_TRANSLATION_AI_REPAIR_ENABLED && !useInitialSuccessfulTranslation) {
        const tasteAudit = await runTasteQualityAudit({
            enabled: POST_TRANSLATION_AI_REPAIR_ENABLED,
            segmented, translations, settings, speakerScopes, speakerIdentity, options, requestSegments,
        });
        if (tasteAudit.error) console.warn('[베르바] 맛별 후검수 실패 — 기존 번역 유지', tasteAudit.error);
        await runExperimentalQualityAudit({
            segmented,
            translations,
            speakerScopes,
            speakerIdentity,
            options,
        });
    }

    normalizeTaggedOutputTranslations(segmented, translations);
    comparison.capture('repairs', translations);

    // Bilingual dialogue formatting is a deterministic display operation.
    // Rebuild omitted or malformed source+Korean pairs locally instead of
    // spending another AI request on formatting repair.
    for (const segment of segmented.segments) {
        if (segment.type !== 'dialogue_candidate') continue;
        const current = String(translations.get(segment.id) || '');
        translations.set(segment.id, ensureBilingualDialogueFormat(
            segment,
            current,
            settings,
            speakerScopes,
            segmented.nameTokens || [],
            segmented.tokens || [],
        ));
        comparison.assemblyResult(segment, current, translations.get(segment.id));
    }


    comparison.capture('dialogue-format', translations);
    enforceMadKoreanOnly(segmented, translations, settings);
    comparison.capture('mad-korean-only', translations);
    comparison.postReview(await reviewFinalOutput({ segmented, translations, speakerIdentity, speakerScopes, options }));
    comparison.capture('output-post-review', translations);
    enforceMadKoreanOnly(segmented, translations, settings);
    comparison.capture('mad-korean-only-final', translations);

    const remaining = segmented.segments.flatMap(segment => findBannedWords(translations.get(segment.id), settings, segment.text));
    if (remaining.length) {
        console.warn(`[베르바] 금지어 의심이 남았지만 최초 번역 결과를 우선 적용합니다: ${[...new Set(remaining)].join(', ')}`);
    }
    const untranslated = findUntranslatedSegments(segmented.segments, translations, settings, speakerScopes);
    if (untranslated.length) {
        console.warn('[베르바] 미번역 의심이 해소되지 않았지만 최초 번역 결과를 우선 적용합니다.', untranslated);
    }
    const result = assembleTranslation(segmented, translations, {
        settings,
        allowDamagedProtected: !POST_TRANSLATION_AI_REPAIR_ENABLED || useInitialSuccessfulTranslation,
    });
    comparison.capture('markup-integrity', translations);
    if (!result.trim()) throw new Error('완성된 번역문이 비어 있습니다.');
    return {
        translation: result,
        sourceMap: buildSourceMap(segmented, translations, result),
        ...(settings.debugMode === true ? { outputComparison: comparison.finish(result), ...(secondTranslationTrace ? { secondTranslationTrace } : {}), ...(firstTranslationDraft ? { firstTranslationDraft } : {}) } : {}),
    };
}

function inputIdentitySpellingContext() {
    const context = liveContext();
    const reference = currentCharacterReference();

    const characterName = String(
        reference?.character?.name
        ?? reference?.character?.data?.name
        ?? context.name2
        ?? '',
    ).trim().slice(0, 120);

    const userName = String(context.name1 || '').trim().slice(0, 120);

    // Existing Verba name locks are E→K. For input K→E, reuse only
    // unambiguous Hangul→Latin pairs in reverse.
    const exactNamePairs = effectiveNameLocks(reference?.character)
        .filter(row => /[\uac00-\ud7a3]/u.test(row.target) && /[A-Za-z]/u.test(row.source))
        .map(row => ({
            korean: String(row.target).trim(),
            english: String(row.source).trim(),
        }))
        .filter(row => row.korean && row.english)
        .slice(0, 30);

    return {
        userName,
        characterName,
        exactNamePairs,
    };
}

async function translateInputText(source, options = {}) {
    /* SERVER_DISPATCH_BEGIN */
    if (settings.serverTranslation === true && await verbaServer.available()) { return verbaServer.run("input", source, options); }
    /* SERVER_DISPATCH_END */
    const expected = [{ id: 'seg_0000', type: 'user_input', text: source }];
    const targetGender = detectCharacterGender(currentCharacterReference()?.character);
    const identityContext = inputIdentitySpellingContext();
    const prompt = buildInputPrompt(source, settings, targetGender, identityContext);
    const translations = await requestSegments(prompt, expected, { ...options, stage: options.stage || 'input-translation' });
    const result = String(translations.get('seg_0000') || '').trim();
    if (!result) throw new Error('인풋 번역 결과가 비어 있습니다.');
    return result;
}

function currentSwipeId(message) {
    if (message?.swipe_id === undefined || message?.swipe_id === null || message?.swipe_id === '') return null;
    const value = Number(message?.swipe_id);
    return Number.isInteger(value) && value >= 0 ? value : null;
}

function currentSwipeSlot(message) {
    const swipeId = currentSwipeId(message);
    const swipes = message?.swipes;
    if (swipeId === null || !Array.isArray(swipes)) {
        return {
            hasIndexedSwipe: false,
            exists: true,
            source: String(message?.mes || ''),
        };
    }
    const exists = Object.hasOwn(swipes, swipeId) && swipes[swipeId] !== undefined && swipes[swipeId] !== null;
    if (!exists) return { hasIndexedSwipe: true, exists: false, source: '' };
    const raw = swipes[swipeId];
    const source = typeof raw === 'string'
        ? raw
        : String(raw?.mes ?? raw?.text ?? raw?.content ?? raw?.message ?? '');
    return { hasIndexedSwipe: true, exists: Boolean(source.trim()), source };
}

function messageVersionSignature(message) {
    if (!message) return '';
    return `${currentSwipeId(message) ?? 'none'}:${hashText(messageSource(message))}`;
}

function storedRecordSignature(record) {
    if (!record || typeof record.sourceHash !== 'string') return '';
    return `${record.swipeId ?? 'none'}:${record.sourceHash}`;
}

function messageSource(message) {
    return currentSwipeSlot(message).source;
}

function outputSpeakerIdentity(message) {
    const context = liveContext();
    const character = currentCharacterReference()?.character;
    return { ...resolveOutputSpeakerIdentity({
        characterName: String(message?.name || context.name2 || '').trim(),
        characterGender: detectCharacterGender(character),
        userName: String(context.name1 || '').trim(),
    }, effectiveNameLocks(character)), translationReference: characterTranslationReference.read() };
}

function currentTranslationRecoveryScope() {
    const context = liveContext();
    return [
        String(context.groupId ?? ''),
        String(context.characterId ?? ''),
        String(context.chatId ?? ''),
        String(context.name2 || ''),
    ].join('|');
}

function inferredMessageId(message, explicitId = null) {
    const direct = explicitId == null ? NaN : Number(explicitId);
    if (Number.isInteger(direct) && direct >= 0) return direct;
    const chat = liveContext().chat;
    if (!Array.isArray(chat) || !message) return -1;
    return chat.indexOf(message);
}

function translationRecoveryKey(messageId, sourceHash) {
    const id = Number(messageId);
    if (!Number.isInteger(id) || id < 0 || !sourceHash) return '';
    return `${currentTranslationRecoveryScope()}|${id}|${sourceHash}`;
}

function rememberTranslationRecovery(messageId, source, record) {
    const sourceHash = String(record?.sourceHash || hashText(source || ''));
    const key = translationRecoveryKey(messageId, sourceHash);
    if (!key || !record || !String(record.translation || '').trim()) return;

    if (translationRecoveryCache.has(key)) translationRecoveryCache.delete(key);
    translationRecoveryCache.set(key, {
        ...record,
        sourceHash,
        sourceMap: normalizedSourceMap(record.sourceMap),
        lockedSegments: normalizedLockedSegments(record.lockedSegments),
    });

    while (translationRecoveryCache.size > TRANSLATION_RECOVERY_CACHE_LIMIT) {
        const oldest = translationRecoveryCache.keys().next().value;
        if (oldest === undefined) break;
        translationRecoveryCache.delete(oldest);
    }
}

function recoveredTranslationRecord(message, explicitId = null) {
    if (!message) return null;
    const source = messageSource(message);
    if (!source.trim()) return null;
    const id = inferredMessageId(message, explicitId);
    const sourceHash = hashText(source);
    const key = translationRecoveryKey(id, sourceHash);
    if (!key) return null;

    const recovered = translationRecoveryCache.get(key);
    if (!recovered || !String(recovered.translation || '').trim()) return null;

    translationRecoveryCache.delete(key);
    translationRecoveryCache.set(key, recovered);

    return {
        ...recovered,
        swipeId: currentSwipeId(message),
        sourceHash,
        sourceMap: normalizedSourceMap(recovered.sourceMap),
        lockedSegments: normalizedLockedSegments(recovered.lockedSegments),
    };
}

function currentRecord(message, explicitId = null) {
    const source = messageSource(message);
    if (!source.trim()) return null;
    const messageId = inferredMessageId(message, explicitId);
    const swipeId = currentSwipeId(message);
    const sourceHash = hashText(source);

    const normalize = record => {
        if (
            !record
            || typeof record !== 'object'
            || record.sourceHash !== sourceHash
            || !String(record.translation || '').trim()
        ) return null;

        const normalized = record.swipeId === swipeId ? record : { ...record, swipeId };
        rememberTranslationRecovery(messageId, source, normalized);
        return normalized;
    };

    const activeRecord = normalize(message?.extra?.[STATE_KEY]);
    if (activeRecord) return activeRecord;

    const swipeExtra = currentSwipeExtra(message, false);
    const swipeRecord = normalize(swipeExtra?.[STATE_KEY]);
    if (swipeRecord) return swipeRecord;

    const displayExtras = [...new Set([swipeExtra, message?.extra].filter(Boolean))];
    const peerRecords = displayExtras
        .map(extra => extra?.[PEER_STATE_KEY])
        .filter(record => record && typeof record === 'object');
    for (const displayExtra of displayExtras) {
        const displayText = typeof displayExtra?.display_text === 'string' ? displayExtra.display_text : '';
        const displayRecord = displayExtra?.[STATE_KEY];
        const peerOwnsDisplay = peerRecords.some(peerRecord => (
            peerRecord.sourceHash === sourceHash
            && peerRecord.translation === displayText
        ));
        if (
            displayText.trim()
            && displayText !== source
            && !displayRecord
            && !peerOwnsDisplay
        ) {
            // Legacy-only fallback. If a Verba record exists but belongs to a
            // different source hash, display_text is stale state from another
            // swipe/revision and must never be relabelled as this source.
            const record = { swipeId, sourceHash, translation: displayText };
            rememberTranslationRecovery(messageId, source, record);
            return record;
        }
    }

    // Third-party revision controllers can restore the source but lose
    // message.extra/swipe_info.extra. Recover only an exact chat+id+source hash.
    return recoveredTranslationRecord(message, messageId);
}


function currentSelectionRecord(message) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return null;
    const record = currentRecord(message);
    if (record) {
        const sourceMap = recoverSourceMapGaps(segmentSource(messageSource(message)), record.translation, normalizedSourceMap(record.sourceMap));
        // Derived view only: preserve the saved translation and original metadata.
        // Selection edits will persist the recovered map through the normal path.
        return { ...record, sourceMap };
    }

    // A model may already return Korean-English bilingual dialogue. Automatic
    // translation can then skip the message as Korean-dominant, leaving no Verba
    // cache record even though the mixed-language text still needs selection tools.
    const source = messageSource(message);
    if (!hasKorean(source) || !/[A-Za-z]/.test(source)) return null;
    return {
        swipeId: currentSwipeId(message),
        sourceHash: hashText(source),
        translation: source,
        sourceMap: [],
        lockedSegments: [],
        rawBilingual: true,
    };
}

function currentSwipeExtra(message, create = true) {
    const swipeId = currentSwipeId(message);
    if (swipeId === null || !Array.isArray(message?.swipe_info)) return null;
    const swipeInfo = message.swipe_info[swipeId];
    if (!swipeInfo || typeof swipeInfo !== 'object') return null;
    if (!swipeInfo.extra || typeof swipeInfo.extra !== 'object') {
        if (!create) return null;
        swipeInfo.extra = {};
    }
    return swipeInfo.extra;
}

function repairSwipeTranslationIndexes(message) {
    if (!Array.isArray(message?.swipes) || !Array.isArray(message?.swipe_info)) return false;
    let changed = false;
    for (let index = 0; index < message.swipes.length; index += 1) {
        const swipeInfo = message.swipe_info[index];
        const extra = swipeInfo?.extra;
        const record = extra?.[STATE_KEY];
        if (!record || typeof record !== 'object' || !String(record.translation || '').trim()) continue;
        const raw = message.swipes[index];
        const source = typeof raw === 'string'
            ? raw
            : String(raw?.mes ?? raw?.text ?? raw?.content ?? raw?.message ?? '');
        if (!source.trim() || record.sourceHash !== hashText(source) || record.swipeId === index) continue;
        const previousSignature = storedRecordSignature(record);
        const repaired = { ...record, swipeId: index };
        const repairedSignature = storedRecordSignature(repaired);
        extra[STATE_KEY] = repaired;
        if (extra[SOURCE_VIEW_KEY] === previousSignature) extra[SOURCE_VIEW_KEY] = repairedSignature;
        if (currentSwipeId(message) === index && message.extra?.[STATE_KEY]?.sourceHash === record.sourceHash) {
            message.extra[STATE_KEY] = { ...repaired };
            if (message.extra[SOURCE_VIEW_KEY] === previousSignature) {
                message.extra[SOURCE_VIEW_KEY] = repairedSignature;
            }
        }
        changed = true;
    }
    return changed;
}

function sameTranslationRecord(left, right) {
    const leftMap = normalizedSourceMap(left?.sourceMap);
    const rightMap = normalizedSourceMap(right?.sourceMap);
    const sameMap = leftMap.length === rightMap.length && leftMap.every((row, index) => {
        const other = rightMap[index];
        return row.id === other?.id
            && row.source === other?.source
            && row.start === other?.start
            && row.end === other?.end;
    });
    const leftLocks = normalizedLockedSegments(left?.lockedSegments);
    const rightLocks = normalizedLockedSegments(right?.lockedSegments);
    const sameLocks = leftLocks.length === rightLocks.length && leftLocks.every((lock, index) => {
        const other = rightLocks[index];
        return lock.id === other?.id
            && lock.source === other?.source
            && lock.translation === other?.translation
            && (lock.sentenceIndex ?? null) === (other?.sentenceIndex ?? null);
    });
    return Boolean(
        left
        && right
        && left.swipeId === right.swipeId
        && left.sourceHash === right.sourceHash
        && left.translation === right.translation
        && sameMap
        && sameLocks
    );
}

/**
 * SillyTavern stores each swipe's `extra` independently. Mirror Verba's owned
 * display state into the active swipe immediately so returning to that swipe
 * can restore the translation without another API request.
 */
function syncOwnedTranslationToCurrentSwipe(message, record) {
    const swipeExtra = currentSwipeExtra(message);
    if (!swipeExtra) return false;
    let changed = false;
    if (!sameTranslationRecord(swipeExtra[STATE_KEY], record)) {
        swipeExtra[STATE_KEY] = { ...record };
        changed = true;
    }
    if (isTranslationExtensionActive(EXTENSION_KEY) && swipeExtra.display_text !== record.translation) {
        swipeExtra.display_text = record.translation;
        changed = true;
    }
    if (swipeExtra[SOURCE_VIEW_KEY]) {
        delete swipeExtra[SOURCE_VIEW_KEY];
        changed = true;
    }
    return changed;
}

function renderVerbaDisplayFallback(messageId, message, mounted = null) {
    const id = Number(messageId);
    const messageElement = mounted || (
        Number.isInteger(id)
            ? document.querySelector(`.mes[mesid="${id}"]`)
            : null
    );
    if (!messageElement) return false;

    const textElement = messageElement.querySelector(
        '.mes_text:not(.verba-swipe-hold-content)',
    );
    if (!textElement) return false;

    const displayText = String(
        message?.extra?.display_text
        ?? currentRecord(message)?.translation
        ?? messageSource(message)
        ?? '',
    );
    if (!displayText.trim()) return false;

    try {
        // Important: render only the message text. Do NOT call SillyTavern's
        // full updateMessageBlock again here, because the full update also
        // initializes the Reasoning UI and that is exactly where some ST/mobile
        // layouts throw on missing reasoning DOM nodes.
        const html = messageFormatting(
            displayText,
            String(message?.name || ''),
            false,
            Boolean(message?.is_user),
            id,
            {},
            false,
        );
        textElement.innerHTML = String(html || '');
        textElement.classList.remove('verba-render-fallback-failed');
        messageElement.classList.add('verba-render-fallback-used');
        setTimeout(() => messageElement.classList.remove('verba-render-fallback-used'), 900);
        setTimeout(refreshTranslationClasses, 0);
        return true;
    } catch (error) {
        console.error(`[베르바] 메시지 #${id} 직접 표시 fallback 실패`, error);
        textElement.classList.add('verba-render-fallback-failed');
        return false;
    }
}

function updateMessageBlock(messageId, message) {
    const id = Number(messageId);
    const mounted = Number.isInteger(id)
        ? document.querySelector(`.mes[mesid="${id}"]`)
        : null;

    // Off-screen old messages are allowed to stay unmounted. Their Verba cache
    // and display_text are already saved and they will render when ST loads them.
    if (!mounted) {
        setTimeout(refreshTranslationClasses, 40);
        return { status: 'not-mounted', rendered: false };
    }

    try {
        liveContext().updateMessageBlock?.(id, message);
        setTimeout(refreshTranslationClasses, 40);
        return { status: 'updated', rendered: true };
    } catch (error) {
        console.warn(
            `[베르바] SillyTavern 메시지 #${id} 전체 재렌더링 실패 — 베르바 직접 표시 fallback을 시도합니다.`,
            error,
        );

        const fallbackRendered = renderVerbaDisplayFallback(id, message, mounted);
        if (fallbackRendered) {
            console.warn(
                `[베르바] 메시지 #${id}는 ST 전체 렌더러 대신 베르바 직접 표시 fallback으로 적용했습니다.`,
            );
            return {
                status: 'fallback',
                rendered: true,
                error,
            };
        }

        const renderError = new Error(
            `번역은 생성·저장됐지만 메시지 #${id}를 화면에 표시하지 못했습니다: ${errorText(error)}`,
            { cause: error },
        );
        reportError(
            'output-render',
            renderError,
            `번역은 저장됐지만 화면 표시 실패: ${errorText(error)}`,
        );
        setTimeout(refreshTranslationClasses, 40);
        return {
            status: 'failed',
            rendered: false,
            error: renderError,
        };
    }
}
function renderedTranslationKey(messageId, record) {
    const signature = storedRecordSignature(record);
    return signature ? `${Number(messageId)}:${signature}` : '';
}

function cacheRenderedTranslation(messageId, message, record) {
    const key = renderedTranslationKey(messageId, record);
    if (!key) return;
    setTimeout(() => {
        const current = liveContext().chat?.[messageId];
        const currentRecordValue = current && currentRecord(current);
        if (
            current !== message
            || !sameTranslationRecord(currentRecordValue, record)
            || current.extra?.display_text !== record.translation
        ) return;
        const textElement = document.querySelector(`.mes[mesid="${Number(messageId)}"] .mes_text`);
        if (!textElement || textElement.closest('.mes')?.classList.contains('verba-swipe-hold-active')) return;
        const html = textElement.innerHTML;
        if (!html.trim()) return;
        renderedTranslationCache.set(key, html);
        lastRenderedTranslationByMessage.set(Number(messageId), {
            signature: storedRecordSignature(record),
            record: { ...record },
            html,
        });
    }, 80);
}

function captureSwipeHold(messageId, message) {
    const id = Number(messageId);
    const slot = currentSwipeSlot(message);
    const ownedRecord = message?.extra?.[STATE_KEY];
    const lastRendered = lastRenderedTranslationByMessage.get(id);
    const matchedRecord = message && currentRecord(message);
    const record = matchedRecord || (
        ownedRecord && String(ownedRecord.translation || '').trim()
            ? ownedRecord
            : slot.hasIndexedSwipe && !slot.exists
                ? lastRendered?.record
                : null
    );
    if (!record) return null;
    const signature = storedRecordSignature(record);
    const key = renderedTranslationKey(id, record);
    let html = renderedTranslationCache.get(key)
        || (lastRendered?.record?.sourceHash === record.sourceHash ? lastRendered.html : '');
    if (!html && message?.extra?.display_text === record.translation) {
        html = document.querySelector(`.mes[mesid="${id}"] .mes_text`)?.innerHTML || '';
    }
    if (!html) return null;
    return { signature, html };
}

function renderSwipeHold(messageId, job) {
    // Keep previous swipe translations cached in data, but never cover the
    // newly generated/current answer with the previous translation.
    const messageElement = document.querySelector(`.mes[mesid="${Number(messageId)}"]`);
    messageElement?.classList.remove('verba-swipe-hold-active');
    messageElement?.querySelectorAll('.verba-swipe-hold-content').forEach(element => element.remove());
}

function releaseSwipeHold(messageId) {
    const messageElement = document.querySelector(`.mes[mesid="${Number(messageId)}"]`);
    messageElement?.classList.remove('verba-swipe-hold-active');
    messageElement?.querySelectorAll('.verba-swipe-hold-content').forEach(element => element.remove());
}

function finishSwipeTranslationJob(messageId, job) {
    const id = Number(messageId);
    if (swipeTranslationJobs.get(id) !== job) return;
    if (job.timer) clearTimeout(job.timer);
    swipeTranslationJobs.delete(id);
    releaseSwipeHold(id);
}

function clearOwnedDisplay(message) {
    if (!message?.extra) return false;
    const record = message.extra[STATE_KEY];
    if (record && message.extra.display_text === record.translation) delete message.extra.display_text;
    delete message.extra[STATE_KEY];
    delete message.extra[SOURCE_VIEW_KEY];
    const swipeExtra = currentSwipeExtra(message);
    if (swipeExtra) {
        if (record && swipeExtra.display_text === record.translation) delete swipeExtra.display_text;
        delete swipeExtra[STATE_KEY];
        delete swipeExtra[SOURCE_VIEW_KEY];
    }
    return Boolean(record);
}

function applyTranslation(messageId, message, source, translation, chatReference, metadata = {}) {
    if (metadata.claimPairOwner !== false) activateTranslationExtension(EXTENSION_KEY);
    if (!isTranslationExtensionActive(EXTENSION_KEY)) {
        return { record: null, renderResult: { status: 'pair-inactive', rendered: false } };
    }
    if (!message.extra || typeof message.extra !== 'object') message.extra = {};
    traceDisplayForMessage(messageId, message, 'apply-before');
    const previousRecord = currentRecord(message);
    const sourceMap = metadata.sourceMap !== undefined
        ? normalizedSourceMap(metadata.sourceMap)
        : previousRecord?.translation === translation
            ? normalizedSourceMap(previousRecord.sourceMap)
            : [];
    const lockedSegments = metadata.lockedSegments !== undefined
        ? normalizedLockedSegments(metadata.lockedSegments)
        : previousRecord?.sourceHash === hashText(source)
            ? normalizedLockedSegments(previousRecord.lockedSegments)
            : [];
    const remainingProtectedTokens = findRemainingProtectedTokens(translation);
    const record = {
        swipeId: currentSwipeId(message),
        sourceHash: hashText(source),
        translation,
        sourceMap,
        lockedSegments,
        updatedAt: new Date().toISOString(),
    };
    message.extra[STATE_KEY] = record;
    message.extra.display_text = translation;
    rememberTranslationRecovery(messageId, source, record);
    delete message.extra[SOURCE_VIEW_KEY];
    syncOwnedTranslationToCurrentSwipe(message, record);
    if (
        multiSelectionState?.messageId === Number(messageId)
        && multiSelectionState.translation !== translation
    ) clearMultiSelection();
    traceDisplayForMessage(messageId, message, 'apply-stored');
    const renderResult = updateMessageBlock(messageId, message);
    traceDisplayForMessage(messageId, message, 'apply-rendered');
    cacheRenderedTranslation(messageId, message, record);
    scheduleChatSave(chatReference);
    if (remainingProtectedTokens.length) {
        const count = remainingProtectedTokens.reduce((sum, entry) => sum + entry.count, 0);
        console.warn('[베르바] 최종 보호토큰 검사: 번역문 유지', {
            messageId, remainingProtectedTokens,
        });
        notify(`보호토큰 ${count}개가 남아 있어요. 번역문은 그대로 표시했어요.`, 'warning');
    }
    return {
        record,
        renderResult,
        remainingProtectedTokens,
    };
}

function sourceViewRequested(message, record) {
    if (!message || !record) return false;
    const signature = storedRecordSignature(record);
    const swipeExtra = currentSwipeExtra(message, false);
    return message.extra?.[SOURCE_VIEW_KEY] === signature
        || swipeExtra?.[SOURCE_VIEW_KEY] === signature;
}

function showOriginalDisplay(messageId, message, record) {
    if (!message || !record) return;
    activateTranslationExtension(EXTENSION_KEY);
    if (!message.extra || typeof message.extra !== 'object') message.extra = {};
    const signature = storedRecordSignature(record);
    let changed = false;
    if (!sameTranslationRecord(message.extra[STATE_KEY], record)) {
        message.extra[STATE_KEY] = { ...record };
        changed = true;
    }
    if (message.extra.display_text === record.translation) {
        delete message.extra.display_text;
        changed = true;
    }
    if (message.extra[SOURCE_VIEW_KEY] !== signature) {
        message.extra[SOURCE_VIEW_KEY] = signature;
        changed = true;
    }
    const swipeExtra = currentSwipeExtra(message);
    if (swipeExtra) {
        if (!sameTranslationRecord(swipeExtra[STATE_KEY], record)) {
            swipeExtra[STATE_KEY] = { ...record };
            changed = true;
        }
        if (swipeExtra.display_text === record.translation) {
            delete swipeExtra.display_text;
            changed = true;
        }
        if (swipeExtra[SOURCE_VIEW_KEY] !== signature) {
            swipeExtra[SOURCE_VIEW_KEY] = signature;
            changed = true;
        }
    }
    if (changed) {
        updateMessageBlock(messageId, message);
        scheduleChatSave(liveContext().chat);
    }
}

function restoreCurrentDisplay(messageId, message, record, { forceRender = false } = {}) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (!message.extra || typeof message.extra !== 'object') message.extra = {};
    if (sourceViewRequested(message, record)) {
        showOriginalDisplay(messageId, message, record);
        return;
    }
    const recordChanged = !sameTranslationRecord(message.extra[STATE_KEY], record);
    if (recordChanged) message.extra[STATE_KEY] = { ...record };
    const displayChanged = message.extra.display_text !== record.translation;
    if (displayChanged) message.extra.display_text = record.translation;
    const sourceViewChanged = Boolean(message.extra[SOURCE_VIEW_KEY]);
    if (sourceViewChanged) delete message.extra[SOURCE_VIEW_KEY];
    const cacheChanged = syncOwnedTranslationToCurrentSwipe(message, record);
    const mounted = forceRender && document.querySelector(`.mes[mesid="${Number(messageId)}"]`);
    const redraw = mounted && !mounted.querySelector('.edit_textarea');
    if (displayChanged || recordChanged || redraw) updateMessageBlock(messageId, message);
    cacheRenderedTranslation(messageId, message, record);
    if (displayChanged || recordChanged || sourceViewChanged || cacheChanged) scheduleChatSave(liveContext().chat);
}

function showTranslationDisplay(messageId, message, record) {
    if (!message || !record) return;
    activateTranslationExtension(EXTENSION_KEY);
    if (!message.extra || typeof message.extra !== 'object') message.extra = {};
    delete message.extra[SOURCE_VIEW_KEY];
    const swipeExtra = currentSwipeExtra(message, false);
    if (swipeExtra) delete swipeExtra[SOURCE_VIEW_KEY];
    restoreCurrentDisplay(messageId, message, record);
}


const COMMON_DIALOGUE_ENDINGS = [
    '잖아요', '거든요', '는데요', '네요', '군요', '구나', '군', '잖아', '거든', '는데', '네',
    '라고요', '라고', '냐고', '냐', '니', '지', '죠', '지요', '나요', '가요', '까요',
    '어요', '아요', '해요', '예요', '이에요', '입니다', '습니다', '습니까',
    '어', '아', '야', '해', '래', '대', '데', '걸', '거야', '거냐', '건가', '겠어',
    '겠네', '겠지', '했어', '했지', '했네', '하자', '하지', '하네', '하냐', '하니',
];

function normalizedEndingPattern(value) {
    return String(value || '')
        .trim()
        .replace(/^[~～]+/u, '')
        .replace(/[.!?…。？！~～"'“”‘’)\]}]+$/gu, '')
        .trim();
}

function dialogueEndingCandidates() {
    const preferred = String(settings.dialogueEndingPreferred || '')
        .split(/\r?\n/u)
        .map(normalizedEndingPattern)
        .filter(Boolean);
    const avoided = String(settings.dialogueEndingAvoid || '')
        .split(/\r?\n/u)
        .map(normalizedEndingPattern)
        .filter(Boolean);

    return [...new Set([...preferred, ...avoided, ...COMMON_DIALOGUE_ENDINGS])]
        .filter(item => item.length >= 1)
        .sort((a, b) => b.length - a.length);
}

function endingFromDialogueSentence(sentence, candidates) {
    const cleaned = String(sentence || '')
        .replace(/^[\s"'“”‘’「」『』()[\]{}]+/gu, '')
        .replace(/[\s"'“”‘’「」『』()[\]{}.!?…。？！~～]+$/gu, '')
        .trim();
    if (!cleaned || !/[가-힣]/u.test(cleaned)) return '';

    for (const ending of candidates) {
        if (cleaned.endsWith(ending)) return ending;
    }
    return '';
}

function translatedDialogueEndings(translation) {
    const segmented = segmentSource(String(translation || ''), []);
    const candidates = dialogueEndingCandidates();
    const endings = [];

    for (const segment of segmented.segments || []) {
        if (segment.type !== 'dialogue_candidate') continue;
        const dialogue = String(segment.text || '')
            .replace(/^[\s"'“”‘’「」『』]+/u, '')
            .replace(/[\s"'“”‘’「」『』]+$/u, '');

        const sentences = dialogue
            .split(/(?<=[.!?…。？！])\s+|\n+/u)
            .map(item => item.trim())
            .filter(Boolean);

        for (const sentence of sentences) {
            const ending = endingFromDialogueSentence(sentence, candidates);
            if (ending) endings.push(ending);
        }
    }

    return endings;
}

function recentDialogueEndingRepeatHints(beforeMessageId) {
    if (settings.dialogueEndingRepetitionReduction === false) return [];

    const chat = liveContext().chat || [];
    const beforeId = Number(beforeMessageId);
    const collected = [];

    // Use only saved Verba translations from recent assistant outputs.
    // Hidden/ghosted assistant outputs count too; user inputs do not.
    for (let id = Math.min(chat.length - 1, beforeId - 1); id >= 0 && collected.length < 28; id -= 1) {
        const message = chat[id];
        if (!message || message.is_user || !isNameReplacementMessage(message)) continue;

        // Character-only preference history: count only outputs whose speaker
        // identity resolves to the current target character. NPC/USER outputs
        // must not influence the character's ending preference hints.
        const speaker = outputSpeakerIdentity(message);
        if (!speaker?.isTargetCharacter) continue;

        const record = currentRecord(message);
        if (!record?.translation) continue;

        const endings = translatedDialogueEndings(record.translation);
        for (let i = endings.length - 1; i >= 0 && collected.length < 28; i -= 1) {
            collected.push(endings[i]);
        }
    }

    if (collected.length < 4) return [];

    const recent = collected.slice(0, 20);
    const counts = new Map();
    for (const ending of recent) counts.set(ending, (counts.get(ending) || 0) + 1);

    // A repeated ending becomes a prompt hint only when it is genuinely
    // noticeable: 3+ uses in the recent window or a 2-sentence streak.
    const streaked = new Set();
    for (let i = 0; i < recent.length - 1; i += 1) {
        if (recent[i] && recent[i] === recent[i + 1]) streaked.add(recent[i]);
    }

    return [...counts.entries()]
        .filter(([ending, count]) => count >= 3 || (count >= 2 && streaked.has(ending)))
        .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
        .slice(0, 3)
        .map(([ending, count]) => ({ ending: `~${ending}`, count }));
}

async function translateMessage(messageId, options = {}) {
    if (options.automatic) {
        if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
        if (settings.autoOutput === false) return;
    } else {
        activateTranslationExtension(EXTENSION_KEY);
    }
    const id = Number(messageId);
    if (!Number.isInteger(id)) return;
    const context = liveContext();
    const chatReference = context.chat;
    const message = chatReference?.[id];
    if (!message || message.is_user || !isNameReplacementMessage(message)) return;
    let source = messageSource(message);
    if (!source.trim()) {
        executionTrace.trace('translation-skipped', id, { reason: 'empty-source' });
        return;
    }
    traceSourceForMessage(id, 'translation-entered');

    if (options.automatic && isPredominantlyKorean(source)) {
        console.log(`[베르바] 한국어 중심 출력 자동 제외 #${id}`);
        return;
    }
    if (!hasForeignText(source)) {
        if (!options.automatic) notify('번역할 외국어 원문이 없어요.', 'warning');
        return;
    }
    if (settings.translationEngine !== 'google-free' && !settings.profileId) {
        if (!options.automatic) notify('먼저 번역기 전용 연결 프로필을 선택해 주세요.', 'warning');
        return;
    }

    const record = currentRecord(message);
    if (!options.force && record) {
        failedOutputSignatures.delete(id);
        restoreCurrentDisplay(id, message, record);
        return;
    }
    if (pendingOutputs.has(id)) {
        if (!options.force) return pendingOutputs.get(id).work;
        abortPendingOutput(id, outputAbortReason(
            'VERBA_OUTPUT_REPLACED',
            '새 전체 재번역 요청으로 이전 작업을 교체했습니다.',
            true,
        ));
    }

    if (options.automatic) automaticOutputLifecycle.started(id);
    const outputJobStartedAt = performance.now();
    const outputJobSlot = activeProfileSlot();
    const timing = outputTiming.begin({
        retranslation: options.force === true, slot: outputJobSlot, splitCount: outputSplitCount(settings),
        mode: deepseekKoreanEnabled(settings) ? '딥식 플래시 전용' : minimalOutputEnabled(settings) ? '최소 프롬프트'
            : settings.developerMode && settings.developerExtremeCompressedPromptEnabled ? '미친압축'
            : settings.developerMode && settings.developerCompressedPromptEnabled ? '압축' : '일반',
    });
    let outputJobSuccess = null;
    let outputJobSuperseded = false;
    const controller = new AbortController();
    const snapshot = {
        chatReference,
        message,
        source,
        sourceHash: hashText(source),
        swipeId: currentSwipeId(message),
        previousRecord: record ? {
            ...record,
            sourceMap: normalizedSourceMap(record.sourceMap),
            lockedSegments: normalizedLockedSegments(record.lockedSegments),
        } : null,
    };
    let toast = showProgress(options.force ? '아웃풋 전체를 다시 번역 중입니다…' : '아웃풋을 번역 중입니다…');
    const work = (async () => {
        try {
            executionTrace.trace('translation-requested', id);
            let translated = await translateOutputText(source, {
                // Other receive handlers can remove metadata while the server
                // status/result request is in flight. Refresh the source and its
                // application snapshot together, only for verified cleanup in
                // this same chat/swipe. Real edits keep the stale-result guard.
                diagnosticMessageId: id,
                diagnosticSwipeId: snapshot.swipeId,
                relayTranslation: message.extra?.silly_relay_translation,
                refreshSource: () => {
                    const current = liveContext();
                    const latest = current.chat?.[id];
                    const swipe = currentSwipeId(latest);
                    const sameSwipe = swipe === snapshot.swipeId
                        || (snapshot.swipeId === null && swipe === 0);
                    if (current.chat === snapshot.chatReference && latest && sameSwipe) {
                        const latestSource = messageSource(latest);
                        if (compatibleCompletedSource(source, latestSource)) {
                            source = latestSource;
                            snapshot.source = latestSource;
                            snapshot.sourceHash = hashText(latestSource);
                        }
                    }
                    return source;
                },
                automatic: options.automatic === true && options.force !== true,
                previousUserSource: previousUserSource(chatReference, id, messageSource),
                signal: controller.signal,
                timing,
                oneTimeInstruction: options.oneTimeInstruction || '',
                tuning: {
                    ...(options.tuning && typeof options.tuning === 'object' ? options.tuning : {}),
                    dialogueEndingRepeatHints: recentDialogueEndingRepeatHints(id),
                },
                speakerIdentity: outputSpeakerIdentity(message),
                stage: options.force ? 'output-retranslation' : 'output-translation',
            });
            if (controller.signal.aborted) throw controller.signal.reason || abortError();
            outputTiming.applying(timing);
            const latestContext = liveContext();
            const latest = latestContext.chat?.[id];
            executionTrace.trace('translation-response-received', id);
            traceSourceForMessage(id, 'before-result-apply');
            const latestSource = messageSource(latest);
            const chatChanged = latestContext.chat !== snapshot.chatReference;
            const latestSwipeId = currentSwipeId(latest);
            // ST initializes the first swipe only after its receive/render events.
            // This is the same slot; actual 0 -> 1 (etc.) transitions still reject.
            const swipeChanged = latestSwipeId !== snapshot.swipeId
                && !(snapshot.swipeId === null && latestSwipeId === 0);
            const sourceChanged = hashText(latestSource) !== snapshot.sourceHash;

            let reconciled = false;
            if (!chatChanged && !swipeChanged && sourceChanged) {
                const compatible = reconcileCompletedResult(snapshot.source, latestSource, translated);
                if (compatible) {
                    translated = compatible;
                    source = latestSource;
                    reconciled = true;
                }
            }
            if (chatChanged || swipeChanged || sourceChanged) {
                sourceChangeTracer.compare(id, snapshot.source, latestSource, 'before-result-apply');
                verbaServer.noteSourceChange(id, snapshot.source, latestSource, { chatChanged, swipeChanged, reconciled });
            }

            // SillyTavern may replace a message object during its own save/render
            // finalization without changing the actual active swipe or source text.
            // Object identity alone must NOT invalidate a completed translation.
            if (chatChanged || swipeChanged || (sourceChanged && !reconciled)) {
                const canRetryLatest = !chatChanged
                    && latest
                    && !latest.is_user
                    && !latest.is_system
                    && latestSource.trim();
                const staleRetryCount = Math.max(0, Number(options.staleRetryCount) || 0);
                const willRetryLatest = canRetryLatest && staleRetryCount < 2;

                if (willRetryLatest) {
                    // Give SillyTavern a short settling window before translating
                    // the newest source. Repeated late finalization is allowed one
                    // additional retry, but cannot loop forever.
                    scheduleAutomaticTranslation(id, 320, {
                        staleRetryCount: staleRetryCount + 1,
                    });
                }

                throw outputAbortReason(
                    'VERBA_OUTPUT_STALE',
                    willRetryLatest
                        ? '번역 도중 원문 또는 스와이프의 실제 내용이 바뀌어 이전 결과를 조용히 폐기하고 최신 답변 번역을 다시 예약했습니다.'
                        : '번역 도중 원문 또는 스와이프의 실제 내용이 바뀌어 이전 결과를 조용히 폐기했습니다.',
                    true,
                );
            }
            let outputComparison = settings.debugMode === true
                ? appendOutputComparison(translated.outputComparison, 'received', undefined, translated.translation) : null;
            const lockedTranslation = translationWithLockedSegments(
                translated,
                snapshot.previousRecord?.lockedSegments,
            );
            const finalTranslation = normalizeBilingualMappedTranslation(
                lockedTranslation.translation,
                lockedTranslation.sourceMap,
                settings,
                source,
            );
            outputComparison = appendOutputComparison(outputComparison, 'locked-segments', translated.translation, lockedTranslation.translation);
            outputComparison = appendOutputComparison(outputComparison, 'display-normalization', lockedTranslation.translation, finalTranslation.translation);
            if (options.automatic && !isTranslationExtensionActive(EXTENSION_KEY)) {
                throw outputAbortReason(
                    'VERBA_PAIR_INACTIVE',
                    '다른 베르바 계열 확장이 화면 번역을 맡아 이 자동 번역 결과를 조용히 폐기했습니다.',
                    true,
                );
            }
            const applied = applyTranslation(
                id,
                latest,
                source,
                finalTranslation.translation,
                snapshot.chatReference,
                {
                    sourceMap: finalTranslation.sourceMap,
                    lockedSegments: [],
                    claimPairOwner: !options.automatic,
                },
            );
            outputComparisonStore.set(latest, hashText(source), currentSwipeId(latest), outputComparison);
            clearTransientTranslationSelections();

            if (applied?.renderResult?.status === 'failed') {
                // The translated text is preserved in Verba storage, but the
                // user must not see the progress toast simply disappear while
                // the visible message remains unchanged.
                outputJobSuccess = false;
                failedOutputSignatures.set(id, `${snapshot.swipeId ?? 'none'}:${snapshot.sourceHash}`);
                return;
            }

            failedOutputSignatures.delete(id);
            outputJobSuccess = true;
            executionTrace.trace('translation-applied', id);
            notify(options.force ? '전체 재번역을 적용했어요.' : '번역을 적용했어요.', 'success');
        } catch (error) {
            if (isAbort(error, controller.signal)) {
                const reason = controller.signal.aborted
                    ? (controller.signal.reason || error)
                    : error;
                const silentCode = String(reason?.verbaCode || '');
                const allowedSilentAbort = reason?.silent === true && [
                    'VERBA_OUTPUT_REPLACED',
                    'VERBA_SWIPE_CHANGED',
                    'VERBA_CHAT_CHANGED',
                    'VERBA_OUTPUT_STALE',
                    'VERBA_OUTPUT_USER_CANCELLED',
                    'VERBA_PAIR_INACTIVE',
                ].includes(silentCode);

                if (allowedSilentAbort) {
                    if (silentCode === 'VERBA_OUTPUT_USER_CANCELLED') {
                        console.info('[베르바] 사용자가 출력 번역 요청을 취소했습니다.');
                    } else {
                        console.info(`[베르바] 의도된 내부 번역 교체/전환으로 작업 종료: ${silentCode}`);
                    }
                    outputJobSuperseded = true;
                    outputJobSuccess = false;
                    failedOutputSignatures.delete(id);
                } else {
                    outputJobSuccess = false;
                    failedOutputSignatures.set(id, `${snapshot.swipeId ?? 'none'}:${snapshot.sourceHash}`);
                    const reasonMessage = String(reason?.message || error?.message || '알 수 없는 이유');
                    console.warn('[베르바] 출력 번역 중단', reason || error);
                    reportError('output-aborted', reason || error, `출력 번역 중단: ${reasonMessage}`);
                }
            } else {
                outputJobSuccess = false;
                failedOutputSignatures.set(id, `${snapshot.swipeId ?? 'none'}:${snapshot.sourceHash}`);
                console.error('[베르바] 출력 번역 실패', error);
                reportError(options.force ? 'output-retranslation' : 'output-translation', error, `출력 번역 실패: ${errorText(error)}`);
            }
        } finally {
            if (outputJobSuccess === null && !controller.signal.aborted && !outputJobSuperseded) {
                outputJobSuccess = false;
                failedOutputSignatures.set(id, `${snapshot.swipeId ?? 'none'}:${snapshot.sourceHash}`);
                console.error('[베르바] 출력 번역이 결과 없이 종료되었습니다.');
                reportError('output-no-result', new Error('출력 번역 작업이 결과 없이 종료되었습니다.'), '출력 번역 실패: 작업이 결과 없이 종료되었습니다. 다시 시도해 주세요.');
            }
            if (outputJobSuccess !== null && !outputJobSuperseded) {
                recordOutputTranslation(outputJobSlot, {
                    success: outputJobSuccess,
                    elapsedMs: performance.now() - outputJobStartedAt,
                });
            }
            clearProgress(toast);
            if (pendingOutputs.get(id)?.controller === controller) pendingOutputs.delete(id);
            refreshRetranslateButton();
            outputTiming.finish(timing, controller.signal.aborted || outputJobSuperseded ? '취소·전환' : outputJobSuccess ? '완료' : '실패');
            renderOutputTiming();
        }
        return outputJobSuccess === true;
    })();
    pendingOutputs.set(id, { controller, work });
    refreshRetranslateButton();
    return work;
}

function latestAssistantMessage() {
    const chat = liveContext().chat || [];
    for (let id = chat.length - 1; id >= 0; id -= 1) {
        const message = chat[id];
        if (message && isNameReplacementMessage(message) && messageSource(message).trim()) {
            return { id, message };
        }
    }
    return null;
}


function rememberRetranslationInstruction(value) {
    const instruction = String(value || '').trim();
    if (!instruction) return;
    settings.retranslationInstructionHistory = [
        instruction,
        ...settings.retranslationInstructionHistory.filter(item => item !== instruction),
    ].slice(0, 5);
    saveSettings();
}

function retranslationInstructionHistoryMarkup() {
    const history = Array.isArray(settings.retranslationInstructionHistory)
        ? settings.retranslationInstructionHistory.slice(0, 5)
        : [];
    if (!history.length) return '';

    return `
        <div class="verba-request-history">
            <div class="verba-request-history-header">
                <span>최근 요구사항</span>
                <button type="button" class="verba-request-history-clear">기록 지우기</button>
            </div>
            <div class="verba-request-history-list">
                ${history.map((item, index) => `
                    <button type="button" class="verba-request-history-chip" data-history-index="${index}" title="${escapeHtml(item)}">
                        ${escapeHtml(item)}
                    </button>`).join('')}
            </div>
        </div>`;
}

function requestOneTimeInstruction(scope, preview = '', titleOverride = '') {
    if (document.querySelector('#verba-request-overlay')) return Promise.resolve(null);
    const isSelection = scope === 'selection';
    const isMultiSelection = scope === 'multi';
    const isPartialSelection = isSelection || isMultiSelection;
    const showContextChoice = isPartialSelection;
    const showTuning = true;
    const defaultTuning = normalizedTranslationTuning(settings);
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.id = 'verba-request-overlay';
        overlay.className = 'verba-overlay';
        if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
        overlay.innerHTML = `
            <section class="verba-modal" role="dialog" aria-modal="true">
                <header class="verba-modal-header">
                    <strong>${escapeHtml(titleOverride || (isMultiSelection ? '여러 구간 묶음 재번역' : isSelection ? '선택 부분 재번역' : '최근 아웃풋 전체 재번역'))}</strong>
                    <button type="button" class="verba-close" aria-label="닫기">✕</button>
                </header>
                ${preview ? `<div class="verba-target-preview"><b>대상</b><span>${escapeHtml(preview)}</span></div>` : ''}
                <label for="verba-request-text">이번 번역에만 적용할 요구사항</label>
                <textarea id="verba-request-text" class="text_pole" rows="5" maxlength="1200" placeholder="예: 더 직설적으로 번역해 줘 / 존댓말로 바꿔 줘"></textarea>
                <small>비워두면 현재 전역 설정대로 다시 번역해요.</small>
                ${retranslationInstructionHistoryMarkup()}
                ${showTuning ? `
                    <fieldset class="verba-tuning-choice">
                        <legend>번역 미세 조정 <small>이번 요청에만 적용</small></legend>
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-request-relation-temperature-enabled" ${defaultTuning.relationTemperatureEnabled ? 'checked' : ''}>
                            <span>관계 온도·현지화 적용</span>
                        </label>
                        <div id="verba-request-fine-tuning-controls" class="verba-tuning-control-group ${defaultTuning.relationTemperatureEnabled ? '' : 'verba-control-disabled'}">
                            <span class="verba-tuning-label">관계 온도 <small>대사만</small></span>
                            ${tuningChoiceMarkup('verba-request-relation-temperature', RELATION_TEMPERATURE_OPTIONS, defaultTuning.relationTemperature)}
                            <span class="verba-tuning-label">서술 현지화</span>
                            ${tuningChoiceMarkup('verba-request-narration-localization-level', LOCALIZATION_LEVEL_OPTIONS, defaultTuning.narrationLocalizationLevel)}
                            <span class="verba-tuning-label">대사 현지화</span>
                            ${tuningChoiceMarkup('verba-request-dialogue-localization-level', LOCALIZATION_LEVEL_OPTIONS, defaultTuning.dialogueLocalizationLevel)}
                        </div>
                    </fieldset>
                    <small>원문 유지부터 네이티브 한국어까지 표현 강도만 조절하며 인명·지명·숫자·사실관계는 바꾸지 않아요.</small>
                ` : ''}
                ${showContextChoice ? `
                    <fieldset class="verba-context-choice">
                        <legend>AI가 참고할 현재 메시지 문맥</legend>
                        <label><input type="radio" name="verba-context-mode" value="selection"> 선택 범위만</label>
                        <label><input type="radio" name="verba-context-mode" value="paragraph" checked> 현재 문단</label>
                        <label><input type="radio" name="verba-context-mode" value="message"> 메시지 전체</label>
                    </fieldset>
                    <small>실제로 교체되는 범위는 선택한 부분뿐이에요.</small>
                ` : ''}
                <div class="verba-modal-actions">
                    <button type="button" class="menu_button verba-submit">${isSelection && settings.selectionCandidates ? '후보 만들기' : '재번역 시작'}</button>
                </div>
            </section>`;
        // SillyTavern themes and mobile drawers sometimes create their own stacking
        // contexts. Mount the dialog at the document root and force its geometry so
        // it stays centred in the viewport regardless of those parent styles.
        document.documentElement.append(overlay);
        const forcedOverlayStyles = {
            position: 'fixed',
            inset: '0',
            width: '100vw',
            height: '100dvh',
            margin: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: 'none',
            zIndex: '2147483646',
        };
        Object.entries(forcedOverlayStyles).forEach(([property, value]) => {
            overlay.style.setProperty(property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`), value, 'important');
        });
        const modal = overlay.querySelector('.verba-modal');
        ['position', 'inset', 'margin', 'transform'].forEach((property, index) => {
            modal.style.setProperty(property, ['relative', 'auto', 'auto', 'none'][index], 'important');
        });
        try {
            overlay.showPopover?.();
        } catch {
            // Older mobile browsers simply use the fixed-position fallback.
        }
        let settled = false;
        let finish = value => {
            if (settled) return;
            settled = true;
            try {
                overlay.hidePopover?.();
            } catch {
                // It may already have left the top layer.
            }
            overlay.remove();
            resolve(value);
        };
        const textarea = overlay.querySelector('#verba-request-text');
        const submit = () => {
            const instruction = String(textarea.value || '').trim();
            if (instruction) rememberRetranslationInstruction(instruction);
            if (!showContextChoice && !showTuning) {
                finish(instruction);
                return;
            }
            finish({
                instruction,
                contextMode: overlay.querySelector('input[name="verba-context-mode"]:checked')?.value || 'paragraph',
                tuning: showTuning ? normalizedTranslationTuning({
                    relationTemperatureEnabled: overlay.querySelector('#verba-request-relation-temperature-enabled')?.checked,
                    relationTemperature: overlay.querySelector('input[name="verba-request-relation-temperature"]:checked')?.value,
                    narrationLocalizationLevel: overlay.querySelector('input[name="verba-request-narration-localization-level"]:checked')?.value,
                    dialogueLocalizationLevel: overlay.querySelector('input[name="verba-request-dialogue-localization-level"]:checked')?.value,
                }) : null,
            });
        };
        overlay.querySelector('.verba-close').addEventListener('click', () => finish(null));
        overlay.querySelector('.verba-submit').addEventListener('click', submit);
        overlay.querySelectorAll('.verba-request-history-chip').forEach(button => {
            button.addEventListener('click', () => {
                const index = Number(button.dataset.historyIndex);
                const value = settings.retranslationInstructionHistory[index];
                if (!value) return;
                textarea.value = value;
                textarea.dispatchEvent(new Event('input', { bubbles: true }));
                textarea.focus();
                textarea.setSelectionRange?.(textarea.value.length, textarea.value.length);
            });
        });
        overlay.querySelector('.verba-request-history-clear')?.addEventListener('click', () => {
            settings.retranslationInstructionHistory = [];
            saveSettings();
            overlay.querySelector('.verba-request-history')?.remove();
            textarea.focus();
        });
        if (showTuning) {
            const relationToggle = overlay.querySelector('#verba-request-relation-temperature-enabled');
            const relationControls = overlay.querySelector('#verba-request-fine-tuning-controls');
            const relationInputs = [
                ...overlay.querySelectorAll('input[name="verba-request-relation-temperature"]'),
                ...overlay.querySelectorAll('input[name="verba-request-narration-localization-level"]'),
                ...overlay.querySelectorAll('input[name="verba-request-dialogue-localization-level"]'),
            ];
            const syncRelationControls = () => {
                const enabled = Boolean(relationToggle?.checked);
                relationControls?.classList.toggle('verba-control-disabled', !enabled);
                relationInputs.forEach(input => { input.disabled = !enabled; });
            };
            relationToggle?.addEventListener('change', syncRelationControls);
            syncRelationControls();
        }
        overlay.addEventListener('click', event => {
            if (event.target === overlay) finish(null);
        });
        overlay.addEventListener('keydown', event => {
            if (event.key === 'Escape') finish(null);
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') submit();
        });
        requestAnimationFrame(() => textarea.focus());
    });
}

function requestNameLockTarget(sourceName, currentName, { canUseAiHistory = false } = {}) {
    if (document.querySelector('#verba-request-overlay')) return Promise.resolve(null);
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.id = 'verba-request-overlay';
        overlay.className = 'verba-overlay';
        if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
        overlay.innerHTML = `
            <section class="verba-modal" role="dialog" aria-modal="true">
                <header class="verba-modal-header">
                    <strong>캐릭터 이름으로 고정</strong>
                    <button type="button" class="verba-close" aria-label="닫기">✕</button>
                </header>
                <div class="verba-name-match">
                    <span>원문에서 찾은 이름</span><b>${escapeHtml(sourceName)}</b>
                    <span>현재 번역 표기</span><b>${escapeHtml(currentName)}</b>
                </div>
                <label for="verba-name-lock-target">앞으로 사용할 표기</label>
                <input id="verba-name-lock-target" class="text_pole" maxlength="120" value="${escapeHtml(currentName)}">
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-name-lock-history" checked>
                    <span>현재 채팅 전체의 이름 표기 모두 변경</span>
                </label>
                <label class="verba-check-row" id="verba-name-lock-ai-history-row">
                    <input type="checkbox" id="verba-name-lock-ai-history" ${canUseAiHistory ? '' : 'disabled'}>
                    <span>AI로 다른 번역 표기·애매한 위치도 찾아 변경 <small>이름 고정 시 API 판별 1회</small></span>
                </label>
                <small>기본 로컬 변경은 현재 선택 표기와 저장된 정확한 표기만 바꿉니다. AI 옵션은 원문·번역문을 함께 비교하고, 발견한 표기를 확인받은 뒤 적용합니다.${canUseAiHistory ? '' : ' 현재는 AI 연결 프로필이 없어 사용할 수 없습니다.'}</small>
                <div class="verba-modal-actions">
                    <button type="button" class="menu_button verba-cancel">취소</button>
                    <button type="button" class="menu_button verba-submit">이름 고정</button>
                </div>
            </section>`;
        document.documentElement.append(overlay);
        try {
            overlay.showPopover?.();
        } catch {
            // Fixed-position fallback.
        }
        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            try {
                overlay.hidePopover?.();
            } catch {
                // It may already be closed.
            }
            overlay.remove();
            resolve(value);
        };
        const input = overlay.querySelector('#verba-name-lock-target');
        const history = overlay.querySelector('#verba-name-lock-history');
        const aiHistory = overlay.querySelector('#verba-name-lock-ai-history');
        const syncAiHistory = () => {
            aiHistory.disabled = !canUseAiHistory || !history.checked;
            if (aiHistory.disabled) aiHistory.checked = false;
        };
        history.addEventListener('change', syncAiHistory);
        syncAiHistory();
        const submit = () => {
            const value = String(input.value || '').trim();
            if (!value) {
                notify('고정할 이름 표기를 입력해 주세요.', 'warning');
                return;
            }
            finish({
                targetName: value,
                replaceHistory: Boolean(history.checked),
                useAiHistory: Boolean(aiHistory.checked),
            });
        };
        overlay.querySelector('.verba-close').addEventListener('click', () => finish(null));
        overlay.querySelector('.verba-cancel').addEventListener('click', () => finish(null));
        overlay.querySelector('.verba-submit').addEventListener('click', submit);
        overlay.addEventListener('click', event => {
            if (event.target === overlay) finish(null);
        });
        overlay.addEventListener('keydown', event => {
            if (event.key === 'Escape') finish(null);
            if (event.key === 'Enter') {
                event.preventDefault();
                submit();
            }
        });
        requestAnimationFrame(() => {
            input.focus();
            input.select();
        });
    });
}

function requestDetectedNameFormsConfirmation(sourceName, targetName, forms) {
    if (document.querySelector('#verba-request-overlay')) return Promise.resolve([]);
    const choices = [...new Set((forms || [])
        .map(value => String(value || '').trim())
        .filter(value => value && value !== targetName))];
    if (!choices.length) return Promise.resolve([]);
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.id = 'verba-request-overlay';
        overlay.className = 'verba-overlay';
        if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
        overlay.innerHTML = `
            <section class="verba-modal" role="dialog" aria-modal="true">
                <header class="verba-modal-header">
                    <strong>AI가 찾은 과거 이름 표기</strong>
                    <button type="button" class="verba-close" aria-label="닫기">✕</button>
                </header>
                <div class="verba-name-match">
                    <span>원문 이름</span><b>${escapeHtml(sourceName)}</b>
                    <span>고정할 표기</span><b>${escapeHtml(targetName)}</b>
                </div>
                <div class="verba-help">실제로 같은 인물을 가리키는 표기만 체크해 주세요. 체크한 정확한 표기만 현재 채팅에서 변경합니다.</div>
                <div class="verba-name-history-candidates">
                    ${choices.map((value, index) => `
                        <label class="verba-check-row">
                            <input type="checkbox" class="verba-name-history-candidate" data-index="${index}" checked>
                            <span>${escapeHtml(value)}</span>
                        </label>`).join('')}
                </div>
                <div class="verba-modal-actions">
                    <button type="button" class="menu_button verba-local-only">추가 표기 제외</button>
                    <button type="button" class="menu_button verba-submit">체크한 표기 변경</button>
                </div>
            </section>`;
        document.documentElement.append(overlay);
        try {
            overlay.showPopover?.();
        } catch {
            // Fixed-position fallback.
        }
        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            try {
                overlay.hidePopover?.();
            } catch {
                // It may already be closed.
            }
            overlay.remove();
            resolve(value);
        };
        const selected = () => [...overlay.querySelectorAll('.verba-name-history-candidate:checked')]
            .map(input => choices[Number(input.dataset.index)])
            .filter(Boolean);
        overlay.querySelector('.verba-close').addEventListener('click', () => finish([]));
        overlay.querySelector('.verba-local-only').addEventListener('click', () => finish([]));
        overlay.querySelector('.verba-submit').addEventListener('click', () => finish(selected()));
        overlay.addEventListener('click', event => {
            if (event.target === overlay) finish([]);
        });
        overlay.addEventListener('keydown', event => {
            if (event.key === 'Escape') finish([]);
            if (event.key === 'Enter') {
                event.preventDefault();
                finish(selected());
            }
        });
    });
}

function sourceContainsExactName(source, sourceName) {
    const text = String(source || '');
    const name = String(sourceName || '').trim();
    if (!text || !name) return false;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
        return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'iu').test(text);
    } catch {
        return text.toLocaleLowerCase().includes(name.toLocaleLowerCase());
    }
}

function countExactSourceName(source, sourceName) {
    const text = String(source || '');
    const name = String(sourceName || '').trim();
    if (!text || !name) return 0;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
        return [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'giu'))].length;
    } catch {
        const lowerText = text.toLocaleLowerCase();
        const lowerName = name.toLocaleLowerCase();
        let count = 0;
        let cursor = 0;
        while ((cursor = lowerText.indexOf(lowerName, cursor)) >= 0) {
            count += 1;
            cursor += Math.max(1, lowerName.length);
        }
        return count;
    }
}

function countReplaceableNameForms(value, names) {
    let working = String(value || '');
    let count = 0;
    for (const [index, name] of [...new Set((names || []).map(String).filter(Boolean))].entries()) {
        const marker = `\uE000VERBA_NAME_COUNT_${index}\uE001`;
        const replaced = replaceOutsideProtected(working, name, marker);
        count += replaced.split(marker).length - 1;
        working = replaced;
    }
    return count;
}

function safeLocalNameReplacement(source, translation, sourceName, oldNames) {
    const sourceCount = countExactSourceName(source, sourceName);
    const translatedCount = countReplaceableNameForms(translation, oldNames);
    return sourceCount > 0 && translatedCount > 0 && translatedCount <= sourceCount;
}

function isNameReplacementMessage(message) {
    if (!message || message.is_user) return false;
    if (!message.is_system) return true;
    const context = liveContext();
    const messageName = String(message.name || '').trim();
    const characterName = String(context.name2 || '').trim();
    const hasCharacterTranslation = Boolean(
        message.extra?.[STATE_KEY]
        || String(message.extra?.display_text || '').trim()
        || Array.isArray(message.swipes),
    );
    return hasCharacterTranslation || Boolean(messageName && characterName && messageName === characterName);
}

function validStoredTranslationRecord(extra, source) {
    const record = extra?.[STATE_KEY];
    if (
        !record
        || typeof record !== 'object'
        || record.sourceHash !== hashText(source)
        || !String(record.translation || '').trim()
    ) return null;
    return record;
}

function storedTranslationView(extra, source) {
    if (!extra || typeof extra !== 'object') return null;
    const record = validStoredTranslationRecord(extra, source);
    if (record) {
        return {
            record,
            translation: String(record.translation),
        };
    }

    const displayText = typeof extra.display_text === 'string' ? extra.display_text : '';
    if (!displayText.trim() || displayText === String(source || '')) return null;
    const peerRecord = extra?.[PEER_STATE_KEY];
    if (
        peerRecord
        && typeof peerRecord === 'object'
        && peerRecord.sourceHash === hashText(source)
        && peerRecord.translation === displayText
    ) return null;
    return {
        record: null,
        translation: displayText,
    };
}

function stripKoreanNameSuffixes(word) {
    const suffixes = [
        '으로부터', '에게서', '한테서', '에서부터', '이라고', '이라며', '이라는', '이라면',
        '으로', '에게', '한테', '께서', '부터', '까지', '처럼', '보다', '라고', '라며', '라는', '라면',
        '이랑', '하고', '에서', '께', '에', '와', '과', '랑', '은', '는', '이', '가', '을', '를', '의', '도', '만', '씨', '님',
    ].sort((left, right) => right.length - left.length);
    const forms = new Set([word]);
    let current = word;
    while (current.length > 1) {
        const suffix = suffixes.find(item => current.endsWith(item) && current.length - item.length >= 2);
        if (!suffix) break;
        current = current.slice(0, -suffix.length);
        forms.add(current);
    }
    return [...forms];
}

function stringDistance(left, right) {
    const a = [...String(left || '')];
    const b = [...String(right || '')];
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
        let previous = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j += 1) {
            const saved = row[j];
            row[j] = Math.min(
                row[j] + 1,
                row[j - 1] + 1,
                previous + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
            previous = saved;
        }
    }
    return row[b.length];
}

function collectHistoricalNameCandidates(sourceName, currentName) {
    const chat = liveContext().chat;
    if (!Array.isArray(chat)) return { candidates: [currentName], translations: [], contexts: [] };
    const translations = [];
    const contexts = [];
    const seenContexts = new Set();
    const seenRecords = new Set();
    const addTranslation = (translation, key) => {
        const text = String(translation || '');
        if (!text.trim() || seenRecords.has(key)) return;
        seenRecords.add(key);
        translations.push(text);
    };
    const addRecord = (extra, source) => {
        if (!sourceContainsExactName(source, sourceName)) return;
        const stored = storedTranslationView(extra, source);
        if (!stored) return;
        const translation = stored.translation;
        const key = `${hashText(source)}\u0000${translation}`;
        addTranslation(translation, key);
        const mapped = normalizedSourceMap(stored.record?.sourceMap)
            .flatMap(row => {
                if (!sourceContainsExactName(row.source, sourceName)) return [];
                const korean = translation.slice(row.start, row.end).trim();
                return korean ? [{ source: row.source, korean }] : [];
            });
        const evidence = mapped.length ? mapped : [{ source, korean: translation }];
        for (const row of evidence) {
            const bounded = {
                source: String(row.source || '').slice(0, 1400),
                korean: String(row.korean || '').slice(0, 1800),
            };
            const contextKey = `${bounded.source}\u0000${bounded.korean}`;
            if (!bounded.source || !bounded.korean || seenContexts.has(contextKey)) continue;
            seenContexts.add(contextKey);
            contexts.push(bounded);
        }
    };

    for (const message of chat) {
        if (!isNameReplacementMessage(message)) continue;
        if (Array.isArray(message.swipes)) {
            message.swipes.forEach((rawSource, swipeId) => {
                const source = typeof rawSource === 'string'
                    ? rawSource
                    : String(rawSource?.mes ?? rawSource?.text ?? rawSource?.content ?? rawSource?.message ?? '');
                addRecord(message.swipe_info?.[swipeId]?.extra, source);
                if (isPredominantlyKorean(source)) addTranslation(source, `raw:${hashText(source)}`);
            });
        }
        const activeSource = messageSource(message);
        addRecord(message.extra, activeSource);
        if (isPredominantlyKorean(activeSource)) addTranslation(activeSource, `raw:${hashText(activeSource)}`);
    }

    const frequency = new Map();
    const addCandidate = value => {
        const candidate = String(value || '').trim();
        if (!candidate || candidate.length > 120) return;
        frequency.set(candidate, (frequency.get(candidate) || 0) + 1);
    };
    addCandidate(currentName);
    for (const translation of translations) {
        for (const match of translation.matchAll(/[\p{Script=Hangul}]{2,30}/gu)) {
            for (const form of stripKoreanNameSuffixes(match[0])) addCandidate(form);
        }
        for (const match of translation.matchAll(/[A-Za-z][A-Za-z'’-]{1,40}/g)) addCandidate(match[0]);
    }

    const candidates = [...frequency.keys()].sort((left, right) => {
        if (left === currentName) return -1;
        if (right === currentName) return 1;
        const distance = stringDistance(left, currentName) - stringDistance(right, currentName);
        if (distance) return distance;
        const count = (frequency.get(right) || 0) - (frequency.get(left) || 0);
        return count || left.localeCompare(right, 'ko');
    }).slice(0, 800);
    let contextBudget = 30000;
    const boundedContexts = contexts.flatMap(row => {
        const size = row.source.length + row.korean.length;
        if (size > contextBudget) return [];
        contextBudget -= size;
        return [row];
    });
    return { candidates, translations, contexts: boundedContexts };
}

async function detectHistoricalNameForms(sourceName, currentName, knownNames = [], options = {}) {
    const collected = collectHistoricalNameCandidates(sourceName, currentName);
    const forms = new Set(
        [currentName, ...knownNames].map(value => String(value || '').trim()).filter(Boolean),
    );
    if (!collected.translations.length || !collected.candidates.length || !collected.contexts.length) return [...forms];
    const prompt = buildNameHistoryFormsPrompt({
        sourceName,
        currentName,
        candidates: collected.candidates,
        contexts: collected.contexts,
        settings,
    });
    const expected = [{ id: 'seg_0000', type: 'name_history', text: currentName }];
    const result = await requestSegments(prompt, expected, options);
    const detected = String(result.get('seg_0000') || '')
        .split(/\|\|\||[,，;；\n]/)
        .map(value => value.trim())
        .filter(value => value && value !== 'NO_MATCH');
    const allowed = new Set(collected.candidates);
    for (const value of detected) {
        if (allowed.has(value) && collected.translations.some(text => text.includes(value))) forms.add(value);
    }
    return [...forms];
}

function replaceStoredNameInExtra(extra, source, sourceName, oldNames, targetName, swipeId = null) {
    if (!extra || typeof extra !== 'object') return false;
    if (!sourceContainsExactName(source, sourceName)) return false;
    const stored = storedTranslationView(extra, source);
    if (!stored) return false;
    const previousTranslation = stored.translation;
    const replacements = oldNames
        .filter(oldName => oldName && oldName !== targetName)
        .map(oldName => ({ search: oldName, value: targetName }));
    if (!replacements.length) return false;

    let nextTranslation = previousTranslation;
    let nextSourceMap = normalizedSourceMap(stored.record?.sourceMap);
    const rowEdits = nextSourceMap.flatMap(row => {
        if (!sourceContainsExactName(row.source, sourceName)) return [];
        const previous = previousTranslation.slice(row.start, row.end);
        if (!safeLocalNameReplacement(row.source, previous, sourceName, oldNames)) return [];
        let replacement = previous;
        for (const item of replacements) {
            replacement = replaceOutsideProtected(replacement, item.search, item.value);
        }
        return replacement === previous ? [] : [{ ...row, replacement }];
    });
    if (rowEdits.length) {
        for (const edit of [...rowEdits].sort((left, right) => right.start - left.start)) {
            nextTranslation = nextTranslation.slice(0, edit.start)
                + edit.replacement
                + nextTranslation.slice(edit.end);
            nextSourceMap = sourceMapAfterSelection(
                nextSourceMap,
                edit.start,
                edit.end,
                edit.replacement,
            );
        }
    } else if (!nextSourceMap.length) {
        // Older translations can have no source map, or a map produced by an
        // earlier segmenter. Change it locally only when the number of exact
        // translated forms cannot exceed occurrences of this exact source
        // spelling. Ambiguous rows are left for the optional AI review.
        if (!safeLocalNameReplacement(source, previousTranslation, sourceName, oldNames)) return false;
        for (const replacement of replacements) {
            nextTranslation = replaceOutsideProtected(
                nextTranslation,
                replacement.search,
                replacement.value,
            );
        }
        if (nextTranslation === previousTranslation) return false;
        nextSourceMap = sourceMapAfterGlobalReplacements(
            nextSourceMap,
            previousTranslation,
            nextTranslation,
            replacements,
        );
    } else return false;
    const nextLockedSegments = normalizedLockedSegments(stored.record?.lockedSegments).map(lock => {
        if (!sourceContainsExactName(lock.source, sourceName)) return lock;
        if (!safeLocalNameReplacement(lock.source, lock.translation, sourceName, oldNames)) return lock;
        let translation = lock.translation;
        for (const replacement of replacements) {
            translation = replaceOutsideProtected(translation, replacement.search, replacement.value);
        }
        return { ...lock, translation };
    });
    extra[STATE_KEY] = {
        ...(stored.record || {}),
        swipeId: stored.record?.swipeId ?? swipeId,
        sourceHash: hashText(source),
        translation: nextTranslation,
        sourceMap: nextSourceMap,
        lockedSegments: nextLockedSegments,
        updatedAt: new Date().toISOString(),
    };
    if (!stored.record || extra.display_text === previousTranslation) extra.display_text = nextTranslation;
    return true;
}

function replaceNameInCurrentSnapshot(snapshot, sourceName, oldNames, targetName) {
    const previousTranslation = String(snapshot?.translation || '');
    const replacements = [...new Set((oldNames || []).map(String).filter(Boolean))]
        .filter(oldName => oldName !== targetName)
        .map(search => ({ search, value: targetName }));
    let sourceMap = normalizedSourceMap(snapshot?.sourceMap);
    const edits = [];

    if (replacements.length && sourceMap.length) {
        for (const row of sourceMap) {
            if (!sourceContainsExactName(row.source, sourceName)) continue;
            const previous = previousTranslation.slice(row.start, row.end);
            if (!safeLocalNameReplacement(row.source, previous, sourceName, oldNames)) continue;
            let replacement = previous;
            for (const item of replacements) {
                replacement = replaceOutsideProtected(replacement, item.search, item.value);
            }
            if (replacement !== previous) edits.push({ start: row.start, end: row.end, replacement });
        }
    } else if (
        replacements.length
        && safeLocalNameReplacement(snapshot?.source, previousTranslation, sourceName, oldNames)
    ) {
        let replacement = previousTranslation;
        for (const item of replacements) {
            replacement = replaceOutsideProtected(replacement, item.search, item.value);
        }
        if (replacement !== previousTranslation) {
            edits.push({ start: 0, end: previousTranslation.length, replacement });
        }
    }

    const selectedCovered = edits.some(edit => (
        snapshot.start >= edit.start && snapshot.end <= edit.end
    ));
    if (!selectedCovered && String(snapshot.selected || '') !== targetName) {
        edits.push({ start: snapshot.start, end: snapshot.end, replacement: targetName });
    }

    let translation = previousTranslation;
    for (const edit of edits.sort((left, right) => right.start - left.start)) {
        translation = translation.slice(0, edit.start) + edit.replacement + translation.slice(edit.end);
        sourceMap = sourceMapAfterSelection(sourceMap, edit.start, edit.end, edit.replacement);
    }
    return { translation, sourceMap, changed: translation !== previousTranslation };
}

function replaceNameInKoreanRawSource(rawSource, oldNames, targetName) {
    const previous = typeof rawSource === 'string'
        ? rawSource
        : String(rawSource?.mes ?? rawSource?.text ?? rawSource?.content ?? rawSource?.message ?? '');
    if (!previous.trim() || !isPredominantlyKorean(previous)) return { changed: false, value: rawSource };
    let next = previous;
    for (const oldName of oldNames) {
        if (oldName && oldName !== targetName) next = replaceOutsideProtected(next, oldName, targetName);
    }
    if (next === previous) return { changed: false, value: rawSource };
    if (typeof rawSource === 'string') return { changed: true, value: next };
    const value = { ...rawSource };
    const key = ['mes', 'text', 'content', 'message'].find(name => Object.hasOwn(value, name));
    if (key) value[key] = next;
    else return { changed: false, value: rawSource };
    return { changed: true, value };
}

function replaceNameAcrossChatTranslations(sourceName, oldNames, targetName, options = {}) {
    const context = liveContext();
    const chat = context.chat;
    if (!Array.isArray(chat)) return { changedRecords: 0, changedMessages: 0 };
    const candidates = [...new Set(oldNames.map(value => String(value || '').trim()).filter(Boolean))];
    const changedMessageIds = new Set();
    let changedRecords = 0;

    chat.forEach((message, messageId) => {
        if (!isNameReplacementMessage(message)) return;
        let messageChanged = false;
        let currentSwipeWasCounted = false;
        let currentRawSwipeWasCounted = false;
        const originalActiveSource = messageSource(message);
        const activeStoredTranslation = storedTranslationView(message.extra, originalActiveSource)
            || storedTranslationView(currentSwipeExtra(message, false), originalActiveSource);
        if (Array.isArray(message.swipes)) {
            message.swipes.forEach((rawSource, swipeId) => {
                if (messageId === options.skipMessageId && swipeId === options.skipSwipeId) return;
                const source = typeof rawSource === 'string'
                    ? rawSource
                    : String(rawSource?.mes ?? rawSource?.text ?? rawSource?.content ?? rawSource?.message ?? '');
                const extra = message.swipe_info?.[swipeId]?.extra;
                if (!replaceStoredNameInExtra(extra, source, sourceName, candidates, targetName, swipeId)) return;
                changedRecords += 1;
                messageChanged = true;
                if (swipeId === currentSwipeId(message)) currentSwipeWasCounted = true;
            });
        }

        if (Array.isArray(message.swipes)) {
            message.swipes.forEach((rawSource, swipeId) => {
                if (messageId === options.skipMessageId && swipeId === options.skipSwipeId) return;
                const source = typeof rawSource === 'string'
                    ? rawSource
                    : String(rawSource?.mes ?? rawSource?.text ?? rawSource?.content ?? rawSource?.message ?? '');
                const swipeStoredTranslation = storedTranslationView(message.swipe_info?.[swipeId]?.extra, source)
                    || (swipeId === currentSwipeId(message)
                        ? storedTranslationView(message.extra, source)
                        : null);
                if (swipeStoredTranslation) return;
                const replaced = replaceNameInKoreanRawSource(rawSource, candidates, targetName);
                if (!replaced.changed) return;
                message.swipes[swipeId] = replaced.value;
                changedRecords += 1;
                messageChanged = true;
                if (swipeId === currentSwipeId(message)) {
                    message.mes = typeof replaced.value === 'string'
                        ? replaced.value
                        : String(
                            replaced.value?.mes
                            ?? replaced.value?.text
                            ?? replaced.value?.content
                            ?? replaced.value?.message
                            ?? '',
                        );
                    currentRawSwipeWasCounted = true;
                }
            });
        }

        const skipActive = messageId === options.skipMessageId
            && currentSwipeId(message) === options.skipSwipeId;
        if (!activeStoredTranslation && !skipActive) {
            const activeRawChanged = replaceNameInKoreanRawSource(message.mes, candidates, targetName);
            if (activeRawChanged.changed) {
                message.mes = activeRawChanged.value;
                if (!currentRawSwipeWasCounted) changedRecords += 1;
                messageChanged = true;
            }
        }

        const activeSource = messageSource(message);
        const activeChanged = skipActive ? false : replaceStoredNameInExtra(
            message.extra,
            activeSource,
            sourceName,
            candidates,
            targetName,
            currentSwipeId(message),
        );
        if (activeChanged) {
            if (!currentSwipeWasCounted) changedRecords += 1;
            messageChanged = true;
        }

        if (!messageChanged) return;
        changedMessageIds.add(messageId);
        lastRenderedTranslationByMessage.delete(messageId);
        if (document.querySelector(`.mes[mesid="${messageId}"]`)) updateMessageBlock(messageId, message);
    });

    if (changedMessageIds.size) {
        renderedTranslationCache.clear();
        scheduleChatSave(chat);
    }
    return { changedRecords, changedMessages: changedMessageIds.size };
}

function requestSelectionCandidateChoice(candidates, currentText) {
    if (document.querySelector('#verba-request-overlay')) return Promise.resolve(null);
    const choices = Array.isArray(candidates) ? candidates.filter(Boolean).slice(0, 3) : [];
    if (!choices.length) return Promise.resolve(null);
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.id = 'verba-request-overlay';
        overlay.className = 'verba-overlay';
        if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
        overlay.innerHTML = `
            <section class="verba-modal verba-candidate-modal" role="dialog" aria-modal="true">
                <header class="verba-modal-header">
                    <strong>선택 재번역 후보</strong>
                    <button type="button" class="verba-close" aria-label="닫기">✕</button>
                </header>
                <div class="verba-target-preview"><b>현재 번역</b><span>${escapeHtml(currentText)}</span></div>
                <small>사용할 후보를 누르면 선택한 부분만 교체됩니다.</small>
                <div class="verba-candidate-list"></div>
                <div class="verba-modal-actions">
                    <button type="button" class="menu_button verba-cancel">기존 번역 유지</button>
                </div>
            </section>`;
        const list = overlay.querySelector('.verba-candidate-list');
        choices.forEach((choice, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'menu_button verba-candidate-option';
            const number = document.createElement('b');
            number.textContent = `후보 ${index + 1}`;
            const text = document.createElement('span');
            text.textContent = choice;
            button.append(number, text);
            list.append(button);
        });
        document.documentElement.append(overlay);
        try {
            overlay.showPopover?.();
        } catch {
            // Fixed-position fallback.
        }
        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            try {
                overlay.hidePopover?.();
            } catch {
                // It may already be closed.
            }
            overlay.remove();
            resolve(value);
        };
        overlay.querySelectorAll('.verba-candidate-option').forEach((button, index) => {
            button.addEventListener('click', () => finish(choices[index]));
        });
        overlay.querySelector('.verba-close').addEventListener('click', () => finish(null));
        overlay.querySelector('.verba-cancel').addEventListener('click', () => finish(null));
        overlay.addEventListener('click', event => {
            if (event.target === overlay) finish(null);
        });
        overlay.addEventListener('keydown', event => {
            if (event.key === 'Escape') finish(null);
        });
        requestAnimationFrame(() => overlay.querySelector('.verba-candidate-option')?.focus());
    });
}

function resolveExactSourceName(source, candidate) {
    const raw = String(candidate || '').trim();
    if (!raw || raw.length > 120 || /[\r\n]/.test(raw)) return '';
    const text = String(source || '');
    const exact = text.indexOf(raw);
    if (exact >= 0) return text.slice(exact, exact + raw.length);
    const foldedIndex = text.toLocaleLowerCase().indexOf(raw.toLocaleLowerCase());
    return foldedIndex >= 0 ? text.slice(foldedIndex, foldedIndex + raw.length) : '';
}

const NAME_MATCH_SENTENCE_WORDS = new Set([
    'a', 'an', 'the', 'i', 'he', 'she', 'it', 'we', 'you', 'they',
    'his', 'her', 'its', 'our', 'your', 'their', 'this', 'that', 'these', 'those',
    'and', 'but', 'or', 'if', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'to', 'with',
    'after', 'before', 'inside', 'outside', 'then', 'when', 'while', 'where', 'somewhere',
    'something', 'nothing', 'no', 'not', 'yes', 'maybe',
]);

function orderedSourceNameCandidates(source) {
    const text = String(source || '');
    const candidates = [];
    const seenRanges = new Set();
    for (const lock of effectiveNameLocks()) {
        const pattern = new RegExp(escapeRegularExpression(lock.source), 'giu');
        for (const match of text.matchAll(pattern)) {
            const key = `${match.index}:${match[0].length}`;
            if (seenRanges.has(key)) continue;
            seenRanges.add(key);
            candidates.push({ value: match[0], start: match.index, end: match.index + match[0].length });
        }
    }
    for (const match of text.matchAll(/\b[A-Z][A-Za-z'’\-]{1,79}\b/g)) {
        if (NAME_MATCH_SENTENCE_WORDS.has(match[0].toLocaleLowerCase())) continue;
        const key = `${match.index}:${match[0].length}`;
        if (seenRanges.has(key)) continue;
        seenRanges.add(key);
        candidates.push({ value: match[0], start: match.index, end: match.index + match[0].length });
    }
    return candidates.sort((left, right) => left.start - right.start || right.end - left.end);
}

function selectionNameMatchContext(snapshot) {
    const rows = selectionSourceRows(snapshot);
    if (!rows.length) {
        return {
            source: snapshot.source,
            translation: snapshot.translation,
            selected: String(snapshot.selected || ''),
            start: snapshot.start,
            end: snapshot.end,
        };
    }
    const row = [...rows].sort((left, right) => {
        const leftOverlap = Math.max(0, Math.min(snapshot.end, left.end) - Math.max(snapshot.start, left.start));
        const rightOverlap = Math.max(0, Math.min(snapshot.end, right.end) - Math.max(snapshot.start, right.start));
        return rightOverlap - leftOverlap;
    })[0];
    return {
        source: row.source,
        translation: snapshot.translation.slice(row.start, row.end),
        selected: String(snapshot.selected || ''),
        start: Math.max(0, snapshot.start - row.start),
        end: Math.max(0, snapshot.end - row.start),
    };
}

function resolveSelectionSourceNameLocally(matchContext) {
    const candidates = orderedSourceNameCandidates(matchContext.source);
    const selected = String(matchContext.selected || '');
    if (!selected) return '';
    // Untranslated Latin names already present in the source need no AI match.
    // Match full name boundaries so Ann cannot resolve to Anna or Ann-Marie.
    const literal = selected.trim();
    if (/^[\p{Script=Latin}\p{M}]+(?:[ '\u2019\-][\p{Script=Latin}\p{M}]+)*$/u.test(literal)) {
        const exact = String(matchContext.source || '').match(new RegExp(
            `(?<![\\p{L}\\p{N}_\\-])${escapeRegularExpression(literal)}(?![\\p{L}\\p{N}_\\-])`, 'iu',
        ));
        return exact ? exact[0] : '';
    }
    const occurrences = [];
    let cursor = 0;
    while (cursor <= matchContext.translation.length - selected.length) {
        const index = matchContext.translation.indexOf(selected, cursor);
        if (index < 0) break;
        occurrences.push(index);
        cursor = index + Math.max(1, selected.length);
    }
    if (candidates.length === 1 && occurrences.length === 1) return candidates[0].value;
    if (candidates.length < 2 || occurrences.length !== candidates.length) return '';
    const ordinal = occurrences.findIndex(index => (
        matchContext.start < index + selected.length && matchContext.end > index
    ));
    return ordinal >= 0 ? candidates[ordinal].value : '';
}

function previousAssistantMessages(beforeId = Number.POSITIVE_INFINITY) {
    const chat = liveContext().chat || [];
    const rows = [];
    for (let id = Math.min(chat.length - 1, Number.isFinite(beforeId) ? beforeId - 1 : chat.length - 1); id >= 0; id -= 1) {
        const message = chat[id];
        if (!message || !isNameReplacementMessage(message)) continue;
        const source = messageSource(message);
        if (!source.trim()) continue;
        rows.push({ id, message, source });
    }
    return rows;
}

function positionVerbaChoiceMenu(menu, anchor) {
    const viewport = globalThis.visualViewport;
    const left = viewport?.offsetLeft || 0;
    const top = viewport?.offsetTop || 0;
    const width = viewport?.width || innerWidth;
    const height = viewport?.height || innerHeight;
    const rect = anchor?.getBoundingClientRect();
    const bounds = menu.getBoundingClientRect();
    const menuWidth = bounds.width || 180;
    const menuHeight = bounds.height || 42;
    const visibleAnchor = Boolean(rect?.width && rect?.height);
    const centerX = visibleAnchor ? rect.left + rect.width / 2 : left + width / 2;
    // Hidden icons / Quick Reply: both menus share the same viewport anchor.
    // Keep visible-icon menus immediately above the button as before.
    const desiredY = visibleAnchor ? rect.top - menuHeight - 7 : top + height * 0.7 + 70;
    const maxX = Math.max(left + 8, left + width - menuWidth - 8);
    const maxY = Math.max(top + 8, top + height - menuHeight - 8);
    menu.style.setProperty('left', `${Math.max(left + 8, Math.min(centerX - menuWidth / 2, maxX))}px`, 'important');
    menu.style.setProperty('top', `${Math.max(top + 8, Math.min(desiredY, maxY))}px`, 'important');
}

function requestRetranslateTargetChoice(target, button = document.querySelector('#verba-retranslate-latest'), messageScoped = false) {
    document.querySelector('#verba-retranslate-target-menu')?.remove();
    if (!target?.message) return Promise.resolve(null);

    const record = currentRecord(target.message);
    const swipeExtra = currentSwipeExtra(target.message, false);
    const showingTranslation = Boolean(
        record
        && !sourceViewRequested(target.message, record)
        && (
            target.message.extra?.display_text === record.translation
            || swipeExtra?.display_text === record.translation
        )
    );
    const viewLabel = showingTranslation ? '원문' : '번역본';

    return new Promise(resolve => {
        const menu = document.createElement('div');
        menu.id = 'verba-retranslate-target-menu';
        menu.className = 'verba-retranslate-target-menu';
        menu.setAttribute('role', 'menu');
        menu.innerHTML = `
            <button type="button" class="menu_button" data-target="recent">${messageScoped ? '재번역' : '최근'}</button>
            ${messageScoped ? '' : '<button type="button" class="menu_button" data-target="previous">이전</button>'}
            <button type="button" class="menu_button" data-target="toggle-view">${viewLabel}</button>`;
        (document.body || document.documentElement).append(menu);

        positionVerbaChoiceMenu(menu, button || document.querySelector('#send_but'));

        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            document.removeEventListener('pointerdown', onOutside, true);
            document.removeEventListener('keydown', onKey, true);
            menu.remove();
            resolve(value);
        };
        const onOutside = event => {
            if (!menu.contains(event.target) && event.target !== button) finish(null);
        };
        const onKey = event => {
            if (event.key === 'Escape') finish(null);
        };

        menu.querySelectorAll('[data-target]').forEach(option => {
            option.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                finish(option.dataset.target || null);
            });
        });
        requestAnimationFrame(() => {
            if (settled) return;
            document.addEventListener('pointerdown', onOutside, true);
            document.addEventListener('keydown', onKey, true);
            menu.querySelector('[data-target="recent"]')?.focus?.();
        });
    });
}

const PREVIOUS_OUTPUT_PAGE_SIZE = 20;

function visiblePreviousOutputPreview(target) {
    const id = Number(target?.id);
    const message = target?.message;
    if (!message || !Number.isInteger(id)) return '';

    const liveText = document.querySelector(
        `.mes[mesid="${id}"] .mes_text:not(.verba-swipe-hold-content)`,
    )?.innerText?.trim();
    if (liveText) return liveText.replace(/\s+/g, ' ');

    const displayText = message?.extra?.display_text ?? messageSource(message);
    try {
        // Hidden/ghosted character outputs may be marked is_system by
        // SillyTavern. For preview purposes they are still character outputs,
        // so render them as assistant text while preserving the same regex and
        // Markdown pipeline the chat uses.
        const html = messageFormatting(
            String(displayText || ''),
            String(message.name || ''),
            false,
            false,
            id,
            {},
            false,
        );
        const holder = document.createElement('div');
        holder.innerHTML = String(html || '');
        const rendered = String(holder.innerText || holder.textContent || '')
            .replace(/\s+/g, ' ')
            .trim();
        if (rendered) return rendered;
    } catch (error) {
        console.warn('[베르바] 이전 아웃풋 미리보기 렌더링 실패', error);
    }

    return String(displayText || '')
        .replace(/<(?:think|thinking|thought|analysis|reasoning|scratchpad|start|starter)\b[^>]*>[\s\S]*?<\/(?:think|thinking|thought|analysis|reasoning|scratchpad|start|starter)\s*>/giu, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function previousOutputOptionMarkup(target, index, previewText = '') {
    const preview = String(previewText || visiblePreviousOutputPreview(target)).slice(0, 180) || '(표시할 내용 없음)';
    return `<button type="button" class="menu_button verba-previous-output-option" data-target-index="${index}">
        <span class="verba-previous-output-meta"><b>#${target.id}</b></span>
        <span>${escapeHtml(preview)}</span>
    </button>`;
}


function centerPreviousOutputModal(overlay) {
    const modal = overlay?.querySelector?.('.verba-previous-output-modal');
    if (!modal) return;

    const viewport = globalThis.visualViewport;
    const viewportLeft = viewport?.offsetLeft || 0;
    const viewportTop = viewport?.offsetTop || 0;
    const viewportWidth = viewport?.width || innerWidth;
    const viewportHeight = viewport?.height || innerHeight;

    const horizontalCenter = viewportLeft + (viewportWidth / 2);
    const verticalCenter = viewportTop + (viewportHeight / 2);
    const safeHeight = Math.max(220, viewportHeight - 24);
    const maxHeight = Math.min(680, safeHeight);

    // Force the picker itself to the visual viewport center. This avoids
    // SillyTavern/mobile theme rules that override flex centering on popovers.
    modal.style.setProperty('position', 'fixed', 'important');
    modal.style.setProperty('left', `${horizontalCenter}px`, 'important');
    modal.style.setProperty('top', `${verticalCenter}px`, 'important');
    modal.style.setProperty('right', 'auto', 'important');
    modal.style.setProperty('bottom', 'auto', 'important');
    modal.style.setProperty('margin', '0', 'important');
    modal.style.setProperty('transform', 'translate(-50%, -50%)', 'important');
    modal.style.setProperty('width', `min(620px, ${Math.max(240, viewportWidth - 18)}px)`, 'important');
    modal.style.setProperty('max-height', `${maxHeight}px`, 'important');
    modal.style.setProperty('overflow', 'hidden', 'important');

    const list = modal.querySelector('.verba-previous-output-list');
    if (list) {
        // Reserve room for header + "더 보기" while making only the list scroll.
        const reserved = 112;
        list.style.setProperty('max-height', `${Math.max(120, maxHeight - reserved)}px`, 'important');
        list.style.setProperty('overflow-y', 'auto', 'important');
        list.style.setProperty('-webkit-overflow-scrolling', 'touch');
    }
}

function requestPreviousOutputTarget(beforeId) {
    if (document.querySelector('#verba-request-overlay')) return Promise.resolve(null);

    // Includes normal and SillyTavern-hidden/ghosted assistant outputs, while
    // still excluding user inputs and genuine system notices.
    const targets = previousAssistantMessages(beforeId);
    if (!targets.length) {
        notify('선택할 이전 아웃풋이 없어요.', 'info');
        return Promise.resolve(null);
    }

    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.id = 'verba-request-overlay';
        overlay.className = 'verba-overlay verba-previous-output-overlay';
        if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
        overlay.innerHTML = `
            <section class="verba-modal verba-previous-output-modal" role="dialog" aria-modal="true">
                <header class="verba-modal-header">
                    <strong>이전 아웃풋 선택</strong>
                    <button type="button" class="verba-close" aria-label="닫기">✕</button>
                </header>
                <input type="search" class="text_pole verba-previous-output-search"
                    placeholder="내용 또는 #번호 검색" autocomplete="off" enterkeyhint="search">
                <fieldset class="verba-previous-output-action">
                    <legend>번역 완료 후</legend>
                    <label>
                        <input type="radio" name="verba-previous-output-action" value="jump"
                            ${settings.previousOutputCompletionAction === 'jump' ? 'checked' : ''}>
                        <span>해당 메시지로 이동</span>
                    </label>
                    <label>
                        <input type="radio" name="verba-previous-output-action" value="stay"
                            ${settings.previousOutputCompletionAction === 'stay' ? 'checked' : ''}>
                        <span>현재 위치 유지</span>
                    </label>
                </fieldset>
                <div class="verba-previous-output-list"></div>
                <button type="button" class="menu_button verba-previous-output-more">더 보기</button>
            </section>`;

        const searchInput = overlay.querySelector('.verba-previous-output-search');
        const list = overlay.querySelector('.verba-previous-output-list');
        const moreButton = overlay.querySelector('.verba-previous-output-more');
        const previewCache = new Map();
        let filteredTargets = targets;
        let renderedCount = 0;
        let settled = false;
        let recenter = null;
        let searchTimer = null;

        const previewFor = target => {
            const key = Number(target.id);
            if (!previewCache.has(key)) previewCache.set(key, visiblePreviousOutputPreview(target));
            return previewCache.get(key) || '';
        };

        const cleanup = () => {
            clearTimeout(searchTimer);
            if (!recenter) return;
            globalThis.visualViewport?.removeEventListener?.('resize', recenter);
            globalThis.visualViewport?.removeEventListener?.('scroll', recenter);
            window.removeEventListener('resize', recenter);
        };

        const finish = value => {
            if (settled) return;
            settled = true;
            cleanup();
            try {
                overlay.hidePopover?.();
            } catch {
                // It may already be closed.
            }
            overlay.remove();
            resolve(value);
        };

        const renderEmpty = message => {
            list.innerHTML = `<div class="verba-previous-output-empty">${escapeHtml(message)}</div>`;
            moreButton.hidden = true;
        };

        const renderMore = () => {
            if (!filteredTargets.length) {
                renderEmpty('검색 결과가 없어요.');
                return;
            }

            const nextEnd = Math.min(
                filteredTargets.length,
                renderedCount + PREVIOUS_OUTPUT_PAGE_SIZE,
            );
            const fragment = document.createDocumentFragment();

            for (let index = renderedCount; index < nextEnd; index += 1) {
                const target = filteredTargets[index];
                const wrapper = document.createElement('div');
                wrapper.innerHTML = previousOutputOptionMarkup(target, index, previewFor(target));
                const button = wrapper.firstElementChild;
                if (!button) continue;
                button.addEventListener('click', () => {
                    const completionAction = overlay.querySelector(
                        'input[name="verba-previous-output-action"]:checked',
                    )?.value === 'stay'
                        ? 'stay'
                        : 'jump';

                    settings.previousOutputCompletionAction = completionAction;
                    saveSettings();

                    finish(target
                        ? { target, completionAction }
                        : null);
                });
                fragment.append(button);
            }

            if (renderedCount === 0) list.replaceChildren(fragment);
            else list.append(fragment);

            renderedCount = nextEnd;
            moreButton.hidden = renderedCount >= filteredTargets.length;
            if (!moreButton.hidden) {
                moreButton.textContent = `더 보기 · ${renderedCount}/${filteredTargets.length}`;
            }
        };

        const applySearch = () => {
            const query = String(searchInput.value || '').trim().toLocaleLowerCase();
            renderedCount = 0;

            if (!query) {
                filteredTargets = targets;
            } else {
                const numeric = query.replace(/^#/, '');
                filteredTargets = targets.filter(target => {
                    if (
                        numeric
                        && /^\d+$/.test(numeric)
                        && String(target.id).includes(numeric)
                    ) return true;
                    return previewFor(target).toLocaleLowerCase().includes(query);
                });
            }

            list.replaceChildren();
            renderMore();
            list.scrollTop = 0;
            requestAnimationFrame(() => centerPreviousOutputModal(overlay));
        };

        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(applySearch, 120);
        });

        overlay.querySelectorAll('input[name="verba-previous-output-action"]').forEach(input => {
            input.addEventListener('change', () => {
                settings.previousOutputCompletionAction = input.value === 'stay' ? 'stay' : 'jump';
                saveSettings();
            });
        });

        moreButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            renderMore();
            requestAnimationFrame(() => centerPreviousOutputModal(overlay));
        });

        overlay.querySelector('.verba-close').addEventListener('click', () => finish(null));
        overlay.addEventListener('click', event => {
            if (event.target === overlay) finish(null);
        });
        overlay.addEventListener('keydown', event => {
            if (event.key === 'Escape') finish(null);
        });

        renderMore();
        document.documentElement.append(overlay);

        try {
            overlay.showPopover?.();
        } catch {
            // Fixed-position fallback.
        }

        recenter = () => centerPreviousOutputModal(overlay);
        requestAnimationFrame(recenter);
        setTimeout(recenter, 60);
        globalThis.visualViewport?.addEventListener?.('resize', recenter);
        globalThis.visualViewport?.addEventListener?.('scroll', recenter);
        window.addEventListener('resize', recenter);
    });
}

async function translateUntranslatedOutput(target) {
    if (!target) return;
    if (pendingOutputs.has(target.id)) {
        notify('선택한 아웃풋을 아직 번역 중이에요.', 'info');
        return;
    }
    const source = messageSource(target.message);
    const failed = failedOutputSignatures.get(target.id) === messageVersionSignature(target.message);
    if (isPredominantlyKorean(source) && !failed) {
        notify('선택한 아웃풋이 이미 한국어라 번역할 필요가 없어요.', 'info');
        return;
    }
    return await translateMessage(target.id, { force: failed });
}

async function retranslateOutputTarget(target, title = '아웃풋 전체 재번역') {
    if (!target) return;
    if (pendingOutputs.has(target.id)) {
        notify('선택한 아웃풋을 아직 번역 중이에요.', 'info');
        return;
    }
    const source = messageSource(target.message);
    const failedSignature = failedOutputSignatures.get(target.id);
    const isFailedOutput = failedSignature === messageVersionSignature(target.message);
    const record = currentRecord(target.message);
    if (!record) {
        return await translateUntranslatedOutput(target);
    }

    const snapshot = {
        chat: liveContext().chat,
        message: target.message,
        sourceHash: hashText(source),
        swipeId: currentSwipeId(target.message),
    };
    const preview = source.replace(/\s+/g, ' ').trim().slice(0, 110);
    const request = await requestOneTimeInstruction('message', preview, title);
    if (request === null) return;
    const latest = liveContext().chat?.[target.id];
    if (
        liveContext().chat !== snapshot.chat
        || latest !== snapshot.message
        || currentSwipeId(latest) !== snapshot.swipeId
        || hashText(messageSource(latest)) !== snapshot.sourceHash
    ) {
        notify('요구사항을 적는 동안 선택한 아웃풋이 바뀌었어요. 다시 눌러 주세요.', 'warning');
        return;
    }
    const oneTimeInstruction = typeof request === 'object' ? request.instruction : String(request || '');
    const sourceHasDialogue = selectionTouchesDialogue(source, 0, source.length);
    warnTranslationPromptConflicts({
        oneTimeInstruction,
        includeDialogue: sourceHasDialogue,
        includeCharacterDialogue: sourceHasDialogue,
    });
    return await translateMessage(target.id, {
        force: true,
        oneTimeInstruction,
        tuning: typeof request === 'object' ? request.tuning : null,
    });
}


function captureChatViewportPosition() {
    const chatScroller = document.querySelector('#chat');
    const viewportHeight = globalThis.visualViewport?.height || innerHeight;
    const centerY = viewportHeight / 2;

    const candidates = [...document.querySelectorAll('#chat .mes[mesid], .mes[mesid]')]
        .map(element => {
            const id = Number(element.getAttribute('mesid'));
            const rect = element.getBoundingClientRect();
            return { id, rect };
        })
        .filter(item =>
            Number.isInteger(item.id)
            && item.rect.height > 0
            && item.rect.bottom >= 0
            && item.rect.top <= viewportHeight
        );

    candidates.sort((left, right) => {
        const leftCenter = left.rect.top + (left.rect.height / 2);
        const rightCenter = right.rect.top + (right.rect.height / 2);
        return Math.abs(leftCenter - centerY) - Math.abs(rightCenter - centerY);
    });

    // Keep both an anchor message and the raw chat scroll position. On some
    // mobile layouts no .mes rect is considered visible while the picker is
    // closing, so scrollTop gives us a reliable fallback and avoids returning
    // null (which previously prevented the return button from being created).
    return {
        messageId: candidates[0]?.id ?? null,
        scrollTop: chatScroller ? Number(chatScroller.scrollTop) || 0 : null,
        block: 'center',
    };
}

function positionPreviousOutputReturnButton(host) {
    if (host) noticeUI.reposition();
}

function dismissPreviousOutputReturnButton() {
    noticeUI.remove(document.querySelector('#verba-return-position'));
}

async function restorePreviousOutputReturnPosition(position) {
    if (!position) return false;

    const id = Number(position.messageId);
    let element = Number.isInteger(id)
        ? document.querySelector(`.mes[mesid="${id}"]`)
        : null;

    for (let attempt = 0; Number.isInteger(id) && !element && attempt < 8; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, 80));
        element = document.querySelector(`.mes[mesid="${id}"]`);
    }

    if (element) {
        element.scrollIntoView({
            behavior: 'smooth',
            block: position.block || 'center',
            inline: 'nearest',
        });
        return true;
    }

    const chatScroller = document.querySelector('#chat');
    if (chatScroller && Number.isFinite(Number(position.scrollTop))) {
        chatScroller.scrollTo({
            top: Math.max(0, Number(position.scrollTop)),
            behavior: 'smooth',
        });
        return true;
    }

    notify('원래 보던 위치를 다시 찾지 못했어요.', 'warning');
    return false;
}

function showPreviousOutputReturnButton(position) {
    dismissPreviousOutputReturnButton();
    if (!position) return;
    noticeUI.show('이전 번역으로 이동했어요.', {
        type: 'return', id: 'verba-return-position', timeout: 0,
        actions: [{
            label: '원래 위치로 돌아가기', className: 'verba-return-position-main',
            onClick: async handle => {
                const restored = await restorePreviousOutputReturnPosition(position);
                if (restored) handle.close();
            },
        }],
    });
}


async function jumpToOutputMessage(messageId) {
    const id = Number(messageId);
    if (!Number.isInteger(id)) return false;

    const findElement = () => document.querySelector(`.mes[mesid="${id}"]`);
    let element = findElement();

    for (let pass = 0; !element && pass < 80; pass += 1) {
        const firstDisplayed = Number(
            document.querySelector('#chat .mes[mesid], .mes[mesid]')?.getAttribute('mesid'),
        );

        const amount = Number.isFinite(firstDisplayed)
            ? Math.min(100, Math.max(20, Math.abs(firstDisplayed - id) + 1))
            : 100;

        try {
            await showMoreMessages(amount);
        } catch (error) {
            console.warn('[베르바] 이전 메시지 자동 불러오기 실패', error);
            break;
        }

        await new Promise(resolve => setTimeout(resolve, 60));
        element = findElement();

        // If history already reaches past the target and the exact element still
        // does not exist, it may be a SillyTavern-hidden message.
        if (!element && Number.isFinite(firstDisplayed) && firstDisplayed <= id) break;
    }

    for (let attempt = 0; !element && attempt < 10; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, 80));
        element = findElement();
    }

    if (!element) {
        notify('번역은 저장됐지만 해당 메시지가 현재 채팅 화면에 표시되지 않아 자동 이동하지 못했어요.', 'warning');
        return false;
    }

    // The translation may have completed while the old message was off-screen.
    // Force one rerender only after the message has actually been mounted.
    const message = liveContext().chat?.[id];
    if (message) updateMessageBlock(id, message);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    element = findElement() || element;
    const chatScroller = document.querySelector('#chat');
    let scrolled = false;

    if (chatScroller && chatScroller.scrollHeight > chatScroller.clientHeight) {
        try {
            const chatRect = chatScroller.getBoundingClientRect();
            const elementRect = element.getBoundingClientRect();
            const delta = (elementRect.top + elementRect.height / 2)
                - (chatRect.top + chatRect.height / 2);
            const targetTop = Math.max(0, chatScroller.scrollTop + delta);
            chatScroller.scrollTo({ top: targetTop, behavior: 'smooth' });
            scrolled = true;
        } catch (error) {
            console.warn('[베르바] 채팅 컨테이너 직접 이동 실패 — 기본 이동으로 전환합니다.', error);
        }
    }

    if (!scrolled) {
        element.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest',
        });
    }

    element.classList.add('verba-jump-highlight');
    setTimeout(() => element.classList.remove('verba-jump-highlight'), 1800);
    return true;
}

async function retranslateLatestOutput() {
    const activeControllers = activeTranslationControllers();
    if (activeControllers.some(controller => !controller.signal.aborted)) {
        const cancelled = abortActiveTranslations(outputAbortReason(
            'VERBA_OUTPUT_USER_CANCELLED',
            '사용자가 번역 요청을 취소했습니다.',
            true,
        ));
        if (cancelled) notify('진행 중인 번역 요청을 취소했어요.', 'info');
        return;
    }
    // A slash command can run while the disabled icon is still cleaning up.
    if (activeControllers.length) return;

    const target = latestAssistantMessage();
    if (!target) {
        notify('번역할 AI 아웃풋이 없어요.', 'warning');
        return;
    }

    return await runOutputTargetAction(target);
}

async function runOutputTargetAction(target, button, messageScoped = false) {
    // The fast path stays one tap: if the selected output has never been
    // translated (including a failed attempt), immediately translate/retry it.
    if (!currentRecord(target.message)) {
        await translateUntranslatedOutput(target);
        return;
    }

    const targetSignature = messageVersionSignature(target.message);
    const choice = await requestRetranslateTargetChoice(target, button, messageScoped);
    if (!choice) return;
    if (liveContext().chat?.[target.id] !== target.message
        || messageVersionSignature(target.message) !== targetSignature) {
        notify('메시지가 바뀌었어요. 다시 눌러 주세요.', 'info');
        return;
    }
    if (choice === 'toggle-view') {
        const record = currentRecord(target.message);
        if (!record) {
            notify('전환할 저장 번역본을 찾지 못했어요.', 'warning');
            return;
        }
        const swipeExtra = currentSwipeExtra(target.message, false);
        const showingTranslation = Boolean(
            !sourceViewRequested(target.message, record)
            && (
                target.message.extra?.display_text === record.translation
                || swipeExtra?.display_text === record.translation
            )
        );
        if (showingTranslation) showOriginalDisplay(target.id, target.message, record);
        else showTranslationDisplay(target.id, target.message, record);
        refreshRetranslateButton();
        return;
    }
    if (choice === 'recent') {
        await retranslateOutputTarget(target, messageScoped ? '이 메시지 전체 재번역' : '최근 아웃풋 전체 재번역');
        return;
    }
    if (choice !== 'previous') return;

    const previousChoice = await requestPreviousOutputTarget(target.id);
    if (!previousChoice?.target) return;

    const previous = previousChoice.target;
    const completionAction = previousChoice.completionAction === 'stay' ? 'stay' : 'jump';

    const returnPosition = completionAction === 'jump'
        ? captureChatViewportPosition()
        : null;

    const success = !currentRecord(previous.message)
        ? await translateUntranslatedOutput(previous)
        : await retranslateOutputTarget(previous, '이전 아웃풋 전체 재번역');

    // translateMessage/retranslateOutputTarget already reports the final error
    // through reportError after all automatic retries are exhausted.
    if (!success) return;

    if (completionAction === 'jump') {
        const jumped = await jumpToOutputMessage(previous.id);
        if (jumped) showPreviousOutputReturnButton(returnPosition);
    }
}

function setTextareaValue(textarea, value) {
    textarea.dataset.verbaInternalUpdate = 'true';
    textarea.value = value;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
    delete textarea.dataset.verbaInternalUpdate;
}

async function translateInputAndSend(textarea, sendButton, source) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (inputBusy) return;
    const inputChat = liveContext().chat;
    inputBusy = true;
    const controller = new AbortController();
    trackInputTranslation(controller);
    const toast = showInputProgress(controller);
    try {
        const translated = await translateInputText(source, { signal: controller.signal });
        if (controller.signal.aborted || liveContext().chat !== inputChat
            || !isTranslationExtensionActive(EXTENSION_KEY)) return;
        if (document.querySelector('#send_textarea') !== textarea || textarea.value !== source) {
            notify('번역 중 입력 내용이 바뀌어 전송하지 않았어요.', 'warning');
            return;
        }
        setTextareaValue(textarea, translated);
        if (settings.showInputOriginal) pendingInputOriginal.stage(inputChat, source, translated);
        else pendingInputOriginal.reset();
        bypassSendClick = true;
        sendButton.click();
    } catch (error) {
        if (!isAbort(error)) {
            console.error('[베르바] 인풋 번역 실패', error);
            reportError('input-translate-and-send', error, `인풋 번역 실패로 전송하지 않았어요: ${errorText(error)}`);
        }
    } finally {
        clearProgress(toast);
        untrackInputTranslation(controller);
        inputBusy = false;
    }
}

function blockGenerationAndRestore(textarea, source) {
    const marker = '/abort quiet=true verba-input-translation-failed';
    setTextareaValue(textarea, marker);
    const restore = () => {
        const current = document.querySelector('#send_textarea');
        if (!current || (current.value && current.value !== marker)) return;
        setTextareaValue(current, source);
    };
    setTimeout(restore, 250);
    setTimeout(restore, 1000);
}

async function translateInputBeforeGeneration(type, _options, dryRun) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (!settings.autoInput || dryRun || (type && type !== 'normal')) return;
    const textarea = document.querySelector('#send_textarea');
    const source = String(textarea?.value || '');
    if (!textarea || !source.trim() || source.trimStart().startsWith('/') || !hasKorean(source)) return;
    if (inputBusy) {
        blockGenerationAndRestore(textarea, source);
        return;
    }
    const inputChat = liveContext().chat;
    inputBusy = true;
    const controller = new AbortController();
    trackInputTranslation(controller);
    const toast = showInputProgress(controller);
    try {
        const translated = await translateInputText(source, { signal: controller.signal });
        if (controller.signal.aborted || liveContext().chat !== inputChat
            || !isTranslationExtensionActive(EXTENSION_KEY)) return;
        if (textarea.value !== source) {
            blockGenerationAndRestore(textarea, source);
            return;
        }
        setTextareaValue(textarea, translated);
        if (settings.showInputOriginal) pendingInputOriginal.stage(inputChat, source, translated);
        else pendingInputOriginal.reset();
    } catch (error) {
        if (!isAbort(error)) {
            console.error('[베르바] 생성 전 인풋 번역 실패', error);
            reportError('input-before-generation', error, `인풋 번역 실패로 생성을 중단했어요: ${errorText(error)}`);
        }
        blockGenerationAndRestore(textarea, source);
    } finally {
        clearProgress(toast);
        untrackInputTranslation(controller);
        inputBusy = false;
    }
}

function attachPendingInputOriginal(context, id) {
    if (!pendingInputOriginal.attach(context.chat, id)) return false;
    // Some senders mount the message before emitting MESSAGE_SENT.
    updateMessageBlock(id, context.chat[id]);
    scheduleChatSave(context.chat);
    return true;
}

async function translateSentInputMessage(payload) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    const id = normalizedMessageId(payload);
    const context = liveContext();
    if (attachPendingInputOriginal(context, id)) {
        return; // Already translated before sending; preserve the first source.
    }
    if (!settings.autoInput) return;
    const message = context.chat?.[id];
    if (!message?.is_user || pendingSentInputs.has(message)) return;
    const source = String(message.mes || '');
    if (!source.trim() || !hasKorean(source)) return;

    const controller = new AbortController();
    trackInputTranslation(controller);
    const toast = showInputProgress(controller);
    const work = (async () => {
        try {
            const translated = await translateInputText(source, { signal: controller.signal });
            if (controller.signal.aborted || !isTranslationExtensionActive(EXTENSION_KEY)) return;
            if (liveContext().chat !== context.chat || context.chat?.[id] !== message || message.mes !== source) return;
            message.mes = translated;
            if (settings.showInputOriginal) saveInputOriginal(message, source, translated);
            updateMessageBlock(id, message);
            scheduleChatSave(context.chat);
        } catch (error) {
            if (!isAbort(error)) {
                console.error('[베르바] 전송된 인풋 번역 실패', error);
                reportError('sent-input-translation', error, `인풋 번역 실패로 뒤따르는 생성을 중단했어요: ${errorText(error)}`);
            }
            try {
                await liveContext().executeSlashCommandsWithOptions?.('/abort quiet=true verba-input-translation-failed');
            } catch {
                // 중단 명령을 지원하지 않는 환경에서는 원문만 입력창에 복원한다.
            }
            const textarea = document.querySelector('#send_textarea');
            if (textarea && !textarea.value) setTextareaValue(textarea, source);
        }
    })();
    pendingSentInputs.set(message, work);
    try {
        await work;
    } finally {
        clearProgress(toast);
        untrackInputTranslation(controller);
        pendingSentInputs.delete(message);
    }
}

function setupAutoInput() {
    document.addEventListener('input', event => {
        if (!event.target?.matches?.('#send_textarea')) return;
        pendingInputOriginal.input(liveContext().chat, String(event.target.value ?? ''), {
            isTrusted: event.isTrusted,
            isInternal: event.target.dataset?.verbaInternalUpdate === 'true'
                || event.target.dataset?.verbaDeepInternalUpdate === 'true',
        });
    }, true);
    document.addEventListener('click', event => {
        const sendButton = event.target?.closest?.('#send_but');
        if (!sendButton) return;
        if (bypassSendClick) {
            bypassSendClick = false;
            return;
        }
        if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
        if (!settings.autoInput) return;
        const textarea = document.querySelector('#send_textarea');
        const source = String(textarea?.value || '');
        if (!textarea || !source.trim() || source.trimStart().startsWith('/') || !hasKorean(source)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        translateInputAndSend(textarea, sendButton, source);
    }, true);
}

function textOffsetWithin(root, container, offset) {
    const range = document.createRange();
    range.selectNodeContents(root);
    try {
        range.setEnd(container, offset);
        return range.toString().length;
    } catch {
        return -1;
    }
}

function occurrenceIndexes(value, needle) {
    const indexes = [];
    let cursor = 0;
    while (needle && cursor <= value.length - needle.length) {
        const found = value.indexOf(needle, cursor);
        if (found < 0) break;
        indexes.push(found);
        cursor = found + Math.max(1, needle.length);
    }
    return indexes;
}

function comparableTextWithMap(value) {
    const raw = String(value || '');
    let text = '';
    const starts = [];
    const ends = [];
    let index = 0;
    let pendingSpace = null;

    const flushSpace = () => {
        if (!pendingSpace || !text || text.endsWith(' ')) {
            pendingSpace = null;
            return;
        }
        text += ' ';
        starts.push(pendingSpace.start);
        ends.push(pendingSpace.end);
        pendingSpace = null;
    };

    while (index < raw.length) {
        const rest = raw.slice(index);
        const htmlTag = rest.match(/^<\/?[A-Za-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/);
        if (htmlTag) {
            if (/^<\/?(?:br|p|div|li|blockquote|h[1-6])\b/i.test(htmlTag[0])) {
                pendingSpace = pendingSpace || { start: index, end: index + htmlTag[0].length };
                pendingSpace.end = index + htmlTag[0].length;
            }
            index += htmlTag[0].length;
            continue;
        }

        const markdown = rest.match(/^(?:\*\*|__|~~|`{1,3})/);
        if (markdown) {
            index += markdown[0].length;
            continue;
        }

        const character = raw[index];
        if (/\s/u.test(character)) {
            pendingSpace = pendingSpace || { start: index, end: index + 1 };
            pendingSpace.end = index + 1;
            index += 1;
            continue;
        }

        flushSpace();
        text += character;
        starts.push(index);
        ends.push(index + 1);
        index += 1;
    }

    return { text: text.trim(), starts, ends };
}

function looseComparableTextWithMap(value) {
    const comparable = comparableTextWithMap(value);
    let text = '';
    const starts = [];
    const ends = [];
    for (let index = 0; index < comparable.text.length; index += 1) {
        const normalized = comparable.text[index].normalize('NFKC').toLocaleLowerCase();
        for (const character of normalized) {
            if (!/[\p{L}\p{N}]/u.test(character)) continue;
            text += character;
            starts.push(comparable.starts[index]);
            ends.push(comparable.ends[index]);
        }
    }
    return { text, starts, ends };
}

function mappedOccurrenceRange(storedComparable, selectedComparable, beforeComparable) {
    if (!selectedComparable.text) return null;
    const candidateIndexes = occurrenceIndexes(storedComparable.text, selectedComparable.text);
    if (!candidateIndexes.length) return null;
    const ordinal = occurrenceIndexes(beforeComparable.text, selectedComparable.text).length;
    const comparableStart = candidateIndexes[ordinal]
        ?? (candidateIndexes.length === 1 ? candidateIndexes[0] : candidateIndexes.at(-1));
    const comparableEnd = comparableStart + selectedComparable.text.length - 1;
    const start = storedComparable.starts[comparableStart];
    const end = storedComparable.ends[comparableEnd];
    if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) return null;
    return { start, end };
}

function resolveStoredSelection(storedValue, visibleSelected, visibleBefore) {
    const stored = String(storedValue || '');
    const exactIndexes = occurrenceIndexes(stored, visibleSelected);
    if (exactIndexes.length) {
        // Short Korean selections often repeat inside one message. Resolve the
        // exact occurrence by counting the same text before the visible range
        // instead of rejecting anything except a unique match.
        const ordinal = occurrenceIndexes(String(visibleBefore || ''), visibleSelected).length;
        const exactStart = exactIndexes[ordinal]
            ?? (exactIndexes.length === 1 ? exactIndexes[0] : exactIndexes.at(-1));
        if (Number.isInteger(exactStart)) {
            return {
                start: exactStart,
                end: exactStart + visibleSelected.length,
            };
        }
    }

    const storedComparable = comparableTextWithMap(stored);
    const selectedComparable = comparableTextWithMap(visibleSelected);
    const beforeComparable = comparableTextWithMap(visibleBefore);
    const comparableRange = mappedOccurrenceRange(storedComparable, selectedComparable, beforeComparable);
    if (comparableRange) return comparableRange;

    // Rendered bilingual dialogue can differ only in quotes, parentheses,
    // Markdown escapes, or other punctuation. Match its letters and numbers as
    // a final fallback while preserving offsets into the stored translation.
    const storedLoose = looseComparableTextWithMap(stored);
    const selectedLoose = looseComparableTextWithMap(visibleSelected);
    const beforeLoose = looseComparableTextWithMap(visibleBefore);
    // Even a single Hangul syllable can be a deliberate selection. The exact
    // and occurrence-aware mapping above already guards against random matches.
    if (!selectedLoose.text.length) return null;
    return mappedOccurrenceRange(storedLoose, selectedLoose, beforeLoose);
}

function visibleRangeForStoredOffsets(storedValue, start, end, visibleValue) {
    const stored = String(storedValue || '');
    const visible = String(visibleValue || '');
    const selected = stored.slice(start, end);
    if (!selected || !visible) return null;

    const exactCandidates = occurrenceIndexes(visible, selected);
    if (exactCandidates.length) {
        const ordinal = occurrenceIndexes(stored.slice(0, start), selected).length;
        const visibleStart = exactCandidates[ordinal]
            ?? (exactCandidates.length === 1 ? exactCandidates[0] : exactCandidates.at(-1));
        return { start: visibleStart, end: visibleStart + selected.length };
    }

    const mapComparableRange = mapper => {
        const visibleComparable = mapper(visible);
        const selectedComparable = mapper(selected);
        const beforeComparable = mapper(stored.slice(0, start));
        if (!selectedComparable.text) return null;
        const candidates = occurrenceIndexes(visibleComparable.text, selectedComparable.text);
        if (!candidates.length) return null;
        const ordinal = occurrenceIndexes(beforeComparable.text, selectedComparable.text).length;
        const comparableStart = candidates[ordinal]
            ?? (candidates.length === 1 ? candidates[0] : candidates.at(-1));
        const comparableEnd = comparableStart + selectedComparable.text.length - 1;
        const visibleStart = visibleComparable.starts[comparableStart];
        const visibleEnd = visibleComparable.ends[comparableEnd];
        if (!Number.isInteger(visibleStart) || !Number.isInteger(visibleEnd) || visibleEnd <= visibleStart) {
            return null;
        }
        return { start: visibleStart, end: visibleEnd };
    };

    return mapComparableRange(comparableTextWithMap)
        || mapComparableRange(looseComparableTextWithMap);
}

function textPositionAtOffset(root, requestedOffset) {
    const targetOffset = Math.max(0, Number(requestedOffset) || 0);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let consumed = 0;
    let lastNode = null;
    let node;
    while ((node = walker.nextNode())) {
        lastNode = node;
        const length = node.nodeValue?.length || 0;
        if (targetOffset <= consumed + length) {
            return { node, offset: Math.max(0, Math.min(length, targetOffset - consumed)) };
        }
        consumed += length;
    }
    return lastNode ? { node: lastNode, offset: lastNode.nodeValue?.length || 0 } : null;
}

function highlightRangeForStoredOffsets(messageId, translation, start, end) {
    const textElement = document.querySelector(
        `.mes[mesid="${Number(messageId)}"] .mes_text:not(.verba-swipe-hold-content)`,
    );
    if (!textElement) return null;
    const visibleRange = visibleRangeForStoredOffsets(
        translation,
        start,
        end,
        textElement.textContent || '',
    );
    if (!visibleRange) return null;
    const startPosition = textPositionAtOffset(textElement, visibleRange.start);
    const endPosition = textPositionAtOffset(textElement, visibleRange.end);
    if (!startPosition || !endPosition) return null;
    try {
        const range = document.createRange();
        range.setStart(startPosition.node, startPosition.offset);
        range.setEnd(endPosition.node, endPosition.offset);
        return range.collapsed ? null : range;
    } catch {
        return null;
    }
}

function refreshSelectionHighlights() {
    clearTimeout(selectionHighlightTimer);
    selectionHighlightTimer = null;
    const highlights = globalThis.CSS?.highlights;
    const HighlightConstructor = globalThis.Highlight;
    if (!highlights || typeof HighlightConstructor !== 'function') return;

    highlights.delete('verba-locked-segments');
    highlights.delete('verba-bundle-selections');
    const lockedRanges = [];
    document.querySelectorAll('.mes[mesid]').forEach(element => {
        const messageId = Number(element.getAttribute('mesid'));
        const message = liveContext().chat?.[messageId];
        const record = message && currentRecord(message);
        if (!record || message.extra?.display_text !== record.translation) return;
        for (const lock of normalizedLockedSegments(record.lockedSegments)) {
            const lockedRange = lockedRangeInTranslation(record.sourceMap, record.translation, lock);
            if (!lockedRange) continue;
            const range = highlightRangeForStoredOffsets(
                messageId,
                record.translation,
                lockedRange.start,
                lockedRange.end,
            );
            if (range) lockedRanges.push(range);
        }
    });
    if (lockedRanges.length) {
        highlights.set('verba-locked-segments', new HighlightConstructor(...lockedRanges));
    }

    if (bundleStillCurrent()) {
        const bundleRanges = multiSelectionState.ranges.flatMap(row => {
            const range = highlightRangeForStoredOffsets(
                multiSelectionState.messageId,
                multiSelectionState.translation,
                row.start,
                row.end,
            );
            return range ? [range] : [];
        });
        if (bundleRanges.length) {
            highlights.set('verba-bundle-selections', new HighlightConstructor(...bundleRanges));
        }
    }
}

function scheduleSelectionHighlights(delay = 0) {
    clearTimeout(selectionHighlightTimer);
    selectionHighlightTimer = setTimeout(refreshSelectionHighlights, delay);
}

function hideSelectionButton() {
    ['#verba-selection-more-menu', '#verba-selection-actions'].forEach(selector => {
        const element = document.querySelector(selector);
        try {
            element?.hidePopover?.();
        } catch {
            // It may already be closed.
        }
        element?.remove();
    });
}

function showSelectionSource(snapshot) {
    if (!snapshot) return;
    if (settings.debugMode === true) sourceViewDiagnostics.record(snapshot, currentSelectionRecord(snapshot.message));
    const rows = normalizedSourceMap(snapshot.sourceMap);
    const matches = rows.filter(row => snapshot.start < row.end && snapshot.end > row.start);
    if (!matches.length) {
        notify(rows.length ? '선택한 구간과 연결된 원문을 찾지 못했어요.' : '이 번역에 구간별 원문 연결 정보가 저장되어 있지 않아요.', 'warning');
        hideSelectionButton();
        return;
    }
    if (document.querySelector('#verba-request-overlay')) return;
    const source = matches.map(row => row.source).join('\n\n');
    const overlay = document.createElement('div');
    overlay.id = 'verba-request-overlay';
    overlay.className = 'verba-overlay';
    if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
    overlay.innerHTML = `
        <section class="verba-modal verba-source-lens-modal" role="dialog" aria-modal="true">
            <header class="verba-modal-header">
                <strong>선택 구간의 원문</strong>
                <button type="button" class="verba-close" aria-label="닫기">✕</button>
            </header>
            <div class="verba-target-preview"><b>선택한 번역</b><span>${escapeHtml(snapshot.selected)}</span></div>
            <pre class="verba-source-lens-text"></pre>
            <div class="verba-modal-actions">
                <button type="button" class="menu_button verba-copy-source">원문 복사</button>
            </div>
        </section>`;
    overlay.querySelector('.verba-source-lens-text').textContent = source;
    const close = () => {
        try {
            overlay.hidePopover?.();
        } catch {
            // It may already be closed.
        }
        overlay.remove();
    };
    overlay.querySelector('.verba-close').addEventListener('click', close);
    overlay.querySelector('.verba-copy-source').addEventListener('click', async () => {
        try {
            await copyText(source);
            notify('선택 구간의 원문을 복사했어요.', 'success');
        } catch (error) {
            reportError('source-copy', error, `원문 복사 실패: ${errorText(error)}`);
        }
    });
    overlay.addEventListener('click', event => {
        if (event.target === overlay) close();
    });
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') close();
    });
    document.documentElement.append(overlay);
    try {
        overlay.showPopover?.();
    } catch {
        // Fixed-position fallback.
    }
    hideSelectionButton();
}

function selectionPlacementRect(range) {
    try {
        const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
        if (rects.length) return rects.at(-1);
    } catch {
        // Fall through to the complete selection box.
    }
    return range.getBoundingClientRect();
}

function pointerPlacementRect(event) {
    const x = Number(event?.clientX);
    const y = Number(event?.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
        left: x,
        right: x,
        top: y,
        bottom: y,
        width: 0,
        height: 0,
    };
}

function selectionFocusPlacementRect(selection = globalThis.getSelection?.()) {
    if (!selection?.focusNode) return null;
    try {
        const range = document.createRange();
        range.setStart(selection.focusNode, selection.focusOffset);
        range.collapse(true);
        const rects = [...range.getClientRects()].filter(rect => rect.height > 0);
        let rect = rects[0] || range.getBoundingClientRect();
        if ((!rect || (!rect.height && !rect.width)) && selection.focusNode.nodeType === Node.TEXT_NODE) {
            const length = selection.focusNode.textContent?.length || 0;
            if (length) {
                const character = document.createRange();
                const offset = Math.min(Math.max(0, selection.focusOffset), length);
                const start = offset > 0 ? offset - 1 : 0;
                const end = offset > 0 ? offset : Math.min(1, length);
                character.setStart(selection.focusNode, start);
                character.setEnd(selection.focusNode, end);
                rect = [...character.getClientRects()].find(item => item.height > 0)
                    || character.getBoundingClientRect();
                if (rect && rect.height) {
                    const x = offset > 0 ? rect.right : rect.left;
                    return {
                        left: x,
                        right: x,
                        top: rect.top,
                        bottom: rect.bottom,
                        width: 0,
                        height: rect.height,
                    };
                }
            }
        }
        if (!rect || (!rect.height && !rect.width)) return null;
        return {
            left: rect.left,
            right: rect.left,
            top: rect.top,
            bottom: rect.bottom || rect.top,
            width: 0,
            height: rect.height || 0,
        };
    } catch {
        return null;
    }
}

function rectInsideBounds(rect, bounds, padding = 24) {
    return Boolean(
        rect
        && bounds
        && Number.isFinite(rect.left)
        && Number.isFinite(rect.top)
        && rect.left >= bounds.left - padding
        && rect.left <= bounds.right + padding
        && rect.top >= bounds.top - padding
        && rect.top <= bounds.bottom + padding
    );
}

function rangeEndPlacementRect(range) {
    if (!range) return null;
    try {
        let node = range.endContainer;
        let offset = range.endOffset;

        if (node.nodeType === Node.ELEMENT_NODE && offset > 0) {
            node = node.childNodes[offset - 1];
            while (node?.lastChild) node = node.lastChild;
            offset = node?.nodeType === Node.TEXT_NODE ? (node.textContent?.length || 0) : 0;
        }

        if (node?.nodeType === Node.TEXT_NODE && node.textContent?.length) {
            const length = node.textContent.length;
            const end = Math.min(Math.max(1, offset), length);
            const character = document.createRange();
            character.setStart(node, end - 1);
            character.setEnd(node, end);
            const rect = [...character.getClientRects()].find(item => item.width > 0 && item.height > 0)
                || character.getBoundingClientRect();
            if (rect?.height) {
                return {
                    left: rect.right,
                    right: rect.right,
                    top: rect.top,
                    bottom: rect.bottom,
                    width: 0,
                    height: rect.height,
                };
            }
        }

        const endRange = range.cloneRange();
        endRange.collapse(false);
        const rect = [...endRange.getClientRects()].find(item => item.height > 0)
            || endRange.getBoundingClientRect();
        if (rect?.height || rect?.width) {
            return {
                left: rect.left,
                right: rect.left,
                top: rect.top,
                bottom: rect.bottom || rect.top,
                width: 0,
                height: rect.height || 0,
            };
        }
    } catch {
        // Fall through to the normal selection rectangles.
    }
    return null;
}

function liveSelectionPlacementRect(range, messageText = null) {
    if (!range) return null;
    const bounds = messageText?.getBoundingClientRect?.();
    const endRect = rangeEndPlacementRect(range);
    if (!bounds || rectInsideBounds(endRect, bounds, 2)) return endRect;
    try {
        const rects = [...range.getClientRects()].filter(rect => (
            rect.width > 0
            && rect.height > 0
            && (!bounds || rectInsideBounds(rect, bounds, 2))
        ));
        if (rects.length) return rects.at(-1);
    } catch {
        // Try the selection focus and the complete range below.
    }
    const focusRect = selectionFocusPlacementRect();
    if (!bounds || rectInsideBounds(focusRect, bounds, 2)) return focusRect;
    try {
        const rect = range.getBoundingClientRect();
        if (!bounds || rectInsideBounds(rect, bounds, 2)) return rect;
    } catch {
        // No usable live range rectangle.
    }
    return null;
}

function desktopSelectionPlacement(event) {
    const pointerRect = pointerPlacementRect(event);
    const selection = globalThis.getSelection?.();
    const focusElement = selection?.focusNode?.nodeType === Node.ELEMENT_NODE
        ? selection.focusNode
        : selection?.focusNode?.parentElement;
    const messageText = event?.target?.closest?.('.mes[mesid] .mes_text')
        || focusElement?.closest?.('.mes[mesid] .mes_text');
    const bounds = messageText?.getBoundingClientRect?.();
    const pointerInsideMessage = rectInsideBounds(pointerRect, bounds);
    if (pointerInsideMessage) return pointerRect;
    const focusRect = selectionFocusPlacementRect(selection);
    if (rectInsideBounds(focusRect, bounds)) return focusRect;
    if (bounds) {
        return {
            left: bounds.left + (bounds.width / 2),
            right: bounds.left + (bounds.width / 2),
            top: bounds.bottom,
            bottom: bounds.bottom,
            width: 0,
            height: 0,
        };
    }
    return focusRect || pointerRect;
}

function captureSelectionState() {
    const selection = globalThis.getSelection?.();
    if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return null;
    try {
        const range = selection.getRangeAt(0);
        return {
            range: range.cloneRange(),
            text: selection.toString(),
            rect: selectionPlacementRect(range),
        };
    } catch {
        return null;
    }
}

function resolveSelection(preserved = null) {
    if (selectionBusy) return null;
    const selection = globalThis.getSelection?.();
    if (!preserved && (!selection || selection.rangeCount !== 1 || selection.isCollapsed)) return null;
    const range = preserved?.range || selection.getRangeAt(0);
    if (!range || range.collapsed) return null;
    const startElement = range.startContainer.nodeType === Node.ELEMENT_NODE
        ? range.startContainer
        : range.startContainer.parentElement;
    const endElement = range.endContainer.nodeType === Node.ELEMENT_NODE
        ? range.endContainer
        : range.endContainer.parentElement;
    const messageElement = startElement?.closest?.('.mes[mesid]');
    const messageText = startElement?.closest?.('.mes_text');
    if (!messageElement || !messageText) return null;
    if (endElement?.closest?.('.mes[mesid]') !== messageElement || endElement?.closest?.('.mes_text') !== messageText) return null;

    const messageId = Number(messageElement.getAttribute('mesid'));
    const message = liveContext().chat?.[messageId];
    const record = message && currentSelectionRecord(message);
    if (!message || !record) return null;

    const raw = String(preserved?.text ?? selection.toString());
    const leading = raw.match(/^\s*/)?.[0]?.length || 0;
    const trailing = raw.match(/\s*$/)?.[0]?.length || 0;
    const selected = raw.slice(leading, raw.length - trailing);
    if (!selected || selected.length > 2400) return null;

    const visibleStart = textOffsetWithin(messageText, range.startContainer, range.startOffset);
    if (visibleStart < 0) return null;
    const before = String(messageText.textContent || '').slice(0, visibleStart + leading);
    const storedRange = resolveStoredSelection(record.translation, selected, before);
    if (!storedRange) return null;
    const storedSelected = record.translation.slice(storedRange.start, storedRange.end);
    return {
        messageId,
        message,
        source: messageSource(message),
        sourceHash: hashText(messageSource(message)),
        swipeId: currentSwipeId(message),
        translation: record.translation,
        sourceMap: normalizedSourceMap(record.sourceMap),
        selected: storedSelected,
        start: storedRange.start,
        end: storedRange.end,
        rect: liveSelectionPlacementRect(range, messageText)
            || preserved?.rect
            || selectionPlacementRect(range),
        anchorRange: range.cloneRange(),
        messageText,
    };
}

function showSelectionButton(snapshot) {
    hideSelectionButton();
    // Re-measure the actual selected glyphs immediately before rendering.
    // Desktop event coordinates can be zero or belong to another overlay.
    const liveRect = liveSelectionPlacementRect(snapshot.anchorRange, snapshot.messageText);
    if (liveRect) snapshot.rect = liveRect;
    selectionSnapshot = snapshot;
    const actions = document.createElement('div');
    actions.id = 'verba-selection-actions';
    actions.className = 'verba-selection-actions';
    const desktopMenu = (
        Date.now() - lastDesktopSelectionAt < 2000
        || globalThis.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches
    ) && lastDesktopSelectionAt >= lastTouchSelectionAt;
    if (!desktopMenu && 'showPopover' in HTMLElement.prototype) actions.setAttribute('popover', 'manual');

    const createAction = (label, className, handler) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `menu_button verba-selection-action ${className}`.trim();
        button.textContent = label;
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            handler();
        });
        return button;
    };

    const retranslateButton = createAction('선택 부분 재번역', '', () => {
        retranslateSelection(selectionSnapshot);
    });
    const availableActions = [];
    if (settings.showSelectionName !== false) {
        availableActions.push(createAction('이름으로 고정', 'verba-name-lock-action', () => {
            lockSelectionName(selectionSnapshot);
        }));
    }
    if (settings.showSelectionSource !== false) {
        availableActions.push(createAction('원문 보기', 'verba-source-lens-action', () => {
            showSelectionSource(selectionSnapshot);
        }));
    }
    if (settings.showSelectionLock !== false) {
        availableActions.push(createAction(
            selectionIsLocked(snapshot) ? '잠금 해제' : '구간 잠금',
            'verba-segment-lock-action',
            () => toggleSelectionLock(selectionSnapshot),
        ));
    }
    if (settings.showSelectionBundle !== false) {
        availableActions.push(createAction(
            '묶음 추가',
            'verba-bundle-add-action',
            () => addSelectionToBundle(selectionSnapshot),
        ));
    }

    actions.append(retranslateButton);
    const quickCount = Math.min(5, Math.max(2, Number(settings.selectionQuickCount) || 2));
    const directActionCount = Math.max(0, quickCount - 1);
    const directActions = availableActions.slice(0, directActionCount);
    const overflowActions = availableActions.slice(directActionCount);
    directActions.forEach(button => actions.append(button));

    if (overflowActions.length) {
        const moreButton = document.createElement('button');
        moreButton.type = 'button';
        moreButton.className = 'menu_button verba-selection-action verba-selection-more-toggle';
        moreButton.textContent = '⋯';
        moreButton.title = '다른 기능';
        moreButton.setAttribute('aria-label', '다른 기능 열기');
        moreButton.setAttribute('aria-expanded', 'false');

        const moreMenu = document.createElement('div');
        moreMenu.id = 'verba-selection-more-menu';
        moreMenu.className = 'verba-selection-more-menu';
        if ('showPopover' in HTMLElement.prototype) moreMenu.setAttribute('popover', 'manual');
        overflowActions.forEach(button => {
            button.classList.add('verba-selection-more-action');
            moreMenu.append(button);
        });
        moreMenu.addEventListener('pointerdown', event => event.preventDefault());
        moreButton.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (moreMenu.isConnected) {
                try {
                    moreMenu.hidePopover?.();
                } catch {
                    // It may already be closed.
                }
                moreMenu.remove();
                moreButton.setAttribute('aria-expanded', 'false');
                return;
            }
            document.querySelector('#verba-selection-more-menu')?.remove();
            moreButton.setAttribute('aria-expanded', 'true');
            moreMenu.style.setProperty('visibility', 'hidden', 'important');
            document.documentElement.append(moreMenu);
            try {
                moreMenu.showPopover?.();
            } catch {
                moreMenu.removeAttribute('popover');
            }
            const viewport = globalThis.visualViewport;
            const viewportLeft = viewport?.offsetLeft || 0;
            const viewportTop = viewport?.offsetTop || 0;
            const viewportWidth = viewport?.width || innerWidth;
            const viewportBottom = (viewport?.offsetTop || 0) + (viewport?.height || innerHeight);
            const actionRect = actions.getBoundingClientRect();
            const menuRect = moreMenu.getBoundingClientRect();
            const menuWidth = Math.min(menuRect.width || 142, viewportWidth - 16);
            const menuHeight = menuRect.height || moreMenu.scrollHeight || 40;
            const left = Math.min(
                Math.max(viewportLeft + 8, actionRect.right - menuWidth),
                viewportLeft + viewportWidth - menuWidth - 8,
            );
            const below = actionRect.bottom + 6;
            const top = below + menuHeight <= viewportBottom - 8
                ? below
                : Math.max(viewportTop + 8, actionRect.top - menuHeight - 6);
            moreMenu.style.setProperty('left', `${left}px`, 'important');
            moreMenu.style.setProperty('top', `${top}px`, 'important');
            moreMenu.style.setProperty('right', 'auto', 'important');
            moreMenu.style.setProperty('bottom', 'auto', 'important');
            moreMenu.style.setProperty('margin', '0', 'important');
            moreMenu.style.removeProperty('visibility');
        });
        actions.append(moreButton);
    }

    actions.addEventListener('pointerdown', event => event.preventDefault());
    actions.style.setProperty('visibility', 'hidden', 'important');
    if (desktopMenu) {
        // Do not use the browser top-layer popover on desktop. Some themes and
        // Chromium webviews reapply the popover's UA inset and force it left.
        actions.style.setProperty('position', 'fixed', 'important');
        (document.body || document.documentElement).append(actions);
    } else {
        document.documentElement.append(actions);
        try {
            actions.showPopover?.();
        } catch {
            // A declared but unopened popover is display:none in supporting browsers.
            // Remove the attribute so fixed positioning remains visible as a fallback.
            actions.removeAttribute('popover');
        }
    }

    const viewport = globalThis.visualViewport;
    const viewportLeft = viewport?.offsetLeft || 0;
    const viewportTop = viewport?.offsetTop || 0;
    const viewportWidth = viewport?.width || innerWidth;
    const viewportHeight = viewport?.height || innerHeight;
    const measured = actions.getBoundingClientRect();
    const buttonWidth = Math.min(measured.width || 420, viewportWidth - 16);
    const buttonHeight = Math.min(measured.height || 42, viewportHeight - 16);
    const centeredLeft = snapshot.rect.left + (snapshot.rect.width / 2) - (buttonWidth / 2);
    const left = Math.min(
        Math.max(viewportLeft + 8, centeredLeft),
        viewportLeft + viewportWidth - buttonWidth - 8,
    );
    const immediatelyBelow = snapshot.rect.bottom + 8;
    const top = Math.min(
        Math.max(viewportTop + 8, immediatelyBelow),
        viewportTop + viewportHeight - buttonHeight - 8,
    );
    actions.style.setProperty('left', `${left}px`, 'important');
    actions.style.setProperty('top', `${top}px`, 'important');
    actions.style.setProperty('right', 'auto', 'important');
    actions.style.setProperty('bottom', 'auto', 'important');
    actions.style.setProperty('transform', 'none', 'important');
    actions.style.setProperty('z-index', '2147483646', 'important');
    actions.style.setProperty('margin', '0', 'important');
    actions.style.removeProperty('visibility');
}

function selectionHasText() {
    const selection = globalThis.getSelection?.();
    return Boolean(
        selection
        && selection.rangeCount === 1
        && !selection.isCollapsed
        && selection.toString().trim()
    );
}

function touchSelectionRecentlyActive() {
    const coarseOnly = globalThis.matchMedia?.('(pointer: coarse)')?.matches
        && !globalThis.matchMedia?.('(hover: hover)')?.matches;
    return Boolean(
        selectionPointerType === 'touch'
        || selectionPointerType === 'pen'
        || Date.now() - lastTouchSelectionAt < 15000
        || coarseOnly
    );
}

function scheduleSelectionCapture(delay = 80, { hideOnFailure = true, preserved = null } = {}) {
    clearTimeout(selectionTimer);

    // Capture a fully resolved snapshot NOW, while mobile browsers still expose
    // the tiny selected range. Samsung/Chromium can collapse a 1–2 character
    // selection while its native selection toolbar settles; a cloned DOM
    // Range alone is not always enough afterwards.
    const preservedSnapshot = preserved ? resolveSelection(preserved) : null;

    selectionTimer = setTimeout(() => {
        if (selectionGestureActive || selectionTouchActive) return;
        const liveSnapshot = resolveSelection();
        const snapshot = liveSnapshot
            || (preservedSnapshot && selectionStillCurrent(preservedSnapshot) ? preservedSnapshot : null)
            || (preserved ? resolveSelection(preserved) : null);
        if (snapshot) {
            showSelectionButton(snapshot);
        }
        else if (hideOnFailure && !selectionBusy) hideSelectionButton();
    }, delay);
}

function selectionStillCurrent(snapshot) {
    const message = liveContext().chat?.[snapshot.messageId];
    const record = message && currentSelectionRecord(message);
    return Boolean(
        message === snapshot.message
        && record
        && currentSwipeId(message) === snapshot.swipeId
        && hashText(messageSource(message)) === snapshot.sourceHash
        && record.translation === snapshot.translation
    );
}

function selectionSourceRows(snapshot) {
    return normalizedSourceMap(snapshot?.sourceMap)
        .filter(row => snapshot.start < row.end && snapshot.end > row.start);
}

function selectionSentenceTargets(snapshot) {
    if (!snapshot) return [];
    const targets = [];
    for (const row of selectionSourceRows(snapshot)) {
        const rowText = snapshot.translation.slice(row.start, row.end);
        const ranges = sentenceRanges(rowText);
        const relativeStart = Math.max(0, snapshot.start - row.start);
        const relativeEnd = Math.min(rowText.length, snapshot.end - row.start);
        const touched = ranges.flatMap((range, sentenceIndex) => (
            relativeStart < range.end && relativeEnd > range.start
                ? [{ range, sentenceIndex }]
                : []
        ));

        // If the browser selection lands only on spacing/punctuation between
        // sentences, use the nearest sentence instead of expanding to the row.
        const resolved = touched.length ? touched : ranges.flatMap((range, sentenceIndex) => {
            const distance = relativeStart < range.start
                ? range.start - relativeStart
                : relativeStart > range.end
                    ? relativeStart - range.end
                    : 0;
            return [{ range, sentenceIndex, distance }];
        }).sort((left, right) => left.distance - right.distance).slice(0, 1);

        for (const item of resolved) {
            const start = row.start + item.range.start;
            const end = row.start + item.range.end;
            if (end <= start) continue;
            targets.push({
                id: row.id,
                source: row.source,
                sentenceIndex: item.sentenceIndex,
                start,
                end,
                translation: snapshot.translation.slice(start, end),
            });
        }
    }
    return targets;
}

function selectionIsLocked(snapshot) {
    if (!snapshot) return false;
    const record = currentSelectionRecord(snapshot.message);
    const targets = selectionSentenceTargets(snapshot);
    if (!record || !targets.length) return false;
    const lockedKeys = new Set(normalizedLockedSegments(record.lockedSegments).map(lockedSegmentKey));
    return targets.every(target => lockedKeys.has(lockedSegmentKey(target)));
}

function selectionTouchesLocked(snapshot) {
    if (!snapshot) return false;
    const record = currentRecord(snapshot.message);
    if (!record) return false;
    const lockedKeys = new Set(normalizedLockedSegments(record.lockedSegments).map(lockedSegmentKey));
    return selectionSentenceTargets(snapshot).some(target => lockedKeys.has(lockedSegmentKey(target)));
}

function toggleSelectionLock(snapshot) {
    if (!snapshot || selectionBusy) return;
    if (!selectionStillCurrent(snapshot)) {
        notify('선택한 뒤 번역문이 바뀌었어요. 다시 드래그해 주세요.', 'warning');
        hideSelectionButton();
        return;
    }
    const targets = selectionSentenceTargets(snapshot);
    if (!targets.length) {
        notify('선택한 문장을 찾지 못해 잠글 수 없어요. 다시 드래그해 주세요.', 'warning');
        hideSelectionButton();
        return;
    }
    const record = currentSelectionRecord(snapshot.message);
    const existing = normalizedLockedSegments(record.lockedSegments);
    const targetKeys = new Set(targets.map(lockedSegmentKey));
    const unlock = targets.every(target => existing.some(lock => lockedSegmentKey(lock) === lockedSegmentKey(target)));
    const nextLocks = unlock
        ? existing.filter(lock => !targetKeys.has(lockedSegmentKey(lock)))
        : [
            ...existing.filter(lock => !targetKeys.has(lockedSegmentKey(lock))),
            ...targets.map(target => ({
                id: target.id,
                source: target.source,
                sentenceIndex: target.sentenceIndex,
                translation: target.translation,
            })),
        ];
    const context = liveContext();
    const message = context.chat?.[snapshot.messageId];
    if (message !== snapshot.message) {
        notify('현재 메시지가 바뀌었어요.', 'warning');
        return;
    }
    applyTranslation(snapshot.messageId, message, snapshot.source, snapshot.translation, context.chat, {
        sourceMap: snapshot.sourceMap,
        lockedSegments: nextLocks,
    });
    if (nextLocks.length) transientLockedMessages.add(message);
    else transientLockedMessages.delete(message);
    globalThis.getSelection?.()?.removeAllRanges?.();
    selectionSnapshot = null;
    hideSelectionButton();
    notify(
        unlock
            ? (targets.length > 1 ? `선택한 문장 ${targets.length}개의 잠금을 해제했어요.` : '선택한 문장의 잠금을 해제했어요.')
            : (targets.length > 1 ? `선택한 문장 ${targets.length}개를 잠갔어요.` : '선택한 문장만 잠갔어요.'),
        'success',
    );
}

function selectionSourceContext(snapshot, contextMode) {
    if (contextMode === 'message') return snapshot.source;
    const selectionOnly = contextMode === 'selection' || contextMode === 'narrow';
    const rows = normalizedSourceMap(snapshot.sourceMap);
    const matchedIndexes = rows.flatMap((row, index) => (
        snapshot.start < row.end && snapshot.end > row.start ? [index] : []
    ));
    if (!matchedIndexes.length) return selectionOnly ? '' : snapshot.source;
    let first = Math.min(...matchedIndexes);
    let last = Math.max(...matchedIndexes);
    if (contextMode === 'paragraph') {
        first = Math.max(0, first - 1);
        last = Math.min(rows.length - 1, last + 1);
    }
    return rows.slice(first, last + 1).map(row => row.source).join('\n\n');
}

function bundleStillCurrent(state = multiSelectionState) {
    if (!state) return false;
    const message = liveContext().chat?.[state.messageId];
    const record = message && currentSelectionRecord(message);
    return Boolean(
        message === state.message
        && record
        && currentSwipeId(message) === state.swipeId
        && hashText(messageSource(message)) === state.sourceHash
        && record.translation === state.translation
    );
}

function clearMultiSelection() {
    multiSelectionState = null;
    const tray = document.querySelector('#verba-multi-selection-tray');
    try {
        tray?.hidePopover?.();
    } catch {
        // It may already be closed.
    }
    tray?.remove();
    scheduleSelectionHighlights();
}

function clearTransientTranslationSelections() {
    const context = liveContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const visitedExtras = new Set();
    let changed = false;
    const clearLocksFromExtra = extra => {
        if (!extra || typeof extra !== 'object' || visitedExtras.has(extra)) return;
        visitedExtras.add(extra);
        const record = extra[STATE_KEY];
        if (!record || !normalizedLockedSegments(record.lockedSegments).length) return;
        extra[STATE_KEY] = { ...record, lockedSegments: [] };
        changed = true;
    };

    const messagesToClear = new Set([...chat, ...transientLockedMessages]);
    for (const message of messagesToClear) {
        clearLocksFromExtra(message?.extra);
        if (Array.isArray(message?.swipe_info)) {
            message.swipe_info.forEach(swipe => clearLocksFromExtra(swipe?.extra));
        }
    }
    transientLockedMessages.clear();
    for (const cached of lastRenderedTranslationByMessage.values()) {
        if (!normalizedLockedSegments(cached?.record?.lockedSegments).length) continue;
        cached.record = { ...cached.record, lockedSegments: [] };
    }

    selectionSnapshot = null;
    hideSelectionButton();
    globalThis.getSelection?.()?.removeAllRanges?.();
    clearMultiSelection();
    if (changed) scheduleChatSave(context.chat);
    scheduleSelectionHighlights();
}

function renderMultiSelectionTray() {
    document.querySelector('#verba-multi-selection-tray')?.remove();
    if (!multiSelectionState?.ranges?.length) return;
    const tray = document.createElement('div');
    tray.id = 'verba-multi-selection-tray';
    tray.className = 'verba-multi-selection-tray';
    tray.setAttribute('role', 'status');
    if ('showPopover' in HTMLElement.prototype) tray.setAttribute('popover', 'manual');
    tray.innerHTML = `
        <b>묶음 선택 ${multiSelectionState.ranges.length}개</b>
        <button type="button" class="menu_button verba-bundle-run">한꺼번에 재번역</button>
        <button type="button" class="menu_button verba-bundle-clear">초기화</button>`;
    tray.querySelector('.verba-bundle-run').addEventListener('click', retranslateSelectionBundle);
    tray.querySelector('.verba-bundle-clear').addEventListener('click', () => {
        clearMultiSelection();
        notify('묶음 선택을 비웠어요.', 'info');
    });
    // Mount inside body so fixed positioning and inherited theme variables work
    // consistently across mobile themes and WebView variants.
    (document.body || document.documentElement).append(tray);
    try {
        tray.showPopover?.();
    } catch {
        // Fixed positioning remains as a fallback on older WebViews.
        tray.removeAttribute('popover');
    }
}

function addSelectionToBundle(snapshot) {
    if (!snapshot || selectionBusy) return;
    if (!selectionStillCurrent(snapshot)) {
        notify('선택한 뒤 번역문이 바뀌었어요. 다시 드래그해 주세요.', 'warning');
        return;
    }
    if (selectionTouchesLocked(snapshot)) {
        notify('잠긴 번역 구간은 묶음 재번역에 추가할 수 없어요.', 'warning');
        return;
    }
    if (multiSelectionState && (
        multiSelectionState.messageId !== snapshot.messageId
        || multiSelectionState.message !== snapshot.message
        || multiSelectionState.translation !== snapshot.translation
    )) {
        notify('묶음 재번역은 한 메시지 안에서만 가능해요. 기존 묶음을 먼저 초기화해 주세요.', 'warning');
        return;
    }
    if (!multiSelectionState) {
        multiSelectionState = {
            messageId: snapshot.messageId,
            message: snapshot.message,
            source: snapshot.source,
            sourceHash: snapshot.sourceHash,
            swipeId: snapshot.swipeId,
            translation: snapshot.translation,
            sourceMap: normalizedSourceMap(snapshot.sourceMap),
            ranges: [],
        };
    }
    if (multiSelectionState.ranges.some(row => snapshot.start < row.end && snapshot.end > row.start)) {
        notify('이미 묶음에 포함된 범위와 겹쳐요.', 'warning');
        return;
    }
    if (multiSelectionState.ranges.length >= 12) {
        notify('한 번에 최대 12개 구간까지 묶을 수 있어요.', 'warning');
        return;
    }
    multiSelectionState.ranges.push({
        selected: snapshot.selected,
        start: snapshot.start,
        end: snapshot.end,
    });
    multiSelectionState.ranges.sort((left, right) => left.start - right.start);
    globalThis.getSelection?.()?.removeAllRanges?.();
    selectionSnapshot = null;
    hideSelectionButton();
    renderMultiSelectionTray();
    scheduleSelectionHighlights();
    notify(`묶음에 ${multiSelectionState.ranges.length}개 구간을 담았어요.`, 'success');
}

async function retranslateSelectionBundle() {
    const state = multiSelectionState;
    if (!state || selectionBusy) return;
    if (!requireAiEngineForFeature('묶음 선택 재번역')) return;
    if (!settings.profileId) {
        notify('먼저 번역기 전용 연결 프로필을 선택해 주세요.', 'warning');
        return;
    }
    if (!bundleStillCurrent(state)) {
        clearMultiSelection();
        notify('번역문이 바뀌어 묶음 선택을 초기화했어요.', 'warning');
        return;
    }
    if (state.ranges.some(range => selectionTouchesLocked({ ...state, ...range, message: state.message }))) {
        notify('묶음 안에 잠긴 번역 구간이 있어 재번역할 수 없어요.', 'warning');
        return;
    }

    selectionBusy = true;
    const request = await requestOneTimeInstruction('multi', `${state.ranges.length}개 선택 구간`);
    if (request === null) {
        selectionBusy = false;
        return;
    }
    const instruction = typeof request === 'object' ? request.instruction : String(request || '');
    const contextMode = typeof request === 'object' ? request.contextMode : 'paragraph';
    const tuning = typeof request === 'object' ? request.tuning : null;
    if (!bundleStillCurrent(state)) {
        selectionBusy = false;
        clearMultiSelection();
        notify('요구사항을 적는 동안 번역문이 바뀌었어요.', 'warning');
        return;
    }

    const bundleHasDialogue = state.ranges.some(range => selectionTouchesDialogue(
        state.translation,
        range.start,
        range.end,
    ));
    warnTranslationPromptConflicts({
        oneTimeInstruction: instruction,
        includeDialogue: bundleHasDialogue,
        includeCharacterDialogue: bundleHasDialogue,
    });
    const speakerIdentity = outputSpeakerIdentity(state.message);
    const previousUserSourceText = previousUserSource(liveContext().chat, state.messageId, messageSource);

    const selections = state.ranges.map((range, index) => ({
        ...range,
        id: `multi_${String(index).padStart(4, '0')}`,
        sourceContext: selectionSourceContext({ ...state, ...range }, contextMode),
    }));
    const expected = selections.map(row => ({ id: row.id, type: 'multi_selection', text: row.selected, ellipsisSource: selectionEllipsisReference({ ...state, ...row }) }));
    let prompt;
    const controller = new AbortController();
    trackSelectionTranslation(controller);
    let toast = showProgress(`선택한 ${selections.length}개 구간을 한꺼번에 다시 번역 중입니다…`);
    try {
        await planBilingualDialogueVerdicts({ segments: bundleHasDialogue ? [{ type: 'dialogue_candidate' }] : [] }, { signal: controller.signal });
        prompt = buildMultiSelectionPrompt({
        source: state.source,
        translation: state.translation,
        selections,
        settings,
        oneTimeInstruction: instruction,
        speakerIdentity,
        contextMode,
        tuning,
    });
        const result = await requestSegments(prompt, expected, {
            signal: controller.signal,
            previousUserSource: previousUserSourceText,
            stage: 'multi-selection-retranslation',
        });
        for (const row of selections) {
            result.set(
                row.id,
                repairKoreanParticleAlternatives(repairIndivisibleIdentityNames(result.get(row.id), speakerIdentity)),
            );
        }
        const unchangedIds = selections
            .filter(row => sameRetranslationWording(result.get(row.id), row.selected))
            .map(row => row.id);
        if (unchangedIds.length) {
            const changedPrompt = `${prompt}\n\nMANDATORY BUNDLE RETRANSLATION CORRECTION
Your previous response echoed the existing Korean wording for these ids: ${JSON.stringify(unchangedIds)}.
Return all required ids in the same schema. For listed ids, rephrase beyond Unicode/spacing/punctuation changes; retain meaning, referents, tense, force, explicitness and grammar role. Apply the one-time instruction.`;
            const retryResult = await requestSegments(changedPrompt, expected, {
                signal: controller.signal,
                previousUserSource: previousUserSourceText,
                stage: 'multi-selection-retranslation-unchanged-retry',
            });
            unchangedIds.forEach(id => result.set(
                id,
                repairKoreanParticleAlternatives(repairIndivisibleIdentityNames(retryResult.get(id), speakerIdentity)),
            ));
        }
        const replacements = selections.map(row => {
            const replacement = String(result.get(row.id) || '').trim();
            if (!replacement) throw new Error('묶음 재번역 결과 중 비어 있는 구간이 있습니다.');
            if (sameRetranslationWording(replacement, row.selected)) {
                throw new Error(`AI가 두 번 모두 기존 번역과 같은 문장을 반환했습니다: ${row.selected.slice(0, 40)}`);
            }
            const banned = findBannedWords(replacement, settings, selectionSourceContext({ ...state, ...row }, 'selection'));
            if (banned.length) throw new Error(`재번역 결과에 금지어가 남았습니다: ${banned.join(', ')}`);
            if (replacement.length > Math.max(300, row.selected.length * 7)) {
                throw new Error('선택 범위보다 지나치게 긴 결과가 반환되었습니다.');
            }
            return { start: row.start, end: row.end, replacement };
        });
        if (!bundleStillCurrent(state)) throw new Error('재번역 중 원문이나 번역문이 바뀌었습니다.');
        let updated = state.translation;
        let sourceMap = normalizedSourceMap(state.sourceMap);
        for (const replacement of [...replacements].sort((left, right) => right.start - left.start)) {
            updated = updated.slice(0, replacement.start)
                + replacement.replacement
                + updated.slice(replacement.end);
            sourceMap = sourceMapAfterSelection(
                sourceMap,
                replacement.start,
                replacement.end,
                replacement.replacement,
            );
        }
        const normalized = normalizeBilingualMappedTranslation(updated, sourceMap, settings, state.source);
        const context = liveContext();
        applyTranslation(state.messageId, state.message, state.source, normalized.translation, context.chat, {
            sourceMap: normalized.sourceMap,
            lockedSegments: [],
        });
        clearTransientTranslationSelections();
        notify(`${replacements.length}개 구간을 한꺼번에 교체했어요.`, 'success');
    } catch (error) {
        if (!isAbort(error, controller.signal)) {
            console.error('[베르바] 묶음 재번역 실패', error);
            reportError('bundle-retranslation', error, `묶음 재번역 실패: ${errorText(error)}`);
        }
    } finally {
        clearProgress(toast);
        untrackSelectionTranslation(controller);
        selectionBusy = false;
    }
}

async function lockSelectionName(snapshot) {
    if (!snapshot || selectionBusy) return;
    if (!currentCharacterReference()) {
        notify('이름 고정은 개별 캐릭터 채팅에서 사용할 수 있어요.', 'warning');
        return;
    }
    const currentName = String(snapshot.selected || '').trim();
    if (!currentName || currentName.length > 120 || /[\r\n]/.test(currentName)) {
        notify('번역문에서 이름 부분만 짧게 선택해 주세요.', 'warning');
        return;
    }
    if (!selectionStillCurrent(snapshot)) {
        notify('선택한 뒤 번역문이 바뀌었어요. 다시 선택해 주세요.', 'warning');
        hideSelectionButton();
        return;
    }

    selectionBusy = true;
    hideSelectionButton();
    const controller = new AbortController();
    let toast = showProgress('선택한 이름에 대응하는 원문을 찾는 중입니다…');
    try {
        const matchContext = selectionNameMatchContext(snapshot);
        let sourceName = resolveSelectionSourceNameLocally(matchContext);
        if (!sourceName) {
            if (!requireAiEngineForFeature('선택 이름 찾기')) return;
            if (!settings.profileId) {
                notify('원문 이름을 AI로 찾으려면 먼저 번역기 전용 연결 프로필을 선택해 주세요.', 'warning');
                return;
            }
            const prompt = buildNameMatchPrompt({
                ...matchContext,
                settings,
            });
            const expected = [{ id: 'seg_0000', type: 'name_match', text: currentName }];
            const result = await requestSegments(prompt, expected, {
                signal: controller.signal,
                stage: 'name-match',
            });
            sourceName = resolveExactSourceName(matchContext.source, result.get('seg_0000'));
        }
        if (!sourceName) throw new Error('선택한 표기에 대응하는 원문 이름을 정확히 찾지 못했습니다.');
        if (!selectionStillCurrent(snapshot)) throw new Error('확인 중 원문이나 번역문이 바뀌었습니다.');

        clearProgress(toast);
        toast = null;
        const previousTarget = effectiveNameLocks()
            .find(row => row.source.toLocaleLowerCase() === sourceName.toLocaleLowerCase())?.target || '';
        const canUseAiHistory = settings.translationEngine !== 'google-free' && Boolean(settings.profileId);
        const choice = await requestNameLockTarget(sourceName, currentName, { canUseAiHistory });
        if (choice === null) return;
        const { targetName, replaceHistory, useAiHistory } = choice;
        if (!selectionStillCurrent(snapshot)) throw new Error('이름을 입력하는 동안 번역문이 바뀌었습니다.');

        let confirmedAiForms = [];
        if (replaceHistory && useAiHistory) {
            toast = showProgress('원문과 기존 번역을 비교해 다른 이름 표기를 찾는 중입니다…');
            try {
                const detected = await detectHistoricalNameForms(
                    sourceName,
                    currentName,
                    [previousTarget].filter(Boolean),
                    { signal: controller.signal, stage: 'name-history-forms' },
                );
                clearProgress(toast);
                toast = null;
                const additional = detected.filter(value => (
                    value !== currentName && value !== previousTarget && value !== targetName
                ));
                confirmedAiForms = await requestDetectedNameFormsConfirmation(
                    sourceName,
                    targetName,
                    additional,
                );
            } catch (error) {
                clearProgress(toast);
                toast = null;
                if (isAbort(error, controller.signal)) throw error;
                console.warn('[베르바] 과거 이름 표기 AI 탐색 실패', error);
                notify('AI 과거 표기 탐색에 실패해 정확한 기존 표기만 변경합니다.', 'warning');
            }
        }
        if (!selectionStillCurrent(snapshot)) throw new Error('이름을 확인하는 동안 번역문이 바뀌었습니다.');

        const oldNames = [...new Set([currentName, previousTarget, ...confirmedAiForms].filter(Boolean))];
        await saveCharacterNameLock(sourceName, targetName);
        renderNameLockManager();
        const context = liveContext();
        const message = context.chat?.[snapshot.messageId];
        if (!message || message !== snapshot.message) throw new Error('현재 메시지가 바뀌었습니다.');
        const currentReplacement = replaceNameInCurrentSnapshot(
            snapshot,
            sourceName,
            oldNames,
            targetName,
        );
        if (currentReplacement.changed) {
            applyTranslation(
                snapshot.messageId,
                message,
                snapshot.source,
                currentReplacement.translation,
                context.chat,
                { sourceMap: currentReplacement.sourceMap },
            );
        }
        let historyResult = { changedRecords: 0, changedMessages: 0 };
        if (replaceHistory) {
            historyResult = replaceNameAcrossChatTranslations(sourceName, oldNames, targetName, {
                skipMessageId: snapshot.messageId,
                skipSwipeId: snapshot.swipeId,
            });
        }
        globalThis.getSelection?.()?.removeAllRanges?.();
        const historyNotice = replaceHistory && historyResult.changedRecords
            ? ` 현재 채팅의 저장 번역본 ${historyResult.changedRecords}개도 변경했어요.`
            : '';
        notify(`${sourceName}의 표기를 “${targetName}”로 이 캐릭터에 저장했어요.${historyNotice}`, 'success');
    } catch (error) {
        if (!isAbort(error, controller.signal)) {
            console.error('[베르바] 이름 고정 실패', error);
            reportError('name-lock', error, `이름 고정 실패: ${errorText(error)}`);
        }
    } finally {
        clearProgress(toast);
        selectionBusy = false;
        selectionSnapshot = null;
        hideSelectionButton();
    }
}

async function retranslateSelection(snapshot) {
    if (!snapshot || selectionBusy) return;
    if (!requireAiEngineForFeature('선택 재번역')) return;
    if (!settings.profileId) {
        notify('먼저 번역기 전용 연결 프로필을 선택해 주세요.', 'warning');
        return;
    }
    if (!selectionStillCurrent(snapshot)) {
        notify('선택한 뒤 번역문이 바뀌었어요. 다시 드래그해 주세요.', 'warning');
        hideSelectionButton();
        return;
    }
    if (selectionTouchesLocked(snapshot)) {
        notify('잠긴 번역 구간은 재번역할 수 없어요. 먼저 잠금을 해제해 주세요.', 'warning');
        hideSelectionButton();
        return;
    }
    selectionBusy = true;
    const request = await requestOneTimeInstruction('selection', snapshot.selected.slice(0, 110));
    if (request === null) {
        selectionBusy = false;
        selectionSnapshot = null;
        hideSelectionButton();
        return;
    }
    const instruction = typeof request === 'object' ? request.instruction : String(request || '');
    const contextMode = typeof request === 'object' ? request.contextMode : 'standard';
    const tuning = typeof request === 'object' ? request.tuning : null;
    if (!selectionStillCurrent(snapshot)) {
        selectionBusy = false;
        selectionSnapshot = null;
        hideSelectionButton();
        notify('요구사항을 적는 동안 번역문이 바뀌었어요. 다시 드래그해 주세요.', 'warning');
        return;
    }

    const selectionHasDialogue = selectionTouchesDialogue(
        snapshot.translation,
        snapshot.start,
        snapshot.end,
    );
    warnTranslationPromptConflicts({
        oneTimeInstruction: instruction,
        includeDialogue: selectionHasDialogue,
        includeCharacterDialogue: selectionHasDialogue,
    });
    const speakerIdentity = outputSpeakerIdentity(snapshot.message);
    const previousUserSourceText = previousUserSource(liveContext().chat, snapshot.messageId, messageSource);

    const controller = new AbortController();
    trackSelectionTranslation(controller);
    const candidateMode = Boolean(settings.selectionCandidates);
    let prompt;
    const expected = [{ id: 'seg_0000', type: 'selection', text: snapshot.selected, ellipsisSource: selectionEllipsisReference(snapshot) }];
    let toast = showProgress(candidateMode
        ? '선택한 부분의 번역 후보 3개를 만드는 중입니다…'
        : '선택한 부분만 다시 번역 중입니다…');
    try {
        await planBilingualDialogueVerdicts({ segments: selectionHasDialogue ? [{ type: 'dialogue_candidate' }] : [] }, { signal: controller.signal });
        prompt = buildSelectionPrompt({
        source: snapshot.source,
        translation: snapshot.translation,
        selected: snapshot.selected,
        start: snapshot.start,
        end: snapshot.end,
        settings,
        oneTimeInstruction: instruction,
        speakerIdentity,
        candidateCount: candidateMode ? 3 : 1,
        contextMode,
        sourceContext: selectionSourceContext(snapshot, contextMode),
        tuning,
    });
        let replacement = '';
        if (candidateMode) {
            const received = (await requestSelectionCandidates(prompt, {
                signal: controller.signal,
                previousUserSource: previousUserSourceText,
                stage: 'selection-candidates',
                customTargetSegments: expected,
                customRequestData: {
                    selectedText: snapshot.selected,
                    sourceContext: selectionSourceContext(snapshot, contextMode),
                    currentTranslation: snapshot.translation,
                },
            }))
                .map(candidate => repairSourceEllipses(repairUnexpectedProseBreaks(repairKoreanParticleAlternatives(repairIndivisibleIdentityNames(candidate, speakerIdentity)), expected[0]), expected[0]));
            const candidates = received.filter(candidate => {
                const text = String(candidate || '').trim();
                if (!text || sameRetranslationWording(text, snapshot.selected)) return false;
                if (findBannedWords(text, settings, selectionSourceContext(snapshot, 'selection')).length) return false;
                return text.length <= Math.max(300, snapshot.selected.length * 7);
            });
            if (candidates.length < 2) {
                throw new Error('사용할 수 있는 서로 다른 번역 후보가 두 개 이상 만들어지지 않았습니다.');
            }
            if (!selectionStillCurrent(snapshot)) throw new Error('후보 생성 중 원문이나 번역문이 바뀌었습니다.');
            untrackSelectionTranslation(controller);
            clearProgress(toast);
            toast = null;
            replacement = await requestSelectionCandidateChoice(candidates, snapshot.selected);
            if (replacement === null) return;
        } else {
            let result = await requestSegments(prompt, expected, {
                signal: controller.signal,
                previousUserSource: previousUserSourceText,
                stage: 'selection-retranslation',
            });
            replacement = repairKoreanParticleAlternatives(repairIndivisibleIdentityNames(result.get('seg_0000'), speakerIdentity)).trim();
            if (!replacement || sameRetranslationWording(replacement, snapshot.selected)) {
                const changedPrompt = `${prompt}\n\nMANDATORY RETRANSLATION CORRECTION
Your previous replacement was empty or unchanged. Return a genuinely different Korean wording for the selected fragment now.
- Do not repeat the existing selected fragment verbatim or with whitespace-only changes.
- Follow the user's one-time request.
- Preserve the original meaning, referents, intensity, tense, and grammatical role.
- Change only wording, syntax, or rhythm; return replacement text only in the required JSON schema.`;
                result = await requestSegments(changedPrompt, expected, {
                    signal: controller.signal,
                    previousUserSource: previousUserSourceText,
                    stage: 'selection-retranslation-unchanged-retry',
                });
                replacement = repairKoreanParticleAlternatives(repairIndivisibleIdentityNames(result.get('seg_0000'), speakerIdentity)).trim();
            }
            if (sameRetranslationWording(replacement, snapshot.selected)) {
                throw new Error('AI가 두 번 모두 기존 번역과 같은 문장을 반환하여 변경하지 않았습니다. 요구사항을 더 구체적으로 적어 다시 시도해 주세요.');
            }
        }
        if (!replacement) throw new Error('선택 부분 재번역 결과가 비어 있습니다.');
        const banned = findBannedWords(replacement, settings, selectionSourceContext(snapshot, 'selection'));
        if (banned.length) throw new Error(`재번역 결과에 금지어가 남았습니다: ${banned.join(', ')}`);
        if (replacement.length > Math.max(300, snapshot.selected.length * 7)) {
            throw new Error('선택 범위보다 지나치게 긴 결과가 반환되었습니다.');
        }
        if (!selectionStillCurrent(snapshot)) throw new Error('재번역 중 원문이나 번역문이 바뀌었습니다.');
        const updated = snapshot.translation.slice(0, snapshot.start)
            + replacement
            + snapshot.translation.slice(snapshot.end);
        const sourceMap = sourceMapAfterSelection(
            snapshot.sourceMap,
            snapshot.start,
            snapshot.end,
            replacement,
        );
        const normalized = normalizeBilingualMappedTranslation(updated, sourceMap, settings, snapshot.source);
        const context = liveContext();
        const message = context.chat?.[snapshot.messageId];
        applyTranslation(snapshot.messageId, message, snapshot.source, normalized.translation, context.chat, {
            sourceMap: normalized.sourceMap,
            lockedSegments: [],
        });
        clearTransientTranslationSelections();
        globalThis.getSelection?.()?.removeAllRanges?.();
        notify(candidateMode ? '선택한 후보로 번역을 교체했어요.' : '선택한 부분만 다시 번역했어요.', 'success');
    } catch (error) {
        if (!isAbort(error, controller.signal)) {
            console.error('[베르바] 선택 부분 재번역 실패', error);
            reportError('selection-retranslation', error, `선택 부분 재번역 실패: ${errorText(error)}`);
        }
    } finally {
        clearProgress(toast);
        untrackSelectionTranslation(controller);
        selectionBusy = false;
        selectionSnapshot = null;
        hideSelectionButton();
    }
}

function setupSelection() {
    // Desktop browsers expose PointerEvent too, so mouseup cannot be only a
    // no-PointerEvent fallback. Capture it before themes/extensions can stop it.
    document.addEventListener('mouseup', event => {
        if (event.button !== 0) return;
        if (event.sourceCapabilities?.firesTouchEvents) return;
        if (event.target?.closest?.('#verba-selection-actions, #verba-selection-more-menu')) return;
        const pointerRect = desktopSelectionPlacement(event);
        lastDesktopSelectionPlacement = pointerRect;
        lastDesktopSelectionAt = Date.now();
        const preserved = preservedGestureSelection;
        selectionGestureActive = false;
        selectionNeedsCapture = false;
        selectionPointerType = '';
        preservedGestureSelection = null;
        const snapshot = resolveSelection() || (preserved ? resolveSelection(preserved) : null);
        if (snapshot) {
            clearTimeout(selectionTimer);
            // Open after the mouse event finishes so the following click cannot
            // light-dismiss a popover that was created during mouseup.
            selectionTimer = setTimeout(() => showSelectionButton(snapshot), 0);
        } else if (selectionHasText() || preserved) {
            scheduleSelectionCapture(30, { hideOnFailure: false, preserved });
        }
    }, true);
    document.addEventListener('touchstart', () => {
        selectionTouchActive = true;
        clearTimeout(selectionTimer);
    }, { passive: true, capture: true });
    const finishTouchSelection = event => {
        selectionTouchActive = Boolean(event.touches?.length);
        if (selectionTouchActive) return;
        if (event.target?.closest?.('#verba-selection-actions, #verba-selection-more-menu')) return;
        lastTouchSelectionAt = Date.now();
        const preserved = captureSelectionState() || preservedGestureSelection;
        selectionGestureActive = false;
        selectionNeedsCapture = false;
        preservedGestureSelection = null;
        scheduleSelectionCapture(TOUCH_SELECTION_CAPTURE_MS, {
            hideOnFailure: false,
            preserved,
        });
    };
    // Also listen when PointerEvent exists: native selection can cancel that
    // pointer before the finger is released, while touchend still arrives.
    document.addEventListener('touchend', finishTouchSelection, { passive: true, capture: true });
    document.addEventListener('touchcancel', finishTouchSelection, { passive: true, capture: true });
    document.addEventListener('pointerdown', event => {
        if (event.target?.closest?.('#verba-selection-actions, #verba-selection-more-menu')) return;
        if (document.querySelector('#verba-selection-actions, #verba-selection-more-menu')) {
            clearTimeout(selectionTimer);
            selectionSnapshot = null;
            hideSelectionButton();
            globalThis.getSelection?.()?.removeAllRanges?.();
        }
        if (event.target?.closest?.('.mes[mesid] .mes_text')) {
            if ((event.pointerType || '') === 'mouse') {
                lastDesktopSelectionPlacement = null;
                lastDesktopSelectionAt = 0;
            }
            selectionGestureActive = true;
            selectionNeedsCapture = false;
            selectionPointerType = event.pointerType || '';
            preservedGestureSelection = null;
            if (event.pointerType === 'touch' || event.pointerType === 'pen') {
                lastTouchSelectionAt = Date.now();
            }
            clearTimeout(selectionTimer);
            return;
        }
        selectionGestureActive = false;
        selectionNeedsCapture = false;
        selectionPointerType = '';
        preservedGestureSelection = null;
        selectionSnapshot = null;
        hideSelectionButton();
    }, { passive: true });
    document.addEventListener('pointerup', event => {
        if (event.target?.closest?.('#verba-selection-actions, #verba-selection-more-menu')) return;
        const pointerType = event.pointerType || selectionPointerType;
        const shouldCapture = selectionGestureActive
            || selectionNeedsCapture
            || event.target?.closest?.('.mes[mesid] .mes_text');
        selectionGestureActive = false;
        selectionNeedsCapture = false;
        if (pointerType === 'touch' || pointerType === 'pen') lastTouchSelectionAt = Date.now();
        const preserved = captureSelectionState() || preservedGestureSelection;
        if (pointerType === 'mouse') {
            const pointerRect = desktopSelectionPlacement(event);
            if (pointerRect) {
                lastDesktopSelectionPlacement = pointerRect;
                lastDesktopSelectionAt = Date.now();
            }
        }
        if (shouldCapture) {
            scheduleSelectionCapture(
                TOUCH_SELECTION_CAPTURE_MS,
                { preserved },
            );
        }
    }, true);
    document.addEventListener('pointercancel', event => {
        const pointerType = event.pointerType || selectionPointerType;
        const preserved = captureSelectionState() || preservedGestureSelection;
        selectionGestureActive = false;
        selectionNeedsCapture = false;
        selectionPointerType = '';
        preservedGestureSelection = preserved;

        // Android/Chromium commonly cancels the original touch pointer as soon as
        // native word selection takes over. Treat that cancel exactly like a
        // completed touch selection instead of throwing the selected word away.
        if ((pointerType === 'touch' || pointerType === 'pen') && preserved) {
            lastTouchSelectionAt = Date.now();
            scheduleSelectionCapture(TOUCH_SELECTION_CAPTURE_MS, {
                hideOnFailure: false,
                preserved,
            });
        }
    }, { passive: true });
    document.addEventListener('contextmenu', event => {
        if (Date.now() < suppressMessageCopyClickUntil) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (event.target?.closest?.('.mes[mesid] .mes_text')) {
            if (selectionGestureActive) {
                selectionNeedsCapture = true;
                return;
            }
            const preserved = captureSelectionState();
            scheduleSelectionCapture(
                touchSelectionRecentlyActive() ? TOUCH_SELECTION_CAPTURE_MS : 220,
                { hideOnFailure: false, preserved },
            );
        }
    });
    document.addEventListener('selectionchange', () => {
        const currentSelection = captureSelectionState();
        if (selectionGestureActive || selectionTouchActive) {
            selectionNeedsCapture = true;
            preservedGestureSelection = currentSelection || preservedGestureSelection;

            // Keep tracking the range during a drag. Release events (including
            // touchend after native pointercancel) open the menu immediately.
            return;
        }
        // mouseup already opened the desktop menu at the real pointer position.
        // Ignore the trailing selectionchange that otherwise redraws it using
        // an unreliable browser range rectangle near the left edge.
        if (
            lastDesktopSelectionPlacement
            && Date.now() - lastDesktopSelectionAt < 1500
            && !touchSelectionRecentlyActive()
        ) return;
        // A desktop selection can briefly report as collapsed while the mouse
        // button is released. Keep the existing pill through that transient state.
        const preserved = captureSelectionState();
        if (preserved) {
            const isTouchSelection = touchSelectionRecentlyActive();
            if (isTouchSelection) lastTouchSelectionAt = Date.now();
            scheduleSelectionCapture(
                isTouchSelection ? TOUCH_SELECTION_CAPTURE_MS : 100,
                { hideOnFailure: false, preserved },
            );
        }
    });
    window.addEventListener('resize', hideSelectionButton);
}

function showMessageCopyMenu(messageId) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (settings.messageLongPressCopyEnabled === false) return;
    const message = liveContext().chat?.[Number(messageId)];
    const record = message && currentRecord(message);
    if (!message || !record) {
        notify('복사할 저장 번역본이 없어요.', 'warning');
        return;
    }
    if (document.querySelector('#verba-request-overlay')) return;
    const source = messageSource(message);
    const translation = String(record.translation || '');
    const overlay = document.createElement('div');
    overlay.id = 'verba-request-overlay';
    overlay.className = 'verba-overlay';
    if ('showPopover' in HTMLElement.prototype) overlay.setAttribute('popover', 'manual');
    overlay.innerHTML = `
        <section class="verba-modal verba-copy-modal" role="dialog" aria-modal="true">
            <header class="verba-modal-header">
                <strong>메시지 복사</strong>
                <button type="button" class="verba-close" aria-label="닫기">✕</button>
            </header>
            <small>복사할 형식을 선택하세요.</small>
            <div class="verba-copy-options">
                <button type="button" class="menu_button" data-copy="translation">번역문만</button>
                <button type="button" class="menu_button" data-copy="source">영어 원문만</button>
                <button type="button" class="menu_button" data-copy="both">원문 + 번역문</button>
            </div>
        </section>`;
    const close = () => {
        try {
            overlay.hidePopover?.();
        } catch {
            // It may already be closed.
        }
        overlay.remove();
    };
    overlay.querySelector('.verba-close').addEventListener('click', close);
    overlay.querySelectorAll('[data-copy]').forEach(button => {
        button.addEventListener('click', async () => {
            const format = button.dataset.copy;
            const value = format === 'source'
                ? source
                : format === 'both'
                    ? `원문\n${source}\n\n번역문\n${translation}`
                    : translation;
            try {
                await copyText(value);
                close();
                notify('메시지를 복사했어요.', 'success');
            } catch (error) {
                reportError('message-copy', error, `메시지 복사 실패: ${errorText(error)}`);
            }
        });
    });
    overlay.addEventListener('click', event => {
        if (event.target === overlay) close();
    });
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') close();
    });
    document.documentElement.append(overlay);
    try {
        overlay.showPopover?.();
    } catch {
        // Fixed-position fallback.
    }
}

function cancelMessageCopyHold() {
    clearTimeout(messageCopyHoldTimer);
    messageCopyHoldTimer = null;
    messageCopyPointerId = null;
    messageCopyStart = null;
}

function pointHitsRenderedText(container, x, y) {
    if (!container) return false;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            const style = globalThis.getComputedStyle?.(parent);
            if (style && (style.display === 'none' || style.visibility === 'hidden')) {
                return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
        },
    });
    const range = document.createRange();
    let node;
    while ((node = walker.nextNode())) {
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
            if (x >= rect.left - 2 && x <= rect.right + 2 && y >= rect.top - 2 && y <= rect.bottom + 2) {
                range.detach?.();
                return true;
            }
        }
    }
    range.detach?.();
    return false;
}

function setupMessageCopyHold() {
    document.addEventListener('pointerdown', event => {
        if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
        if (settings.messageLongPressCopyEnabled === false) {
            messageCopyHoldShown = false;
            cancelMessageCopyHold();
            return;
        }
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const messageElement = event.target?.closest?.('.mes[mesid]');
        const messageText = event.target?.closest?.('.mes_text');
        const interactive = event.target?.closest?.(
            'button, a, input, textarea, select, [contenteditable="true"], .mes_buttons, .extraMesButtons, #verba-selection-actions, #verba-selection-more-menu',
        );
        const startedOnText = messageText && pointHitsRenderedText(messageText, event.clientX, event.clientY);
        if (!messageElement || interactive || startedOnText || document.querySelector('#verba-request-overlay')) {
            cancelMessageCopyHold();
            return;
        }
        const messageId = Number(messageElement.getAttribute('mesid'));
        const message = liveContext().chat?.[messageId];
        if (!Number.isInteger(messageId) || !message || !currentRecord(message)) {
            cancelMessageCopyHold();
            return;
        }

        cancelMessageCopyHold();
        messageCopyPointerId = event.pointerId;
        messageCopyStart = { x: event.clientX, y: event.clientY };
        messageCopyHoldShown = false;
        messageCopyHoldTimer = setTimeout(() => {
            messageCopyHoldTimer = null;
            if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
            if (settings.messageLongPressCopyEnabled === false) return;
            const latest = liveContext().chat?.[messageId];
            if (!messageElement.isConnected || latest !== message || !currentRecord(latest)) return;
            selectionSnapshot = null;
            hideSelectionButton();
            globalThis.getSelection?.()?.removeAllRanges?.();
            messageCopyHoldShown = true;
            showMessageCopyMenu(messageId);
            try {
                navigator.vibrate?.(20);
            } catch {
                // 진동을 지원하지 않는 환경에서는 메뉴만 표시한다.
            }
        }, 420);
    }, { passive: true });

    document.addEventListener('pointermove', event => {
        if (event.pointerId !== messageCopyPointerId || !messageCopyStart) return;
        if (Math.hypot(event.clientX - messageCopyStart.x, event.clientY - messageCopyStart.y) > 9) {
            messageCopyHoldShown = false;
            cancelMessageCopyHold();
        }
    }, { passive: true });

    const finishHold = event => {
        if (event.pointerId !== messageCopyPointerId) return;
        const opened = messageCopyHoldShown;
        cancelMessageCopyHold();
        messageCopyHoldShown = false;
        if (opened) suppressMessageCopyClickUntil = Date.now() + 180;
    };
    document.addEventListener('pointerup', finishHold, { passive: true });
    document.addEventListener('pointercancel', finishHold, { passive: true });
    document.addEventListener('scroll', () => {
        messageCopyHoldShown = false;
        cancelMessageCopyHold();
    }, true);
    document.addEventListener('click', event => {
        if (Date.now() >= suppressMessageCopyClickUntil) return;
        suppressMessageCopyClickUntil = 0;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);
}

function syncInputOriginalChat() {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    const context = liveContext();
    let changed = false;
    for (const [id, message] of (context.chat || []).entries()) {
        const displayChanged = syncInputOriginalDisplay(message, Boolean(settings.showInputOriginal));
        if (displayChanged) changed = true;
        // Chat loading can redraw mes while the saved display field is intact.
        // Re-render owned originals even when no stored data needs changing.
        if (!displayChanged && !hasInputOriginalDisplay(message)) continue;
        const element = document.querySelector(`.mes[mesid="${id}"]`);
        if (element && !element.querySelector('.edit_textarea')) updateMessageBlock(id, message);
    }
    if (changed) scheduleChatSave(context.chat);
}

function refreshTranslationClasses() {
    document.querySelectorAll('#chat .mes[mesid]').forEach(element => {
        const id = Number(element.getAttribute('mesid'));
        const message = liveContext().chat?.[id];
        if (isTranslationExtensionActive(EXTENSION_KEY)
            && syncInputOriginalDisplay(message, Boolean(settings.showInputOriginal))) {
            if (!element.querySelector('.edit_textarea')) updateMessageBlock(id, message);
            scheduleChatSave(liveContext().chat);
        }
        syncMessageTranslationButton(element, id, message);
        const record = message && currentRecord(message);
        const active = Boolean(record && message.extra?.display_text === record.translation);
        element.classList.toggle('verba-translation-active', active);
        element.querySelectorAll('.verba-copy-menu-button').forEach(button => button.remove());
        if (active && !element.classList.contains('verba-swipe-hold-active')) {
            const html = element.querySelector('.mes_text')?.innerHTML || '';
            const key = renderedTranslationKey(id, record);
            if (key && html.trim()) {
                renderedTranslationCache.set(key, html);
                lastRenderedTranslationByMessage.set(id, {
                    signature: storedRecordSignature(record),
                    record: { ...record },
                    html,
                });
            }
        }
    });
    scheduleSelectionHighlights();
}

function selectTranslationProfile(slot, expectedId = null) {
    const profile = configuredProfiles().find(item => item.slot === slot);
    if (!profile || (expectedId !== null && profile.id !== expectedId)) {
        notify('연결 프로필 설정이 바뀌었어요. 다시 선택해 주세요.', 'warning');
        return false;
    }
    settings.activeProfileSlot = profile.slot;
    saveSettings();
    refreshProfileToggleButton();
    notify(`번역 프로필 ${profile.slot}: ${profileDisplayName(profile.id)}`, 'success');
    return true;
}

function showTranslationProfileChoice() {
    const existing = document.querySelector('#verba-profile-choice');
    if (existing) {
        existing.querySelector('button:not(:disabled)')?.focus();
        return;
    }
    const configured = configuredProfiles();
    if (!configured.length) {
        notify('베르바 설정에서 연결 프로필을 먼저 선택해 주세요.', 'warning');
        return;
    }
    const current = configuredProfileCycle().slot;
    const menu = document.createElement('div');
    menu.id = 'verba-profile-choice';
    menu.className = 'verba-retranslate-target-menu';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', '베르바 번역 프로필 선택');
    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        document.removeEventListener('pointerdown', onOutside, true);
        document.removeEventListener('keydown', onKey, true);
        menu.remove();
    };
    const onOutside = event => { if (!menu.contains(event.target)) close(); };
    const onKey = event => { if (event.key === 'Escape') close(); };
    for (const slot of ['A', 'B', 'C']) {
        const profile = configured.find(item => item.slot === slot);
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'menu_button';
        option.disabled = !profile;
        option.textContent = `${slot}${slot === current ? ' ✓' : ''}`;
        option.title = profile ? `${slot}: ${profileDisplayName(profile.id)}` : `${slot}: 선택 가능한 연결 프로필이 없어요.`;
        option.setAttribute('aria-label', option.title);
        option.setAttribute('aria-pressed', String(slot === current));
        option.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (!profile) return;
            close();
            selectTranslationProfile(slot, profile.id);
        });
        menu.append(option);
    }
    (document.body || document.documentElement).append(menu);
    positionVerbaChoiceMenu(menu, document.querySelector('#verba-profile-toggle') || document.querySelector('#send_but'));
    requestAnimationFrame(() => {
        if (closed) return;
        document.addEventListener('pointerdown', onOutside, true);
        document.addEventListener('keydown', onKey, true);
        menu.querySelector('button[aria-pressed="true"]:not(:disabled)')?.focus();
    });
}

let verbaProfileSlashCommandRegistered = false;

function registerVerbaProfileSlashCommand() {
    if (verbaProfileSlashCommandRegistered) return;
    const { SlashCommandParser, SlashCommand } = liveContext();
    if (!SlashCommandParser?.addCommandObject || !SlashCommand?.fromProps) return;
    try {
        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'verba-profile',
            callback: () => {
                try {
                    showTranslationProfileChoice();
                } catch (error) {
                    reportError('profile-choice', error, `프로필 선택창을 열지 못했어요: ${errorText(error)}`);
                }
                return '';
            },
            returns: '빈 문자열. 번역 프로필 선택창을 엽니다.',
            helpString: '<div>베르바의 A·B·C 번역 프로필을 고릅니다. 현재 슬롯은 ✓로 표시되며, 미설정·중복 슬롯은 선택할 수 없습니다. 빠른답장에 <code>/verba-profile</code>만 입력하세요.</div>',
        }));
        verbaProfileSlashCommandRegistered = true;
    } catch (error) {
        console.error('[베르바] /verba-profile 등록 실패', error);
    }
}

function createProfileToggleButton() {
    const button = document.createElement('button');
    button.id = 'verba-profile-toggle';
    button.type = 'button';
    button.className = 'verba-input-icon verba-profile-toggle';
    const arrows = document.createElement('span');
    arrows.className = 'verba-profile-arrows';
    arrows.textContent = '⇄';
    arrows.setAttribute('aria-hidden', 'true');
    const badge = document.createElement('small');
    badge.className = 'verba-profile-slot';
    badge.textContent = 'A';
    button.append(arrows, badge);
    button.addEventListener('click', () => {
        const configured = configuredProfiles();
        if (configured.length < 2) {
            notify('설정에서 서로 다른 연결 프로필을 두 개 이상 선택해 주세요.', 'warning');
            return;
        }
        const currentIndex = configured.findIndex(profile => profile.slot === activeProfileSlot());
        selectTranslationProfile(configured[(currentIndex + 1) % configured.length].slot);
    });
    return button;
}

function refreshProfileToggleButton() {
    const button = document.querySelector('#verba-profile-toggle');
    if (!button) return;
    const profiles = configuredProfileCycle();
    const configured = configuredProfiles();
    const canSwitch = aiTranslationEngineEnabled() && configured.length >= 2;
    button.hidden = !canSwitch;
    button.querySelector('.verba-profile-slot').textContent = profiles.slot;
    button.classList.toggle('verba-profile-b', profiles.slot === 'B');
    button.classList.toggle('verba-profile-c', profiles.slot === 'C');
    const currentIndex = configured.findIndex(profile => profile.slot === profiles.slot);
    const nextSlot = canSwitch ? configured[(currentIndex + 1) % configured.length].slot : 'B';
    const title = canSwitch
        ? `현재 번역 프로필 ${profiles.slot}: ${profileDisplayName(profiles.active)} · 눌러 ${nextSlot}로 전환`
        : '설정에서 연결 프로필을 두 개 이상 선택하면 빠르게 전환할 수 있어요.';
    button.title = title;
    button.setAttribute('aria-label', title);
}

function refreshRetranslateButton() {
    refreshMessageTranslationButtons();
    const button = document.querySelector('#verba-retranslate-latest');
    if (!button) return;
    button.hidden = settings.autoOutput === false;
    const target = latestAssistantMessage();
    const activeControllers = activeTranslationControllers();
    const busy = activeControllers.length > 0;
    const cancelling = busy && activeControllers.every(controller => controller.signal.aborted);
    const failed = target
        ? failedOutputSignatures.get(target.id) === messageVersionSignature(target.message)
        : false;
    // Any active output, selection, or input translation makes this one global
    // cancel control. Disable it only during the brief abort cleanup.
    button.disabled = (!target && !busy) || cancelling;
    button.classList.toggle('verba-busy', busy);
    button.classList.toggle('verba-cancelling', cancelling);
    button.classList.toggle('verba-retry-needed', failed && !busy);
    const translated = target ? Boolean(currentRecord(target.message)) : false;
    button.title = cancelling
        ? '베르바 번역 취소 중'
        : busy
            ? '베르바 번역 중 · 눌러서 모두 취소'
            : failed || !translated
                ? '최근 아웃풋 번역 또는 다시 시도'
                : '아웃풋 재번역 · 최근/이전 선택';
    button.setAttribute('aria-label', button.title);
}

let outputActionPending = false;
let verbaSlashCommandRegistered = false;

async function runOutputAction() {
    const busy = activeTranslationControllers().length > 0;
    // Allow cancellation even while an earlier invocation awaits translation.
    // Otherwise keep one menu/requirements dialog or pending launch at a time.
    if (outputActionPending && !busy) return;
    if (!busy) outputActionPending = true;
    try {
        await retranslateLatestOutput();
    } catch (error) {
        console.error('[베르바] 아웃풋 버튼 실행 실패', error);
        reportError('output-action', error, `아웃풋 동작 실패: ${errorText(error)}`);
    } finally {
        if (!busy) outputActionPending = false;
    }
}

function registerVerbaSlashCommand() {
    if (verbaSlashCommandRegistered) return;
    const { SlashCommandParser, SlashCommand } = liveContext();
    if (!SlashCommandParser?.addCommandObject || !SlashCommand?.fromProps) {
        console.warn('[베르바] 슬래시 명령어 API가 없어 /verba를 등록하지 못했습니다.');
        return;
    }
    try {
        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'verba',
            callback: () => {
                // Finish immediately so this same Quick Reply remains usable
                // to cancel; runOutputAction handles asynchronous errors itself.
                void runOutputAction();
                return '';
            },
            returns: '빈 문자열. 번역 완료를 기다리지 않고 동작을 시작합니다.',
            helpString: '<div>동그라미 화살표와 동일: 번역 중이면 모두 취소, 최신 AI 메시지에 번역본이 없으면 번역/재시도, 번역본이 있으면 최근·이전·원문/번역본 선택 팝업을 엽니다. 빠른답장 내용에 <code>/verba</code>만 입력하세요.</div>',
        }));
        verbaSlashCommandRegistered = true;
    } catch (error) {
        console.error('[베르바] /verba 등록 실패', error);
    }
}

function createRetranslateButton() {
    const button = document.createElement('button');
    button.id = 'verba-retranslate-latest';
    button.type = 'button';
    button.hidden = settings.autoOutput === false;
    button.className = 'verba-input-icon';
    const glyph = document.createElement('span');
    glyph.className = 'verba-retranslate-glyph';
    glyph.textContent = '↻';
    glyph.setAttribute('aria-hidden', 'true');
    button.append(glyph);
    button.title = '아웃풋 번역 / 재번역';
    button.setAttribute('aria-label', button.title);
    button.addEventListener('click', runOutputAction);
    return button;
}

const pendingMessageActions = new WeakSet();
const boundMessageTranslationButtons = new WeakSet();

async function runMessageTranslationAction(event) {
    event.preventDefault();
    event.stopPropagation();
    if (settings.autoOutput !== false) return;
    const element = event.currentTarget.closest('.mes[mesid]');
    const id = Number(element?.getAttribute('mesid'));
    const message = liveContext().chat?.[id];
    if (!element || !Number.isInteger(id) || id < 0 || !isNameReplacementMessage(message)) return;
    const pending = pendingOutputs.get(id);
    if (pending) {
        abortPendingOutput(id, outputAbortReason('VERBA_OUTPUT_USER_CANCELLED', '사용자가 메시지 번역을 취소했습니다.', true));
        refreshRetranslateButton();
        return;
    }
    if (pendingMessageActions.has(message)) return;
    if (swipeTranslationJobs.has(id)) {
        notify('메시지가 변경 중이에요. 답변이 완성된 뒤 다시 눌러 주세요.', 'info');
        return;
    }
    pendingMessageActions.add(message);
    refreshMessageTranslationButtons();
    try {
        await runOutputTargetAction({ id, message }, event.currentTarget, true);
    } catch (error) {
        reportError('message-translation', error, `메시지 번역 실패: ${errorText(error)}`);
    } finally {
        pendingMessageActions.delete(message);
        refreshRetranslateButton();
    }
}

function syncMessageTranslationButton(element, id, message) {
    let button = element.querySelector('.verba-message-translate');
    const actions = element.querySelector('.mes_buttons');
    // SillyTavern's hidden message template has mesid="". Number('') is 0,
    // but the template must never acquire message 0's translation control.
    const rawId = String(element.getAttribute('mesid') ?? '').trim();
    if (!rawId || settings.autoOutput !== false || !actions || !Number.isInteger(id) || id < 0 || !isNameReplacementMessage(message) || !messageSource(message).trim()) {
        button?.remove();
        return;
    }
    if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'mes_button verba-message-translate';
        button.innerHTML = '<span class="verba-message-glyph fa-solid fa-rotate-right" aria-hidden="true"></span>';
    }
    // cloneNode / jQuery.clone copy markup but not native event listeners.
    // Track actual node identities rather than treating existing markup as bound.
    if (!boundMessageTranslationButtons.has(button)) {
        button.addEventListener('click', runMessageTranslationAction);
        boundMessageTranslationButtons.add(button);
    }
    const hint = actions.querySelector('.extraMesButtonsHint');
    if (button.parentElement !== actions || (hint && button.nextElementSibling !== hint)) {
        actions.insertBefore(button, hint || actions.firstChild);
    }
    const pending = pendingOutputs.get(id);
    const cancelling = Boolean(pending?.controller.signal.aborted);
    button.disabled = cancelling || (!pending && pendingMessageActions.has(message));
    button.classList.toggle('verba-busy', Boolean(pending));
    const title = cancelling ? '베르바 · 이 메시지 번역 취소 중'
        : pending ? '베르바 · 이 메시지 번역 중 · 눌러 취소'
            : currentRecord(message) ? '베르바 · 이 메시지 재번역' : '베르바 · 이 메시지 번역';
    if (button.title !== title) {
        button.title = title;
        button.setAttribute('aria-label', title);
    }
}

function refreshMessageTranslationButtons() {
    document.querySelectorAll('#chat .mes[mesid]').forEach(element => {
        const id = Number(element.getAttribute('mesid'));
        syncMessageTranslationButton(element, id, liveContext().chat?.[id]);
    });
}

function injectInputAction() {
    const sendButton = document.querySelector('#send_but');
    if (!sendButton) return;
    const legacyActions = document.querySelector('#verba-input-actions');
    const profileButton = document.querySelector('#verba-profile-toggle') || createProfileToggleButton();
    const button = document.querySelector('#verba-retranslate-latest') || createRetranslateButton();
    const targetParent = sendButton.parentElement;
    if (
        legacyActions
        || profileButton.parentElement !== targetParent
        || button.parentElement !== targetParent
    ) {
        sendButton.before(profileButton, button);
        legacyActions?.remove();
    }
    refreshProfileToggleButton();
    refreshRetranslateButton();
}

async function testConnection(button) {
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = '테스트 중…';
    try {
        if (googleFreeEngineEnabled()) {
            const translated = String(await translateGoogleFreeText('Hello, this is a translation test.', {
                sourceLanguage: 'en',
                targetLanguage: 'ko',
            })).trim();
            if (!translated) throw new Error('무료 Google 번역 테스트 결과가 비어 있습니다.');
            notify(`무료 Google 번역 연결 성공: ${translated}`, 'success');
            return;
        }

        if (!settings.profileId) {
            notify('먼저 연결 프로필을 선택해 주세요.', 'warning');
            return;
        }
        const profiles = configuredProfileCycle();
        const profileId = profiles.active;
        const profileSlot = profiles.slot;
        if (!profileId) throw new Error('테스트할 현재 연결 프로필이 없어요.');
        const source = '안녕하세요.';
        const expected = [{ id: 'seg_0000', type: 'user_input', text: source }];
        const targetGender = detectCharacterGender(currentCharacterReference()?.character);
        const identityContext = inputIdentitySpellingContext();
        const prompt = buildInputPrompt(source, settings, targetGender, identityContext);
        const response = await sendProfileRequest(prompt, {
            profileId,
            profileSlot,
            stage: 'connection-test',
        });
        const translated = String(parseSegmentResponse(extractResponseText(response), expected).get('seg_0000') || '').trim();
        if (!translated) throw new Error('테스트 응답이 비어 있습니다.');
        notify(`프로필 ${profileSlot} 연결 성공: ${translated}`, 'success');
    } catch (error) {
        if (!isAbort(error)) {
            const profiles = configuredProfileCycle();
            const profileId = profiles.active;
            const profileSlot = profiles.slot;
            reportError(
                'connection-test',
                error,
                googleFreeEngineEnabled()
                    ? `무료 Google 번역 연결 실패: ${errorText(error)}`
                    : `프로필 ${profileSlot} “${profileDisplayName(profileId)}” 연결 실패: ${errorText(error)}`,
            );
        }
    } finally {
        button.disabled = false;
        button.textContent = oldText;
    }
}

function renderNameLockManager() {
    const content = document.querySelector('#verba-name-lock-manager-content');
    if (!content) return;

    const groups = [{ isGlobal: true, characterName: '전역 이름', rows: mergeNameLocks(settings.globalNameLocks) }, ...allCharacterNameLockGroups()];
    const entryReference = currentCharacterReference();
    content.innerHTML = `
        ${nameLockEntryMarkup('verba', null, escapeHtml, { scope: 'global' })}
        ${nameLockEntryMarkup('verba', entryReference, escapeHtml)}
        <div class="verba-help">모든 캐릭터 카드에 저장된 베르바 이름을 불러옵니다. 일반 단어나 문장은 표시하지 않아요.</div>
        <div class="verba-name-lock-list">
            ${groups.length ? groups.map((group, groupIndex) => `
                <section class="verba-name-lock-group" data-group-index="${groupIndex}">
                    <header class="verba-name-lock-group-header">
                        <b>${escapeHtml(group.characterName)}</b>
                        <small>카드 ${group.isGlobal ? '전체' : group.reference.characterId + 1} · ${group.rows.length}개</small>
                    </header>
                    ${!group.rows.length ? '<div class="verba-help">등록된 전역 이름이 없어요.</div>' : ''}
                    ${group.rows.map((row, rowIndex) => `
                        <div class="verba-name-lock-row" data-row-index="${rowIndex}">
                            <div class="verba-name-lock-pair">
                                <b title="${escapeHtml(row.source)}">${escapeHtml(row.source)}</b>
                                <span aria-hidden="true">→</span>
                                <input type="text" class="text_pole verba-name-lock-edit" maxlength="120" value="${escapeHtml(row.target)}" aria-label="${escapeHtml(row.source)}의 고정 표기">
                            </div>
                            <div class="verba-name-lock-row-actions">
                                <button type="button" class="menu_button verba-name-lock-save">저장</button>
                                <button type="button" class="menu_button verba-name-lock-delete">삭제</button>
                            </div>
                        </div>`).join('')}
                </section>`).join('') : '<div class="verba-name-lock-empty">아직 어떤 캐릭터에도 고정한 이름이 없어요.</div>'}
        </div>
        <div class="verba-help">전역 이름의 등록·수정·삭제는 다음 번역부터 적용합니다. 새 이름은 위에서 직접 입력하거나 번역문에서 선택한 뒤 ‘이름으로 고정’으로 등록할 수 있어요. 현재 열린 캐릭터의 표기를 수정하면 현재 채팅의 기존 저장 번역도 함께 변경되며, 다른 캐릭터의 저장값은 카드에서만 수정됩니다.</div>`;

    bindNameLockEntry({
        content, prefix: 'verba', scope: 'global', save: saveGlobalNameLock,
        refresh: renderNameLockManager, notify, reportError,
    });

    bindNameLockEntry({
        content, prefix: 'verba', reference: entryReference,
        currentReference: currentCharacterReference, save: saveCharacterNameLock,
        refresh: renderNameLockManager, notify, reportError,
    });

    content.querySelectorAll('.verba-name-lock-group').forEach(groupElement => {
        const group = groups[Number(groupElement.dataset.groupIndex)];
        if (!group) return;
        groupElement.querySelectorAll('.verba-name-lock-row').forEach(rowElement => {
            const row = group.rows[Number(rowElement.dataset.rowIndex)];
            if (!row) return;
            const input = rowElement.querySelector('.verba-name-lock-edit');
            const saveButton = rowElement.querySelector('.verba-name-lock-save');
            const deleteButton = rowElement.querySelector('.verba-name-lock-delete');

            const save = async () => {
                const targetName = String(input.value || '').trim();
                saveButton.disabled = true;
                deleteButton.disabled = true;
                try {
                    if (group.isGlobal) await saveGlobalNameLock(row.source, targetName);
                    else await saveCharacterNameLock(row.source, targetName, group.reference);
                    const activeReference = currentCharacterReference();
                    const isCurrentCharacter = !group.isGlobal && activeReference?.character === group.reference.character;
                    const historyResult = isCurrentCharacter && targetName !== row.target
                        ? replaceNameAcrossChatTranslations(row.source, [row.target], targetName)
                        : { changedRecords: 0 };
                    renderNameLockManager();
                    const historyNotice = historyResult.changedRecords
                        ? ` 현재 채팅의 저장 번역본 ${historyResult.changedRecords}개도 변경했어요.`
                        : '';
                    notify(`${group.characterName} · ${row.source}의 표기를 “${targetName}”로 수정했어요.${historyNotice}`, 'success');
                } catch (error) {
                    reportError('name-lock-edit', error, `이름 수정 실패: ${errorText(error)}`);
                } finally {
                    if (saveButton.isConnected) saveButton.disabled = false;
                    if (deleteButton.isConnected) deleteButton.disabled = false;
                }
            };
            saveButton.addEventListener('click', save);
            input.addEventListener('keydown', event => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                save();
            });
            deleteButton.addEventListener('click', async () => {
                if (!globalThis.confirm?.(`${group.characterName}의 “${row.source} → ${row.target}” 이름 고정을 삭제할까요?`)) return;
                saveButton.disabled = true;
                deleteButton.disabled = true;
                try {
                    if (group.isGlobal) await deleteGlobalNameLock(row.source);
                    else await deleteCharacterNameLock(row.source, group.reference);
                    renderNameLockManager();
                    notify(`${group.characterName} · ${row.source}의 이름 고정을 삭제했어요.`, 'success');
                } catch (error) {
                    reportError('name-lock-delete', error, `이름 삭제 실패: ${errorText(error)}`);
                } finally {
                    if (saveButton.isConnected) saveButton.disabled = false;
                    if (deleteButton.isConnected) deleteButton.disabled = false;
                }
            });
        });
    });
}


function developerFlavorSettingsMarkup() {
    return `
                    <details id="verba-developer-mad-korean-lab" class="verba-tool-details">
                        <summary>🇰🇷 미친 한출의 맛 <small>문장 파괴 초월번역</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row">
                                <input type="checkbox" id="verba-developer-mad-korean-enabled" ${settings.developerMadKoreanOutputEnabled ? 'checked' : ''}>
                                <span>미친 한출의 맛 사용</span>
                            </label>
                            <div id="verba-developer-mad-korean-controls" class="${settings.developerMadKoreanOutputEnabled ? '' : 'verba-control-disabled'}">
                                <section class="verba-relationship-section">
                                    <label for="verba-developer-mad-korean-target-user-register">캐릭터 → USER</label>
                                    <select id="verba-developer-mad-korean-target-user-register" class="text_pole">
                                        ${DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerMadKoreanTargetToUserRegister === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>
                                </section>
                                <section class="verba-relationship-section">
                                    <label for="verba-developer-mad-korean-user-target-register">USER → 캐릭터</label>
                                    <select id="verba-developer-mad-korean-user-target-register" class="text_pole">
                                        ${DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerMadKoreanUserToTargetRegister === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>
                                </section>
                            </div>
                            <div class="verba-help verba-hongjin-help">
                                <span>사실·관계·강도는 유지하고 영문 구조를 버린 뒤, 처음부터 자연스러운 한국어로 씁니다.</span>
                                <span>두 사람의 말투를 방향별로 고정할 수 있으며 NPC 대사에는 적용하지 않습니다.</span>
                                <span><b>사용 중에는 켜 둔 김홍진의 맛·한캐의 맛도 함께 적용되고 나머지 프롬프트는 전송하지 않습니다. 기존 설정값은 유지됩니다.</b></span>
                            </div>
                        </div>
                    </details>

                    <details id="verba-developer-hongjin-lab" class="verba-tool-details">
                        <summary>🐯 김홍진의 맛 <small>캐릭터 음성 초월번역</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row">
                                <input type="checkbox" id="verba-developer-hongjin-enabled" ${settings.developerHongjinFlavorEnabled ? 'checked' : ''}>
                                <span>김홍진의 맛 사용</span>
                            </label>

                            <div id="verba-developer-hongjin-controls" class="${settings.developerHongjinFlavorEnabled ? '' : 'verba-control-disabled'}">
                                <div class="verba-help verba-hongjin-help">
                                    <span><b>고정 성격 프롬프트</b></span>
                                    <span>이 캐릭터는 능글맞고 장난기가 많은 성격이며 츤데레식, 능글맞은, 천박한 말투를 사용한다.</span>
                                    <span>원문의 사실·행동·관계는 유지하면서 TARGET CHARACTER 대사를 이 성격과 말투로 과감하게 재창작합니다.</span>
                                </div>

                                <label for="verba-developer-hongjin-transcreation">초월 의역 강도</label>
                                <select id="verba-developer-hongjin-transcreation" class="text_pole">
                                    ${DEVELOPER_HONGJIN_TRANSCREATION_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinTranscreation === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>

                                <label for="verba-developer-hongjin-profanity">욕설 농도</label>
                                <select id="verba-developer-hongjin-profanity" class="text_pole">
                                    ${DEVELOPER_HONGJIN_PROFANITY_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinProfanity === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>
                                <div class="verba-help">원문에 욕설이 없어도 캐릭터 말맛을 위해 감탄·강조·짜증·장난 자리에 욕설/비속어를 추가할 수 있습니다. 의미나 공격 대상을 새로 만들지는 않습니다.</div>

                                <label for="verba-developer-hongjin-teasing">능글거림·약올리기</label>
                                <select id="verba-developer-hongjin-teasing" class="text_pole">
                                    ${DEVELOPER_HONGJIN_TEASING_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinTeasing === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>

                                <label for="verba-developer-hongjin-vulgarity">천박한 말맛</label>
                                <select id="verba-developer-hongjin-vulgarity" class="text_pole">
                                    ${DEVELOPER_HONGJIN_VULGARITY_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinVulgarity === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>

                                <label for="verba-developer-hongjin-playfulness">장난기</label>
                                <select id="verba-developer-hongjin-playfulness" class="text_pole">
                                    ${DEVELOPER_HONGJIN_PLAYFULNESS_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinPlayfulness === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>

                                <label for="verba-developer-hongjin-age-band">연령대</label>
                                <select id="verba-developer-hongjin-age-band" class="text_pole">
                                    ${DEVELOPER_HONGJIN_AGE_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinAgeBand === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>
                                <div class="verba-help">대사의 어휘·호흡만 연령대에 맞춥니다. 20대 초반·후반은 무조건 현대적이고 캐주얼하게 말하며, 실제 나이·관계·호칭은 새로 만들지 않습니다.</div>

                                <label for="verba-developer-hongjin-oppa-frequency">자기 자신을 ‘오빠’라고 부르는 빈도</label>
                                <select id="verba-developer-hongjin-oppa-frequency" class="text_pole">
                                    ${DEVELOPER_HONGJIN_OPPA_FREQUENCY_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerHongjinOppaFrequency === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                </select>
                                <div class="verba-help">현재 캐릭터가 USER에게 직접 말할 때만 ‘내가’ 대신 ‘오빠가’처럼 자신을 지칭합니다. NPC·타인과의 대사에는 사용하지 않습니다.</div>

                                <div class="verba-help verba-hongjin-help">
                                    <span>E→K 아웃풋의 TARGET CHARACTER 직접 대사에만 적용합니다.</span>
                                    <span>서술·USER/NPC 대사·K→E 인풋에는 적용하지 않습니다.</span>
                                    <span>욕설/비속어/비꼼/장난은 추가할 수 있지만 새로운 사건·행동·관계·성적 의미·동의 변화·새로운 협박/비난 대상을 만들지는 않습니다.</span>
                                    <span><b>욕설 농도와 관계없이 여성혐오·여성 비하·성별 대상화 표현은 사용하지 않습니다.</b></span>
                                </div>
                            </div>
                        </div>
                    </details>`;
}

function generalSplitSettingsMarkup() {
    return `
<details id="verba-developer-output-split-lab" class="verba-tool-details">
                        <summary>분할 번역 <small>출력·전체 재번역</small></summary>
                        <div class="verba-tool-details-content">
                            <label for="verba-developer-output-split-count">동시 번역 분할 수</label>
                            <select id="verba-developer-output-split-count" class="text_pole">
                                ${[1, 2, 3].map(count => `<option value="${count}" ${Number(settings.developerOutputSplitCount) === count ? 'selected' : ''}>${count === 1 ? '분할 안 함' : `${count}분할`}</option>`).join('')}
                            </select>
                            <div class="verba-help">한출·홍진 등 현재 적용 중인 지침을 유지하며 원문을 나눠 동시에 번역합니다.</div>
                            <div class="verba-help">구간 수가 적으면 더 적게 나눕니다. 서버에 따라 3분할이 더 느릴 수 있고, 묶음 사이의 말투·용어가 달라질 수 있습니다. 선택한 AI 후검수는 모든 분할 번역이 끝난 뒤 한 번에 실행됩니다.</div>
                            <div class="verba-help">인풋·선택 재번역은 제외합니다. 선택한 분할 수를 적용합니다.</div>
                        </div>
                    </details>

                    `;
}

function generalRelationshipSettingsMarkup() {
    return `
<details id="verba-developer-relationship-lab" class="verba-tool-details">
                        <summary>말투·호칭 설정 <small>상대별 말투</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row">
                                <input type="checkbox" id="verba-developer-relationship-enabled" ${settings.developerRelationshipExperimentEnabled ? 'checked' : ''}>
                                <span>말투·호칭 설정 사용</span>
                            </label>
                            <div id="verba-developer-relationship-controls" class="${settings.developerRelationshipExperimentEnabled ? '' : 'verba-control-disabled'}">
                                <section class="verba-relationship-section">
                                    <label for="verba-developer-speech-distance">캐릭터 → USER 말투 거리감</label>
                                    <select id="verba-developer-speech-distance" class="text_pole">
                                        ${DEVELOPER_SPEECH_DISTANCE_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerSpeechDistance === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>
                                    <div class="verba-help verba-relationship-help">
                                        <span>현재 캐릭터의 직접 대사에만 적용합니다.</span>
                                        <span>한국어의 전반적인 말투 거리감을 원문 우선 / 격식적 / 공손한 편 / 편안한 편 / 매우 편안함 중에서 조절합니다.</span>
                                    </div>
                                </section>

                                <section class="verba-relationship-section">
                                    <div class="verba-relationship-section-title">청자별 말투 분리</div>

                                    <label for="verba-developer-target-user-register">캐릭터 → USER</label>
                                    <select id="verba-developer-target-user-register" class="text_pole">
                                        ${DEVELOPER_AUDIENCE_REGISTER_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerTargetToUserRegister === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>

                                    <label for="verba-developer-target-other-register">캐릭터 → 타인</label>
                                    <select id="verba-developer-target-other-register" class="text_pole">
                                        ${DEVELOPER_AUDIENCE_REGISTER_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerTargetToOtherRegister === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>

                                    <label for="verba-developer-user-target-register">USER → 캐릭터</label>
                                    <select id="verba-developer-user-target-register" class="text_pole">
                                        ${DEVELOPER_AUDIENCE_REGISTER_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerUserToTargetRegister === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>

                                    <label for="verba-developer-user-other-register">USER → 타인</label>
                                    <select id="verba-developer-user-other-register" class="text_pole">
                                        ${DEVELOPER_AUDIENCE_REGISTER_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerUserToOtherRegister === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>

                                    <div class="verba-help verba-relationship-help">
                                        <span>미설정이면 기존 말투 거리감과 프롬프트를 따릅니다.</span>
                                        <span>반말·존댓말은 선택한 화자와 청자의 직접 대화가 확실할 때만 적용합니다.</span>
                                        <span>청자가 애매하면 추측하지 않습니다.</span>
                                    </div>
                                </section>



                                <section class="verba-relationship-section">
                                    <div class="verba-relationship-section-title">캐릭터 → USER 호칭</div>

                                    <label for="verba-developer-target-user-address">호칭 고정</label>
                                    <input id="verba-developer-target-user-address" class="text_pole" type="text" maxlength="40" value="${escapeHtml(settings.developerTargetToUserAddress)}" placeholder="예: 누나 / 선배님 / 이름">

                                    <label for="verba-developer-target-user-address-strength">호칭 고정 강도</label>
                                    <select id="verba-developer-target-user-address-strength" class="text_pole">
                                        ${DEVELOPER_USER_ADDRESS_STRENGTH_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerTargetToUserAddressStrength === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>

                                    <div class="verba-help verba-relationship-help">
                                        <span><b>자연스럽게</b> · 장면 분위기와 한국어 자연스러움을 가장 우선합니다.</span>
                                        <span><b>우선 적용</b> · USER를 명확히 부르는 자리에서는 설정 호칭을 우선합니다.</span>
                                        <span><b>강하게 고정</b> · 명시적 호칭이 필요한 자리에서 설정 호칭 외의 당신/그쪽/너/다른 관계 호칭으로 바꾸지 않습니다.</span>
                                        <span>세 단계 모두 자연스러운 생략과 원문의 애칭·명시 호칭은 허용합니다.</span>
                                    </div>

                                    <label for="verba-developer-target-user-address-frequency">호칭 사용 빈도</label>
                                    <select id="verba-developer-target-user-address-frequency" class="text_pole">
                                        ${DEVELOPER_USER_ADDRESS_FREQUENCY_OPTIONS.map(option => `<option value="${option.value}" ${settings.developerTargetToUserAddressFrequency === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}
                                    </select>

                                    <div class="verba-help verba-relationship-help">
                                        <span><b>최소</b> · 정말 필요한 직접 호명 자리 위주로 사용합니다.</span>
                                        <span><b>자연스럽게</b> · 한국어에서 자연스러운 빈도로 사용합니다.</span>
                                        <span><b>자주</b> · 어색하지 않은 직접 호명 자리에서 설정 호칭을 더 적극적으로 사용합니다.</span>
                                        <span>어떤 단계도 모든 you를 호칭으로 바꾸지는 않습니다.</span>
                                    </div>
                                </section>

                                <section class="verba-relationship-section verba-relationship-notes">
                                    <div class="verba-help verba-relationship-help">
                                        <span>호칭을 비워두면 나이·성별만 보고 오빠/언니/형/누나 같은 관계 호칭을 추측하지 않습니다.</span>
                                        <span>입력한 호칭은 캐릭터가 현재 USER를 가리키는 것이 확실한 일반 2인칭에만 참고합니다.</span>
                                        <span>원문에 baby/sweetheart 같은 애칭·명시적 호칭·직함·이름이 있으면 원문 표현이 우선합니다.</span>
                                        <span>호칭 설정은 E→K 아웃풋의 현재 캐릭터 직접 대사에만 적용합니다.</span>
                                        <span>USER 말투는 AI 답변 속 USER의 직접 대사에 적용하며, 캐릭터에게 말할 때와 타인(NPC)에게 말할 때를 구분합니다. NPC가 하는 대사와 K→E 인풋에는 적용하지 않습니다.</span>
                                    </div>
                                </section>
                            </div>
                        </div>
                    </details>`;
}

function characterTranslationReferenceMarkup() {
    return `<details id="verba-translation-reference" class="verba-tool-details">
        <summary>번역 참고 설정 <small>캐릭터별</small></summary>
        <div class="verba-tool-details-content">
            <label for="verba-translation-reference-text">인물 관계·직책·용어</label>
            <textarea id="verba-translation-reference-text" data-translation-reference class="text_pole" rows="3" maxlength="2000" placeholder="번역에 필요한 짧은 설정을 적어 주세요."></textarea>
            <small data-translation-reference-status role="status"></small>
            <div class="verba-help">현재 캐릭터에 자동 저장되어 같은 캐릭터의 다른 채팅에서도 사용해요. 최대 2,000자이며, 비워 두면 보내지 않아요.</div>
        </div>
    </details>`;
}

function deepseekSettingsMarkup() {
    return `
        <details id="verba-deepseek-settings" class="verba-tool-details verba-deepseek-settings">
            <summary>딥식 플래시 전용 <small>전용 프롬프트</small></summary>
            <div class="verba-tool-details-content">
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-deepseek-enabled" ${settings.developerDeepseekKoreanEnabled ? 'checked' : ''}>
                    <span>딥식 플래시 전용 프롬프트 사용</span>
                </label>
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-second-translation-enabled" ${settings.developerSecondTranslationEnabled ? 'checked' : ''}>
                    <span>2차 번역</span>
                </label>
                <small>원문·초안·2차 재작성 지시만 보내 한 번 더 번역하고 최종본만 표시해요. 사용자 프롬프트와 취향 설정은 1차에서 적용하며, 2차에는 다시 보내지 않아요. 추가 시간과 API 사용량이 발생해요.</small>
            </div>
        </details>`;
}

function developerChuseokGalbwaeMarkup() {
    return `
        <details id="verba-chuseok-galbwae" class="verba-tool-details verba-chuseok-galbwae">
            <summary>🌕 추석 갈봬체 <small>개발자 · 기본 OFF</small></summary>
            <div class="verba-tool-details-content">
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-chuseok-galbwae-all" ${settings.chuseokGalbwaeScope === 'all' ? 'checked' : ''}>
                    <span>전체 갈봬체 <small>서술 + 대사 + **강조문**</small></span>
                </label>
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-chuseok-galbwae-dialogue-inner" ${settings.chuseokGalbwaeScope === 'dialogueInner' ? 'checked' : ''}>
                    <span>대사·**강조문**만 갈봬체 <small>그 외 서술 정상</small></span>
                </label>
                <div class="verba-help">개발자 모드에서만 작동합니다. 개발자 모드를 끄면 저장된 범위는 유지되지만 번역에는 적용되지 않아요. 둘 중 하나만 선택할 수 있으며, 켠 항목을 다시 끄면 갈봬체가 완전히 꺼집니다.</div>
                <div class="verba-help">켜져 있는 동안 미친 한출의 맛·김홍진의 맛·입력 프롬프트·표현 디테일 등 다른 스타일 지시는 전송하지 않는 배타 모드로 작동합니다. 모든 &lt;짝태그&gt; 안의 글씨에는 갈봬체를 적용하지 않으며 Inner_Info도 예외가 아닙니다. Info_panel·날짜·날씨·장소·이름·숫자·코드·태그 구조와 속성은 어느 옵션에서도 바꾸지 않습니다.</div>
                <div class="verba-help">대표 기준: “나 알아?” → “나를 아늕랴!!”처럼 죠캎식으로 발음·맞춤법·띄어쓰기·조사를 기괴하지만 읽히게 무너뜨립니다. 여기에 인터넷 처음 배운 할배 같은 결을 살짝 섞고, 씨발은 씨핤·씨핧·샤갈·쌱앐·쌰갈·시핣 계열로 바꿔요. 일부 요→료, 네·응→례와 ㄷㄷ·;;·ㅠㅠ도 랜덤하게 섞되 매번 도배하지 않습니다. **굵은 글씨**는 기호를 유지하고 안쪽 문장에 적용합니다.</div>
            </div>
        </details>`;
}

function developerSettingsMarkup() {
    return `
        <details id="verba-developer-settings" class="verba-tool-details verba-developer-settings">
            <summary>개발자 모드${settings.developerMode ? '' : ' <small>번호 입력</small>'}</summary>
            <div class="verba-tool-details-content">
                ${settings.developerMode ? `
                    ${developerChuseokGalbwaeMarkup()}
                    <details id="verba-developer-deepseek-review" class="verba-tool-details">
                        <summary>딥식 플래시 전용 후검수 <small>개발자 · 기본 OFF</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row"><input type="checkbox" data-post-review="deepseekTranslationese" ${settings.aiPostReview?.deepseekTranslationese === true ? 'checked' : ''}><span>딥식플 전용 직역투</span></label>
                            <div class="verba-help">개발자 모드와 딥식 플래시 전용 프롬프트를 모두 켠 상태에서 체크하면 작동합니다. 다른 후검수 항목과 함께 한 번에 검수하며, 대상이 있으면 API 요청이 1회 추가됩니다. 개발자 모드를 끄면 체크 상태는 보관하지만 이 검수는 실행하지 않아요.</div>
                        </div>
                    </details>
                    <button type="button" id="verba-developer-mode-off" class="menu_button verba-wide">개발자 모드 끄기</button>
                ` : `
                    <label for="verba-developer-code">개발자 번호</label>
                    <div class="verba-developer-code-row">
                        <input id="verba-developer-code" class="text_pole" type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="번호 입력">
                        <button type="button" id="verba-developer-mode-on" class="menu_button">활성화</button>
                    </div>
                `}
            </div>
        </details>`;
}

function syncDeveloperQualityControls(root = document.querySelector('#verba-settings')) {
    const qualityMaster = root?.querySelector('#verba-quality-audit-enabled');
    const qualityControls = root?.querySelector('#verba-quality-audit-controls');
    if (qualityMaster) qualityMaster.disabled = !POST_TRANSLATION_AI_REPAIR_ENABLED;
    if (qualityControls) {
        const enabled = POST_TRANSLATION_AI_REPAIR_ENABLED && Boolean(qualityMaster?.checked);
        qualityControls.classList.toggle('verba-control-disabled', !enabled);
        qualityControls.querySelectorAll('input').forEach(input => {
            input.disabled = !enabled;
        });
    }

    const madKoreanMaster = root?.querySelector('#verba-developer-mad-korean-enabled');
    const madKoreanControls = root?.querySelector('#verba-developer-mad-korean-controls');
    if (madKoreanControls) {
        const madKoreanEnabled = Boolean(madKoreanMaster?.checked);
        madKoreanControls.classList.toggle('verba-control-disabled', !madKoreanEnabled);
        madKoreanControls.querySelectorAll('select').forEach(control => {
            control.disabled = !madKoreanEnabled;
        });
    }

    const flavorMaster = root?.querySelector('#verba-korean-flavor-enabled');
    const flavorControls = root?.querySelector('#verba-korean-flavor-controls');
    if (flavorControls) {
        const flavorEnabled = Boolean(flavorMaster?.checked);
        flavorControls.classList.toggle('verba-control-disabled', !flavorEnabled);
        flavorControls.querySelectorAll('input, select').forEach(control => {
            control.disabled = !flavorEnabled;
        });
    }

    const relationshipMaster = root?.querySelector('#verba-developer-relationship-enabled');
    const relationshipControls = root?.querySelector('#verba-developer-relationship-controls');
    if (relationshipControls) {
        const relationshipEnabled = Boolean(relationshipMaster?.checked);
        relationshipControls.classList.toggle('verba-control-disabled', !relationshipEnabled);
        relationshipControls.querySelectorAll('input, select').forEach(control => {
            control.disabled = !relationshipEnabled;
        });
    }

    const hongjinMaster = root?.querySelector('#verba-developer-hongjin-enabled');
    const hongjinControls = root?.querySelector('#verba-developer-hongjin-controls');
    if (hongjinControls) {
        const hongjinEnabled = Boolean(hongjinMaster?.checked);
        hongjinControls.classList.toggle('verba-control-disabled', !hongjinEnabled);
        hongjinControls.querySelectorAll('input, select').forEach(control => {
            control.disabled = !hongjinEnabled;
        });
    }

    const englishFlavorMaster = root?.querySelector('#verba-english-flavor-enabled');
    const englishFlavorControls = root?.querySelector('#verba-english-flavor-controls');
    if (englishFlavorControls) {
        const englishFlavorEnabled = Boolean(englishFlavorMaster?.checked);
        englishFlavorControls.classList.toggle('verba-control-disabled', !englishFlavorEnabled);
        englishFlavorControls.querySelectorAll('input, select').forEach(control => {
            control.disabled = !englishFlavorEnabled;
        });
    }
}

function refreshSettingsPanelForDeveloperMode() {
    const panel = document.querySelector('#verba-settings');
    const current = panel?.querySelector('#verba-developer-settings');
    if (!panel || !current) return;

    const holder = document.createElement('div');
    holder.innerHTML = developerSettingsMarkup().trim();
    const replacement = holder.firstElementChild;
    if (!replacement) return;

    replacement.open = current.open;
    current.replaceWith(replacement);
    syncDeveloperQualityControls(panel);
    applySettingsVisibility(panel);
    renderQualityAuditStatus();
}

function enabledQualityAuditChecks() {
    const checks = [];
    if (settings.qualityAuditMeaning !== false) checks.push('meaning');
    if (settings.qualityAuditReferent !== false) checks.push('referent');
    if (settings.qualityAuditVoice !== false) checks.push('voice');
    if (settings.qualityAuditTranslationese !== false) checks.push('translationese');
    if (settings.qualityAuditContinuity !== false) checks.push('continuity');
    return checks;
}

function renderQualityAuditStatus() {
    const target = document.querySelector('#verba-quality-audit-status');
    if (target) target.textContent = POST_TRANSLATION_AI_REPAIR_ENABLED ? lastQualityAuditSummary : '일반 품질 검수 꺼짐';
}

function bindAutoOutputSetting(panel) {
    const input = panel.querySelector('#verba-auto-output');
    const status = panel.querySelector('#verba-auto-output-status');
    if (!input) return;
    const sync = () => {
        input.checked = settings.autoOutput;
        if (status) status.textContent = input.checked ? 'ON' : 'OFF';
    };
    sync();
    input.addEventListener('change', () => {
        settings.autoOutput = input.checked;
        if (settings.autoOutput === false) {
            automaticOutputLifecycle.discard();
            for (const timer of automaticTranslationTimers.values()) clearTimeout(timer);
            automaticTranslationTimers.clear();
        }
        sync();
        saveSettings();
        refreshRetranslateButton();
    });
}

function bindAutoInputSetting(panel) {
    const input = panel.querySelector('#verba-auto-input');
    const status = panel.querySelector('#verba-auto-input-status');
    if (!input) return;
    const sync = () => {
        input.checked = Boolean(settings.autoInput);
        if (status) status.textContent = input.checked ? 'ON' : 'OFF';
    };
    sync();
    input.addEventListener('change', () => {
        settings.autoInput = input.checked;
        sync();
        saveSettings();
    });
}

function customTranslatorInstructionPlaceholder(key) {
    return ({
        output: 'Example: Translate as fluent Korean prose and avoid literal English-shaped phrasing.',
        input: 'Example: Rewrite the input as natural conversational English.',
        selection: 'Example: Preserve the meaning but rewrite the selection more naturally and concisely.',
        name: 'Example: Treat differently spelled source names as different people.',
        consistency: 'Example: Keep names, titles and recurring terms consistent throughout the passage.',
        repair: 'Example: Repair only the broken portion without rewriting correct sentences.',
        quality: 'Example: Correct mistranslations and awkward calques while preserving the original facts.',
        flavor: 'Example: Apply the configured character voice clearly without changing scene facts.',
        other: 'Example: Follow the requested task exactly and preserve all protected elements.',
    })[key] || 'Write the instruction in plain English.';
}

function customTranslatorFieldMarkup(item) {
    const instruction = String(settings.customTranslatorTemplates?.[item.key] ?? '');
    const modified = settings.customTranslatorModified?.[item.key] === true;
    return `
        <section class="verba-prompt-slot verba-custom-translator-field" data-verba-custom-translator-section="${item.key}">
            <div class="verba-prompt-slot-head">
                <label for="verba-custom-translator-${item.key}">${escapeHtml(item.label)}</label>
                <span class="verba-custom-translator-state ${modified ? 'is-custom' : ''}" data-verba-custom-translator-state="${item.key}">${modified ? '커스텀 번역 지침 적용 중' : '내장 기본값 사용 중'}</span>
                <button type="button" class="menu_button verba-custom-translator-reset-one" data-verba-custom-translator-reset-key="${item.key}" title="이 항목을 최신 내장 기본값으로 복원">기본값</button>
            </div>
            <div class="verba-help verba-custom-translator-description">${escapeHtml(item.description)}</div>
            <textarea
                id="verba-custom-translator-${item.key}"
                class="text_pole"
                rows="5"
                spellcheck="false"
                data-verba-custom-translator-key="${item.key}"
                placeholder="${escapeHtml(customTranslatorInstructionPlaceholder(item.key))}"
            >${escapeHtml(instruction)}</textarea>
        </section>`;
}

function customTranslatorSettingsMarkup() {
    const fields = CUSTOM_TRANSLATOR_PROMPT_DEFINITIONS.filter(item => CUSTOM_TRANSLATOR_VISIBLE_KEYS.includes(item.key)).map(customTranslatorFieldMarkup).join('');
    return `
        <details id="verba-custom-translator" class="verba-tool-details verba-custom-translator">
            <summary>커스텀 번역기 <small>번역 지침 편집</small></summary>
            <div class="verba-tool-details-content">
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-custom-translator-enabled" ${settings.customTranslatorEnabled ? 'checked' : ''}>
                    <span>커스텀 번역기 사용</span>
                </label>
                <div class="verba-help verba-custom-translator-intro">각 칸에는 내부 처리 규칙을 제외한 <b>기존 영어 번역 지침 원문</b>이 표시됩니다. 편집한 내용은 해당 번역 지침만 교체하며 업데이트 후에도 유지됩니다. 이름·화자·현재 설정·원문·응답 형식은 베르바가 요청마다 자동으로 조립합니다. 두 맛은 각각 켰을 때만 적용되며, 김홍진의 맛은 캐릭터 대사에만 적용돼요. 이전 통합 말투 지침을 수정했다면 두 맛에 같은 내용이 이어지고, 이제 각각 편집할 수 있어요.</div>
                <div id="verba-custom-translator-controls" class="${settings.customTranslatorEnabled ? '' : 'verba-control-disabled'}">
                    ${fields}
                    <div class="verba-help">각 입력칸은 확대해서 편집할 수 있고, 확대창을 닫으면 자동 저장돼요.</div>
                    <button type="button" id="verba-custom-translator-reset" class="menu_button verba-wide">커스텀 번역기 전체 초기화</button>
                </div>
            </div>
        </details>`;
}

function syncCustomTranslatorControls(root = document.querySelector('#verba-settings')) {
    const enabled = Boolean(root?.querySelector('#verba-custom-translator-enabled')?.checked);
    const controls = root?.querySelector('#verba-custom-translator-controls');
    if (!controls) return;
    controls.classList.toggle('verba-control-disabled', !enabled);
    controls.querySelectorAll('textarea, button').forEach(control => {
        control.disabled = !enabled;
    });
}

function syncCustomTranslatorFieldState(root, key) {
    const state = root?.querySelector(`[data-verba-custom-translator-state="${key}"]`);
    if (!state) return;
    const modified = settings.customTranslatorModified?.[key] === true;
    state.textContent = modified ? '커스텀 번역 지침 적용 중' : '내장 기본값 사용 중';
    state.classList.toggle('is-custom', modified);
}

function settingsVisibilityMarkup() {
    const choices = SETTINGS_VISIBILITY_DEFINITIONS.map(({ key, label }) => `
        <label class="verba-visibility-choice">
            <input type="checkbox" data-verba-visibility-key="${key}" ${settings.settingsVisibility?.[key] !== false ? 'checked' : ''}>
            <span>${label}</span>
        </label>
    `).join('');
    return `
        <details id="verba-settings-visibility" class="verba-tool-details verba-settings-visibility">
            <summary>화면 구성 <small>표시할 기능 선택</small></summary>
            <div class="verba-tool-details-content">
                <div class="verba-help">체크를 끄면 해당 설정만 화면에서 숨겨져요. 기능과 저장값은 꺼지거나 초기화되지 않으며, 다시 표시하면 그대로 돌아옵니다.</div>
                <div class="verba-visibility-grid">${choices}</div>
                <div class="verba-visibility-actions">
                    <button type="button" id="verba-visibility-show-all" class="menu_button">전체 표시</button>
                    <button type="button" id="verba-visibility-hide-all" class="menu_button">전체 숨기기</button>
                </div>
            </div>
        </details>`;
}

function settingsSearchMarkup() {
    return `
        <section id="verba-settings-search" class="verba-settings-search" role="search">
            <label for="verba-settings-search-input">설정 검색</label>
            <div class="verba-settings-search-row">
                <input type="search" id="verba-settings-search-input" class="text_pole" placeholder="설정 이름·옵션·설명 검색" autocomplete="off" spellcheck="false">
                <button type="button" id="verba-settings-search-clear" class="menu_button" hidden>지우기</button>
            </div>
            <div id="verba-settings-search-status" class="verba-help" aria-live="polite">설정 이름과 하위 옵션, 설명을 검색해요.</div>
        </section>`;
}

function applySettingsVisibility(root = document.querySelector('#verba-settings')) {
    if (!root) return;
    settings.settingsVisibility = normalizedSettingsVisibility(settings.settingsVisibility);
    for (const { key, selector } of SETTINGS_VISIBILITY_DEFINITIONS) {
        const hidden = settings.settingsVisibility[key] === false;
        root.querySelectorAll(selector).forEach(element => {
            element.toggleAttribute('hidden', hidden);
            element.dataset.verbaUiHidden = hidden ? 'true' : 'false';
        });
        root.querySelectorAll(`[data-verba-visibility-key="${key}"]`).forEach(input => {
            if (input instanceof HTMLInputElement) input.checked = !hidden;
        });
    }
    if (root.querySelector('#verba-settings-search-input')?.value.trim()) {
        applySettingsSearch(root);
    }
}

function normalizedSettingsSearchText(value) {
    return String(value || '').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, ' ').trim();
}

function settingsSearchTargets(root) {
    return SETTINGS_VISIBILITY_DEFINITIONS
        .filter(({ key }) => key !== 'settingsSearch')
        .flatMap(({ label, selector }) => [...root.querySelectorAll(selector)].map(element => ({ element, label })));
}

function settingsSearchHaystack(element, label) {
    const attributes = [...element.querySelectorAll('[placeholder], [title], [aria-label]')]
        .flatMap(node => [node.getAttribute('placeholder'), node.getAttribute('title'), node.getAttribute('aria-label')])
        .filter(Boolean)
        .join(' ');
    return normalizedSettingsSearchText(`${label} ${element.textContent || ''} ${attributes}`);
}

function clearSettingsSearchHighlights(root) {
    root.querySelectorAll('mark.verba-settings-search-highlight').forEach(mark => {
        const parent = mark.parentNode;
        mark.replaceWith(document.createTextNode(mark.textContent || ''));
        parent?.normalize?.();
    });
}

function highlightSettingsSearchTokens(element, tokens) {
    const escaped = [...new Set(tokens)]
        .sort((left, right) => right.length - left.length)
        .map(token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .filter(Boolean);
    if (!escaped.length) return;
    const expression = new RegExp(escaped.join('|'), 'giu');
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent || parent.closest('mark, script, style, textarea, select, option, input, pre, [contenteditable="true"]')) {
                return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
        },
    });
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    nodes.forEach(textNode => {
        const value = textNode.nodeValue || '';
        expression.lastIndex = 0;
        const matches = [...value.matchAll(expression)];
        if (!matches.length) return;
        const fragment = document.createDocumentFragment();
        let offset = 0;
        matches.forEach(match => {
            const index = match.index ?? 0;
            if (index > offset) fragment.append(document.createTextNode(value.slice(offset, index)));
            const highlight = document.createElement('mark');
            highlight.className = 'verba-settings-search-highlight';
            highlight.textContent = match[0];
            fragment.append(highlight);
            offset = index + match[0].length;
        });
        if (offset < value.length) fragment.append(document.createTextNode(value.slice(offset)));
        textNode.replaceWith(fragment);
    });
}

function rememberSettingsSearchDetails(root) {
    settingsSearchTargets(root).forEach(({ element }) => {
        const details = element.tagName === 'DETAILS'
            ? [element, ...element.querySelectorAll('details')]
            : [...element.querySelectorAll('details')];
        details.forEach(detail => {
            if (!Object.hasOwn(detail.dataset, 'verbaSearchWasOpen')) {
                detail.dataset.verbaSearchWasOpen = detail.open ? 'true' : 'false';
            }
        });
    });
}

function resetSettingsSearch(root = document.querySelector('#verba-settings')) {
    if (!root) return;
    clearSettingsSearchHighlights(root);
    const input = root.querySelector('#verba-settings-search-input');
    const clear = root.querySelector('#verba-settings-search-clear');
    const status = root.querySelector('#verba-settings-search-status');
    if (input instanceof HTMLInputElement) input.value = '';
    if (clear) clear.hidden = true;
    if (status) status.textContent = '설정 이름과 하위 옵션, 설명을 검색해요.';
    settingsSearchTargets(root).forEach(({ element }) => {
        const details = element.tagName === 'DETAILS'
            ? [element, ...element.querySelectorAll('details')]
            : [...element.querySelectorAll('details')];
        details.forEach(detail => {
            if (Object.hasOwn(detail.dataset, 'verbaSearchWasOpen')) {
                detail.open = detail.dataset.verbaSearchWasOpen === 'true';
                delete detail.dataset.verbaSearchWasOpen;
            }
        });
    });
}

function applySettingsSearch(root = document.querySelector('#verba-settings')) {
    if (!root) return;
    clearSettingsSearchHighlights(root);
    const input = root.querySelector('#verba-settings-search-input');
    const clear = root.querySelector('#verba-settings-search-clear');
    const status = root.querySelector('#verba-settings-search-status');
    const query = normalizedSettingsSearchText(input?.value);
    const tokens = query.split(' ').filter(Boolean);
    if (!tokens.length) {
        resetSettingsSearch(root);
        applySettingsVisibility(root);
        return;
    }

    rememberSettingsSearchDetails(root);
    let matches = 0;
    settingsSearchTargets(root).forEach(({ element, label }) => {
        const matched = tokens.every(token => settingsSearchHaystack(element, label).includes(token));
        element.toggleAttribute('hidden', !matched);
        if (matched) element.dataset.verbaUiHidden = 'false';
        if (matched) matches += 1;
        const details = element.tagName === 'DETAILS'
            ? [element, ...element.querySelectorAll('details')]
            : [...element.querySelectorAll('details')];
        details.forEach(detail => {
            const detailText = normalizedSettingsSearchText(detail.textContent || '');
            detail.open = matched && tokens.every(token => detailText.includes(token));
        });
        if (matched) highlightSettingsSearchTokens(element, tokens);
    });
    if (clear) clear.hidden = false;
    if (status) status.textContent = matches ? `${matches}개 설정 묶음을 찾았어요.` : '일치하는 설정이 없어요.';
}

function bindSettingsSearch(root) {
    const input = root?.querySelector('#verba-settings-search-input');
    const clear = root?.querySelector('#verba-settings-search-clear');
    if (!(input instanceof HTMLInputElement)) return;
    const update = () => applySettingsSearch(root);
    input.addEventListener('input', update);
    input.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        resetSettingsSearch(root);
        applySettingsVisibility(root);
        input.focus();
    });
    clear?.addEventListener('click', () => {
        resetSettingsSearch(root);
        applySettingsVisibility(root);
        input.focus();
    });
}

function setAllSettingsVisibility(visible, root = document.querySelector('#verba-settings')) {
    settings.settingsVisibility = Object.fromEntries(
        SETTINGS_VISIBILITY_DEFINITIONS.map(({ key }) => [key, visible]),
    );
    if (!visible) resetSettingsSearch(root);
    applySettingsVisibility(root);
    saveSettings();
}

function injectSettingsPanel() {
    const existingPanels = [...document.querySelectorAll('#verba-settings, .verba-settings')];
    if (existingPanels.length) {
        const keep = existingPanels[0];
        existingPanels.slice(1).forEach(panel => panel.remove());
        characterTranslationReference.refresh();
        return keep;
    }

    const host = document.querySelector('#extensions_settings');
    if (!host) return;
    const panel = document.createElement('div');
    panel.id = 'verba-settings';
    panel.className = 'extension_container verba-settings';
    panel.innerHTML = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header verba-drawer-header">
                <div><b>베르바</b></div>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content" style="display: none;">
                ${settingsVisibilityMarkup()}
                ${settingsSearchMarkup()}

                <section id="verba-input-settings-group" class="verba-settings-section-group verba-auto-settings">
                    <h4 class="verba-settings-heading">자동번역</h4>
                    <label class="verba-check-row" for="verba-auto-output">
                        <input type="checkbox" id="verba-auto-output" ${settings.autoOutput ? 'checked' : ''}>
                        <span>답변 자동번역 <small>(외국어 → 한국어)</small></span>
                        <small id="verba-auto-output-status" aria-live="polite">${settings.autoOutput ? 'ON' : 'OFF'}</small>
                    </label>
                    <label class="verba-check-row" for="verba-auto-input">
                        <input type="checkbox" id="verba-auto-input" ${settings.autoInput ? 'checked' : ''}>
                        <span>전송 시 인풋 자동번역 <small>(한국어 → 영어)</small></span>
                        <small id="verba-auto-input-status" aria-live="polite">${settings.autoInput ? 'ON' : 'OFF'}</small>
                    </label>
                    <label class="verba-check-row" for="verba-show-input-original">
                        <input type="checkbox" id="verba-show-input-original" ${settings.showInputOriginal ? 'checked' : ''}>
                        <span>인풋 원문 함께 표시</span>
                    </label>
                    <div class="verba-help">영어 번역본 아래에 직접 쓴 원문을 함께 표시해요. AI에는 영어 번역본만 전송합니다. 켠 뒤 번역한 인풋부터 원문이 보관돼요.</div>
                    <details class="verba-tool-details">
                        <summary>자동번역 사용 안내</summary>
                        <div class="verba-tool-details-content">
                            <div class="verba-help"><b>답변:</b> 켜면 입력창 옆에 베르바 ↻ 버튼이 표시됩니다. 끄면 입력창 버튼은 숨겨지고 각 AI 메시지의 메뉴(···) 왼쪽에 나타나는 ↻로 원하는 답변을 번역할 수 있어요. 이미 시작한 번역은 계속 진행되며, 다시 켜면 이후 답변부터 자동 번역합니다. 한국어 중심 출력은 자동 번역하지 않아요.</div>
                            <div class="verba-help"><b>인풋:</b> 켜면 한국어 인풋을 영어로 바꾼 뒤 전송해요. 캐릭터 카드에 명시된 성별·대명사는 로컬에서 성별값만 확인하며, 카드 원문은 번역 AI에 보내지 않습니다. 실패하면 원문을 보내지 않고 생성을 중단합니다.</div>
                        </div>
                    </details>


</section>

                ${serverTranslationSettingsMarkup()}

                <details id="verba-profile-settings-group" class="verba-tool-details">
                    <summary>번역 엔진·연결 프로필 <small>A/B/C · 재시도</small></summary>
                    <div class="verba-tool-details-content">
                <label for="verba-translation-engine">번역 엔진</label>
                <select id="verba-translation-engine" class="text_pole">
                    <option value="ai" ${settings.translationEngine !== 'google-free' ? 'selected' : ''}>AI 연결 프로필</option>
                    <option value="google-free" ${settings.translationEngine === 'google-free' ? 'selected' : ''}>무료 Google 번역</option>
                </select>
                <div id="verba-translation-engine-note" class="verba-help"></div>

                <div id="verba-ai-profile-options">
                <label for="verba-profile">연결 프로필 A</label>
                <div class="verba-profile-row">
                    <select id="verba-profile" class="text_pole"></select>
                    <button type="button" id="verba-refresh-profiles" class="menu_button">새로고침</button>
                </div>

                <label for="verba-fallback-profile">연결 프로필 B <small>(선택)</small></label>
                <select id="verba-fallback-profile" class="text_pole"></select>

                <label for="verba-third-profile">연결 프로필 C <small>(선택)</small></label>
                <select id="verba-third-profile" class="text_pole"></select>
                <div class="verba-help">입력창 옆 ⇄ᴬ/⇄ᴮ/⇄ᶜ 버튼으로 설정된 프로필을 순서대로 직접 바꿀 수 있어요.</div>

                <label for="verba-max-tokens">번역 최대 출력 토큰</label>
                <input type="number" inputmode="numeric" min="1" step="1" id="verba-max-tokens" class="text_pole" value="${normalizedTranslationMaxTokens(settings.maxTokens)}">
                <div class="verba-help">번역 결과의 최대 길이예요. 기본 15,000이며 긴 번역이 잘릴 때 늘려주세요. 1차·2차와 서버 번역에 적용돼요.</div>

                <label for="verba-server-retry-limit">서버 오류 자동 재시도 횟수</label>
                <div class="verba-profile-fallback-time-row">
                    <input type="number" inputmode="numeric" min="0" step="1" id="verba-server-retry-limit" class="text_pole" value="${normalizedServerRetryLimit(settings.serverRetryLimit)}">
                    <span>회</span>
                </div>
                <div class="verba-help">최초 요청을 제외한 추가 재시도 횟수예요. 기본 5회, 0은 무제한이며 다음 번역 요청부터 적용돼요. 429·일시적 서버·연결 오류만 재시도하고, API 키·결제 오류는 중단해요.</div>
                <div class="verba-help">약 3→5→8→12→20초로 대기를 늘리며 이후에는 최대 20초씩 기다려요. 서버가 대기 시간을 알려주면 그 시간을 우선해요. 시간이 오래 걸려도 자동 종료하지 않으며, 취소 버튼으로 중단할 수 있어요.</div>

                <label class="verba-check-row">
                    <input type="checkbox" id="verba-auto-profile-fallback" ${settings.autoProfileFallback !== false ? 'checked' : ''}>
                    <span>번역 실패 시 다른 프로필 자동 사용</span>
                </label>
                <div class="verba-help">켜면 현재 프로필에 일시적 서버·네트워크·속도 제한 오류가 생겼을 때 나머지 프로필을 순서대로 임시 사용해요. 끄면 현재 선택한 프로필만 자동 재시도하고 B/C로 넘어가지 않습니다.</div>

                <label class="verba-check-row">
                    <input type="checkbox" id="verba-profile-race-enabled" ${settings.profileRaceEnabled === true ? 'checked' : ''}>
                    <span>지연 경주 방식</span>
                </label>
                <div class="verba-help">설정한 대기 시간이 지나도 응답이 끝나지 않으면 다음 프로필도 겹쳐 호출하고, 먼저 정상 완료된 번역만 사용해요. 프로필 자동 사용과 서로 다른 프로필 두 개 이상이 필요합니다.</div>
                <div id="verba-profile-race-options" class="verba-profile-race-options" ${settings.profileRaceEnabled === true && settings.autoProfileFallback !== false ? '' : 'hidden'}>
                    <label for="verba-profile-race-stagger-seconds">다음 프로필 동시 요청 대기</label>
                    <div class="verba-profile-race-time-row">
                        <input type="number" inputmode="numeric" min="5" max="180" step="1" id="verba-profile-race-stagger-seconds" class="text_pole" value="${normalizedProfileRaceStaggerSeconds()}">
                        <span>초</span>
                    </div>
                    <div class="verba-help">A 요청 후 입력한 시간이 지나면 B를, 다시 같은 시간이 지나면 C를 시작해요. 명확한 일시적 오류가 나면 기다리지 않고 다음 프로필을 즉시 호출합니다.</div>
                    <div class="verba-help">전체 시간 제한 없이 먼저 정상 완료되는 응답을 기다려요. 취소 버튼으로 중단할 수 있어요.</div>
                </div>
                </div>
                <button type="button" id="verba-test-profile" class="menu_button verba-wide">현재 번역 엔진 테스트</button>
                    </div>
                </details>

                <details id="verba-profile-stats" class="verba-tool-details">
                    <summary>프로필 성능 기록 <small>로컬 통계</small></summary>
                    <div class="verba-tool-details-content">
                        <div id="verba-profile-stats-content" class="verba-profile-stats-content"></div>
                        <div class="verba-help">평균은 아웃풋 번역 시작부터 화면 적용 또는 실패 종료까지의 전체 시간이며, 나머지는 프로필 내부 요청 기록이에요. 성능 기록은 브라우저 로컬 저장소에만 저장하며 번역할 때 SillyTavern 전체 설정 저장을 호출하지 않습니다.</div>
                        <button type="button" id="verba-reset-profile-stats" class="menu_button verba-wide">성능 기록 초기화</button>
                    </div>
                </details>

                <details id="verba-name-lock-manager" class="verba-name-lock-manager">
                    <summary>이름 고정 관리 <small>전역 · 캐릭터별 저장</small></summary>
                    <div id="verba-name-lock-manager-content" class="verba-name-lock-manager-content"></div>
                </details>

                <details id="verba-selection-settings-group" class="verba-tool-details">
                    <summary>선택 번역·메시지 도구 <small>태그 · 복사 · 드래그</small></summary>
                    <div class="verba-tool-details-content">
                <label class="verba-check-row">
                    <input type="checkbox" id="verba-selection-candidates" ${settings.selectionCandidates ? 'checked' : ''}>
                    <span>선택 재번역 후보 3개 미리보기</span>
                </label>
                <div class="verba-help">선택 재번역 결과를 바로 적용하지 않고, 의미는 같지만 표현이 조금씩 다른 후보 중 하나를 고를 수 있어요.</div>

                <label class="verba-check-row" for="verba-translate-tagged-content">
                    <input type="checkbox" id="verba-translate-tagged-content" ${settings.translateTaggedContent !== false ? 'checked' : ''}>
                    <span>&lt;태그&gt; 안 자연어 번역</span>
                    <small id="verba-translate-tagged-content-status" aria-live="polite">${settings.translateTaggedContent !== false ? 'ON' : 'OFF'}</small>
                </label>
                <div class="verba-help">기본 ON입니다. 끄면 HTML·커스텀 짝태그의 구조와 내부 자연어를 모두 원문 그대로 두고, 태그 밖의 본문만 번역해요. 코드·style·script·숨김 사고 태그는 이 설정과 관계없이 기존처럼 보호됩니다.</div>

                <label class="verba-check-row" for="verba-message-long-press-copy-enabled">
                    <input type="checkbox" id="verba-message-long-press-copy-enabled" ${settings.messageLongPressCopyEnabled !== false ? 'checked' : ''}>
                    <span>아웃풋 여백 길게 눌러 복사</span>
                    <small id="verba-message-long-press-copy-status" aria-live="polite">${settings.messageLongPressCopyEnabled !== false ? 'ON' : 'OFF'}</small>
                </label>
                <div class="verba-help">번역된 아웃풋의 글자가 없는 부분을 길게 누르면 복사 형식 메뉴를 열어요. 끄면 이 길게 누르기 동작만 비활성화됩니다.</div>


                <details id="verba-selection-menu-settings" class="verba-tool-details">
                    <summary>드래그 메뉴 구성 <small>버튼 수·기능 선택</small></summary>
                    <div class="verba-tool-details-content">
                        <label for="verba-selection-quick-count">바로 표시할 버튼 수</label>
                        <select id="verba-selection-quick-count" class="text_pole">
                            ${[2, 3, 4, 5].map(count => `
                                <option value="${count}" ${settings.selectionQuickCount === count ? 'selected' : ''}>${count}개</option>
                            `).join('')}
                        </select>
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-show-selection-name" ${settings.showSelectionName !== false ? 'checked' : ''}>
                            <span>이름으로 고정 메뉴에 포함</span>
                        </label>
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-show-selection-source" ${settings.showSelectionSource !== false ? 'checked' : ''}>
                            <span>원문 보기 메뉴에 포함</span>
                        </label>
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-show-selection-lock" ${settings.showSelectionLock !== false ? 'checked' : ''}>
                            <span>구간 잠금 메뉴에 포함</span>
                        </label>
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-show-selection-bundle" ${settings.showSelectionBundle !== false ? 'checked' : ''}>
                            <span>묶음 추가 메뉴에 포함</span>
                        </label>
                        <div class="verba-help">선택 부분 재번역을 포함해 지정한 개수까지만 바로 표시하고, 남은 기능은 ⋯을 누르면 세로로 열려요. 5개를 선택하면 모두 한 줄에 표시할 수 있습니다.</div>
                    </div>
                </details>
                    </div>
                </details>



                <details id="verba-current-rules" class="verba-tool-details verba-current-rules">
                    <summary>현재 적용 규칙 <small>API 호출 없음</small></summary>
                    <div class="verba-tool-details-content">
                        <div id="verba-current-rules-content"></div>
                    </div>
                </details>

                <details id="verba-prompt-presets" class="verba-tool-details verba-prompt-presets">
                    <summary>프롬프트 프리셋 <small id="verba-prompt-preset-count">${normalizedPromptPresets().length}개 저장</small></summary>
                    <div class="verba-tool-details-content">
                        <div class="verba-help">프리셋을 선택하면 즉시 적용됩니다. 선택된 프리셋이 있는 상태에서 ‘저장’을 누르면 현재 값으로 덮어쓰고, 선택된 프리셋이 없으면 새 프리셋으로 저장합니다.</div>

                        <select id="verba-prompt-preset-select" class="text_pole">
                            ${promptPresetSelectMarkup()}
                        </select>

                        <label for="verba-prompt-preset-name">프리셋 이름</label>
                        <input id="verba-prompt-preset-name" class="text_pole" type="text" maxlength="60" autocomplete="off" placeholder="예: 한국캐 기본 말투">

                        <label for="verba-prompt-preset-save-scope">저장 범위</label>
                        <select id="verba-prompt-preset-save-scope" class="text_pole">
                            <option value="prompts">프롬프트만</option>
                            <option value="prompts_translation">프롬프트 + 번역 설정</option>
                        </select>
                        <div class="verba-help">기존 프리셋은 ‘프롬프트만’으로 유지됩니다. ‘프롬프트 + 번역 설정’을 선택하면 번역 스타일과 개발자 기능 설정도 함께 저장·적용합니다.</div>

                        <div class="verba-prompt-preset-actions">
                            <button type="button" id="verba-prompt-preset-save" class="menu_button">저장</button>
                            <button type="button" id="verba-prompt-preset-new-start" class="menu_button">새로 시작</button>
                            <button type="button" id="verba-prompt-preset-favorite" class="menu_button" disabled>☆ 즐겨찾기</button>
                            <button type="button" id="verba-prompt-preset-rename" class="menu_button" disabled>이름 변경</button>
                            <button type="button" id="verba-prompt-preset-delete" class="menu_button" disabled>삭제</button>
                        </div>

                        <div class="verba-prompt-preset-fields">
                            <small>항상 저장</small>
                            <span>전체 번역 전역 · 모든 대사 공통 · 캐릭터 대사 전용 · NPC·USER 대사 전용 + 각 슬롯 ON/OFF</span>
                            <small>‘프롬프트 + 번역 설정’ 선택 시 추가 저장</small>
                            <span>번역 규칙 우선순위 · 번역 미세 조정 · 대사 말끝 · 표현 디테일 · 한캐/영캐의 맛 · 미친 한출 · 김홍진 · 관계/검수 · 현재 기본 번역 지침</span>
                            <small>저장하지 않음</small>
                            <span>연결 프로필 · 성능 통계 · 이름 고정 · 금지어 · 개발자 비밀번호/잠금 해제 · 기본 지침 전용 프리셋 목록 · 백업 · 디버그 · 캐시/임시 상태</span>
                        </div>

                        <details id="verba-prompt-preset-backups" class="verba-prompt-preset-backups">
                            <summary>최근 프롬프트 백업 <small id="verba-prompt-preset-backup-count">${normalizedPromptPresetBackups(settings.promptPresetBackups).length}/5</small></summary>
                            <div class="verba-prompt-preset-backup-content">
                                <div class="verba-help">4개 프롬프트를 수정한 뒤 10분 동안 추가 입력이 없으면 현재 내용과 슬롯 ON/OFF 상태를 자동으로 백업해요. 최근 5개만 보관하며, 복원하면 현재 4개 프롬프트가 해당 상태로 돌아갑니다.</div>
                                <button type="button" id="verba-prompt-preset-backup-now" class="menu_button verba-wide">지금 백업</button>
                                <div id="verba-prompt-preset-backup-list" class="verba-prompt-preset-backup-list"></div>
                            </div>
                        </details>
                    </div>
                </details>

                <details id="verba-prompt-slots" class="verba-tool-details verba-prompt-slots" ${settings.promptSlotsCollapsed ? '' : 'open'}>
                    <summary>프롬프트 입력창 <small>4개 한꺼번에 접기·펴기</small></summary>
                    <div class="verba-tool-details-content">
                <div class="verba-prompt-slot ${settings.globalPromptEnabled !== false ? '' : 'verba-prompt-slot-off'}" data-verba-prompt-slot="global">
                    <div class="verba-prompt-slot-head">
                        <label for="verba-global-prompt">전체 번역 전역 프롬프트</label>
                        <label class="verba-prompt-slot-toggle">
                            <input type="checkbox" id="verba-global-prompt-enabled" ${settings.globalPromptEnabled !== false ? 'checked' : ''}>
                            <span>${settings.globalPromptEnabled !== false ? 'ON' : 'OFF'}</span>
                        </label>
                    </div>
                    <textarea id="verba-global-prompt" class="text_pole" rows="5" placeholder="아웃풋 번역의 서술과 대사 모두에 적용할 문체·호칭·표현 규칙">${escapeHtml(settings.globalPrompt)}</textarea>
                    <div class="verba-help">아웃풋 E→K 번역에만 적용됩니다. 인풋 K→E 자동번역에는 이 프롬프트를 보내지 않습니다.</div>
                </div>

                <div class="verba-prompt-slot ${settings.allDialoguePromptEnabled !== false ? '' : 'verba-prompt-slot-off'}" data-verba-prompt-slot="all-dialogue">
                    <div class="verba-prompt-slot-head">
                        <label for="verba-all-dialogue-prompt">모든 대사 공통 프롬프트</label>
                        <label class="verba-prompt-slot-toggle">
                            <input type="checkbox" id="verba-all-dialogue-prompt-enabled" ${settings.allDialoguePromptEnabled !== false ? 'checked' : ''}>
                            <span>${settings.allDialoguePromptEnabled !== false ? 'ON' : 'OFF'}</span>
                        </label>
                    </div>
                    <textarea id="verba-all-dialogue-prompt" class="text_pole" rows="5" placeholder="모든 직접 대사에 공통 적용할 형식 규칙">${escapeHtml(settings.allDialoguePrompt)}</textarea>
                    <div class="verba-help">캐릭터·NPC·USER의 모든 직접 대사에 항상 적용해요. 대사 한영병기, 따옴표 형식처럼 화자와 무관한 공통 출력 형식은 여기에 입력하세요. 대사 병기 여부는 이 프롬프트(또는 전역 프롬프트)에서만 결정합니다.</div>
                </div>

                <div class="verba-prompt-slot ${settings.dialoguePromptEnabled !== false ? '' : 'verba-prompt-slot-off'}" data-verba-prompt-slot="dialogue">
                    <div class="verba-prompt-slot-head">
                        <label for="verba-dialogue-prompt">캐릭터 대사 전용 프롬프트</label>
                        <label class="verba-prompt-slot-toggle">
                            <input type="checkbox" id="verba-dialogue-prompt-enabled" ${settings.dialoguePromptEnabled !== false ? 'checked' : ''}>
                            <span>${settings.dialoguePromptEnabled !== false ? 'ON' : 'OFF'}</span>
                        </label>
                    </div>
                    <textarea id="verba-dialogue-prompt" class="text_pole" rows="5" placeholder="현재 캐릭터가 말한 대사에만 적용할 말투 규칙">${escapeHtml(settings.dialoguePrompt)}</textarea>
                    <div class="verba-help">아웃풋 전체 문맥에서 화자를 판단해 현재 캐릭터의 직접 대사에만 추가 적용해요. 캐릭터 고유 말투·어휘·표현 제한을 입력하는 칸이며, 한영병기 같은 공통 출력 형식은 모든 대사 공통 프롬프트에 입력하세요.</div>
                </div>

                <div class="verba-prompt-slot ${settings.otherDialoguePromptEnabled !== false ? '' : 'verba-prompt-slot-off'}" data-verba-prompt-slot="other-dialogue">
                    <div class="verba-prompt-slot-head">
                        <label for="verba-other-dialogue-prompt">NPC·USER 대사 전용 프롬프트</label>
                        <label class="verba-prompt-slot-toggle">
                            <input type="checkbox" id="verba-other-dialogue-prompt-enabled" ${settings.otherDialoguePromptEnabled !== false ? 'checked' : ''}>
                            <span>${settings.otherDialoguePromptEnabled !== false ? 'ON' : 'OFF'}</span>
                        </label>
                    </div>
                    <textarea id="verba-other-dialogue-prompt" class="text_pole" rows="5" placeholder="NPC·USER·기타 화자 대사에만 적용할 말투 규칙">${escapeHtml(settings.otherDialoguePrompt)}</textarea>
                    <div class="verba-help">현재 캐릭터가 아닌 NPC·USER·기타 화자의 직접 대사에만 추가 적용해요. NPC·USER 쪽 말투·어휘·표현 제한을 정하는 칸이며, 한영병기 같은 공통 출력 형식은 모든 대사 공통 프롬프트에 입력하세요.</div>
                </div>
                    </div>
                </details>

                ${customTranslatorSettingsMarkup()}

                <details id="verba-banned-words-group" class="verba-tool-details">
                    <summary>번역 금지어 <small>사용하지 않을 표현</small></summary>
                    <div class="verba-tool-details-content">
                <label for="verba-banned-words">번역 금지어</label>
                <textarea id="verba-banned-words" class="text_pole" rows="4" placeholder="bro=형, 형씨&#10;굳은살&#10;육봉">${escapeHtml(settings.bannedWords)}</textarea>
                <div class="verba-help">원문=금지 번역, 금지 번역 형식은 해당 원문의 번역에만 적용해요. 예: bro=형, 형씨. 쉼표 앞뒤 공백은 무시하며, 다른 규칙은 다음 줄에 적어 주세요. = 없는 줄은 원문과 관계없는 금지어예요. AI 후검수의 금지어 항목을 켜면 교정을 요청하고, 위반이 남은 수정안은 적용하지 않아요.</div>
                    </div>
                </details>


                <details id="verba-rule-priority-settings" class="verba-tool-details">
                    <summary>번역 규칙 우선순위 <small>위·아래로 정렬</small></summary>
                    <div class="verba-tool-details-content">
                        <div id="verba-rule-priority-list" class="verba-rule-priority-list"></div>
                        <div class="verba-help">위에 있는 규칙이 서로 충돌할 때 먼저 적용됩니다. 원문 정확성·보호 요소·금지어 규칙은 이 순서와 관계없이 항상 최우선이에요.</div>
                        <button type="button" id="verba-reset-rule-priority" class="menu_button verba-wide">기본 순서로 되돌리기</button>
                    </div>
                </details>

                <details id="verba-prompt-conflict-settings" class="verba-tool-details">
                    <summary>프롬프트 충돌 확인 <small id="verba-prompt-conflict-count">충돌 없음</small></summary>
                    <div class="verba-tool-details-content">
                        <div id="verba-prompt-conflict-content" class="verba-prompt-conflict-content"></div>
                        <div class="verba-help">전역·모든 대사 공통·캐릭터 전용·NPC·USER 전용 프롬프트에서 베르바가 명백한 충돌로 판단한 실제 문구를 보여줘요. 검사는 로컬에서만 하며 API를 호출하지 않습니다.</div>
                        <button type="button" id="verba-refresh-prompt-conflicts" class="menu_button verba-wide">지금 다시 확인</button>
                    </div>
                </details>

                ${generalSplitSettingsMarkup()}

                <details id="verba-translation-tuning" class="verba-tool-details">
                    <summary>번역 미세 조정 <small>관계 온도·현지화</small></summary>
                    <div class="verba-tool-details-content">
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-relation-temperature-enabled" ${settings.relationTemperatureEnabled !== false ? 'checked' : ''}>
                            <span>관계 온도·현지화 적용</span>
                        </label>
                        <div id="verba-fine-tuning-controls" class="verba-tuning-control-group ${settings.relationTemperatureEnabled !== false ? '' : 'verba-control-disabled'}">
                            <span class="verba-tuning-label">관계 온도</span>
                            ${tuningChoiceMarkup('verba-relation-temperature', RELATION_TEMPERATURE_OPTIONS, settings.relationTemperature)}
                            <div class="verba-help">대사의 어미·호칭·언어적 거리만 조절하며 원문에 없는 감정이나 관계는 만들지 않아요.</div>
                            <span class="verba-tuning-label">서술 현지화</span>
                            ${tuningChoiceMarkup('verba-narration-localization-level', LOCALIZATION_LEVEL_OPTIONS, settings.narrationLocalizationLevel)}
                            <div class="verba-help">원문 유지 → 약한 현지화 → 균형 → 자연스러운 한국어 → 네이티브 한국어 순으로 번역투를 줄이고 한국어식 문장 호흡과 어순을 강화해요.</div>
                            <span class="verba-tuning-label">대사 현지화</span>
                            ${tuningChoiceMarkup('verba-dialogue-localization-level', LOCALIZATION_LEVEL_OPTIONS, settings.dialogueLocalizationLevel)}
                            <div class="verba-help">단계가 높을수록 직역투를 줄이고 실제 한국어 화자처럼 어미·생략·호흡·구어 표현을 자연스럽게 다듬어요. 인명·지명·수치·사실관계는 두 설정 모두 그대로 보존합니다.</div>
                        </div>
                    </div>
                </details>

                <details id="verba-dialogue-ending-settings" class="verba-tool-details">
                    <summary>대사 말끝 취향 <small>선호·회피 표현</small></summary>
                    <div class="verba-tool-details-content">
                        <label for="verba-dialogue-ending-preferred">선호하는 말끝·표현</label>
                        <textarea id="verba-dialogue-ending-preferred" class="text_pole" rows="4" placeholder="한 줄에 하나씩 입력&#10;예: ~잖아&#10;~거든&#10;~지">${escapeHtml(settings.dialogueEndingPreferred)}</textarea>
                        <div class="verba-help">가능한 문맥에서 자연스럽게 우선 사용해요. 적어둔 표현을 모든 문장에 억지로 붙이지 않습니다.</div>

                        <label for="verba-dialogue-ending-avoid">피하고 싶은 말끝·표현</label>
                        <textarea id="verba-dialogue-ending-avoid" class="text_pole" rows="4" placeholder="한 줄에 하나씩 입력&#10;예: ~구나&#10;~군">${escapeHtml(settings.dialogueEndingAvoid)}</textarea>
                        <div class="verba-help">금지어처럼 절대 차단하지 않고, 같은 의미를 자연스럽게 표현할 수 있으면 다른 말끝을 우선해요.</div>

                        <label for="verba-dialogue-ending-strength">적용 강도</label>
                        <select id="verba-dialogue-ending-strength" class="text_pole">
                            <option value="light" ${settings.dialogueEndingStrength === 'light' ? 'selected' : ''}>약하게</option>
                            <option value="normal" ${settings.dialogueEndingStrength === 'normal' ? 'selected' : ''}>보통</option>
                            <option value="strong" ${settings.dialogueEndingStrength === 'strong' ? 'selected' : ''}>강하게</option>
                        </select>
                        <div class="verba-help">현재 캐릭터의 직접 대사에만 적용됩니다. NPC·USER 대사와 서술에는 적용하지 않아요. 의미·존댓말/반말·감정 강도·캐릭터성은 유지합니다.</div>

                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-dialogue-ending-repetition-reduction" ${settings.dialogueEndingRepetitionReduction !== false ? 'checked' : ''}>
                            <span>말끝 반복 줄이기</span>
                        </label>
                        <div class="verba-help">현재 캐릭터 대사 안에서 같은 말끝이 몰리지 않도록 지시하고, 최근 캐릭터 대사 번역에서 반복된 말끝이 있으면 다음 번역에서 의존도를 낮춰요. NPC·USER 대사는 분석·적용 대상에서 제외하며 후처리 치환은 하지 않습니다.</div>
                    </div>
                </details>

                <details id="verba-expression-detail" class="verba-tool-details verba-expression-detail">
                    <summary>표현 디테일 <small>강조·말끊김·비유</small></summary>
                    <div class="verba-tool-details-content">
                        <div class="verba-help">영어 아웃풋을 한국어로 옮길 때 원문에 이미 있는 강조 방식·말더듬·늘임·끊김·관용구·비유의 결을 어떻게 처리할지 정합니다. 아웃풋 E→K에만 적용되며 기본값은 모두 추가 지시 없음입니다.</div>

                        <label for="verba-expression-emphasis">강조 표현의 맛</label>
                        <select id="verba-expression-emphasis" class="text_pole">
                            <option value="default" ${settings.expressionEmphasisTaste === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                            <option value="source" ${settings.expressionEmphasisTaste === 'source' ? 'selected' : ''}>원문대로</option>
                            <option value="natural" ${settings.expressionEmphasisTaste === 'natural' ? 'selected' : ''}>자연스럽게</option>
                            <option value="active" ${settings.expressionEmphasisTaste === 'active' ? 'selected' : ''}>적극적으로</option>
                        </select>
                        <div class="verba-help">ALL CAPS, italics·bold, !!!, ?!, 반복 글자, 짧게 끊어 강조하는 리듬처럼 원문에 이미 있는 강세를 얼마나 또렷하게 살릴지 조절합니다. 원문에 없는 강조는 새로 만들지 않습니다.</div>

                        <label for="verba-expression-disfluency">말더듬·늘임·끊김 보존</label>
                        <select id="verba-expression-disfluency" class="text_pole">
                            <option value="default" ${settings.expressionDisfluencyTaste === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                            <option value="clean" ${settings.expressionDisfluencyTaste === 'clean' ? 'selected' : ''}>정리해서 번역</option>
                            <option value="natural" ${settings.expressionDisfluencyTaste === 'natural' ? 'selected' : ''}>자연스럽게 보존</option>
                            <option value="active" ${settings.expressionDisfluencyTaste === 'active' ? 'selected' : ''}>적극 보존</option>
                        </select>
                        <div class="verba-help">"I-I didn't…", "Nooo…", "Wait—what?" 같은 직접 대사의 말더듬·늘임·중간 끊김을 한국어에서 얼마나 남길지 정합니다. 원문에 없는 말더듬이나 끊김은 추가하지 않습니다.</div>

                        <label for="verba-expression-idiom">관용구·비유 처리 취향</label>
                        <select id="verba-expression-idiom" class="text_pole">
                            <option value="default" ${settings.expressionIdiomMetaphorTaste === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                            <option value="meaning" ${settings.expressionIdiomMetaphorTaste === 'meaning' ? 'selected' : ''}>뜻 중심</option>
                            <option value="balanced" ${settings.expressionIdiomMetaphorTaste === 'balanced' ? 'selected' : ''}>균형</option>
                            <option value="koreanized" ${settings.expressionIdiomMetaphorTaste === 'koreanized' ? 'selected' : ''}>한국식 네이티브화</option>
                            <option value="sourceCulture" ${settings.expressionIdiomMetaphorTaste === 'sourceCulture' ? 'selected' : ''}>원문화·비유 결 보존</option>
                        </select>
                        <div class="verba-help">영어 관용구·비유의 실제 뜻과 원래 이미지·문화적 결 사이에서 어느 쪽을 더 우선할지 정합니다. 한국식 네이티브화는 상황에 맞는 한국 속담·관용구·익숙한 비유가 있으면 적극적으로 치환하고, 딱 맞는 대응이 없을 때만 뜻 중심으로 자연스럽게 풉니다.</div>
                    </div>
                </details>


                ${generalRelationshipSettingsMarkup()}
                ${deepseekSettingsMarkup()}
                ${characterTranslationReferenceMarkup()}

                <details id="verba-korean-flavor" class="verba-tool-details verba-korean-flavor">
                        <summary>🍚 한캐의 맛 <small>한국어 말맛 커스텀</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row">
                                <input type="checkbox" id="verba-korean-flavor-enabled" ${settings.koreanFlavorEnabled ? 'checked' : ''}>
                                <span>한캐의 맛 사용</span>
                            </label>
                            <div class="verba-help">영어로 생성된 한국인 캐릭터의 아웃풋을 한국어로 번역할 때, 마치 처음부터 자연스러운 한국어로 출력된 것처럼 말맛을 복원합니다. 대사 호흡·주어 생략·욕설·감탄사·인터넷 말투 등을 한국인 캐릭터답게 조절합니다. 아웃풋 E→K에만 적용되며 인풋에는 적용되지 않습니다.</div>

                            <div id="verba-korean-flavor-controls" class="${settings.koreanFlavorEnabled ? '' : 'verba-control-disabled'}">
                                <label for="verba-korean-flavor-rhythm">대사 호흡 취향</label>
                                <select id="verba-korean-flavor-rhythm" class="text_pole">
                                    <option value="default" ${settings.koreanFlavorDialogueRhythm === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="short" ${settings.koreanFlavorDialogueRhythm === 'short' ? 'selected' : ''}>짧고 툭툭</option>
                                    <option value="balanced" ${settings.koreanFlavorDialogueRhythm === 'balanced' ? 'selected' : ''}>자연스러운 보통</option>
                                    <option value="smooth" ${settings.koreanFlavorDialogueRhythm === 'smooth' ? 'selected' : ''}>길고 매끄럽게</option>
                                </select>
                                <div class="verba-help">직접 대사의 문장 끊기와 이어짐만 조절하며 의미·강조·말투는 바꾸지 않습니다.</div>

                                <label for="verba-korean-flavor-pronoun">주어·대명사 생략 취향</label>
                                <select id="verba-korean-flavor-pronoun" class="text_pole">
                                    <option value="default" ${settings.koreanFlavorPronounOmission === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="preserve" ${settings.koreanFlavorPronounOmission === 'preserve' ? 'selected' : ''}>원문 지칭을 비교적 유지</option>
                                    <option value="natural" ${settings.koreanFlavorPronounOmission === 'natural' ? 'selected' : ''}>자연스러우면 생략</option>
                                    <option value="active" ${settings.koreanFlavorPronounOmission === 'active' ? 'selected' : ''}>한국어답게 적극 생략</option>
                                </select>
                                <div class="verba-help">지칭 대상이 헷갈리지 않는 범위에서만 생략하며, 누가 누구를 가리키는지는 절대 바꾸지 않습니다.</div>

                                <label for="verba-korean-flavor-profanity">욕설·거친 표현의 번역 결</label>
                                <select id="verba-korean-flavor-profanity" class="text_pole">
                                    <option value="default" ${settings.koreanFlavorProfanityTone === 'default' ? 'selected' : ''}>기본 · 원문 결 유지</option>
                                    <option value="dry" ${settings.koreanFlavorProfanityTone === 'dry' ? 'selected' : ''}>건조하게</option>
                                    <option value="blunt" ${settings.koreanFlavorProfanityTone === 'blunt' ? 'selected' : ''}>직설적·거칠게</option>
                                    <option value="lowSlang" ${settings.koreanFlavorProfanityTone === 'lowSlang' ? 'selected' : ''}>인터넷식 표현 적게</option>
                                    <option value="restrained" ${settings.koreanFlavorProfanityTone === 'restrained' ? 'selected' : ''}>비속어는 최소화</option>
                                </select>
                                <div class="verba-help">원문의 욕설 강도와 공격성은 그대로 보존하고, 같은 강도 안에서 한국어 표현의 결만 조절합니다.</div>

                                <label for="verba-korean-flavor-interjection">감탄사·추임새 취향</label>
                                <select id="verba-korean-flavor-interjection" class="text_pole">
                                    <option value="default" ${settings.koreanFlavorInterjectionTone === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="natural" ${settings.koreanFlavorInterjectionTone === 'natural' ? 'selected' : ''}>자연스러운 한국식 반응</option>
                                    <option value="restrained" ${settings.koreanFlavorInterjectionTone === 'restrained' ? 'selected' : ''}>담백하게</option>
                                    <option value="lively" ${settings.koreanFlavorInterjectionTone === 'lively' ? 'selected' : ''}>생동감 있게</option>
                                </select>
                                <div class="verba-help">원문에 실제 감탄사·추임새가 있을 때만 표현 방식을 조절하며 새 감탄사를 임의로 추가하지 않습니다.</div>

                                <label for="verba-korean-flavor-meme">인터넷 밈 농도</label>
                                <select id="verba-korean-flavor-meme" class="text_pole">
                                    <option value="default" ${settings.koreanFlavorMemeDensity === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="light" ${settings.koreanFlavorMemeDensity === 'light' ? 'selected' : ''}>살짝</option>
                                    <option value="natural" ${settings.koreanFlavorMemeDensity === 'natural' ? 'selected' : ''}>자연스럽게</option>
                                    <option value="active" ${settings.koreanFlavorMemeDensity === 'active' ? 'selected' : ''}>적극적으로</option>
                                </select>
                                <div class="verba-help">문맥과 캐릭터 말투에 맞을 때만 한국 인터넷식 밈·짤방체·온라인 구어 감각을 섞습니다. 원문에 없는 사건·감정·관계·농담을 새로 만들지는 않습니다.</div>

                                <label class="verba-check-row">
                                    <input type="checkbox" id="verba-korean-flavor-referent-repeat" ${settings.koreanFlavorReduceReferentRepetition ? 'checked' : ''}>
                                    <span>반복 지칭 줄이기</span>
                                </label>
                                <div class="verba-help">같은 문단·대사에서 이름·그는·그녀는 같은 지칭이 과하게 반복되면, 대상이 명확할 때만 생략하거나 문장을 자연스럽게 재구성합니다.</div>
                            </div>
                        </div>
                    </details>

                <details id="verba-english-flavor" class="verba-tool-details verba-english-flavor">
                        <summary>🗽 영캐의 맛 <small>영어권 캐릭터 말맛</small></summary>
                        <div class="verba-tool-details-content">
                            <label class="verba-check-row">
                                <input type="checkbox" id="verba-english-flavor-enabled" ${settings.englishFlavorEnabled ? 'checked' : ''}>
                                <span>영캐의 맛 사용</span>
                            </label>
                            <div class="verba-help">영어권 캐릭터의 영어 아웃풋을 한국어로 번역할 때, 한국어는 자연스럽게 유지하면서 영어권 특유의 대사 호흡·슬랭·욕설·감탄사·인터넷 문화를 어느 정도까지 살릴지 단계별로 조절합니다. 약한 단계는 한국어 자연화를 더 우선하고, 강한 단계일수록 영어권 캐릭터의 문화적 말맛을 더 선명하게 보존합니다. 아웃풋 E→K에만 적용되며 인풋에는 적용되지 않습니다.</div>

                            <div id="verba-english-flavor-controls" class="${settings.englishFlavorEnabled ? '' : 'verba-control-disabled'}">
                                <label for="verba-english-flavor-rhythm">대사 호흡 취향</label>
                                <select id="verba-english-flavor-rhythm" class="text_pole">
                                    <option value="default" ${settings.englishFlavorDialogueRhythm === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="short" ${settings.englishFlavorDialogueRhythm === 'short' ? 'selected' : ''}>짧고 툭툭</option>
                                    <option value="balanced" ${settings.englishFlavorDialogueRhythm === 'balanced' ? 'selected' : ''}>자연스러운 보통</option>
                                    <option value="smooth" ${settings.englishFlavorDialogueRhythm === 'smooth' ? 'selected' : ''}>길고 매끄럽게</option>
                                </select>
                                <div class="verba-help">영어 원문의 대사 호흡을 한국어에서 얼마나 또렷하게 살릴지 조절합니다. 한국어 문장은 자연스럽게 만들되, 영어권 캐릭터 특유의 끊김·이어짐·강조 리듬을 필요 이상으로 한국식으로 평준화하지 않습니다.</div>

                                <label for="verba-english-flavor-conversation">영어권 회화 자연화</label>
                                <select id="verba-english-flavor-conversation" class="text_pole">
                                    <option value="default" ${settings.englishFlavorConversationNaturalization === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="natural" ${settings.englishFlavorConversationNaturalization === 'natural' ? 'selected' : ''}>자연스럽게</option>
                                    <option value="active" ${settings.englishFlavorConversationNaturalization === 'active' ? 'selected' : ''}>적극적으로</option>
                                </select>
                                <div class="verba-help">영어 원문을 먼저 실제 영어권 회화의 발화 의도와 관용 표현으로 이해한 뒤 한국어로 옮깁니다. 자연스럽게 번역하되 영어권 캐릭터의 직설성·농담 방식·반응 감각을 한국인 캐릭터 말투처럼 바꿔버리지 않습니다.</div>

                                <label for="verba-english-flavor-slang">슬랭·구어체 농도</label>
                                <select id="verba-english-flavor-slang" class="text_pole">
                                    <option value="default" ${settings.englishFlavorSlangDensity === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="low" ${settings.englishFlavorSlangDensity === 'low' ? 'selected' : ''}>적게</option>
                                    <option value="natural" ${settings.englishFlavorSlangDensity === 'natural' ? 'selected' : ''}>자연스럽게</option>
                                    <option value="active" ${settings.englishFlavorSlangDensity === 'active' ? 'selected' : ''}>적극적으로</option>
                                </select>
                                <div class="verba-help">영어 원문의 slang·colloquial register를 한국어 번역에서 얼마나 강하게 살릴지 정합니다. 적게는 자연스러운 한국어 표현을 더 우선하고, 자연스럽게는 의미와 영어권 말맛을 균형 있게 유지하며, 적극적으로는 영어권 슬랭의 사회적·문화적 결을 가장 강하게 보존합니다.</div>

                                <label for="verba-english-flavor-profanity">영어권 욕설·거친 표현의 결</label>
                                <select id="verba-english-flavor-profanity" class="text_pole">
                                    <option value="default" ${settings.englishFlavorProfanityTone === 'default' ? 'selected' : ''}>기본 · 원문 결 유지</option>
                                    <option value="dry" ${settings.englishFlavorProfanityTone === 'dry' ? 'selected' : ''}>건조하게</option>
                                    <option value="blunt" ${settings.englishFlavorProfanityTone === 'blunt' ? 'selected' : ''}>직설적·거칠게</option>
                                    <option value="everyday" ${settings.englishFlavorProfanityTone === 'everyday' ? 'selected' : ''}>일상적인 영어 욕설</option>
                                    <option value="lowSlang" ${settings.englishFlavorProfanityTone === 'lowSlang' ? 'selected' : ''}>인터넷·밈식 표현 적게</option>
                                    <option value="restrained" ${settings.englishFlavorProfanityTone === 'restrained' ? 'selected' : ''}>비속어는 최소화</option>
                                </select>
                                <div class="verba-help">영어 원문의 욕설 강도·공격성·대상은 고정하고, 한국어로 옮겨도 영어권 캐릭터 특유의 건조함·직설성·일상적인 욕설 결이 살아 있도록 조절합니다.</div>

                                <label for="verba-english-flavor-interjection">감탄사·추임새 취향</label>
                                <select id="verba-english-flavor-interjection" class="text_pole">
                                    <option value="default" ${settings.englishFlavorInterjectionTone === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="natural" ${settings.englishFlavorInterjectionTone === 'natural' ? 'selected' : ''}>자연스러운 영어권 반응</option>
                                    <option value="restrained" ${settings.englishFlavorInterjectionTone === 'restrained' ? 'selected' : ''}>담백하게</option>
                                    <option value="lively" ${settings.englishFlavorInterjectionTone === 'lively' ? 'selected' : ''}>생동감 있게</option>
                                </select>
                                <div class="verba-help">원문에 실제 영어권 감탄사·추임새가 있을 때만 그 반응의 문화적·캐릭터적 결을 살려 한국어로 옮깁니다. 새 감탄사나 감정은 임의로 추가하지 않습니다.</div>

                                <label for="verba-english-flavor-meme">인터넷 밈 농도</label>
                                <select id="verba-english-flavor-meme" class="text_pole">
                                    <option value="default" ${settings.englishFlavorMemeDensity === 'default' ? 'selected' : ''}>기본 · 추가 지시 없음</option>
                                    <option value="light" ${settings.englishFlavorMemeDensity === 'light' ? 'selected' : ''}>살짝</option>
                                    <option value="natural" ${settings.englishFlavorMemeDensity === 'natural' ? 'selected' : ''}>자연스럽게</option>
                                    <option value="active" ${settings.englishFlavorMemeDensity === 'active' ? 'selected' : ''}>적극적으로</option>
                                </select>
                                <div class="verba-help">영어 원문에 온라인·밈 감각이 있을 때 어느 정도까지 영어권 인터넷 문화의 레퍼런스와 반응 구조를 남길지 조절합니다. 살짝은 자연스러운 한국어 전달을 더 우선하고, 자연스럽게는 균형, 적극적으로는 영어권 인터넷 문화와 밈의 결을 가장 강하게 살립니다.</div>

                                <label class="verba-check-row">
                                    <input type="checkbox" id="verba-english-flavor-referent-repeat" ${settings.englishFlavorReduceReferentRepetition ? 'checked' : ''}>
                                    <span>지칭 반복 줄이기</span>
                                </label>
                                <div class="verba-help">영어 원문의 이름·he/she·you 같은 지칭을 한국어에서 읽기 자연스럽게 정리하되, 영어권 캐릭터의 명시적인 주어·대조가 말맛에 필요한 경우에는 함부로 지우지 않습니다.</div>

                            </div>
                        </div>
                    </details>

                ${developerFlavorSettingsMarkup()}

                <details id="verba-beginner-character-guide" class="verba-tool-details verba-beginner-character-guide">
                    <summary>신입 챗시 전용 <small>캐릭터 간편 설정 · 기본 OFF</small></summary>
                    <div class="verba-tool-details-content">
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-beginner-character-enabled" ${settings.beginnerCharacterGuideEnabled ? 'checked' : ''}>
                            <span>신입 챗시용 캐릭터 설정 사용</span>
                        </label>
                        <div class="verba-help">아래에서 고른 성격·말투·대화 태도·연령대를 현재 캐릭터 직접 대사 번역에 보조 프롬프트로 넣습니다. 기본은 꺼져 있어 기존 번역에는 영향이 없습니다.</div>

                        <div id="verba-beginner-character-controls" class="${settings.beginnerCharacterGuideEnabled ? '' : 'verba-control-disabled'}">
                            <section class="verba-beginner-group">
                                <b>캐릭터 성격 <small>복수 선택</small></b>
                                <div class="verba-beginner-choice-grid">
                                    ${BEGINNER_PERSONALITY_OPTIONS.map(option => `
                                        <label class="verba-beginner-choice">
                                            <input type="checkbox" data-verba-beginner-personality="${option.value}" ${settings.beginnerPersonalityTraits.includes(option.value) ? 'checked' : ''}>
                                            <span>${option.label}</span>
                                        </label>
                                    `).join('')}
                                </div>
                                <div class="verba-help">여러 개를 같이 골라도 됩니다. 서로 다른 면이 함께 선택되면 원문 상황에 맞는 성격 면을 우선해 말투에 반영합니다.</div>
                                <label for="verba-beginner-personality-custom">성격 직접 입력 <small>선택 보완용</small></label>
                                <textarea id="verba-beginner-personality-custom" class="text_pole" rows="2" maxlength="240" placeholder="예: 까칠하지만 은근히 정이 많고, 자존심이 세며 감정 표현이 서툼">${escapeHtml(settings.beginnerPersonalityCustom)}</textarea>
                                <div class="verba-help">프롬프트 문법 없이 평범한 문장으로 적으면 됩니다. 베르바가 말투 참고용 설명으로만 감싸서 사용합니다.</div>
                            </section>

                            <section class="verba-beginner-group">
                                <b>말투 <small>복수 선택</small></b>
                                <div class="verba-beginner-choice-grid">
                                    ${BEGINNER_SPEECH_STYLE_OPTIONS.map(option => `
                                        <label class="verba-beginner-choice">
                                            <input type="checkbox" data-verba-beginner-speech="${option.value}" ${settings.beginnerSpeechStyles.includes(option.value) ? 'checked' : ''}>
                                            <span>${option.label}</span>
                                        </label>
                                    `).join('')}
                                </div>
                                <div class="verba-help">문장 길이·건조함·부드러움·비꼼·구어체 같은 표면 화법을 고릅니다. 원문에 없는 감정이나 관계는 새로 만들지 않습니다.</div>
                                <label for="verba-beginner-speech-custom">말투 직접 입력 <small>선택 보완용</small></label>
                                <textarea id="verba-beginner-speech-custom" class="text_pole" rows="2" maxlength="240" placeholder="예: 말끝을 살짝 흘리듯 능글맞고 여유 있게, 너무 애교스럽지는 않게">${escapeHtml(settings.beginnerSpeechCustom)}</textarea>
                                <div class="verba-help">말투 느낌만 자연어로 적으면 됩니다. 원문 의미를 바꾸는 명령으로 사용하지 않습니다.</div>
                            </section>

                            <section class="verba-beginner-group">
                                <b>대화 태도 <small>복수 선택</small></b>
                                <div class="verba-beginner-choice-grid">
                                    ${BEGINNER_CONVERSATION_ATTITUDE_OPTIONS.map(option => `
                                        <label class="verba-beginner-choice">
                                            <input type="checkbox" data-verba-beginner-attitude="${option.value}" ${settings.beginnerConversationAttitudes.includes(option.value) ? 'checked' : ''}>
                                            <span>${option.label}</span>
                                        </label>
                                    `).join('')}
                                </div>
                                <div class="verba-help">상대에게 말을 거는 방식과 대화의 거리감만 조절합니다. 실제 친밀도·관계·호감·서열을 새로 만들거나 원문의 명령/질문/거절 강도를 바꾸지 않습니다.</div>
                            </section>

                            <section class="verba-beginner-group">
                                <label for="verba-beginner-age-band"><b>연령대</b></label>
                                <select id="verba-beginner-age-band" class="text_pole">
                                    ${BEGINNER_AGE_OPTIONS.map(option => `
                                        <option value="${option.value}" ${settings.beginnerAgeBand === option.value ? 'selected' : ''}>${option.label}</option>
                                    `).join('')}
                                </select>
                                <div class="verba-help">어휘의 성숙도와 대사 호흡만 참고합니다. 실제 나이·호칭·서열·관계 사실을 새로 만들지 않습니다.</div>
                            </section>

                            <div class="verba-help">사용자가 직접 적은 캐릭터 대사 전용 프롬프트가 가장 우선하며, 한캐의 맛·영캐의 맛은 문화권 표현 방식을 담당하고 이 설정은 성격·화법·대화 태도만 담당합니다.</div>
                        </div>
                    </div>
                </details>

                ${postReviewSettingsMarkup('verba', settings)}
                <details id="verba-debug-settings" class="verba-tool-details">
                    <summary>디버그 <small>최근 오류·번역 시간·1차 초안</small></summary>
                    <div class="verba-tool-details-content">
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-debug-mode" ${settings.debugMode ? 'checked' : ''}>
                            <span>디버그 모드</span>
                        </label>
                        <div class="verba-help">오류가 없어도 로그 복사로 현재 번역 대기·재시도 상태와 백그라운드 전환 기록을 확인할 수 있어요. 마지막 오류·응답 형식·보호 표식 복구 1건도 함께 기록합니다. 복구에 성공해도 원인과 결과를 복사할 수 있어요. 2차 번역을 사용하면 원문·1차 초안·2차 요청/응답·2차 결과도 로그에 포함돼요. 브라우저 기록은 끄거나 새로고침하면 지워지며, 서버 작업 기록은 로그 저장 시 다시 읽어올 수 있어요. 공유 전에 확인해 주세요. 서버 플러그인도 업데이트하면 서버 접수·답변 수신·번역 시작/완료 시각, API 요청별 시간·프로필·오류 분류, 릴레이 상태와 재연결 기록을 함께 볼 수 있어요. 문제를 재현하기 전에 디버그를 켜고, 성공하더라도 바로 로그를 저장해 주세요. 서버 상세 기록은 작업당 최대 256개, 브라우저 서버 연결 기록은 최대 500개이며 오래된 기록이 빠진 개수도 표시합니다. 서버 재시작 시 서버 메모리 기록은 사라집니다. 운영체제·프록시 로그는 별도예요.</div>
                        <label class="verba-check-row">
                            <input type="checkbox" id="verba-debug-full-source" ${sourceChangeTracer.diagnostics().fullTextEnabled ? 'checked' : ''} ${settings.debugMode ? '' : 'disabled'}>
                            <span>원문 변경 전·후 전체 기록 (선택)</span>
                        </label>
                        <div class="verba-help">디버그를 켠 뒤 이 옵션까지 켜면 변경 전·후 본문과 삭제/추가된 문장이 로그에 포함됩니다. 실제 본문은 최근 변경 8건만 메모리에 보관하며, 체크 상태만 기기에 저장됩니다. 한 번 켜면 직접 끌 때까지 새로고침 후에도 유지됩니다. 외부 공유 전 RP 내용을 반드시 확인해 주세요.</div>
                        <details class="verba-tool-details">
                            <summary>2차에 전달한 1차 초안</summary>
                            <div class="verba-tool-details-content">
                                <div class="verba-help">디버그를 켠 상태에서 2차에 전달한 가장 최근 초안 1건을 기록해요. 2차 완료·실패·취소 후에도 남으며, 디버그를 끄면 브라우저 기록을 지워요. 서버 작업의 초안은 로그 저장 시 다시 읽어올 수 있어요. 보호 표식은 전달 당시 그대로예요. 전체 초안이 로그에도 포함됩니다.</div>
                                <pre id="verba-first-translation-draft" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:24rem;overflow:auto;text-align:left;user-select:text">${escapeHtml(firstTranslationDraftText(lastFirstTranslationDraft))}</pre>
                                <button type="button" id="verba-copy-first-translation-draft" class="menu_button verba-wide" ${settings.debugMode && lastFirstTranslationDraft ? '' : 'disabled'}>1차 초안 복사</button>
                            </div>
                        </details>
                        <button type="button" id="verba-copy-last-debug" class="menu_button verba-wide" ${settings.debugMode ? '' : 'disabled'}>로그 복사</button>
                        <button type="button" id="verba-save-debug-file" class="menu_button verba-wide" ${settings.debugMode ? '' : 'disabled'}>로그 파일 저장</button>
                        <div class="verba-help">로그가 길거나 클립보드 복사가 막히면 TXT 파일로 저장할 수 있어요. 로그 복사에 실패해도 파일 다운로드로 전환합니다.</div>
                        <details class="verba-tool-details">
                            <summary>마지막 출력 번역 소요 시간</summary>
                            <div class="verba-tool-details-content">
                                <div class="verba-help">디버그를 켠 뒤 시작한 출력 번역·전체 재번역 1건만 기록합니다. 인풋·선택 재번역은 제외합니다. 끄거나 새로고침하면 지워집니다.</div>
                                <pre id="verba-output-timing">${escapeHtml(outputTimingText(outputTiming.latest()))}</pre>
                                <button type="button" id="verba-copy-output-timing" class="menu_button verba-wide" ${settings.debugMode && outputTiming.latest() ? '' : 'disabled'}>소요 시간 복사</button>
                            </div>
                        </details>
                    </div>
                </details>
                ${developerSettingsMarkup()}

            </div>
        </div>`;
    host.append(panel);
    bindSettingsSearch(panel);
    bindAutoInputSetting(panel);
    const showInputOriginal = panel.querySelector('#verba-show-input-original');
    showInputOriginal?.addEventListener('change', () => {
        settings.showInputOriginal = showInputOriginal.checked;
        pendingInputOriginal.reset();
        saveSettings();
        syncInputOriginalChat();
        refreshTranslationClasses();
    });
    characterTranslationReference.bind(panel);
    bindAutoOutputSetting(panel);
    bindServerTranslationSetting(panel);
    refreshProfileSelect();
    syncTranslationEngineUi(panel);
    renderNameLockManager();
    renderProfileStats();
    renderTranslationRuleOrder();
    renderPromptConflictInspector();
    renderQualityAuditStatus();

    const activateDeveloperMode = () => {
        const input = panel.querySelector('#verba-developer-code');
        const code = String(input?.value || '').trim();

        if (code !== DEVELOPER_ACCESS_CODE) {
            if (input) {
                input.value = '';
                input.focus();
            }
            notify('개발자 번호가 맞지 않아요.', 'error');
            return;
        }

        settings.developerMode = true;
        settings.developerAccessFingerprint = DEVELOPER_ACCESS_FINGERPRINT;
        saveSettings();
        refreshSettingsPanelForDeveloperMode();
        notify('개발자 모드를 활성화했어요.', 'success');
    };

    panel.addEventListener('click', event => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target) return;

        if (target.closest('#verba-visibility-show-all')) {
            setAllSettingsVisibility(true, panel);
            return;
        }

        if (target.closest('#verba-visibility-hide-all')) {
            setAllSettingsVisibility(false, panel);
            return;
        }

        if (target.closest('#verba-developer-mode-on')) {
            activateDeveloperMode();
            return;
        }
        if (target.closest('#verba-developer-mode-off')) {
            settings.developerMode = false;
            saveSettings();
            refreshSettingsPanelForDeveloperMode();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            notify('개발자 모드를 껐어요.', 'info');
            return;
        }

        const customTranslatorResetOne = target.closest('[data-verba-custom-translator-reset-key]');
        if (customTranslatorResetOne) {
            const key = String(customTranslatorResetOne.dataset.verbaCustomTranslatorResetKey || '');
            if (CUSTOM_TRANSLATOR_PROMPT_DEFINITIONS.some(item => item.key === key)) {
                settings.customTranslatorTemplates[key] = DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES[key];
                settings.customTranslatorModified[key] = false;
                const field = panel.querySelector(`[data-verba-custom-translator-key="${key}"]`);
                if (field instanceof HTMLTextAreaElement) field.value = DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES[key];
                syncCustomTranslatorFieldState(panel, key);
                saveSettings();
                notify('이 항목을 최신 내장 기본값으로 되돌렸어요.', 'success');
            }
            return;
        }

        if (target.closest('#verba-custom-translator-reset')) {
            settings.customTranslatorTemplates = { ...DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES };
            settings.customTranslatorModified = { ...DEFAULT_CUSTOM_TRANSLATOR_MODIFIED };
            panel.querySelectorAll('[data-verba-custom-translator-key]').forEach(field => {
                if (!(field instanceof HTMLTextAreaElement)) return;
                const key = String(field.dataset.verbaCustomTranslatorKey || '');
                field.value = DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES[key] || '';
                syncCustomTranslatorFieldState(panel, key);
            });
            saveSettings();
            notify('커스텀 번역기 설정을 모두 기본값으로 되돌렸어요.', 'success');
            return;
        }

    });

    panel.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        const target = event.target instanceof Element ? event.target : null;
        if (!target?.matches('#verba-developer-code')) return;
        event.preventDefault();
        activateDeveloperMode();
    });

    panel.addEventListener('change', event => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target) return;

        if (target.matches?.('[data-verba-visibility-key]') && target instanceof HTMLInputElement) {
            const key = String(target.dataset.verbaVisibilityKey || '');
            if (SETTINGS_VISIBILITY_DEFINITIONS.some(item => item.key === key)) {
                settings.settingsVisibility[key] = target.checked;
                if (key === 'settingsSearch' && !target.checked) resetSettingsSearch(panel);
                applySettingsVisibility(panel);
                saveSettings();
            }
            return;
        }

        if (target.id === 'verba-translate-tagged-content' && target instanceof HTMLInputElement) {
            settings.translateTaggedContent = target.checked;
            const status = panel.querySelector('#verba-translate-tagged-content-status');
            if (status) status.textContent = target.checked ? 'ON' : 'OFF';
            saveSettings();
            return;
        }

        if (target.id === 'verba-custom-translator-enabled' && target instanceof HTMLInputElement) {
            settings.customTranslatorEnabled = target.checked;
            syncCustomTranslatorControls(panel);
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-output-split-count' && target instanceof HTMLSelectElement) {
            settings.developerOutputSplitCount = [2, 3].includes(Number(target.value)) ? Number(target.value) : 1;
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-second-translation-enabled' && target instanceof HTMLInputElement) {
            settings.developerSecondTranslationEnabled = target.checked;
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-deepseek-enabled' && target instanceof HTMLInputElement) {
            settings.developerDeepseekKoreanEnabled = target.checked;
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-beginner-character-enabled' && target instanceof HTMLInputElement) {
            settings.beginnerCharacterGuideEnabled = target.checked;
            syncBeginnerCharacterGuideUi(panel);
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.matches?.('[data-verba-beginner-personality]') && target instanceof HTMLInputElement) {
            settings.beginnerPersonalityTraits = [...panel.querySelectorAll('[data-verba-beginner-personality]:checked')]
                .map(input => String(input.dataset.verbaBeginnerPersonality || ''))
                .filter(value => BEGINNER_PERSONALITY_OPTIONS.some(option => option.value === value));
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.matches?.('[data-verba-beginner-speech]') && target instanceof HTMLInputElement) {
            settings.beginnerSpeechStyles = [...panel.querySelectorAll('[data-verba-beginner-speech]:checked')]
                .map(input => String(input.dataset.verbaBeginnerSpeech || ''))
                .filter(value => BEGINNER_SPEECH_STYLE_OPTIONS.some(option => option.value === value));
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-beginner-personality-custom' && target instanceof HTMLTextAreaElement) {
            settings.beginnerPersonalityCustom = String(target.value || '').trim().slice(0, 240);
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-beginner-speech-custom' && target instanceof HTMLTextAreaElement) {
            settings.beginnerSpeechCustom = String(target.value || '').trim().slice(0, 240);
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.matches?.('[data-verba-beginner-attitude]') && target instanceof HTMLInputElement) {
            settings.beginnerConversationAttitudes = [...panel.querySelectorAll('[data-verba-beginner-attitude]:checked')]
                .map(input => String(input.dataset.verbaBeginnerAttitude || ''))
                .filter(value => BEGINNER_CONVERSATION_ATTITUDE_OPTIONS.some(option => option.value === value));
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-beginner-age-band' && target instanceof HTMLSelectElement) {
            settings.beginnerAgeBand = BEGINNER_AGE_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'unspecified';
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-developer-hongjin-enabled' && target instanceof HTMLInputElement) {
            settings.developerHongjinFlavorEnabled = target.checked;
            saveSettings();
            syncDeveloperQualityControls(panel);
            return;
        }

        if (target.id === 'verba-developer-mad-korean-enabled' && target instanceof HTMLInputElement) {
            settings.developerMadKoreanOutputEnabled = target.checked;
            saveSettings();
            syncDeveloperQualityControls(panel);
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-developer-mad-korean-target-user-register' && target instanceof HTMLSelectElement) {
            settings.developerMadKoreanTargetToUserRegister = DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'source';
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-developer-mad-korean-user-target-register' && target instanceof HTMLSelectElement) {
            settings.developerMadKoreanUserToTargetRegister = DEVELOPER_MAD_KOREAN_REGISTER_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'source';
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-developer-hongjin-transcreation' && target instanceof HTMLSelectElement) {
            settings.developerHongjinTranscreation = DEVELOPER_HONGJIN_TRANSCREATION_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'strong';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-hongjin-profanity' && target instanceof HTMLSelectElement) {
            settings.developerHongjinProfanity = DEVELOPER_HONGJIN_PROFANITY_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'natural';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-hongjin-teasing' && target instanceof HTMLSelectElement) {
            settings.developerHongjinTeasing = DEVELOPER_HONGJIN_TEASING_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'natural';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-hongjin-vulgarity' && target instanceof HTMLSelectElement) {
            settings.developerHongjinVulgarity = DEVELOPER_HONGJIN_VULGARITY_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'natural';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-hongjin-playfulness' && target instanceof HTMLSelectElement) {
            settings.developerHongjinPlayfulness = DEVELOPER_HONGJIN_PLAYFULNESS_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'natural';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-hongjin-age-band' && target instanceof HTMLSelectElement) {
            settings.developerHongjinAgeBand = DEVELOPER_HONGJIN_AGE_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'unspecified';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-hongjin-oppa-frequency' && target instanceof HTMLSelectElement) {
            settings.developerHongjinOppaFrequency = DEVELOPER_HONGJIN_OPPA_FREQUENCY_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'off';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-relationship-enabled' && target instanceof HTMLInputElement) {
            settings.developerRelationshipExperimentEnabled = target.checked;
            saveSettings();
            syncDeveloperQualityControls(panel);
            return;
        }

        if (target.id === 'verba-developer-speech-distance' && target instanceof HTMLSelectElement) {
            settings.developerSpeechDistance = DEVELOPER_SPEECH_DISTANCE_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'source';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-target-user-register' && target instanceof HTMLSelectElement) {
            settings.developerTargetToUserRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'unset';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-target-other-register' && target instanceof HTMLSelectElement) {
            settings.developerTargetToOtherRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'unset';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-user-target-register' && target instanceof HTMLSelectElement) {
            settings.developerUserToTargetRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'unset';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-user-other-register' && target instanceof HTMLSelectElement) {
            settings.developerUserToOtherRegister = DEVELOPER_AUDIENCE_REGISTER_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'unset';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-target-user-address' && target instanceof HTMLInputElement) {
            settings.developerTargetToUserAddress = String(target.value || '').trim().slice(0, 40);
            target.value = settings.developerTargetToUserAddress;
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-target-user-address-strength' && target instanceof HTMLSelectElement) {
            settings.developerTargetToUserAddressStrength = DEVELOPER_USER_ADDRESS_STRENGTH_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'natural';
            saveSettings();
            return;
        }

        if (target.id === 'verba-developer-target-user-address-frequency' && target instanceof HTMLSelectElement) {
            settings.developerTargetToUserAddressFrequency = DEVELOPER_USER_ADDRESS_FREQUENCY_OPTIONS.some(option => option.value === target.value)
                ? target.value
                : 'natural';
            saveSettings();
            return;
        }

        if (target.id === 'verba-quality-audit-enabled') {
            settings.qualityAuditEnabled = target.checked;
            saveSettings();
            syncDeveloperQualityControls(panel);
            lastQualityAuditSummary = settings.qualityAuditEnabled
                ? '활성화됨 · 다음 아웃풋부터 검사'
                : '비활성화됨';
            renderQualityAuditStatus();
            return;
        }

        const map = {
            'verba-quality-audit-meaning': 'qualityAuditMeaning',
            'verba-quality-audit-referent': 'qualityAuditReferent',
            'verba-quality-audit-voice': 'qualityAuditVoice',
            'verba-quality-audit-translationese': 'qualityAuditTranslationese',
            'verba-quality-audit-continuity': 'qualityAuditContinuity',
        };
        const key = map[target.id];
        if (key && target instanceof HTMLInputElement) {
            settings[key] = target.checked;
            saveSettings();
            return;
        }

        if (target.id === 'verba-expression-emphasis' && target instanceof HTMLSelectElement) {
            settings.expressionEmphasisTaste = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-expression-disfluency' && target instanceof HTMLSelectElement) {
            settings.expressionDisfluencyTaste = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-expression-idiom' && target instanceof HTMLSelectElement) {
            settings.expressionIdiomMetaphorTaste = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-korean-flavor-enabled' && target instanceof HTMLInputElement) {
            settings.koreanFlavorEnabled = target.checked;
            saveSettings();
            syncDeveloperQualityControls(panel);
            return;
        }

        if (target.id === 'verba-korean-flavor-rhythm' && target instanceof HTMLSelectElement) {
            settings.koreanFlavorDialogueRhythm = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-korean-flavor-pronoun' && target instanceof HTMLSelectElement) {
            settings.koreanFlavorPronounOmission = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-korean-flavor-profanity' && target instanceof HTMLSelectElement) {
            settings.koreanFlavorProfanityTone = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-korean-flavor-interjection' && target instanceof HTMLSelectElement) {
            settings.koreanFlavorInterjectionTone = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-korean-flavor-meme' && target instanceof HTMLSelectElement) {
            settings.koreanFlavorMemeDensity = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-korean-flavor-referent-repeat' && target instanceof HTMLInputElement) {
            settings.koreanFlavorReduceReferentRepetition = target.checked;
            saveSettings();
            return;
        }

        if (target.id === 'verba-english-flavor-enabled' && target instanceof HTMLInputElement) {
            settings.englishFlavorEnabled = target.checked;
            saveSettings();
            syncDeveloperQualityControls(panel);
            return;
        }

        if (target.id === 'verba-english-flavor-rhythm' && target instanceof HTMLSelectElement) {
            settings.englishFlavorDialogueRhythm = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-english-flavor-slang' && target instanceof HTMLSelectElement) {
            settings.englishFlavorSlangDensity = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-english-flavor-profanity' && target instanceof HTMLSelectElement) {
            settings.englishFlavorProfanityTone = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-english-flavor-interjection' && target instanceof HTMLSelectElement) {
            settings.englishFlavorInterjectionTone = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-english-flavor-meme' && target instanceof HTMLSelectElement) {
            settings.englishFlavorMemeDensity = target.value;
            saveSettings();
            return;
        }

        if (target.id === 'verba-english-flavor-referent-repeat' && target instanceof HTMLInputElement) {
            settings.englishFlavorReduceReferentRepetition = target.checked;
            saveSettings();
            return;
        }

        if (target.id === 'verba-chuseok-galbwae-all' && target instanceof HTMLInputElement) {
            settings.chuseokGalbwaeScope = target.checked ? 'all' : 'off';
            setCheckedValue('#verba-chuseok-galbwae-dialogue-inner', false);
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-chuseok-galbwae-dialogue-inner' && target instanceof HTMLInputElement) {
            settings.chuseokGalbwaeScope = target.checked ? 'dialogueInner' : 'off';
            setCheckedValue('#verba-chuseok-galbwae-all', false);
            saveSettings();
            if (document.querySelector('#verba-current-rules')?.open) renderCurrentAppliedRules();
            return;
        }

        if (target.id === 'verba-english-flavor-conversation' && target instanceof HTMLSelectElement) {
            settings.englishFlavorConversationNaturalization = target.value;
            saveSettings();
        }
    });

    syncDeveloperQualityControls(panel);
    syncBeginnerCharacterGuideUi(panel);
    applySettingsVisibility(panel);

    panel.querySelector('#verba-name-lock-manager').addEventListener('toggle', event => {
        if (event.currentTarget.open) renderNameLockManager();
    });

    panel.querySelector('#verba-translation-engine').addEventListener('change', event => {
        settings.translationEngine = event.target.value === 'google-free' ? 'google-free' : 'ai';
        syncTranslationEngineUi(panel);
        saveSettings();
        notify(
            googleFreeEngineEnabled()
                ? '무료 Google 번역을 사용합니다. 프롬프트와 맛 기능은 적용되지 않아요.'
                : 'AI 연결 프로필 번역을 사용합니다.',
            'info',
        );
    });

    panel.querySelector('#verba-profile').addEventListener('change', event => {
        settings.profileId = event.target.value;
        if (!settings.profileId) {
            settings.fallbackProfileId = '';
            settings.thirdProfileId = '';
            settings.activeProfileSlot = 'A';
        } else {
            if (settings.fallbackProfileId === settings.profileId) {
                settings.fallbackProfileId = '';
                if (settings.activeProfileSlot === 'B') settings.activeProfileSlot = 'A';
            }
            if (settings.thirdProfileId === settings.profileId) {
                settings.thirdProfileId = '';
                if (settings.activeProfileSlot === 'C') settings.activeProfileSlot = 'A';
            }
        }
        refreshProfileSelect();
        saveSettings();
    });
    panel.querySelector('#verba-fallback-profile').addEventListener('change', event => {
        const value = event.target.value;
        if (value && [settings.profileId, settings.thirdProfileId].map(String).includes(String(value))) {
            settings.fallbackProfileId = '';
            if (settings.activeProfileSlot === 'B') settings.activeProfileSlot = 'A';
            event.target.value = '';
            notify('프로필 A·B·C는 서로 다른 연결 프로필을 선택해 주세요.', 'warning');
        } else {
            settings.fallbackProfileId = value;
            if (!value && settings.activeProfileSlot === 'B') settings.activeProfileSlot = 'A';
        }
        refreshProfileToggleButton();
        saveSettings();
    });
    panel.querySelector('#verba-third-profile').addEventListener('change', event => {
        const value = event.target.value;
        if (value && [settings.profileId, settings.fallbackProfileId].map(String).includes(String(value))) {
            settings.thirdProfileId = '';
            if (settings.activeProfileSlot === 'C') settings.activeProfileSlot = 'A';
            event.target.value = '';
            notify('프로필 A·B·C는 서로 다른 연결 프로필을 선택해 주세요.', 'warning');
        } else {
            settings.thirdProfileId = value;
            if (!value && settings.activeProfileSlot === 'C') settings.activeProfileSlot = 'A';
        }
        refreshProfileToggleButton();
        saveSettings();
    });
    panel.querySelector('#verba-refresh-profiles').addEventListener('click', refreshProfileSelect);
    panel.querySelector('#verba-test-profile').addEventListener('click', event => testConnection(event.currentTarget));
    const maxTokensInput = panel.querySelector('#verba-max-tokens');
    maxTokensInput.addEventListener('change', event => {
        settings.maxTokens = normalizedTranslationMaxTokens(event.target.value);
        event.target.value = String(settings.maxTokens);
        saveSettings();
    });
    const serverRetryLimitInput = panel.querySelector('#verba-server-retry-limit');
    serverRetryLimitInput.addEventListener('change', event => {
        settings.serverRetryLimit = normalizedServerRetryLimit(event.target.value);
        event.target.value = String(settings.serverRetryLimit);
        saveSettings();
    });
    const profileFallbackInput = panel.querySelector('#verba-auto-profile-fallback');
    const profileRaceInput = panel.querySelector('#verba-profile-race-enabled');
    const profileRaceOptions = panel.querySelector('#verba-profile-race-options');
    const profileRaceStaggerInput = panel.querySelector('#verba-profile-race-stagger-seconds');
    const syncProfileRaceUi = () => {
        const fallbackEnabled = settings.autoProfileFallback !== false;
        if (profileRaceInput) profileRaceInput.disabled = !fallbackEnabled;
        if (profileRaceOptions) profileRaceOptions.hidden = !(fallbackEnabled && settings.profileRaceEnabled === true);
    };
    profileFallbackInput.addEventListener('change', event => {
        settings.autoProfileFallback = event.target.checked;
        syncProfileRaceUi();
        saveSettings();
    });
    profileRaceInput.addEventListener('change', event => {
        settings.profileRaceEnabled = event.target.checked;
        syncProfileRaceUi();
        saveSettings();
    });
    profileRaceStaggerInput.addEventListener('change', event => {
        settings.profileRaceStaggerSeconds = normalizedProfileRaceStaggerSeconds(event.target.value);
        event.target.value = String(settings.profileRaceStaggerSeconds);
        saveSettings();
    });
    syncProfileRaceUi();
    // Developer controls are replaced when the mode changes; delegate to the panel.
    panel.addEventListener('change', event => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.matches('[data-post-review]')) return;
        const key = input.dataset.postReview;
        if (!POST_REVIEW_CHECKS.some(check => check.key === key)) return;
        if (key === 'deepseekTranslationese' && settings.developerMode !== true) return;
        settings.aiPostReview = { ...normalizePostReview(settings.aiPostReview), [key]: input.checked };
        saveSettings();
    });
    const debugModeInput = panel.querySelector('#verba-debug-mode');
    const fullSourceInput = panel.querySelector('#verba-debug-full-source');
    const debugCopyButton = panel.querySelector('#verba-copy-last-debug');
    const debugFileButton = panel.querySelector('#verba-save-debug-file');
    const syncDebugCopyButton = () => {
        if (debugCopyButton) debugCopyButton.disabled = !settings.debugMode;
        if (debugFileButton) debugFileButton.disabled = !settings.debugMode;
        if (fullSourceInput) {
            fullSourceInput.disabled = !settings.debugMode;
            fullSourceInput.checked = sourceChangeTracer.diagnostics().fullTextEnabled;
        }
    };
    debugModeInput?.addEventListener('change', event => {
        settings.debugMode = event.target.checked;
        if (!settings.debugMode) {
            fullSourceSnapshotsEnabled = false;
            sourceChangeTracer.reset();
            displayStateTrace.reset();
            executionTrace.clear({ dropTimer: true });
            lastDebugDiagnostic = null;
            lastFirstTranslationDraft = null;
            lastSecondTranslationTrace = null;
        } else {
            executionTrace.start();
            traceLatestAssistantSource('debug-enabled');
        }
        outputTiming.setEnabled(settings.debugMode);
        renderOutputTiming();
        renderFirstTranslationDraft();
        saveSettings();
        syncDebugCopyButton();
        notify(settings.debugMode ? '디버그를 켰어요. 다음 번역 시간·오류·1차 초안과 2차 요청/응답을 기록해요.' : '디버그를 끄고 오류·시간·초안 기록을 지웠어요.', 'info');
    });
    fullSourceInput?.addEventListener('change', event => {
        fullSourceSnapshotsEnabled = Boolean(event.target.checked)
            && settings.debugMode === true;
        sourceChangeTracer.reset();
        displayStateTrace.reset();
        // Do not leave a previous error report holding full snapshots after opt-out.
        if (!fullSourceSnapshotsEnabled) lastDebugDiagnostic = null;
        traceLatestAssistantSource(fullSourceSnapshotsEnabled ? 'full-text-enabled' : 'full-text-disabled');
        syncDebugCopyButton();
        notify(fullSourceSnapshotsEnabled
            ? '이제부터 원문 변경 전후 본문 전체를 기록합니다. 로그 공유 전 내용을 확인해 주세요.'
            : '원문 전체 기록을 끄고 저장된 본문 비교 로그를 지웠어요.',
            fullSourceSnapshotsEnabled ? 'warning' : 'info');
    });
    panel.querySelector('#verba-copy-first-translation-draft')?.addEventListener('click', async () => {
        if (!settings.debugMode || !lastFirstTranslationDraft) return;
        try {
            const method = await exportDebugText(firstTranslationDraftText(lastFirstTranslationDraft), {
                copy: copyText, filename: 'verba-first-draft-' + Date.now() + '.txt',
            });
            notify(method === 'file' ? '초안 파일 다운로드를 요청했어요.' : '2차에 전달한 1차 초안을 복사했어요.', 'success');
        } catch {
            notify('초안을 내보내지 못했어요. 클립보드·다운로드 허용 여부를 확인해 주세요.', 'warning');
        }
    });
    debugCopyButton?.addEventListener('click', async () => {
        try {
            const method = await copyDebugDiagnostic();
            notify(method === 'file' ? '클립보드 복사가 막혀 로그 파일 다운로드를 요청했어요.' : '현재 번역 상태와 최근 오류 로그를 복사했어요.', 'success');
        } catch (error) {
            console.error('[베르바] 최근 오류 진단 복사 실패', error);
            notify('로그를 내보내지 못했어요. 디버그 상태와 브라우저 다운로드 허용 여부를 확인해 주세요.', 'warning');
        }
    });
    debugFileButton?.addEventListener('click', async () => {
        try {
            await copyDebugDiagnostic(lastDebugDiagnostic, { fileOnly: true });
            notify('로그 파일 다운로드를 요청했어요.', 'success');
        } catch (error) {
            console.error('[베르바] 진단 파일 저장 실패', error);
            notify('로그 파일을 저장하지 못했어요. 디버그 상태와 브라우저 다운로드 허용 여부를 확인해 주세요.', 'warning');
        }
    });
    syncDebugCopyButton();
    panel.querySelector('#verba-copy-output-timing')?.addEventListener('click', async () => {
        const record = outputTiming.latest();
        if (!settings.debugMode || !record) return;
        try {
            await copyText(`베르바 v${EXTENSION_VERSION}\n${outputTimingText(record)}`);
            notify('마지막 번역 소요 시간을 복사했어요.', 'success');
        } catch {
            notify('복사하지 못했어요. 클립보드 권한을 확인해 주세요.', 'warning');
        }
    });
    panel.querySelector('#verba-reset-profile-stats').addEventListener('click', () => {
        if (!globalThis.confirm?.('프로필 A/B/C 성능 기록을 모두 초기화할까요?')) return;
        profileStatsState = normalizeProfileStats(null);
        saveLocalProfileStats();
        renderProfileStats();
        notify('프로필 성능 기록을 초기화했어요.', 'success');
    });
    panel.querySelector('#verba-selection-candidates').addEventListener('change', event => {
        settings.selectionCandidates = event.target.checked;
        saveSettings();
    });
    const relationTemperatureInputs = [...panel.querySelectorAll('input[name="verba-relation-temperature"]')];
    const narrationLocalizationInputs = [...panel.querySelectorAll('input[name="verba-narration-localization-level"]')];
    const dialogueLocalizationInputs = [...panel.querySelectorAll('input[name="verba-dialogue-localization-level"]')];
    const fineTuningInputs = [...relationTemperatureInputs, ...narrationLocalizationInputs, ...dialogueLocalizationInputs];
    const syncRelationTemperatureControls = enabled => {
        panel.querySelector('#verba-fine-tuning-controls')?.classList.toggle('verba-control-disabled', !enabled);
        fineTuningInputs.forEach(input => { input.disabled = !enabled; });
    };
    syncRelationTemperatureControls(settings.relationTemperatureEnabled !== false);
    panel.querySelector('#verba-relation-temperature-enabled').addEventListener('change', event => {
        settings.relationTemperatureEnabled = event.target.checked;
        syncRelationTemperatureControls(settings.relationTemperatureEnabled);
        saveSettings();
    });
    relationTemperatureInputs.forEach(input => {
        input.addEventListener('change', event => {
            settings.relationTemperature = normalizedTranslationTuning({
                relationTemperatureEnabled: settings.relationTemperatureEnabled,
                relationTemperature: event.target.value,
                narrationLocalizationLevel: settings.narrationLocalizationLevel,
                dialogueLocalizationLevel: settings.dialogueLocalizationLevel,
            }).relationTemperature;
            saveSettings();
        });
    });
    narrationLocalizationInputs.forEach(input => {
        input.addEventListener('change', event => {
            settings.narrationLocalizationLevel = normalizedTranslationTuning({
                relationTemperatureEnabled: settings.relationTemperatureEnabled,
                relationTemperature: settings.relationTemperature,
                narrationLocalizationLevel: event.target.value,
                dialogueLocalizationLevel: settings.dialogueLocalizationLevel,
            }).narrationLocalizationLevel;
            saveSettings();
        });
    });
    dialogueLocalizationInputs.forEach(input => {
        input.addEventListener('change', event => {
            settings.dialogueLocalizationLevel = normalizedTranslationTuning({
                relationTemperatureEnabled: settings.relationTemperatureEnabled,
                relationTemperature: settings.relationTemperature,
                narrationLocalizationLevel: settings.narrationLocalizationLevel,
                dialogueLocalizationLevel: event.target.value,
            }).dialogueLocalizationLevel;
            saveSettings();
        });
    });
    panel.querySelector('#verba-dialogue-ending-preferred').addEventListener('input', event => {
        settings.dialogueEndingPreferred = event.target.value;
        saveSettings();
    });
    panel.querySelector('#verba-dialogue-ending-avoid').addEventListener('input', event => {
        settings.dialogueEndingAvoid = event.target.value;
        saveSettings();
    });
    panel.querySelector('#verba-dialogue-ending-strength').addEventListener('change', event => {
        settings.dialogueEndingStrength = ['light', 'normal', 'strong'].includes(event.target.value)
            ? event.target.value
            : 'normal';
        saveSettings();
    });
    panel.querySelector('#verba-dialogue-ending-repetition-reduction').addEventListener('change', event => {
        settings.dialogueEndingRepetitionReduction = event.target.checked;
        saveSettings();
    });
    panel.querySelector('#verba-rule-priority-list').addEventListener('click', event => {
        const button = event.target.closest('.verba-rule-move-up, .verba-rule-move-down');
        if (!button || button.disabled) return;
        const key = button.closest('.verba-rule-priority-row')?.dataset.ruleKey;
        const order = normalizeTranslationRuleOrder(settings.translationRuleOrder);
        const index = order.indexOf(String(key || ''));
        if (index < 0) return;
        const nextIndex = button.classList.contains('verba-rule-move-up') ? index - 1 : index + 1;
        if (nextIndex < 0 || nextIndex >= order.length) return;
        [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
        settings.translationRuleOrder = order;
        saveSettings();
        renderTranslationRuleOrder();
        renderPromptConflictInspector();
    });
    panel.querySelector('#verba-reset-rule-priority').addEventListener('click', () => {
        settings.translationRuleOrder = [...DEFAULT_TRANSLATION_RULE_ORDER];
        saveSettings();
        renderTranslationRuleOrder();
        renderPromptConflictInspector();
        notify('번역 규칙 우선순위를 기본 순서로 되돌렸어요.', 'success');
    });
    panel.querySelector('#verba-refresh-prompt-conflicts')?.addEventListener('click', () => {
        const conflicts = configuredPromptConflicts();
        renderPromptConflictInspector(conflicts);
        notify(
            conflicts.length
                ? `명백한 프롬프트 충돌 ${conflicts.length}건을 찾았어요. 아래 문구를 확인해 주세요.`
                : '현재 저장된 프롬프트에서는 명백한 충돌이 없어요.',
            conflicts.length ? 'warning' : 'success',
        );
    });
    panel.querySelector('#verba-selection-quick-count').addEventListener('change', event => {
        settings.selectionQuickCount = Math.min(5, Math.max(2, Number(event.target.value) || 2));
        hideSelectionButton();
        saveSettings();
    });
    panel.querySelector('#verba-message-long-press-copy-enabled')?.addEventListener('change', event => {
        settings.messageLongPressCopyEnabled = event.target.checked;
        const status = panel.querySelector('#verba-message-long-press-copy-status');
        if (status) status.textContent = settings.messageLongPressCopyEnabled ? 'ON' : 'OFF';
        if (!settings.messageLongPressCopyEnabled) {
            messageCopyHoldShown = false;
            suppressMessageCopyClickUntil = 0;
            cancelMessageCopyHold();
            document.querySelector('#verba-request-overlay .verba-copy-modal')
                ?.closest('#verba-request-overlay')
                ?.remove();
        }
        saveSettings();
    });
    [
        ['#verba-show-selection-name', 'showSelectionName'],
        ['#verba-show-selection-source', 'showSelectionSource'],
        ['#verba-show-selection-lock', 'showSelectionLock'],
        ['#verba-show-selection-bundle', 'showSelectionBundle'],
    ].forEach(([selector, key]) => {
        panel.querySelector(selector).addEventListener('change', event => {
            settings[key] = event.target.checked;
            hideSelectionButton();
            saveSettings();
        });
    });
    const promptPresetSelect = panel.querySelector('#verba-prompt-preset-select');
    const promptPresetName = panel.querySelector('#verba-prompt-preset-name');
    const promptPresetSaveScope = panel.querySelector('#verba-prompt-preset-save-scope');

    promptPresetSelect?.addEventListener('change', event => {
        const preset = promptPresetById(event.target.value);
        if (!preset) {
            settings.selectedPromptPresetId = '';
            saveSettings();
            if (promptPresetName) promptPresetName.value = '';
            if (promptPresetSaveScope instanceof HTMLSelectElement) {
                promptPresetSaveScope.value = PROMPT_PRESET_SCOPE_PROMPTS;
            }
            renderPromptPresetManager('');
            return;
        }

        clearTimeout(promptEditorBackupTimer);
        promptEditorBackupTimer = null;
        settings.selectedPromptPresetId = preset.id;
        setPromptFieldsFromPreset(preset);
        if (promptPresetName) promptPresetName.value = preset.name;
        renderPromptPresetManager(preset.id);
        notify(`프롬프트 프리셋 “${preset.name}”을 적용했어요.`, 'success');
    });

    panel.querySelector('#verba-prompt-preset-new-start')?.addEventListener('click', async () => {
        const scope = await requestPromptPresetNewStartScope();
        if (!scope) return;
        resetPromptPresetWorkspace(scope);
    });

    panel.querySelector('#verba-prompt-preset-save')?.addEventListener('click', () => {
        const name = normalizedPromptPresetName(promptPresetName?.value);
        if (!name) {
            notify('프롬프트 프리셋 이름을 입력해 주세요.', 'warning');
            promptPresetName?.focus();
            return;
        }

        const presets = normalizedPromptPresets();
        const saveScope = promptPresetSaveScope?.value === PROMPT_PRESET_SCOPE_TRANSLATION
            ? PROMPT_PRESET_SCOPE_TRANSLATION
            : PROMPT_PRESET_SCOPE_PROMPTS;
        const selectedId = String(promptPresetSelect?.value || '');
        const selectedPreset = selectedId
            ? presets.find(preset => preset.id === selectedId) || null
            : null;

        if (selectedPreset) {
            const duplicateName = presets.some(preset =>
                preset.id !== selectedPreset.id
                && preset.name.toLocaleLowerCase() === name.toLocaleLowerCase()
            );
            if (duplicateName) {
                notify('같은 이름의 다른 프롬프트 프리셋이 이미 있어요.', 'warning');
                return;
            }

            const snapshot = currentPromptPresetSaveSnapshot(saveScope);
            const updated = {
                ...selectedPreset,
                ...snapshot,
                name,
                favorite: selectedPreset.favorite === true,
                updatedAt: new Date().toISOString(),
            };
            settings.promptPresets = presets.map(preset => (
                preset.id === selectedPreset.id ? updated : preset
            ));
            settings.selectedPromptPresetId = updated.id;
            saveSettings();
            renderPromptPresetManager(updated.id);
            if (promptPresetSelect) promptPresetSelect.value = updated.id;
            if (promptPresetName) promptPresetName.value = updated.name;
            notify(
                `프롬프트 프리셋 “${updated.name}”을 ${saveScope === PROMPT_PRESET_SCOPE_TRANSLATION ? '프롬프트 + 번역 설정' : '프롬프트만'} 범위로 저장했어요.`,
                'success',
            );
            return;
        }

        if (presets.some(preset => preset.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
            notify('같은 이름의 프롬프트 프리셋이 이미 있어요. 해당 프리셋을 선택한 뒤 저장해 주세요.', 'warning');
            return;
        }
        if (presets.length >= 100) {
            notify('프롬프트 프리셋은 최대 100개까지 저장할 수 있어요.', 'warning');
            return;
        }

        const preset = {
            id: `prompt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            name,
            ...currentPromptPresetSaveSnapshot(saveScope),
            favorite: false,
            updatedAt: new Date().toISOString(),
        };
        settings.promptPresets = [...presets, preset];
        settings.selectedPromptPresetId = preset.id;
        saveSettings();
        renderPromptPresetManager(preset.id);
        if (promptPresetSelect) promptPresetSelect.value = preset.id;
        if (promptPresetName) promptPresetName.value = preset.name;
        notify(
            `프롬프트 프리셋 “${name}”을 ${saveScope === PROMPT_PRESET_SCOPE_TRANSLATION ? '프롬프트 + 번역 설정' : '프롬프트만'} 범위로 저장했어요.`,
            'success',
        );
    });

    panel.querySelector('#verba-prompt-preset-favorite')?.addEventListener('click', () => {
        const id = String(promptPresetSelect?.value || '');
        const preset = promptPresetById(id);
        if (!preset) {
            notify('즐겨찾기를 바꿀 프롬프트 프리셋을 선택해 주세요.', 'warning');
            return;
        }

        const nextFavorite = preset.favorite !== true;
        settings.promptPresets = normalizedPromptPresets().map(row => (
            row.id === id ? { ...row, favorite: nextFavorite } : row
        ));
        saveSettings();
        renderPromptPresetManager(id);
        if (promptPresetSelect) promptPresetSelect.value = id;
        notify(
            nextFavorite
                ? `프롬프트 프리셋 “${preset.name}”을 즐겨찾기에 추가했어요.`
                : `프롬프트 프리셋 “${preset.name}”의 즐겨찾기를 해제했어요.`,
            'success',
        );
    });

    panel.querySelector('#verba-prompt-preset-rename')?.addEventListener('click', () => {
        const id = String(promptPresetSelect?.value || '');
        const preset = promptPresetById(id);
        if (!preset) {
            notify('이름을 바꿀 프롬프트 프리셋을 선택해 주세요.', 'warning');
            return;
        }
        const name = normalizedPromptPresetName(promptPresetName?.value);
        if (!name) {
            notify('새 프리셋 이름을 입력해 주세요.', 'warning');
            promptPresetName?.focus();
            return;
        }
        if (normalizedPromptPresets().some(row => row.id !== id && row.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
            notify('같은 이름의 다른 프롬프트 프리셋이 이미 있어요.', 'warning');
            return;
        }
        settings.promptPresets = normalizedPromptPresets().map(row => (
            row.id === id ? { ...row, name, updatedAt: new Date().toISOString() } : row
        ));
        saveSettings();
        renderPromptPresetManager(id);
        if (promptPresetName) promptPresetName.value = name;
        notify(`프롬프트 프리셋 이름을 “${name}”으로 바꿨어요.`, 'success');
    });

    panel.querySelector('#verba-prompt-preset-delete')?.addEventListener('click', () => {
        const id = String(promptPresetSelect?.value || '');
        const preset = promptPresetById(id);
        if (!preset) {
            notify('삭제할 프롬프트 프리셋을 선택해 주세요.', 'warning');
            return;
        }
        if (!globalThis.confirm?.(`프롬프트 프리셋 “${preset.name}”을 삭제할까요?`)) return;
        settings.promptPresets = normalizedPromptPresets().filter(row => row.id !== id);
        settings.selectedPromptPresetId = '';
        saveSettings();
        if (promptPresetName) promptPresetName.value = '';
        renderPromptPresetManager('');
        notify(`프롬프트 프리셋 “${preset.name}”을 삭제했어요.`, 'success');
    });

    panel.querySelector('#verba-prompt-preset-backup-now')?.addEventListener('click', () => {
        clearTimeout(promptEditorBackupTimer);
        promptEditorBackupTimer = null;
        if (!createPromptEditorBackup('수동 백업', { force: true })) {
            renderPromptPresetBackups();
            notify('프롬프트 4칸이 모두 비어 있어 백업하지 않았어요.', 'warning');
            return;
        }
        saveSettings();
        renderPromptPresetBackups();
        notify('현재 4개 프롬프트 상태를 백업했어요.', 'success');
    });

    renderPromptPresetManager();

    [
        ['#verba-global-prompt-enabled', 'globalPromptEnabled'],
        ['#verba-all-dialogue-prompt-enabled', 'allDialoguePromptEnabled'],
        ['#verba-dialogue-prompt-enabled', 'dialoguePromptEnabled'],
        ['#verba-other-dialogue-prompt-enabled', 'otherDialoguePromptEnabled'],
    ].forEach(([selector, key]) => {
        panel.querySelector(selector)?.addEventListener('change', event => {
            settings[key] = event.target.checked;
            syncPromptSlotUi();
            saveSettings();
            renderPromptConflictInspector();
            schedulePromptEditorBackup();
        });
    });
    syncPromptSlotUi();
    const promptSlotsDetails = panel.querySelector('#verba-prompt-slots');
    promptSlotsDetails?.addEventListener('toggle', () => {
        settings.promptSlotsCollapsed = !promptSlotsDetails.open;
        saveSettings();
    });

    panel.querySelector('#verba-global-prompt').addEventListener('input', event => {
        settings.globalPrompt = event.target.value;
        saveSettings();
        renderPromptConflictInspector();
        schedulePromptEditorBackup();
    });
    panel.querySelector('#verba-all-dialogue-prompt').addEventListener('input', event => {
        settings.allDialoguePrompt = event.target.value;
        saveSettings();
        renderPromptConflictInspector();
        schedulePromptEditorBackup();
    });
    panel.querySelector('#verba-dialogue-prompt').addEventListener('input', event => {
        settings.dialoguePrompt = event.target.value;
        saveSettings();
        renderPromptConflictInspector();
        schedulePromptEditorBackup();
    });
    panel.querySelector('#verba-other-dialogue-prompt').addEventListener('input', event => {
        settings.otherDialoguePrompt = event.target.value;
        saveSettings();
        renderPromptConflictInspector();
        schedulePromptEditorBackup();
    });
    bindPromptExpandEditors(panel);
    syncCustomTranslatorControls(panel);
    panel.querySelector('#verba-banned-words').addEventListener('input', event => {
        settings.bannedWords = event.target.value;
        saveSettings();
    });

    const currentRulesDetails = panel.querySelector('#verba-current-rules');
    currentRulesDetails?.addEventListener('toggle', () => {
        if (currentRulesDetails.open) renderCurrentAppliedRules();
    });
    const refreshCurrentRulesIfOpen = () => {
        if (!currentRulesDetails?.open) return;
        setTimeout(renderCurrentAppliedRules, 0);
    };
    panel.addEventListener('input', event => {
        const target = event.target;
        if (target instanceof HTMLTextAreaElement && target.matches('[data-verba-custom-translator-key]')) {
            const key = String(target.dataset.verbaCustomTranslatorKey || '');
            if (CUSTOM_TRANSLATOR_PROMPT_DEFINITIONS.some(item => item.key === key)) {
                const instruction = target.value;
                settings.customTranslatorTemplates[key] = instruction;
                settings.customTranslatorModified[key] = instruction !== DEFAULT_CUSTOM_TRANSLATOR_TEMPLATES[key];
                syncCustomTranslatorFieldState(panel, key);
                saveSettings();
            }
            return;
        }
    });
    panel.addEventListener('input', refreshCurrentRulesIfOpen);
    panel.addEventListener('change', refreshCurrentRulesIfOpen);
}

function clearStaleCurrentTranslation(messageId) {
    const context = liveContext();
    const message = context.chat?.[messageId];
    if (!message?.extra?.[STATE_KEY]) return;
    if (currentRecord(message)) return;
    if (clearOwnedDisplay(message)) {
        updateMessageBlock(messageId, message);
        scheduleChatSave(context.chat);
    }
}

function cancelScheduledAutomaticTranslation(messageId) {
    const timer = automaticTranslationTimers.get(messageId);
    if (timer) clearTimeout(timer);
    automaticTranslationTimers.delete(messageId);
}

function scheduleAutomaticTranslation(messageId, delay = 100, translationOptions = {}) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    const id = Number(messageId);
    if (!Number.isInteger(id) || id < 0) return;
    cancelScheduledAutomaticTranslation(id);
    if (settings.autoOutput === false) {
        if (!swipeTranslationJobs.has(id)) clearStaleCurrentTranslation(id);
        return;
    }
    const chatReference = liveContext().chat;
    let ticket;
    const run = () => {
        if (automaticTranslationTimers.get(id) !== ticket) return;
        automaticTranslationTimers.delete(id);
        if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
        if (settings.autoOutput === false) return;
        if (liveContext().chat !== chatReference) return;
        if (automaticOutputLifecycle.busy() && !automaticOutputLifecycle.isComplete(id)) return;
        if (translationOptions.completedSignal && !automaticOutputLifecycle.isComplete(id)) return;

        // A regenerated/revised message can briefly overlap SillyTavern's swipe
        // settling job. Older Verba builds simply returned here, which could
        // permanently drop the scheduled automatic translation. Defer instead.
        if (swipeTranslationJobs.has(id)) {
            const waitCount = Math.max(0, Number(translationOptions.waitForSwipeCount) || 0);
            if (waitCount < 40) {
                scheduleAutomaticTranslation(id, 180, {
                    ...translationOptions,
                    waitForSwipeCount: waitCount + 1,
                });
            }
            return;
        }

        const message = liveContext().chat?.[id];
        // The server is already translating independently in the background.
        // On the foreground only, let Ttotto harvest and remove its scene
        // report before matching the completed server result to the final source.
        // This prevents an unnecessary second AI request. Never wait forever
        // when Ttotto is disabled or the original markup is intentionally kept.
        if (message && settings.serverTranslation === true
            && hasVerifiedSceneReport(messageSource(message))) {
            const waitCount = Math.max(0, Number(translationOptions.sceneCleanupWaitCount) || 0);
            if (waitCount < 12) {
                automaticOutputLifecycle.trace('scene-report-cleanup-wait', id);
                scheduleAutomaticTranslation(id, 120, {
                    ...translationOptions,
                    sceneCleanupWaitCount: waitCount + 1,
                });
                return;
            }
            automaticOutputLifecycle.trace('scene-report-cleanup-timeout', id);
        }
        if (repairSwipeTranslationIndexes(message)) scheduleChatSave(liveContext().chat);
        clearStaleCurrentTranslation(id);
        // Keep the local coordination counter out of server request options.
        const { sceneCleanupWaitCount, ...forwardOptions } = translationOptions;
        translateMessage(id, { automatic: true, ...forwardOptions });
        refreshRetranslateButton();
    };
    automaticOutputLifecycle.trace('translation-scheduled', id);
    if (translationOptions.completedSignal && delay === 0) {
        // Leave the event callback before starting work, without a background-throttled timer.
        ticket = {};
        automaticTranslationTimers.set(id, ticket);
        queueMicrotask(run);
    } else {
        ticket = setTimeout(run, delay);
        automaticTranslationTimers.set(id, ticket);
    }
}

function scheduleSwipeTranslation(messageId, previousSignature = '', hold = null) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    const id = Number(messageId);
    if (!Number.isInteger(id) || id < 0) return;
    cancelScheduledAutomaticTranslation(id);

    const previousJob = swipeTranslationJobs.get(id);
    if (previousJob?.timer) clearTimeout(previousJob.timer);
    if (previousJob) releaseSwipeHold(id);

    const job = {
        startedAt: Date.now(),
        previousSignature,
        hold,
        awaitingGeneratedSwipe: false,
        rendered: false,
        candidateSignature: '',
        stableChecks: 0,
        timer: null,
        check: null,
        dispatchStarted: false,
    };
    swipeTranslationJobs.set(id, job);
    renderSwipeHold(id, job);

    const check = () => {
        if (swipeTranslationJobs.get(id) !== job || job.dispatchStarted) return;
        if (automaticOutputLifecycle.busy() && !automaticOutputLifecycle.isComplete(id)) {
            job.timer = setTimeout(check, 180);
            return;
        }
        const message = liveContext().chat?.[id];
        if (repairSwipeTranslationIndexes(message)) scheduleChatSave(liveContext().chat);
        const slot = currentSwipeSlot(message);
        const signature = messageVersionSignature(message);
        const elapsed = Date.now() - job.startedAt;
        const maxWaitMs = 10 * 60 * 1000;
        renderSwipeHold(id, job);

        // When generating a new swipe, SillyTavern advances swipe_id before the
        // new swipes[swipe_id] source exists. message.mes still contains the
        // previous swipe at that moment and must never be used as the new source.
        if (slot.hasIndexedSwipe && !slot.exists) {
            job.awaitingGeneratedSwipe = true;
            if (elapsed < maxWaitMs) {
                job.timer = setTimeout(check, 180);
            } else {
                finishSwipeTranslationJob(id, job);
            }
            return;
        }

        // A newly-created swipe can receive partial streaming text long before
        // CHARACTER_MESSAGE_RENDERED. Keep showing the previous translation
        // and wait for SillyTavern's completed-render event before translating.
        if (job.awaitingGeneratedSwipe && !job.rendered) {
            if (elapsed < maxWaitMs) {
                job.timer = setTimeout(check, 180);
            } else {
                finishSwipeTranslationJob(id, job);
            }
            return;
        }

        // MESSAGE_SWIPED can fire before SillyTavern changes swipe_id. Never
        // translate the owned, previous swipe while that transition is pending.
        if (!message || (job.previousSignature && signature === job.previousSignature)) {
            // MESSAGE_SWIPED may fire before SillyTavern advances swipe_id.
            // Wait for the actual new source. Do not re-apply the previous
            // translation during this transition.
            if (elapsed < maxWaitMs) {
                job.timer = setTimeout(check, 180);
            } else {
                finishSwipeTranslationJob(id, job);
            }
            return;
        }

        if (signature !== job.candidateSignature) {
            job.candidateSignature = signature;
            job.stableChecks = 0;
            // A real completion signal proves this exact active swipe/source.
            // Recheck in a microtask so Android background timer throttling
            // cannot postpone an already completed swipe translation.
            if (job.rendered && automaticOutputLifecycle.isComplete(id)) {
                automaticOutputLifecycle.trace('swipe-final-microtask', id);
                executionTrace.trace('swipe-final-microtask', id);
                queueMicrotask(check);
            } else {
                job.timer = setTimeout(check, 120);
            }
            return;
        }

        job.stableChecks += 1;
        if (job.stableChecks < 1) {
            job.timer = setTimeout(check, 120);
            return;
        }

        clearStaleCurrentTranslation(id);
        renderSwipeHold(id, job);
        if (settings.autoOutput === false) {
            const record = currentRecord(message);
            if (record) restoreCurrentDisplay(id, message, record);
            finishSwipeTranslationJob(id, job);
            return;
        }
        job.dispatchStarted = true;
        Promise.resolve(translateMessage(id, { automatic: true })).finally(() => {
            finishSwipeTranslationJob(id, job);
            refreshRetranslateButton();
        });
    };

    job.check = check;
    job.timer = setTimeout(check, 120);
}

function handleSwipe(payload) {
    const id = normalizedMessageId(payload);
    if (id < 0) return;
    const message = liveContext().chat?.[id];
    const hold = captureSwipeHold(id, message);
    const previousSignature = hold?.signature || storedRecordSignature(message?.extra?.[STATE_KEY]);
    clearTransientTranslationSelections();
    abortPendingOutput(id, outputAbortReason(
        'VERBA_SWIPE_CHANGED',
        '스와이프가 변경되어 이전 답변 번역을 취소했습니다.',
        true,
    ));
    pendingOutputs.delete(id);
    selectionSnapshot = null;
    hideSelectionButton();
    scheduleSwipeTranslation(id, previousSignature, hold);
}


function insteadRevisionMeta(message) {
    if (!message || message.is_user) return null;

    const swipeId = currentSwipeId(message);
    const swipeInfo = swipeId !== null && Array.isArray(message.swipe_info)
        ? message.swipe_info[swipeId]
        : null;
    const swipeExtra = swipeInfo?.extra && typeof swipeInfo.extra === 'object'
        ? swipeInfo.extra
        : null;
    const messageExtra = message.extra && typeof message.extra === 'object'
        ? message.extra
        : null;

    const marked = Boolean(
        swipeExtra?.instead_revised
        || String(swipeExtra?.api || '').toLocaleLowerCase() === 'instead'
        || messageExtra?.instead_revised
    );
    if (!marked) return null;

    const finishedRaw = swipeInfo?.gen_finished || messageExtra?.gen_finished || null;
    const finishedAt = finishedRaw ? Date.parse(finishedRaw) : NaN;

    return {
        swipeId,
        swipeInfo,
        swipeExtra,
        finishedAt: Number.isFinite(finishedAt) ? finishedAt : null,
    };
}

function insteadRevisionSignature(message) {
    const meta = insteadRevisionMeta(message);
    if (!meta) return '';
    const source = messageSource(message);
    if (!source.trim()) return '';

    return [
        meta.swipeId ?? 'none',
        hashText(source),
        source.length,
    ].join(':');
}

function pruneInsteadRevisionSeen(now = Date.now()) {
    for (const [key, timestamp] of insteadRevisionTranslationSeen) {
        if (now - Number(timestamp || 0) > 5 * 60 * 1000) {
            insteadRevisionTranslationSeen.delete(key);
        }
    }
}

function hasStaleOwnedAssistantTranslation(message) {
    if (!message || message.is_user || message.is_system) return false;

    const source = messageSource(message);
    if (!source.trim()) return false;
    const sourceHash = hashText(source);

    const candidates = [
        message?.extra?.[STATE_KEY],
        currentSwipeExtra(message, false)?.[STATE_KEY],
    ];

    return candidates.some(record => (
        record
        && typeof record === 'object'
        && String(record.translation || '').trim()
        && String(record.sourceHash || '')
        && record.sourceHash !== sourceHash
    ));
}

function timestampMillis(value) {
    if (value === null || value === undefined || value === '') return null;
    if (value instanceof Date) {
        const time = value.getTime();
        return Number.isFinite(time) ? time : null;
    }
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return null;
        return value < 10_000_000_000 ? value * 1000 : value;
    }
    const parsed = Date.parse(String(value));
    return Number.isFinite(parsed) ? parsed : null;
}

function assistantMessageFreshTimestamp(message) {
    const swipeId = currentSwipeId(message);
    const swipeInfo = swipeId !== null && Array.isArray(message?.swipe_info)
        ? message.swipe_info[swipeId]
        : null;
    const candidates = [
        swipeInfo?.gen_finished,
        message?.gen_finished,
        swipeInfo?.send_date,
        message?.send_date,
    ]
        .map(timestampMillis)
        .filter(value => Number.isFinite(value));
    return candidates.length ? Math.max(...candidates) : null;
}

function seedAssistantSourceObservation() {
    assistantSourceObservation.clear();

    const chat = liveContext().chat;
    if (!Array.isArray(chat)) {
        assistantObservedChatLength = 0;
        return;
    }

    chat.forEach((message, id) => {
        if (!message || message.is_user || message.is_system) return;
        const signature = messageVersionSignature(message);
        if (signature) assistantSourceObservation.set(id, signature);
    });
    assistantObservedChatLength = chat.length;
}

function resetAssistantSourceObservation({ warmup = true } = {}) {
    assistantObservationBaselineToken += 1;
    const token = assistantObservationBaselineToken;
    assistantObservationReady = !warmup;
    pendingFallbackAssistantIds.clear();

    seedAssistantSourceObservation();
    if (!warmup) return;

    // Chat data and its DOM can arrive in different orders on mobile and with
    // third-party controllers. Re-seed the baseline while the chat settles.
    // Normal MESSAGE_RECEIVED / CHARACTER_MESSAGE_RENDERED / GENERATION_ENDED
    // auto-translation is NOT blocked by this; only the generic fallback waits.
    [120, 420, 900, 1500].forEach((delay, index, delays) => {
        setTimeout(() => {
            if (token !== assistantObservationBaselineToken) return;
            seedAssistantSourceObservation();
            if (index === delays.length - 1) assistantObservationReady = true;
        }, delay);
    });
}

function scheduleFreshMountedAssistantTranslations(delay = 180) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (automaticOutputLifecycle.busy()) return;
    if (!assistantObservationReady) return;

    const context = liveContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const observedLengthBefore = assistantObservedChatLength;
    const start = Math.max(0, chat.length - 8);

    for (let id = start; id < chat.length; id += 1) {
        const message = chat[id];
        if (!message || message.is_user || message.is_system) continue;
        if (swipeTranslationJobs.has(id)) continue;

        const source = messageSource(message);
        const signature = messageVersionSignature(message);
        const previousSignature = assistantSourceObservation.get(id) || '';

        const appendedSinceBaseline = Boolean(
            !previousSignature
            && signature
            && id >= observedLengthBefore
        );
        if (appendedSinceBaseline) pendingFallbackAssistantIds.add(id);

        if (!source.trim() || isPredominantlyKorean(source) || !hasForeignText(source)) {
            pendingFallbackAssistantIds.delete(id);
            if (signature) assistantSourceObservation.set(id, signature);
            continue;
        }

        // chat[] can update before the actual message node is mounted. Keep a
        // newly-appended assistant pending instead of consuming its opportunity.
        if (!document.querySelector(`.mes[mesid="${id}"]`) && !automaticOutputLifecycle.isComplete(id)) continue;

        const record = currentRecord(message, id);
        if (record) {
            pendingFallbackAssistantIds.delete(id);
            if (signature) assistantSourceObservation.set(id, signature);
            restoreCurrentDisplay(id, message, record);
            continue;
        }

        const sourceChangedWhileMounted = Boolean(
            previousSignature
            && signature
            && previousSignature !== signature
        );
        const pendingNewAssistant = pendingFallbackAssistantIds.has(id);

        if (!sourceChangedWhileMounted && !pendingNewAssistant) {
            if (signature) assistantSourceObservation.set(id, signature);
            continue;
        }

        pendingFallbackAssistantIds.delete(id);
        if (signature) assistantSourceObservation.set(id, signature);

        scheduleAutomaticTranslation(id, Math.max(100, Number(delay) || 180), {
            insteadRevision: true,
            sourceRevisionFallback: true,
            genericControllerFallback: true,
        });
    }

    // Advance the chat-length baseline even if a new assistant is not mounted;
    // pendingFallbackAssistantIds preserves the unresolved new-message intent.
    assistantObservedChatLength = Math.max(assistantObservedChatLength, chat.length);

    for (const id of [...assistantSourceObservation.keys()]) {
        if (!Number.isInteger(id) || id < 0 || id >= chat.length) {
            assistantSourceObservation.delete(id);
        }
    }
    for (const id of [...pendingFallbackAssistantIds]) {
        if (!Number.isInteger(id) || id < 0 || id >= chat.length) {
            pendingFallbackAssistantIds.delete(id);
        }
    }
}

function schedulePotentialAssistantRevision(payload = null, delay = 180, options = {}) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (automaticOutputLifecycle.busy()) return;
    let id = normalizedMessageId(payload);
    if (id < 0) id = latestAssistantMessage()?.id ?? -1;
    if (id < 0) return;

    const message = liveContext().chat?.[id];
    if (!message || message.is_user || message.is_system) return;

    // A generated swipe owns this message until the new source settles.
    // inSTead/revision fallbacks must not restore old translation state over it.
    if (swipeTranslationJobs.has(id)) return;

    const source = messageSource(message);
    if (!source.trim() || isPredominantlyKorean(source) || !hasForeignText(source)) return;
    if (!document.querySelector(`.mes[mesid="${id}"]`) && !automaticOutputLifecycle.isComplete(id)) return;

    const existingRecord = currentRecord(message, id);
    if (existingRecord) {
        restoreCurrentDisplay(id, message, existingRecord);
        return;
    }

    const staleOwned = hasStaleOwnedAssistantTranslation(message);
    const allowUntranslated = options.allowUntranslated === true;
    if (!staleOwned && !allowUntranslated) return;

    scheduleAutomaticTranslation(id, Math.max(100, Number(delay) || 180), {
        insteadRevision: true,
        sourceRevisionFallback: true,
        genericControllerFallback: allowUntranslated,
    });
}

function scheduleRecentInsteadRevisionTranslations(delay = 180) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    if (automaticOutputLifecycle.busy()) return;
    if (!assistantObservationReady) return;

    const context = liveContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const observedLengthBefore = assistantObservedChatLength;
    const now = Date.now();
    pruneInsteadRevisionSeen(now);

    chat.forEach((message, id) => {
        if (swipeTranslationJobs.has(id)) return;
        const meta = insteadRevisionMeta(message);
        if (!meta) return;

        const source = messageSource(message);
        if (!source.trim() || isPredominantlyKorean(source) || !hasForeignText(source)) return;

        const signature = messageVersionSignature(message);
        const previousSignature = assistantSourceObservation.get(id) || '';
        const appendedSinceBaseline = Boolean(
            !previousSignature
            && signature
            && id >= observedLengthBefore
        );
        if (appendedSinceBaseline) pendingFallbackAssistantIds.add(id);

        const mounted = Boolean(document.querySelector(`.mes[mesid="${id}"]`));
        if (!mounted && !automaticOutputLifecycle.isComplete(id)) return;

        const sourceChangedWhileMounted = Boolean(
            previousSignature
            && signature
            && previousSignature !== signature
        );
        const pendingNewAssistant = pendingFallbackAssistantIds.has(id);
        const staleOwnedFallback = hasStaleOwnedAssistantTranslation(message);

        if (!sourceChangedWhileMounted && !pendingNewAssistant && !staleOwnedFallback) {
            if (signature) assistantSourceObservation.set(id, signature);
            return;
        }

        const existingRecord = currentRecord(message, id);
        if (existingRecord) {
            pendingFallbackAssistantIds.delete(id);
            if (signature) assistantSourceObservation.set(id, signature);
            restoreCurrentDisplay(id, message, existingRecord);
            return;
        }

        pendingFallbackAssistantIds.delete(id);
        if (signature) assistantSourceObservation.set(id, signature);

        const revisionSignature = insteadRevisionSignature(message);
        if (!revisionSignature) return;
        const key = `${id}:${revisionSignature}`;
        if (insteadRevisionTranslationSeen.has(key)) return;

        insteadRevisionTranslationSeen.set(key, now);
        console.info(`[베르바] inSTead 새 revision 감지 #${id} swipe ${meta.swipeId ?? '?'} — 자동 번역 예약`);
        scheduleAutomaticTranslation(id, delay, { insteadRevision: true });
    });

    assistantObservedChatLength = Math.max(assistantObservedChatLength, chat.length);
}

function startCompletedAutomaticOutput(id) {
    if (!isTranslationExtensionActive(EXTENSION_KEY) || settings.autoOutput === false) return;
    if (!automaticOutputLifecycle.isComplete(id)) return;
    const message = liveContext().chat?.[id];
    const record = currentRecord(message);
    if (record) {
        restoreCurrentDisplay(id, message, record);
        return;
    }
    if (pendingOutputs.has(id)) return;
    if (failedOutputSignatures.get(id) === messageVersionSignature(message)) return;
    pendingFallbackAssistantIds.delete(id);
    const swipeJob = swipeTranslationJobs.get(id);
    if (swipeJob) {
        swipeJob.rendered = true;
        if (swipeJob.timer) clearTimeout(swipeJob.timer);
        // Swipe transitions keep their existing stability and source checks.
        swipeJob.check();
        return;
    }
    scheduleAutomaticTranslation(id, 0, { completedSignal: true });
}

function handleCompletedAssistantMessage(payload) {
    let id = normalizedMessageId(payload);
    if (id < 0) id = latestAssistantMessage()?.id ?? -1;
    if (id < 0) return;
    traceSourceForMessage(id, 'message-received');
    executionTrace.trace('assistant-message-received', id);
    if (!isTranslationExtensionActive(EXTENSION_KEY) || settings.autoOutput === false) return;
    automaticOutputLifecycle.complete(id);
    startCompletedAutomaticOutput(id);
}

function handleGenerationEnded() {
    executionTrace.trace('generation-ended');
    traceLatestAssistantSource('generation-ended');
    const ready = automaticOutputLifecycle.end();
    if (!isTranslationExtensionActive(EXTENSION_KEY) || settings.autoOutput === false) {
        automaticOutputLifecycle.discard();
        return;
    }
    for (const id of ready) startCompletedAutomaticOutput(id);
    setTimeout(() => {
        scheduleRecentInsteadRevisionTranslations(160);
        scheduleFreshMountedAssistantTranslations(160);
    }, 260);
}

function resumeAutomaticOutputs() {
    executionTrace.heartbeat();
    traceLatestAssistantSource('page-resumed');
    automaticOutputLifecycle.trace('page-resumed');
    if (!isTranslationExtensionActive(EXTENSION_KEY) || settings.autoOutput === false) return;
    // A started/completed job is absent from ready(), but ST may have redrawn
    // its original text while this page was suspended. Restore saved display
    // for exact completed versions without submitting another translation.
    for (const id of automaticOutputLifecycle.completedIds()) {
        const message = liveContext().chat?.[id];
        const record = currentRecord(message, id);
        if (record) restoreCurrentDisplay(id, message, record, { forceRender: true });
    }
    // Only versions completed in this session: opening a chat must not translate old history.
    for (const id of automaticOutputLifecycle.ready()) startCompletedAutomaticOutput(id);
}

function setupAutomaticOutputLifecycle() {
    document.addEventListener('visibilitychange', () => {
        executionTrace.page(document.hidden ? 'hidden' : 'visible');
        traceLatestAssistantSource(document.hidden ? 'page-hidden' : 'page-visible');
        automaticOutputLifecycle.trace(document.hidden ? 'page-hidden' : 'page-visible');
        if (!document.hidden) resumeAutomaticOutputs();
    });
    document.addEventListener('freeze', () => automaticOutputLifecycle.trace('page-frozen'));
    document.addEventListener('resume', resumeAutomaticOutputs);
    window.addEventListener('pageshow', resumeAutomaticOutputs);
}

/**
 * SillyTavern's message-edit cancel path intentionally redraws `message.mes`
 * directly, even when `extra.display_text` still contains Verba's translation.
 * MESSAGE_UPDATED fires after that redraw. If the underlying source did not
 * change, force one normal message render so the saved translation is visible
 * again. Use only an exact source-hash match here: a real edit must be handled
 * by MESSAGE_EDITED and translated again, never restored from a stale cache.
 */
function restoreTranslationAfterMessageUpdate(payload) {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    const id = normalizedMessageId(payload);
    if (id < 0) return;

    setTimeout(() => {
        const context = liveContext();
        const message = context.chat?.[id];
        if (!message) return;
        if (message.is_user) {
            const changed = syncInputOriginalDisplay(message, Boolean(settings.showInputOriginal));
            const element = document.querySelector(`.mes[mesid="${id}"]`);
            if ((changed || hasInputOriginalDisplay(message))
                && element && !element.querySelector('.edit_textarea')) {
                updateMessageBlock(id, message);
            }
            if (changed) scheduleChatSave(context.chat);
            return;
        }

        const source = messageSource(message);
        const sourceHash = hashText(source);
        const swipeId = currentSwipeId(message);
        const storedCandidates = [
            message?.extra?.[STATE_KEY],
            currentSwipeExtra(message, false)?.[STATE_KEY],
        ];
        const stored = storedCandidates.find(record => (
            record
            && typeof record === 'object'
            && record.sourceHash === sourceHash
            && String(record.translation || '').trim()
        ));
        if (!stored) return;

        const record = stored.swipeId === swipeId ? stored : { ...stored, swipeId };
        if (sourceViewRequested(message, record)) return;

        const messageElement = document.querySelector(`.mes[mesid="${id}"]`);
        if (!messageElement || messageElement.querySelector('.edit_textarea')) return;

        if (!message.extra || typeof message.extra !== 'object') message.extra = {};
        message.extra[STATE_KEY] = { ...record };
        message.extra.display_text = record.translation;
        delete message.extra[SOURCE_VIEW_KEY];
        syncOwnedTranslationToCurrentSwipe(message, record);

        // Force the DOM refresh even when display_text was already correct in
        // data; the edit-cancel handler bypasses display_text while redrawing.
        updateMessageBlock(id, message);
        cacheRenderedTranslation(id, message, record);
        refreshTranslationClasses();
    }, 0);
}


/**
 * SillyTavern can rebuild the message DOM from `message.mes` when a chat is
 * opened even though Verba's saved translation record and display_text are
 * still present. Re-assert the saved display state after chat load without
 * calling the translation API.
 *
 * Run in a few short passes because mobile/WebView chat rendering may finish
 * after CHAT_CHANGED itself. Only the currently active swipe is restored.
 */
function restoreSavedTranslationsAfterChatOpen() {
    if (!isTranslationExtensionActive(EXTENSION_KEY)) return;
    syncInputOriginalChat();
    const context = liveContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    let changed = false;

    chat.forEach((message, messageId) => {
        if (!message || message.is_user || message.is_system) return;

        if (repairSwipeTranslationIndexes(message)) changed = true;

        const record = currentRecord(message);
        if (!record || sourceViewRequested(message, record)) return;

        if (!message.extra || typeof message.extra !== 'object') message.extra = {};

        let messageChanged = false;
        if (!sameTranslationRecord(message.extra[STATE_KEY], record)) {
            message.extra[STATE_KEY] = { ...record };
            messageChanged = true;
        }
        if (message.extra.display_text !== record.translation) {
            message.extra.display_text = record.translation;
            messageChanged = true;
        }
        if (message.extra[SOURCE_VIEW_KEY]) {
            delete message.extra[SOURCE_VIEW_KEY];
            messageChanged = true;
        }
        if (syncOwnedTranslationToCurrentSwipe(message, record)) {
            messageChanged = true;
        }

        // CHAT_CHANGED may render the raw source directly. If this message is
        // already present in the DOM, force one normal SillyTavern redraw so
        // display_text becomes visible again.
        const messageElement = document.querySelector(`.mes[mesid="${messageId}"]`);
        if (messageElement && !messageElement.querySelector('.edit_textarea')) {
            updateMessageBlock(messageId, message);
            cacheRenderedTranslation(messageId, message, record);
        }

        if (messageChanged) changed = true;
    });

    if (changed) scheduleChatSave(chat);
    refreshTranslationClasses();
    refreshRetranslateButton();
}

function scheduleChatOpenTranslationRestore() {
    // Immediate-ish pass plus delayed passes for mobile/WebView DOM timing.
    [80, 260, 700].forEach(delay => {
        setTimeout(restoreSavedTranslationsAfterChatOpen, delay);
    });
}

function setupEvents() {
    const context = liveContext();
    const source = context.eventSource;
    const types = context.event_types || {};
    if (!source?.on) return;

    if (types.GENERATION_STARTED) {
        source.on(types.GENERATION_STARTED, (type, options, dryRun) => automaticOutputLifecycle.start(type, options, dryRun));
        source.on(types.GENERATION_STARTED, translateInputBeforeGeneration);
        source.makeLast?.(types.GENERATION_STARTED, translateInputBeforeGeneration);
    }
    if (types.MESSAGE_SENT) {
        source.on(types.MESSAGE_SENT, translateSentInputMessage);
    }
    if (types.USER_MESSAGE_RENDERED) {
        source.on(types.USER_MESSAGE_RENDERED, refreshTranslationClasses);
    }
    if (types.MESSAGE_RECEIVED) {
        source.on(types.MESSAGE_RECEIVED, payload => {
            clearTransientTranslationSelections();
            handleCompletedAssistantMessage(payload);
        });
    }
    if (types.CHARACTER_MESSAGE_RENDERED) {
        source.on(types.CHARACTER_MESSAGE_RENDERED, payload => handleCompletedAssistantMessage(payload));
    }
    if (types.GENERATION_STOPPED) source.on(types.GENERATION_STOPPED, () => {
        // The native sender may already have inserted the user's message but
        // still be awaiting saveChat before it emits MESSAGE_SENT.
        if (isTranslationExtensionActive(EXTENSION_KEY)) {
            const current = liveContext();
            attachPendingInputOriginal(current, (current.chat?.length ?? 0) - 1);
        }
        pendingInputOriginal.reset();
        automaticOutputLifecycle.stop();
    });
    if (types.MESSAGE_SWIPED) source.on(types.MESSAGE_SWIPED, handleSwipe);
    if (types.GENERATION_ENDED) source.on(types.GENERATION_ENDED, () => {
        if (isTranslationExtensionActive(EXTENSION_KEY)) {
            const current = liveContext();
            const id = pendingInputOriginal.finish(current.chat);
            if (id >= 0) {
                updateMessageBlock(id, current.chat[id]);
                scheduleChatSave(current.chat);
            }
        }
        handleGenerationEnded();
    });
    if (types.CHAT_CHANGED) {
        source.on(types.CHAT_CHANGED, () => {
            pendingInputOriginal.reset();
            characterTranslationReference.refresh();
            if (fullSourceSnapshotsEnabled) {
                lastDebugDiagnostic = null;
                fullSourceSnapshotsEnabled = false;
                const fullInput = document.querySelector('#verba-debug-full-source');
                if (fullInput) fullInput.checked = false;
            }
            sourceChangeTracer.reset();
            displayStateTrace.reset();
            executionTrace.clear();
            automaticOutputLifecycle.reset();
            // Locks and bundles are one-shot editing state. Clear tracked
            // records before caches are discarded, and also clear any stale
            // values loaded with the newly opened chat.
            clearTransientTranslationSelections();
            for (const pending of pendingOutputs.values()) {
                pending.controller.abort(outputAbortReason(
                    'VERBA_CHAT_CHANGED',
                    '채팅이 변경되어 이전 채팅의 번역을 취소했습니다.',
                    true,
                ));
            }
            pendingOutputs.clear();
            for (const controller of pendingSelectionTranslations) {
                controller.abort(outputAbortReason(
                    'VERBA_CHAT_CHANGED',
                    '채팅이 변경되어 진행 중인 선택 재번역을 취소했습니다.',
                    true,
                ));
            }
            pendingSelectionTranslations.clear();
            for (const controller of pendingInputControllers) controller.abort();
            pendingInputControllers.clear();
            failedOutputSignatures.clear();
            for (const timer of automaticTranslationTimers.values()) clearTimeout(timer);
            automaticTranslationTimers.clear();
            for (const job of swipeTranslationJobs.values()) clearTimeout(job.timer);
            swipeTranslationJobs.clear();
            renderedTranslationCache.clear();
            lastRenderedTranslationByMessage.clear();
            roleTermPlanCache.clear();
            document.querySelectorAll('.verba-swipe-hold-active').forEach(element => {
                element.classList.remove('verba-swipe-hold-active');
                element.querySelectorAll('.verba-swipe-hold-content').forEach(hold => hold.remove());
            });
            dismissPreviousOutputReturnButton();
            const requestOverlay = document.querySelector('#verba-request-overlay');
            const closeButton = requestOverlay?.querySelector('.verba-close');
            if (closeButton) closeButton.click();
            else requestOverlay?.remove();
            resetAssistantSourceObservation();
            setTimeout(() => {
                injectInputAction();
                refreshProfileSelect();
                renderNameLockManager();
                characterTranslationReference.refresh();
                scheduleChatOpenTranslationRestore();
                scheduleRecentInsteadRevisionTranslations(220);
                scheduleFreshMountedAssistantTranslations(220);
            }, 120);
            setTimeout(() => {
                scheduleRecentInsteadRevisionTranslations(220);
                scheduleFreshMountedAssistantTranslations(220);
            }, 420);
            setTimeout(() => {
                scheduleRecentInsteadRevisionTranslations(220);
                scheduleFreshMountedAssistantTranslations(220);
            }, 900);
        });
    }
    if (types.MESSAGE_EDITED) {
        source.on(types.MESSAGE_EDITED, payload => {
            traceSourceForMessage(normalizedMessageId(payload), 'message-edited');
            const id = normalizedMessageId(payload);
            scheduleAutomaticTranslation(id, 80);
        });
    }
    if (types.MESSAGE_UPDATED) {
        source.on(types.MESSAGE_UPDATED, payload => {
            traceSourceForMessage(normalizedMessageId(payload), 'message-updated');
            restoreTranslationAfterMessageUpdate(payload);
            schedulePotentialAssistantRevision(payload, 160, { allowUntranslated: true });
            setTimeout(
                () => schedulePotentialAssistantRevision(payload, 160, { allowUntranslated: true }),
                360,
            );
            setTimeout(() => {
                scheduleRecentInsteadRevisionTranslations(160);
                scheduleFreshMountedAssistantTranslations(160);
            }, 520);
        });
    }
}

function setupObserver() {
    const observer = new MutationObserver(() => {
        if (uiRefreshTimer !== null) return;
        uiRefreshTimer = setTimeout(() => {
            traceLatestAssistantSource('dom-updated');
            uiRefreshTimer = null;
            injectSettingsPanel();
            injectInputAction();
            refreshTranslationClasses();
            schedulePotentialAssistantRevision(null, 180);
            scheduleRecentInsteadRevisionTranslations(180);
            scheduleFreshMountedAssistantTranslations(180);
        }, 100);
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

function initialize() {
    registerTranslationExtension(EXTENSION_KEY);
    clearTransientTranslationSelections();
    registerVerbaSlashCommand();
    registerVerbaProfileSlashCommand();

    const stalePanels = [...document.querySelectorAll('#verba-settings, .verba-settings')];
    stalePanels.slice(1).forEach(panel => panel.remove());

    injectSettingsPanel();
    injectInputAction();
    refreshTranslationClasses();
    scheduleChatOpenTranslationRestore();
    resetAssistantSourceObservation();
    setupAutoInput();
    setupMessageCopyHold();
    setupSelection();
    setupEvents();
    traceLatestAssistantSource('startup');
    setupAutomaticOutputLifecycle();
    verbaServer.install();
    setupObserver();
    setTimeout(() => {
        scheduleRecentInsteadRevisionTranslations(220);
        scheduleFreshMountedAssistantTranslations(220);
    }, 300);
    setTimeout(() => scheduleFreshMountedAssistantTranslations(220), 900);
    globalThis.__verbaTranslatorVersion = EXTENSION_VERSION;
    console.log(`[베르바] v${EXTENSION_VERSION} 준비 완료`);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initialize, 0), { once: true });
} else {
    setTimeout(initialize, 0);
}


