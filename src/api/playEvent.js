import { CONFIG } from '../config.js';
import { apiRequest } from './request.js';
import { makeEventHubHeaders } from './headers.js';

// Claim route per reward type. FLAKE: Special Force capture (2026-10-01).
// IN_GAME_COUPON: Grand Chase capture (2026-12-01). Other types are never claimed.
export const CLAIM_ROUTES = Object.freeze({ FLAKE: 'flake', IN_GAME_COUPON: 'coupon' });

function requireOK(response) {
    if (response?.code !== 0 || !response.value) {
        throw new Error(`${CONFIG.playEvent.name} API 확인 실패 (code=${response?.code ?? '없음'})`);
    }
    return response.value;
}

export async function getPlayEventShop(headers) {
    const eventHeaders = makeEventHubHeaders(headers);
    const links = requireOK(await apiRequest(`${CONFIG.api.baseUrl}/dailyshop/v1.0/services/family-links`,
        'GET', eventHeaders, null, { timeout: 15000 }));
    if (!Array.isArray(links)) throw new Error('행사 목록 형식 확인 실패');
    const month = links.find(link => link.service_id === CONFIG.playEvent.key)?.progress_month;
    if (!month) return { notAvailable: true };
    if (!/^\d{6}$/.test(String(month))) throw new Error('행사 월 형식 확인 실패');
    // The event page reads the shop by game ID, not by the family-links key.
    const response = await apiRequest(
        `${CONFIG.api.baseUrl}/dailyshop/v1.0/${month}/services/${CONFIG.playEvent.gameId}`,
        'GET', eventHeaders, null, { timeout: 15000 });
    // Only an account that owns the game and agreed to its terms was captured. Any other API code
    // means the event does not apply to this account; it is never a reason to claim. A reply without
    // a code (a login page, for example) still fails in requireOK.
    if (Number.isInteger(response?.code) && response.code !== 0) return { notEligible: true, code: response.code };
    return { ...requireOK(response), month: String(month) };
}

export async function claimPlayEventReward(headers, reward) {
    const route = CLAIM_ROUTES[reward?.item_type];
    if (!route || !Number.isSafeInteger(reward.item_no) || reward.item_no <= 0) {
        throw new Error(`지원하지 않는 ${CONFIG.playEvent.name} 보상`);
    }
    const value = requireOK(await apiRequest(
        `${CONFIG.api.baseUrl}/dailyshop/v1.0/attendances/accumulate-play/${route}?item_no=${reward.item_no}`,
        'POST', { ...makeEventHubHeaders(headers), 'Content-Type': 'application/json' },
        { item_no: reward.item_no }, { timeout: 15000 }));
    // The coupon reply names the category event_category; the October FLAKE reply named it category.
    const category = value.category ?? value.event_category;
    if (value.item_no !== reward.item_no || (category !== undefined && category !== 'ACCUMULATE_PLAY')) {
        throw new Error('보상 응답 일치 확인 실패; 상태를 새로고침해 주세요');
    }
    return value;
}
