// Accumulated-play event shop (CONFIG.playEvent): read for the status line, claimed by full automation.
// No panel of its own; the status line is the only UI.
import { getPlayEventShop, claimPlayEventReward, CLAIM_ROUTES } from '../api/playEvent.js';
import { CONFIG } from '../config.js';
import { extractHeaders } from '../utils/auth.js';
import { state } from '../state.js';
import { log } from '../ui/logger.js';

const parseKst = date => new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(date || '') ? date : `${date}+09:00`);

export function normalizePlayEvent(value, now = new Date()) {
    if (value?.notAvailable) return { success: true, notAvailable: true };
    if (value?.notEligible) return { success: true, notEligible: true, code: value.code };
    const name = CONFIG.playEvent.name;
    const start = parseKst(value?.date_info?.attend_start_dt), end = parseKst(value?.date_info?.attend_end_dt);
    const plays = value?.accumulated_plays;
    if (value?.service_id !== CONFIG.playEvent.gameId || value.attendance_type !== 'ACCUMULATED_PLAY_SYSTEM' ||
        !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start ||
        !Number.isSafeInteger(plays?.total_play_days) || plays.total_play_days < 0 || !Array.isArray(plays.rewards) ||
        ![value.event_not_started, value.event_ended, value.exchange_condition].every(flag => typeof flag === 'boolean')) {
        throw new Error(`${name} 상태 형식 확인 실패`);
    }
    const seen = new Set();
    const rewards = plays.rewards.map(reward => {
        if (!Number.isSafeInteger(reward.item_no) || reward.item_no <= 0 || seen.has(reward.item_no) ||
            !Number.isSafeInteger(reward.rewardable_days) || reward.rewardable_days <= 0 ||
            ![reward.eligible, reward.is_received, reward.sold_out].every(flag => typeof flag === 'boolean')) {
            throw new Error(`${name} 보상 형식 확인 실패`);
        }
        seen.add(reward.item_no);
        return { ...reward };
    }).sort((a, b) => a.rewardable_days - b.rewardable_days);
    const active = !value.event_not_started && !value.event_ended && now >= start && now <= end;
    // Coupons and FLAKE are both claimed. A reward that needs a game character, or of an unknown type, never is.
    const claimable = rewards.filter(r => active && value.exchange_condition && r.eligible &&
        !r.is_received && !r.sold_out && CLAIM_ROUTES[r.item_type] && !r.has_game_character);
    const ended = Boolean(value.event_ended || now > end);
    return {
        success: true, month: value.month, active, ended,
        notStarted: Boolean(value.event_not_started || now < start),
        // 완료: 보상을 모두 받았다. 마지막 일차를 넘겨도 미수령 보상이 있으면 아니다.
        finished: rewards.length > 0 && rewards.every(r => r.is_received),
        exchangeCondition: value.exchange_condition, totalPlayDays: plays.total_play_days,
        rewardCount: rewards.length, receivedCount: rewards.filter(r => r.is_received).length,
        rewards, claimable
    };
}

export async function checkPlayEvent(headers, deps = {}) {
    try {
        return normalizePlayEvent(await (deps.getShop || getPlayEventShop)(headers), deps.now || new Date());
    } catch (error) {
        return { success: false, error: error.message };
    }
}

function flakeAmount(reward, response) {
    if (reward.item_type !== 'FLAKE') return 0;
    const amount = Number.isFinite(response?.flake_amount) ? response.flake_amount : reward.flake_amount;
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

/**
 * Claims every claimable reward, rereading the shop before each POST and verifying receipt after.
 * One failed claim does not stop the others. A failure is only logged: it never fails the automation,
 * and the next run tries again.
 */
export async function collectPlayEventRewards(headers, deps = {}) {
    const name = CONFIG.playEvent.name;
    const check = () => checkPlayEvent(headers, deps);
    const assertSession = () => {
        const current = (deps.getHeaders || extractHeaders)();
        if (current.Authorization !== headers.Authorization) throw new Error('로그인 계정이 변경되어 작업을 중단했습니다');
    };
    let earned = 0;
    let attempted = false;
    const claimed = [];
    const failed = new Map();
    try {
        assertSession();
        const before = await check();
        if (!before.success) throw new Error(before.error);
        if (before.notAvailable || before.notEligible || before.finished || !before.active ||
            before.claimable.length === 0) {
            if (before.active && !before.finished && before.exchangeCondition && before.totalPlayDays > 0) {
                log(`${name}: 받을 보상 없음 (${before.totalPlayDays}일 · 플레이 기록은 최대 5분 뒤 반영)`, 'info');
            }
            return { success: true, skipped: true, attempted, earned, claimed, before, after: before };
        }
        for (const candidate of before.claimable) {
            assertSession();
            const fresh = await check();
            if (!fresh.success) throw new Error(fresh.error);
            const reward = fresh.claimable?.find(r => r.item_no === candidate.item_no);
            if (!reward) continue;
            assertSession();
            attempted = true;
            let response;
            try {
                response = await (deps.claim || claimPlayEventReward)(headers, reward);
            } catch (error) {
                // Never retry an ambiguous POST; the reread below decides receipt.
                failed.set(reward.item_no, `${reward.rewardable_days}일차 ${error.message}`);
                continue;
            }
            const amount = flakeAmount(reward, response);
            earned += amount;
            claimed.push(reward.item_no);
            state.earnings.playEvent = (state.earnings.playEvent || 0) + amount;
            log(`${name} ${reward.rewardable_days}일차: ${reward.item_type === 'FLAKE'
                ? `${amount.toLocaleString()} F` : '쿠폰'} 수령`, 'success');
        }
        assertSession();
        const after = await check();
        if (!after.success) throw new Error(after.error);
        const received = id => after.rewards.find(r => r.item_no === id)?.is_received === true;
        const stillFailed = [...failed].filter(([id]) => !received(id)).map(([, message]) => message);
        if (stillFailed.length > 0) throw new Error(`수령 실패: ${stillFailed.join(', ')}`);
        if (claimed.some(id => !received(id)) || after.claimable.length > 0) {
            throw new Error('보상 반영 확인 대기 — 새로고침 후 확인해 주세요');
        }
        return { success: true, attempted, earned, claimed, before, after };
    } catch (error) {
        log(`${name}: ${error.message}`, 'warning');
        return { success: false, attempted, earned, claimed, error: error.message };
    }
}
