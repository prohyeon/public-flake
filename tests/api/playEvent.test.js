import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlayEventShop, claimPlayEventReward } from '../../src/api/playEvent.js';
import { playEventShop, couponClaimReply, flakeClaimReply } from '../helpers/playEventFixture.js';

const headers = { Authorization: 'Bearer fake', 'X-UUID': 'fake-device' };
const LINKS = [
    { service_id: 'RIICHICITY_IND', progress_month: '202612' },
    { service_id: 'grandchaseclassic', progress_month: '202612' },
    { service_id: 'STOVEINDIE', progress_month: '202612' }
];

function fakeGm(t, respond) {
    const original = globalThis.GM_xmlhttpRequest;
    t.after(() => { globalThis.GM_xmlhttpRequest = original; });
    const calls = [];
    globalThis.GM_xmlhttpRequest = config => {
        calls.push(config);
        const body = respond(config);
        config.onload({ status: 200, responseText: typeof body === 'string' ? body : JSON.stringify(body) });
    };
    return calls;
}

test('shop read: month from family-links, shop by game ID (as the captured event page), event-hub headers', async t => {
    const calls = fakeGm(t, config => ({ code: 0, value: config.url.endsWith('family-links') ? LINKS : playEventShop() }));
    const shop = await getPlayEventShop(headers);
    assert.equal(shop.month, '202612');
    assert.equal(shop.accumulated_plays.total_play_days, 1);
    assert.equal(calls[0].url, 'https://api.onstove.com/dailyshop/v1.0/services/family-links');
    assert.equal(calls[1].url, 'https://api.onstove.com/dailyshop/v1.0/202612/services/GM-2909-69EF0A7A_IND');
    for (const call of calls) {
        assert.equal(call.method, 'GET');
        assert.equal(call.headers['caller-id'], 'event-hub');
        assert.equal(call.headers.Origin, 'https://event.onstove.com');
        assert.equal(call.timeout, 15000);
    }
});

test('shop read: no family-links entry means no event and no shop request', async t => {
    const calls = fakeGm(t, () => ({ code: 0, value: LINKS.filter(link => link.service_id !== 'grandchaseclassic') }));
    assert.deepEqual(await getPlayEventShop(headers), { notAvailable: true });
    assert.equal(calls.length, 1);
});

test('shop read: a non-zero shop code is "not eligible"; a reply without a code still fails', async t => {
    let shopReply = { code: 95009, message: 'not agreed' };
    fakeGm(t, config => (config.url.endsWith('family-links') ? { code: 0, value: LINKS } : shopReply));
    assert.deepEqual(await getPlayEventShop(headers), { notEligible: true, code: 95009 });
    shopReply = '<html>login</html>';
    await assert.rejects(() => getPlayEventShop(headers), /API 확인 실패/);
});

test('claim: coupon and FLAKE routes with the captured body; both reply shapes are accepted', async t => {
    const rewards = playEventShop().accumulated_plays.rewards;
    const calls = fakeGm(t, config => {
        const itemNo = JSON.parse(config.data).item_no;
        return { code: 0, value: config.url.includes('/coupon?') ? couponClaimReply(itemNo) : flakeClaimReply(itemNo, 1000) };
    });
    assert.equal((await claimPlayEventReward(headers, rewards[0])).event_category, 'ACCUMULATE_PLAY');
    assert.equal((await claimPlayEventReward(headers, rewards[1])).flake_amount, 1000);
    assert.equal(calls[0].url, 'https://api.onstove.com/dailyshop/v1.0/attendances/accumulate-play/coupon?item_no=52');
    assert.equal(calls[1].url, 'https://api.onstove.com/dailyshop/v1.0/attendances/accumulate-play/flake?item_no=53');
    for (const [index, call] of calls.entries()) {
        assert.equal(call.method, 'POST');
        assert.deepEqual(JSON.parse(call.data), { item_no: rewards[index].item_no });
        assert.equal(call.headers['caller-id'], 'event-hub');
        assert.equal(call.headers['Content-Type'], 'application/json');
    }
});

test('claim: an unknown reward type sends nothing; a reply for another item or category is rejected', async t => {
    const reward = playEventShop().accumulated_plays.rewards[1];
    let reply = { code: 0, value: { item_no: 99, category: 'ACCUMULATE_PLAY' } };
    const calls = fakeGm(t, () => reply);
    await assert.rejects(() => claimPlayEventReward(headers, { ...reward, item_type: 'ITEMBOX' }), /지원하지 않는/);
    assert.equal(calls.length, 0);
    await assert.rejects(() => claimPlayEventReward(headers, reward), /응답 일치 확인 실패/);
    reply = { code: 0, value: { item_no: 53, event_category: 'DAILY' } };
    await assert.rejects(() => claimPlayEventReward(headers, reward), /응답 일치 확인 실패/);
    reply = { code: 1001, message: '이미 수령' };
    await assert.rejects(() => claimPlayEventReward(headers, reward), /API 확인 실패 \(code=1001\)/);
});
