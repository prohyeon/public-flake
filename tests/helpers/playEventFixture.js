// 2026-12-01 Grand Chase Classic shop capture (GET before the day-1 coupon claim), reduced to the
// fields src reads. Rewards alternate IN_GAME_COUPON (odd days) and FLAKE (even days).
export const capturedPlayEventShop = {
  "service_id": "GM-2909-69EF0A7A_IND",
  "attendance_type": "ACCUMULATED_PLAY_SYSTEM",
  "date_info": {
    "attend_start_dt": "2026-12-01T00:00:00",
    "attend_end_dt": "2026-12-31T23:59:59"
  },
  "event_not_started": false,
  "event_ended": false,
  "exchange_condition": true,
  "accumulated_plays": {
    "total_play_days": 1,
    "rewards": [
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 1,
        "item_no": 52,
        "item_name": "그랜드체이스 클래식<br>1,000원 할인 쿠폰",
        "is_received": false,
        "sold_out": false,
        "eligible": true
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 1000,
        "rewardable_days": 2,
        "item_no": 53,
        "item_name": "1,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 3,
        "item_no": 54,
        "item_name": "그랜드체이스 클래식<br>1,000원 할인 쿠폰",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 1000,
        "rewardable_days": 4,
        "item_no": 55,
        "item_name": "1,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 5,
        "item_no": 56,
        "item_name": "그랜드체이스 클래식<br>1,000원 할인 쿠폰",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 2000,
        "rewardable_days": 6,
        "item_no": 57,
        "item_name": "2,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 7,
        "item_no": 58,
        "item_name": "그랜드체이스 클래식<br>1,000원 할인 쿠폰",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 2000,
        "rewardable_days": 8,
        "item_no": 59,
        "item_name": "2,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 9,
        "item_no": 60,
        "item_name": "그랜드체이스 클래식<br>2,000원 할인 쿠폰",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 3000,
        "rewardable_days": 10,
        "item_no": 61,
        "item_name": "3,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 11,
        "item_no": 62,
        "item_name": "그랜드체이스 클래식<br>2,000원 할인 쿠폰",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 3000,
        "rewardable_days": 12,
        "item_no": 63,
        "item_name": "3,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "IN_GAME_COUPON",
        "has_game_character": false,
        "flake_amount": 0,
        "rewardable_days": 13,
        "item_no": 64,
        "item_name": "1만원 쿠폰 &amp; 인게임 아이템 3종",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      },
      {
        "item_type": "FLAKE",
        "has_game_character": false,
        "flake_amount": 5000,
        "rewardable_days": 14,
        "item_no": 65,
        "item_name": "5,000 플레이크",
        "is_received": false,
        "sold_out": false,
        "eligible": false
      }
    ]
  },
  "month": "202612"
};
export const playEventShop = () => structuredClone(capturedPlayEventShop);

// The 2026-12-01 coupon claim reply. The FLAKE reply below is the 2026-10-01 Special Force shape.
export const couponClaimReply = itemNo => ({ total_attendance_days: 1, item_no: itemNo, coupon_id: 16025,
    have_playtime_mission: false, event_category: 'ACCUMULATE_PLAY' });
export const flakeClaimReply = (itemNo, flakeAmount) => ({ total_attendance_days: 1, item_no: itemNo,
    flake_amount: flakeAmount, have_playtime_mission: false, category: 'ACCUMULATE_PLAY' });
