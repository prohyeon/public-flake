import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePlayEvent, collectPlayEventRewards } from '../../src/workflows/playEvent.js';
import { playEventStatusHTML } from '../../src/ui/status.js';
import { state } from '../../src/state.js';
import { playEventShop } from '../helpers/playEventFixture.js';

const now = new Date('2026-12-02T12:00:00+09:00');
const headers = { Authorization: 'Bearer test-only', 'X-UUID': 'test-device' };

function quietDocument(t) {
    const original = globalThis.document;
    globalThis.document = { getElementById: () => null };
    t.after(() => { globalThis.document = original; });
}

/** The captured shop advanced to `days` play days, with `received` item numbers already claimed. */
function shopAt(days, received = []) {
    const value = playEventShop();
    value.accumulated_plays.total_play_days = days;
    for (const reward of value.accumulated_plays.rewards) {
        reward.eligible = reward.rewardable_days <= days;
        reward.is_received = received.includes(reward.item_no);
    }
    return value;
}

test('captured shop: day-1 coupon is claimable, 14 rewards, not finished', () => {
    const result = normalizePlayEvent(playEventShop(), now);
    assert.equal(result.active, true);
    assert.equal(result.totalPlayDays, 1);
    assert.equal(result.rewardCount, 14);
    assert.deepEqual(result.claimable.map(r => r.item_no), [52]);
    assert.equal(result.finished, false);
    assert.equal(normalizePlayEvent(playEventShop(), new Date('2027-01-01T00:00:00+09:00')).ended, true);
    assert.equal(normalizePlayEvent(playEventShop(), new Date('2027-01-01T00:00:00+09:00')).claimable.length, 0);
});

test('never claimed: game-character rewards, unknown types, sold out, ended, or exchange_condition false', () => {
    for (const change of [
        v => { v.accumulated_plays.rewards[0].has_game_character = true; },
        v => { v.accumulated_plays.rewards[0].item_type = 'ITEMBOX'; },
        v => { v.accumulated_plays.rewards[0].sold_out = true; },
        v => { v.event_ended = true; },
        v => { v.exchange_condition = false; }
    ]) {
        const value = playEventShop(); change(value);
        assert.deepEqual(normalizePlayEvent(value, now).claimable, []);
    }
});

test('malformed or duplicated rewards fail closed; "not eligible" and "no event" pass through', () => {
    for (const change of [v => { v.accumulated_plays.total_play_days = '1'; },
        v => { v.accumulated_plays.rewards[0].eligible = 'true'; },
        v => { v.accumulated_plays.rewards.push(v.accumulated_plays.rewards[0]); },
        v => { v.service_id = 'OTHER_GAME'; }]) {
        const value = playEventShop(); change(value);
        assert.throws(() => normalizePlayEvent(value, now));
    }
    assert.deepEqual(normalizePlayEvent({ notEligible: true, code: 95009 }, now), { success: true, notEligible: true, code: 95009 });
    assert.deepEqual(normalizePlayEvent({ notAvailable: true }, now), { success: true, notAvailable: true });
});

test('collect: claims the coupon and the FLAKE reward, rereads before each claim, verifies receipt', async t => {
    quietDocument(t);
    const received = [];
    const claims = [];
    let reads = 0;
    const deps = { now, getHeaders: () => headers, getShop: async () => { reads++; return shopAt(2, received); },
        claim: async (_headers, reward) => {
            claims.push(reward.item_no);
            received.push(reward.item_no);
            return reward.item_type === 'FLAKE' ? { item_no: reward.item_no, flake_amount: 1000 } : { item_no: reward.item_no };
        } };
    delete state.earnings.playEvent;
    const result = await collectPlayEventRewards(headers, deps);
    assert.equal(result.success, true);
    assert.equal(result.attempted, true);
    assert.deepEqual(result.claimed, [52, 53]);
    assert.equal(result.earned, 1000);
    assert.equal(state.earnings.playEvent, 1000);
    assert.equal(reads, 4, 'one read before, one before each claim, one to verify');
    assert.equal(result.after.receivedCount, 2);

    const again = await collectPlayEventRewards(headers, deps);
    assert.equal(again.success, true);
    assert.equal(again.skipped, true);
    assert.equal(again.attempted, false);
    assert.deepEqual(claims, [52, 53], 'a repeat run claims nothing');
});

test('collect: a FLAKE reply without flake_amount counts the reward row amount', async t => {
    quietDocument(t);
    const received = [52];
    delete state.earnings.playEvent;
    const result = await collectPlayEventRewards(headers, { now, getHeaders: () => headers,
        getShop: async () => shopAt(2, received),
        claim: async (_headers, reward) => { received.push(reward.item_no); return { item_no: reward.item_no, event_category: 'ACCUMULATE_PLAY' }; } });
    assert.equal(result.success, true);
    assert.equal(result.earned, 1000);
});

test('collect: no event, not eligible or nothing claimable never posts', async t => {
    quietDocument(t);
    let posts = 0;
    const claim = async () => { posts++; };
    for (const getShop of [async () => ({ notAvailable: true }), async () => ({ notEligible: true, code: 1 }),
        async () => shopAt(1, [52])]) {
        const result = await collectPlayEventRewards(headers, { now, getHeaders: () => headers, getShop, claim });
        assert.equal(result.success, true);
        assert.equal(result.attempted, false);
    }
    assert.equal(posts, 0);
});

test('collect: account switch stops before posting; a failed or unverified POST is reported', async t => {
    quietDocument(t);
    let session = headers, posts = 0;
    const switched = await collectPlayEventRewards(headers, { now, getHeaders: () => session,
        getShop: async () => { session = { Authorization: 'Bearer changed' }; return playEventShop(); },
        claim: async () => { posts++; } });
    assert.equal(switched.success, false);
    assert.equal(switched.attempted, false);
    assert.equal(posts, 0);

    session = headers;
    const failed = await collectPlayEventRewards(headers, { now, getHeaders: () => session,
        getShop: async () => playEventShop(), claim: async () => { posts++; throw new Error('timeout'); } });
    assert.equal(failed.success, false);
    assert.equal(failed.attempted, true);
    assert.equal(posts, 1);
    assert.equal(failed.error, '수령 실패: 1일차 timeout');

    const pending = await collectPlayEventRewards(headers, { now, getHeaders: () => session,
        getShop: async () => playEventShop(), claim: async (_headers, reward) => ({ item_no: reward.item_no }) });
    assert.equal(pending.success, false);
    assert.match(pending.error, /반영 확인 대기/);
});

test('collect: one failing reward does not block the later ones; a timed-out POST the server kept is fine', async t => {
    quietDocument(t);
    const received = [];
    const posted = [];
    const deps = failing => ({ now, getHeaders: () => headers, getShop: async () => shopAt(2, received),
        claim: async (_headers, reward) => {
            posted.push(reward.item_no);
            if (reward.item_no === failing) throw new Error('응답 일치 확인 실패');
            received.push(reward.item_no);
            return { item_no: reward.item_no, flake_amount: reward.flake_amount };
        } });
    delete state.earnings.playEvent;
    const result = await collectPlayEventRewards(headers, deps(52));
    assert.deepEqual(posted, [52, 53], 'day 2 is still claimed after day 1 fails');
    assert.deepEqual(result.claimed, [53]);
    assert.equal(result.success, false);
    assert.equal(result.error, '수령 실패: 1일차 응답 일치 확인 실패');
    assert.equal(state.earnings.playEvent, 1000);

    // The next run retries day 1; this time the POST throws but the server did record it.
    const kept = await collectPlayEventRewards(headers, { ...deps(null), claim: async (_headers, reward) => {
        posted.push(reward.item_no);
        received.push(reward.item_no);
        throw new Error('API request timed out');
    } });
    assert.deepEqual(posted, [52, 53, 52]);
    assert.equal(kept.success, true);
});

test('status line: one cell for every state', () => {
    const text = status => playEventStatusHTML(status).replace(/<[^>]+>/g, '');
    assert.equal(text({ loading: true }), '확인 중...');
    assert.equal(text({ success: false, error: 'x' }), '확인 실패');
    assert.equal(text({ success: true, notAvailable: true }), '-');
    assert.equal(text({ success: true, notEligible: true }), '해당 없음');
    assert.equal(text(normalizePlayEvent(playEventShop(), now)), '1일 · 미수령 1');
    assert.equal(text(normalizePlayEvent(shopAt(1, [52]), now)), '1일 · 수령 완료');
    assert.equal(text(normalizePlayEvent(shopAt(0), now)), '플레이 기록 없음');
    const everyNo = playEventShop().accumulated_plays.rewards.map(r => r.item_no);
    assert.equal(text(normalizePlayEvent(shopAt(14, everyNo), now)), '전부 완료');
    assert.equal(text(normalizePlayEvent(playEventShop(), new Date('2027-01-01T00:00:00+09:00'))), '행사 종료');
    assert.equal(text(normalizePlayEvent(playEventShop(), new Date('2026-11-30T23:59:59+09:00'))), '시작 전');
    const notAllowed = playEventShop(); notAllowed.exchange_condition = false;
    assert.equal(text(normalizePlayEvent(notAllowed, now)), '해당 없음');
});
