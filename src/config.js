export const CONFIG = {
    version: '3.1.3',
    lastUpdated: '2026-11-21',
    debug: false,
    maintenanceMode: {
        enabled: false,
        startDate: '2025-11-01',
        message: '11월 플레이크 구조 확인중입니다, 업데이트 이후 사용할 수 있습니다'
    },
    api: {
        baseUrl: 'https://api.onstove.com'
    },
    delays: {
        betweenActions: 200
    },
    roulette: {
        enabled: true,
        subEventNo: '1000000353',
        extraSubEventNo: '1000000357',
        drawCost: 100,
        maxDraws: 30,
        maxRetries: 3,
        retryDelay: 1000
    },
    dailyMissions: {
        enabled: true,
        skipMissions: [],
        visitDelay: 3000
    },
    contentMissions: {
        enabled: true
    },
    weeklyMissions: {
        enabled: true
    },
    bannerMissions: {
        enabled: true,
        visitDelay: 3000
    },
    attendanceMissions: {
        enabled: true
    },
    surveyMissions: {
        enabled: true,
        voteStrategy: 'highest'
    },
    prizeEntry: {
        enabled: true,
        missionNo: 359,
        eventNo: 1000000354,
        giftNo: 1000001776,
        missionTitle: '경품 응모하기',
        targetGiftName: '스토브 5,000 포인트',
        flakeCost: 500
    },
    // 누적 플레이 출석 교환 상점. key는 family-links의 service_id, gameId는 상점 조회 주소에 쓴다.
    // 행사가 family-links에서 빠지면 조회·수령 모두 하지 않는다.
    playEvent: { key: 'grandchaseclassic', gameId: 'GM-2909-69EF0A7A_IND', name: '그랜드체이스' },
    preRegistration: {
        enabled: true,
        // month(KST YYYYMM)에만, endDate(KST, 당일부터 중지) 전까지만 요청한다. 새 사전등록은 여기에 추가한다.
        campaigns: [
            { month: '202610', key: 'luvplace', title: 'luvplace 사전등록', shopItemId: 14203, endDate: '2026-10-15' }
        ]
    },
    pointExchange: {
        enabled: true,
        clientId: 'M_STOVE_COMMUNITY',
        fromUseRuleId: 'ML_STOVE_COMMUNITY_MILE_PLAY',
        toDepositRuleId: 'PL_STOVE_COMMUNITY_MILE_PAID',
        pointAmount: 7700,
        requiredFlakeAmount: 192500,
        description: '플레이크 전환'
    },
    lostArkCashCharge: {
        enabled: true,
        gameCode: '45',
        pointClientId: 'M_STOVE_PC',
        pointUseRuleId: 'ML_STOVE_PC_MILE_PAID',
        pointAmount: 7700,
        cashAmount: 7700,
        productName: '7,700 로열 크리스탈',
        paytoolCode: 58,
        pgpCode: 'POQ',
        pgCode: 'SP_CREDITCARD_PLCC',
        mallId: 'spay_la6',
        pointPaytoolCode: 99,
        pointPgCode: 'STOVE_MILEAGE',
        pointMallId: 'STOVE_MILEAGE'
    }
};
