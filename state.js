/**
 * 人生後援系統 Phase 1 MVP — 核心領域狀態機與 5 大法務硬鎖引擎
 * Architecture Spec: docs/sd_architecture.md (v1.0.0-MVP)
 * Zero-Build / file:// compatible (No ES Module exports, no DOM dependency)
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = 'v1.1.0-mvp';
  var STORAGE_KEY = 'lbd_mvp_state_v2';
  var TTL_DURATION_SEC = 2700; // 45 minutes
  var TTL_WARNING_THRESHOLD_SEC = 600; // <= 10 minutes remaining (at 35m mark)
  var ACCEPT_TIMEOUT_SEC = 300; // 5 minutes
  var TWENTY_FOUR_HOURS_MS = 86400000; // 24h irreversible mask threshold
  var MASKED_TEXT = '***已依個資法遮罩***';
  var DIRECT_PAY_NOTICE = '尾款 100% 現場直付服務人員（平台 0% 抽成、不經手時薪）';
  var ELDER_MOBILITY_LABELS = {
    INDEPENDENT: '可自行走動（陪伴/陪診）',
    ASSISTED_WALK: '需輔具/輪椅外出陪診',
    PHYSICAL_CARE: '需協助移位/進食/擦澡（限照服資格）'
  };

  // =========================================================================
  // 1. 策略旗標與生活圈設定 (Billing Flag & Region Configs)
  // =========================================================================

  var BILLING_STRATEGIES = {
    FREE_PROMO: {
      mode: 'FREE_PROMO',
      label: '首發推廣免費 ($0)',
      shortLabel: 'FREE_PROMO ($0)',
      platformLockFeeNTD: 0,
      requiresPreAuth: false,
      badgeText: '推廣期 $0 平台鎖單費',
      checkoutNotice: 'Phase 1 推廣期免收鎖單費；服務人員時薪尾款請於結案時現場直付。'
    },
    PER_ORDER_FEE: {
      mode: 'PER_ORDER_FEE',
      label: '單次軟體鎖單費 ($149)',
      shortLabel: 'PER_ORDER_FEE ($149)',
      platformLockFeeNTD: 149,
      requiresPreAuth: true,
      badgeText: '單次極速鎖單費 $149（預授權）',
      checkoutNotice: '鎖單將預授權 $149 軟體媒合費（未成功接單全額釋放）；人員時薪尾款仍採現場直付。'
    },
    SAFETY_MONTHLY_PASS: {
      mode: 'SAFETY_MONTHLY_PASS',
      label: '安心通行月票 ($199/月)',
      shortLabel: 'SAFETY_MONTHLY_PASS ($199/月)',
      platformLockFeeNTD: 199,
      requiresPreAuth: true,
      badgeText: '安心月票 $199/月（本月免單次費）',
      checkoutNotice: '持有安心通行證免單次鎖單費（或首次加購 $199/月）；人員時薪尾款現場直付。'
    }
  };

  var REGION_CONFIGS = {
    taichung_beitun: {
      regionId: 'taichung_beitun',
      name: '台中北屯／西屯中科圈（5km）',
      shortBadge: '台中北屯 5km',
      center: { lat: 24.1803, lng: 120.6865 },
      radiusKm: 5,
      landmarks: ['機捷特區', '中臺科大', '十四期重劃區', '中科園區'],
      hrTargetCluster: '中科半導體與精密機械聚落',
      buyerDefaultLocation: { label: '北屯區敦富路 368 號 11 樓之 2（機捷特區）', district: '北屯機捷特區', lat: 24.1865, lng: 120.7032 },
      backupNanny: {
        id: 'prov_tc_ops_backup',
        name: '李佩珊（官方特約備援保母）',
        role: 'NANNY',
        serviceDomain: 'CHILDCARE',
        avatarTag: '李',
        nannyRegistryNo: '中市居托登字第 1080302 號',
        hourlyRateNTD: 320,
        surgeBonusPercent: 0,
        surgeEnabled: false,
        approvedServiceType: 'AT_BUYER_HOME',
        approvedAddress: null,
        distanceKm: 1.5
      },
      backupElderCaregiver: {
        id: 'prov_tc_elder_ops_backup',
        name: '陳淑芬（官方特約備援照服員）',
        role: 'ELDER_CAREGIVER',
        serviceDomain: 'ELDERCARE',
        avatarTag: '芬',
        caregiverCertNo: '中市照服結業字第 1090218 號',
        hourlyRateNTD: 380,
        surgeBonusPercent: 0,
        surgeEnabled: false,
        approvedServiceType: 'AT_BUYER_HOME',
        approvedAddress: null,
        distanceKm: 1.4
      },
      seedProviders: [
        {
          id: 'prov_tc_elder_1',
          serviceDomain: 'ELDERCARE',
          name: '陳淑惠 照服協助員',
          role: 'ELDER_CAREGIVER',
          avatarTag: '惠',
          ratingBadge: '照服結業＋良民證 · 回購 22 家庭',
          repurchaseCount: 22,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「您好，我是北屯資深照服員陳淑惠，熟悉協助移位、進食與擦澡，可即時支援短時家屬喘息！」',
          hourlyRateNTD: 380,
          surgeBonusPercent: 15,
          surgeEnabled: true,
          nannyRegistryNo: null,
          caregiverCertNo: '中市照服結業字第 1080912 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 365,
          policeClearanceExpiresAtOffsetDays: 200,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 4,
          distanceKm: 1.2,
          coords: { x: 38, y: 42 }
        },
        {
          id: 'prov_tc_elder_2',
          serviceDomain: 'ELDERCARE',
          name: '黃志明 銀髮陪診員',
          role: 'ELDER_COMPANION',
          avatarTag: '黃',
          ratingBadge: '良民證＋台語流利 · 回購 14 家庭',
          repurchaseCount: 14,
          voiceIntroDurationSec: 14,
          voiceTranscript: '「阿公阿嬤免煩惱！我台語國語都通，陪去中國醫或慈濟看診拿藥、散步聊天最拿手！」',
          hourlyRateNTD: 300,
          surgeBonusPercent: 15,
          surgeEnabled: false,
          nannyRegistryNo: null,
          caregiverCertNo: null,
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 240,
          policeClearanceExpiresAtOffsetDays: 180,
          studentOrDegreeVerified: false,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 3,
          distanceKm: 1.7,
          coords: { x: 64, y: 34 }
        },
        {
          id: 'prov_tc_elder_3',
          serviceDomain: 'ELDERCARE',
          name: '張國強 照服協助員',
          role: 'ELDER_CAREGIVER',
          avatarTag: '強',
          ratingBadge: '單一級照服技術士 · 應答 97%',
          repurchaseCount: 16,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「具備勞動部單一級照服技術士證，協助長輩起居移位與備餐最有經驗，隨叫隨到！」',
          hourlyRateNTD: 400,
          surgeBonusPercent: 20,
          surgeEnabled: true,
          nannyRegistryNo: null,
          caregiverCertNo: '勞動部照服技術士第 178-004512 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 420,
          policeClearanceExpiresAtOffsetDays: 210,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'OFFLINE_DRAFT',
          morningCoffeeStreak: 4,
          distanceKm: 2.1,
          coords: { x: 28, y: 62 }
        },
        {
          id: 'prov_tc_elder_4_expired',
          serviceDomain: 'ELDERCARE',
          name: '吳美玲（測試C6過期）',
          role: 'ELDER_CAREGIVER',
          avatarTag: '美',
          ratingBadge: '⚠️ 良民證逾期測試帳',
          repurchaseCount: 5,
          voiceIntroDurationSec: 12,
          voiceTranscript: '「此帳號用於演示 C6 良民證或照服資格逾期遭系統硬阻擋無法亮燈。」',
          hourlyRateNTD: 350,
          surgeBonusPercent: 0,
          surgeEnabled: false,
          nannyRegistryNo: null,
          caregiverCertNo: '中市照服結業字第 1060201 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 90,
          policeClearanceExpiresAtOffsetDays: -3,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'OFFLINE_DRAFT',
          morningCoffeeStreak: 0,
          distanceKm: 2.9,
          coords: { x: 75, y: 70 }
        },
        {
          id: 'prov_tc_1',
          serviceDomain: 'CHILDCARE',
          name: '林淑芬 保母',
          role: 'NANNY',
          avatarTag: '林',
          ratingBadge: '回購 18 組家庭 · 應答 98%',
          repurchaseCount: 18,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「媽咪您好，我是北屯登記 8 年的林保母，家裡有消毒完畢的遊戲地墊，臨時有事可以放心交給我！」',
          hourlyRateNTD: 300,
          surgeBonusPercent: 15,
          surgeEnabled: true,
          nannyRegistryNo: '中市居托登字第 1090428 號',
          approvedServiceType: 'IN_HOME',
          approvedAddress: '台中市北屯區松竹路三段 188 號 4 樓（核准在宅）',
          certExpiresAtOffsetDays: 365,
          policeClearanceExpiresAtOffsetDays: 180,
          studentOrDegreeVerified: false,
          currentTotalChildren: 1,
          currentUnder2Children: 1,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 4,
          distanceKm: 1.1,
          coords: { x: 42, y: 38 }
        },
        {
          id: 'prov_tc_2',
          serviceDomain: 'CHILDCARE',
          name: '陳語彤 陪玩姊姊',
          role: 'PLAYMATE',
          avatarTag: '陳',
          ratingBadge: '中臺幼保大四 · 回購 11 組',
          repurchaseCount: 11,
          voiceIntroDurationSec: 14,
          voiceTranscript: '「爸比媽咪好！我是中臺科大幼保系大四的語彤，擅長繪本互動與放電積木，歡迎預約居家陪伴！」',
          hourlyRateNTD: 260,
          surgeBonusPercent: 15,
          surgeEnabled: false,
          nannyRegistryNo: null,
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 240,
          policeClearanceExpiresAtOffsetDays: 200,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 2,
          distanceKm: 1.8,
          coords: { x: 68, y: 28 }
        },
        {
          id: 'prov_tc_3',
          serviceDomain: 'CHILDCARE',
          name: '張雅雯 到府保母',
          role: 'NANNY',
          avatarTag: '張',
          ratingBadge: '護理師退轉保母 · 應答 95%',
          repurchaseCount: 15,
          voiceIntroDurationSec: 16,
          voiceTranscript: '「專職到府緊急臨托，熟悉嬰幼兒拍痰與退燒照護流程，隨時備戰！」',
          hourlyRateNTD: 350,
          surgeBonusPercent: 20,
          surgeEnabled: true,
          nannyRegistryNo: '中市居托登字第 1120815 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 400,
          policeClearanceExpiresAtOffsetDays: 220,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'OFFLINE_DRAFT',
          morningCoffeeStreak: 4,
          distanceKm: 2.3,
          coords: { x: 25, y: 64 }
        },
        {
          id: 'prov_tc_4_expired',
          serviceDomain: 'CHILDCARE',
          name: '王美華（測試C1過期）',
          role: 'NANNY',
          avatarTag: '王',
          ratingBadge: '⚠️ 良民證逾期測試帳',
          repurchaseCount: 6,
          voiceIntroDurationSec: 12,
          voiceTranscript: '「此帳號用於演示 C1 良民證過期遭系統鎖死無法亮燈。」',
          hourlyRateNTD: 280,
          surgeBonusPercent: 0,
          surgeEnabled: false,
          nannyRegistryNo: '中市居托登字第 1070111 號',
          approvedServiceType: 'BOTH',
          approvedAddress: '台中市西屯區福科路 220 號 2 樓',
          certExpiresAtOffsetDays: 90,
          policeClearanceExpiresAtOffsetDays: -5,
          studentOrDegreeVerified: false,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'OFFLINE_DRAFT',
          morningCoffeeStreak: 0,
          distanceKm: 3.1,
          coords: { x: 76, y: 72 }
        }
      ]
    },
    kaohsiung_zuoying: {
      regionId: 'kaohsiung_zuoying',
      name: '高雄左營高鐵／美術館圈（5km）',
      shortBadge: '高雄左營 5km',
      center: { lat: 22.6871, lng: 120.3075 },
      radiusKm: 5,
      landmarks: ['左營高鐵站', '美術館特區', '生態園區站', '楠梓園區邊緣'],
      hrTargetCluster: '楠梓先進製程與亞灣 2.0 工程師聚落',
      buyerDefaultLocation: { label: '左營區高鐵路 115 號 9 樓（新光三越旁）', district: '左營高鐵特區', lat: 22.6882, lng: 120.3088 },
      backupNanny: {
        id: 'prov_kh_ops_backup',
        name: '周美玲（官方特約備援保母）',
        role: 'NANNY',
        serviceDomain: 'CHILDCARE',
        avatarTag: '周',
        nannyRegistryNo: '高市居托登字第 1070619 號',
        hourlyRateNTD: 320,
        surgeBonusPercent: 0,
        surgeEnabled: false,
        approvedServiceType: 'AT_BUYER_HOME',
        approvedAddress: null,
        distanceKm: 1.6
      },
      backupElderCaregiver: {
        id: 'prov_kh_elder_ops_backup',
        name: '張麗華（官方特約備援照服員）',
        role: 'ELDER_CAREGIVER',
        serviceDomain: 'ELDERCARE',
        avatarTag: '華',
        caregiverCertNo: '高市照服結業字第 1100405 號',
        hourlyRateNTD: 380,
        surgeBonusPercent: 0,
        surgeEnabled: false,
        approvedServiceType: 'AT_BUYER_HOME',
        approvedAddress: null,
        distanceKm: 1.5
      },
      seedProviders: [
        {
          id: 'prov_kh_elder_1',
          serviceDomain: 'ELDERCARE',
          name: '林秀蘭 照服協助員',
          role: 'ELDER_CAREGIVER',
          avatarTag: '蘭',
          ratingBadge: '單一級照服技術士 · 回購 19 家庭',
          repurchaseCount: 19,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「左營榮總與高醫陪診及居家生活協助 10 年經驗，協助移位與進食安全細心！」',
          hourlyRateNTD: 380,
          surgeBonusPercent: 15,
          surgeEnabled: true,
          nannyRegistryNo: null,
          caregiverCertNo: '高市照服結業字第 1090330 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 320,
          policeClearanceExpiresAtOffsetDays: 180,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 3,
          distanceKm: 1.3,
          coords: { x: 44, y: 46 }
        },
        {
          id: 'prov_kh_elder_2',
          serviceDomain: 'ELDERCARE',
          name: '周怡君 銀髮陪伴員',
          role: 'ELDER_COMPANION',
          avatarTag: '怡',
          ratingBadge: '良民證＋台語陪聊 · 回購 12 家庭',
          repurchaseCount: 12,
          voiceIntroDurationSec: 13,
          voiceTranscript: '「左營美術館陪長輩散步、高榮陪診掛號拿藥都找我，讓上班族子女安心！」',
          hourlyRateNTD: 290,
          surgeBonusPercent: 15,
          surgeEnabled: false,
          nannyRegistryNo: null,
          caregiverCertNo: null,
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 200,
          policeClearanceExpiresAtOffsetDays: 190,
          studentOrDegreeVerified: false,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 4,
          distanceKm: 1.9,
          coords: { x: 66, y: 56 }
        },
        {
          id: 'prov_kh_elder_3',
          serviceDomain: 'ELDERCARE',
          name: '蔡明哲 照服協助員',
          role: 'ELDER_CAREGIVER',
          avatarTag: '哲',
          ratingBadge: '照服結業證書 · 應答 96%',
          repurchaseCount: 15,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「高雄捷運紅線沿線 15 分鐘抵達，提供長輩短時生活協助與返家安全照應！」',
          hourlyRateNTD: 390,
          surgeBonusPercent: 20,
          surgeEnabled: true,
          nannyRegistryNo: null,
          caregiverCertNo: '高市照服結業字第 1110722 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 280,
          policeClearanceExpiresAtOffsetDays: 140,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'OFFLINE_DRAFT',
          morningCoffeeStreak: 4,
          distanceKm: 2.5,
          coords: { x: 32, y: 36 }
        },
        {
          id: 'prov_kh_1',
          serviceDomain: 'CHILDCARE',
          name: '許靜怡 保母',
          role: 'NANNY',
          avatarTag: '許',
          ratingBadge: '高醫護理背景 · 回購 14 組',
          repurchaseCount: 14,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「左營生態園區旁合法在宅保母，環境備有獨立空氣清淨機，歡迎工程師爸媽臨時後援。」',
          hourlyRateNTD: 300,
          surgeBonusPercent: 15,
          surgeEnabled: true,
          nannyRegistryNo: '高市居托登字第 1100521 號',
          approvedServiceType: 'IN_HOME',
          approvedAddress: '高雄市左營區博愛三路 102 號 6 樓（核准在宅）',
          certExpiresAtOffsetDays: 300,
          policeClearanceExpiresAtOffsetDays: 150,
          studentOrDegreeVerified: true,
          currentTotalChildren: 2,
          currentUnder2Children: 1,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 3,
          distanceKm: 1.4,
          coords: { x: 48, y: 45 }
        },
        {
          id: 'prov_kh_2',
          serviceDomain: 'CHILDCARE',
          name: '蔡佳恩 陪玩姊姊',
          role: 'PLAYMATE',
          avatarTag: '蔡',
          ratingBadge: '樹德兒家系 · 應答 97%',
          repurchaseCount: 9,
          voiceIntroDurationSec: 13,
          voiceTranscript: '「左營美術館隨時可到府！擅長感統遊戲與陪讀，讓爸媽安心開完緊急會議！」',
          hourlyRateNTD: 250,
          surgeBonusPercent: 15,
          surgeEnabled: false,
          nannyRegistryNo: null,
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 180,
          policeClearanceExpiresAtOffsetDays: 210,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'ONLINE_LIGHTING',
          morningCoffeeStreak: 4,
          distanceKm: 2.0,
          coords: { x: 64, y: 58 }
        },
        {
          id: 'prov_kh_3',
          serviceDomain: 'CHILDCARE',
          name: '吳秀蓮 到府保母',
          role: 'NANNY',
          avatarTag: '吳',
          ratingBadge: '12 年資深到府 · 應答 99%',
          repurchaseCount: 21,
          voiceIntroDurationSec: 15,
          voiceTranscript: '「熟悉新生兒安撫與副食品餵食，紅線捷運沿線 15 分鐘內可抵達！」',
          hourlyRateNTD: 340,
          surgeBonusPercent: 20,
          surgeEnabled: true,
          nannyRegistryNo: '高市居托登字第 1080903 號',
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAtOffsetDays: 290,
          policeClearanceExpiresAtOffsetDays: 120,
          studentOrDegreeVerified: false,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          initialStatus: 'OFFLINE_DRAFT',
          morningCoffeeStreak: 4,
          distanceKm: 2.6,
          coords: { x: 30, y: 34 }
        }
      ]
    }
  };

  // =========================================================================
  // 2. 工具函式
  // =========================================================================

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now().toString(36).slice(-4);
  }

  function computeAgeMonths(birthYearMonth, nowMs) {
    if (!birthYearMonth || !/^\d{4}-\d{2}$/.test(birthYearMonth)) {
      return 15;
    }
    var parts = birthYearMonth.split('-');
    var bYear = parseInt(parts[0], 10);
    var bMonth = parseInt(parts[1], 10);
    var d = new Date(nowMs);
    var months = (d.getFullYear() - bYear) * 12 + (d.getMonth() + 1 - bMonth);
    return Math.max(0, months);
  }

  function birthYearMonthForAge(monthsAgo, baseMs) {
    var d = new Date(baseMs);
    d.setMonth(d.getMonth() - monthsAgo);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1);
    if (m.length < 2) m = '0' + m;
    return y + '-' + m;
  }

  function formatAgeLabel(months) {
    var y = Math.floor(months / 12);
    var m = months % 12;
    if (y === 0) return m + ' 個月';
    if (m === 0) return y + ' 歲整（' + months + ' 個月）';
    return y + ' 歲 ' + m + ' 個月（' + months + ' 個月）';
  }

  function computeEffectiveHourlyRate(provider) {
    var base = Number(provider.hourlyRateNTD || 300);
    if (provider.surgeEnabled && provider.surgeBonusPercent > 0) {
      return Math.round(base * (1 + provider.surgeBonusPercent / 100));
    }
    return base;
  }

  // =========================================================================
  // 3. 五大法務硬鎖純函式 (LegalGuardrails: Zero-Tolerance Pure Functions)
  // =========================================================================

  var LegalGuardrails = {
    /**
     * C1 雙軌資格預檢鎖：判斷供給者是否允許進入亮燈狀態
     * @param {Object} provider
     * @param {number} nowMs
     * @returns {{ allowed: boolean, blockers: Array, meta: Object }}
     */
    validateProviderCertification: function (provider, nowMs) {
      var blockers = [];
      var basis = (provider && provider.serviceDomain === 'ELDERCARE')
        ? '《護理人員法》第 24/37 條 ×《長期照顧服務法》專業資格揭露規範'
        : '《兒童及少年福利與權益保障法》第 25–26 條、《居家式托育服務提供者登記及管理辦法》';

      if (!provider) {
        return {
          allowed: false,
          blockers: [{ code: 'ERR_C1_PROVIDER_MISSING', message: '找不到服務人員資格資料', legalBasis: basis }],
          meta: {}
        };
      }

      if (!provider.policeClearanceExpiresAt || provider.policeClearanceExpiresAt <= nowMs) {
        blockers.push({
          code: 'ERR_C1_POLICE_EXPIRED',
          message: '良民證（警察刑事紀錄證明）已逾期或未檢附，系統強制禁止亮燈。',
          legalBasis: basis
        });
      }

      if (provider.role === 'PLAYMATE') {
        if (!provider.studentOrDegreeVerified) {
          blockers.push({
            code: 'ERR_C1_DEGREE_UNVERIFIED',
            message: '陪玩夥伴須檢附大專幼保／護理／教育相關在學或學位證明。',
            legalBasis: basis
          });
        }
        if (!provider.certExpiresAt || provider.certExpiresAt <= nowMs) {
          blockers.push({
            code: 'ERR_C1_PLAYMATE_CERT_EXPIRED',
            message: '陪玩安全訓練／在學證明已逾期，無法亮燈。',
            legalBasis: basis
          });
        }
      } else if (provider.role === 'NANNY') {
        if (!provider.nannyRegistryNo || !String(provider.nannyRegistryNo).trim() || !provider.certExpiresAt || provider.certExpiresAt <= nowMs) {
          blockers.push({
            code: 'ERR_C1_NANNY_CERT_INVALID',
            message: '居家托育服務登記證字號缺漏或已逾期，依規定不得收托。',
            legalBasis: basis
          });
        }
        if ((provider.approvedServiceType === 'IN_HOME' || provider.approvedServiceType === 'BOTH') &&
            (!provider.approvedAddress || !String(provider.approvedAddress).trim())) {
          blockers.push({
            code: 'ERR_C1_APPROVED_ADDRESS_MISSING',
            message: '核准在宅保母缺少社會局登記之核准地址，禁止開放預約。',
            legalBasis: basis
          });
        }
      } else if (provider.role === 'ELDER_CAREGIVER') {
        if (!provider.caregiverCertNo || !String(provider.caregiverCertNo).trim() || !provider.certExpiresAt || provider.certExpiresAt <= nowMs) {
          blockers.push({
            code: 'ERR_C6_CAREGIVER_CERT_INVALID',
            message: '照顧服務員結業證書或單一級技術士證字號缺漏／逾期，依 C6 規範禁止承接生活協助。',
            legalBasis: basis
          });
        }
      }

      return {
        allowed: blockers.length === 0,
        blockers: blockers,
        meta: {
          role: provider.role,
          nannyRegistryNo: provider.nannyRegistryNo || null,
          caregiverCertNo: provider.caregiverCertNo || null,
          policeValid: !!(provider.policeClearanceExpiresAt && provider.policeClearanceExpiresAt > nowMs)
        }
      };
    },

    /**
     * C3 保母法定名額算術鎖與地址鎖
     * @param {Object} provider
     * @param {number} requestChildCount
     * @param {number} requestUnder2Count
     * @param {boolean} isFullDayOrNight
     * @param {'PROVIDER_HOME'|'BUYER_HOME'} serviceLocationType
     * @param {boolean} [isPrecheckOnly]
     */
    checkNannyCapacityLock: function (provider, requestChildCount, requestUnder2Count, isFullDayOrNight, serviceLocationType, isPrecheckOnly) {
      var basis = '《居家式托育服務提供者登記及管理辦法》第 7 條';
      var blockers = [];

      if (provider.role === 'ELDER_COMPANION' || provider.role === 'ELDER_CAREGIVER') {
        if (!isPrecheckOnly && serviceLocationType === 'PROVIDER_HOME') {
          return {
            allowed: false,
            blockers: [{
              code: 'ERR_C6_ELDER_IN_HOME_FORBIDDEN',
              message: '銀髮陪伴／照服協助僅限前往長輩住所或門診陪診（不得於服務人員住家提供留宿或機構式照護）。',
              legalBasis: '《長期照顧服務法》第 19、47 條'
            }],
            meta: { role: provider.role, lockedAddress: null }
          };
        }
        return {
          allowed: true,
          blockers: [],
          meta: { role: provider.role, lockedAddress: null }
        };
      }

      if (provider.role === 'PLAYMATE') {
        if (serviceLocationType === 'PROVIDER_HOME') {
          return {
            allowed: false,
            blockers: [{
              code: 'ERR_C2_PLAYMATE_IN_HOME_FORBIDDEN',
              message: '陪玩夥伴非登記在宅保母，禁止於服務人員住家進行在宅托育。',
              legalBasis: '《兒童及少年福利與權益保障法》第 25–26 條'
            }],
            meta: { role: 'PLAYMATE', lockedAddress: null }
          };
        }
        return {
          allowed: true,
          blockers: [],
          meta: { role: 'PLAYMATE', lockedAddress: null }
        };
      }

      var curTotal = Number(provider.currentTotalChildren || 0);
      var curU2 = Number(provider.currentUnder2Children || 0);
      var reqTotal = Number(requestChildCount || 0);
      var reqU2 = Number(requestUnder2Count || 0);
      var baseMaxAllowed = provider.currentHasFullDayOrNight ? 2 : 4;
      var maxTotalAllowed = (isFullDayOrNight || provider.currentHasFullDayOrNight) ? 2 : 4;
      var maxUnder2Allowed = 2;
      var totalAfter = curTotal + reqTotal;
      var under2After = curU2 + reqU2;
      var lockedAddress = null;

      if (isPrecheckOnly && curTotal >= baseMaxAllowed) {
        blockers.push({
          code: 'ERR_C3_NO_REMAINING_SLOT',
          message: '目前在場兒童（含己身未滿 3 歲子女）已達法定上限 ' + baseMaxAllowed + ' 人，剩餘可收托名額為 0，無法亮燈。',
          legalBasis: basis
        });
      } else if (totalAfter > maxTotalAllowed) {
        blockers.push({
          code: 'ERR_C3_TOTAL_CAPACITY_EXCEEDED',
          message: '本次預約後在場總兒童數為 ' + totalAfter + ' 人，超過法定上限 ' + maxTotalAllowed + ' 人' + ((isFullDayOrNight || provider.currentHasFullDayOrNight) ? '（含全日/夜托緊縮上限 2 人）' : '') + '。',
          legalBasis: basis
        });
      }

      if (under2After > maxUnder2Allowed) {
        blockers.push({
          code: 'ERR_C3_UNDER2_CAPACITY_EXCEEDED',
          message: '本次預約後未滿 2 歲幼兒達 ' + under2After + ' 人，超過法定上限 ' + maxUnder2Allowed + ' 人。',
          legalBasis: basis
        });
      }

      if (!isPrecheckOnly && serviceLocationType) {
        if (serviceLocationType === 'PROVIDER_HOME') {
          if (provider.approvedServiceType !== 'IN_HOME' && provider.approvedServiceType !== 'BOTH') {
            blockers.push({
              code: 'ERR_C3_SERVICE_LOCATION_MISMATCH',
              message: '此保母僅核准「到府服務」，不支援在宅收托。',
              legalBasis: basis
            });
          } else if (!provider.approvedAddress || !String(provider.approvedAddress).trim()) {
            blockers.push({
              code: 'ERR_C1_APPROVED_ADDRESS_MISSING',
              message: '缺漏核准在宅登記地址，無法鎖定服務地點。',
              legalBasis: basis
            });
          } else {
            lockedAddress = provider.approvedAddress;
          }
        } else if (serviceLocationType === 'BUYER_HOME') {
          if (provider.approvedServiceType !== 'AT_BUYER_HOME' && provider.approvedServiceType !== 'BOTH') {
            blockers.push({
              code: 'ERR_C3_SERVICE_LOCATION_MISMATCH',
              message: '此保母僅核准於登記地址在宅收托，未提供到府服務。',
              legalBasis: basis
            });
          }
        }
      }

      return {
        allowed: blockers.length === 0,
        blockers: blockers,
        meta: {
          curTotal: curTotal,
          curU2: curU2,
          totalAfter: totalAfter,
          under2After: under2After,
          maxTotalAllowed: maxTotalAllowed,
          maxUnder2Allowed: maxUnder2Allowed,
          lockedAddress: lockedAddress
        }
      };
    },

    /**
     * C2+C3+C6 買家雷達即時合規篩選器
     */
    filterAvailableProviders: function (providers, query, nowMs) {
      var available = [];
      var suppressedStats = {
        under2PlaymateHidden: 0,
        companionPhysicalHidden: 0,
        capacityFullHidden: 0,
        locationMismatchHidden: 0,
        lockedOrOfflineHidden: 0
      };

      var targetDomain = (query && query.serviceMode) || 'CHILDCARE';
      var regionId = query && query.regionId;
      var ageMonths = Number(query && query.childAgeMonths != null ? query.childAgeMonths : 15);
      var reqCount = Math.max(1, Number((query && query.requestChildCount) || 1));
      var minUnder2 = ageMonths < 24 ? 1 : 0;
      var rawUnder2 = (query && query.requestUnder2Count != null)
        ? Number(query.requestUnder2Count)
        : (ageMonths < 24 ? reqCount : 0);
      var reqUnder2 = Math.min(reqCount, Math.max(minUnder2, rawUnder2));
      var isFullDay = !!(query && query.isFullDayOrNight);
      var requestedLoc = (query && query.serviceLocationType) || 'ANY';
      var elderMobility = (query && query.elderMobilityLevel) || 'INDEPENDENT';
      var hasMildDementia = !!(query && query.hasMildDementia);

      for (var i = 0; i < providers.length; i++) {
        var p = providers[i];
        if (regionId && p.regionId !== regionId) continue;
        if ((p.serviceDomain || 'CHILDCARE') !== targetDomain) continue;

        var isOnline = p.status === 'ONLINE_LIGHTING' || p.status === 'TTL_WARNING';
        var isUnlocked = p.activeLockOrderId == null;
        var hasTtl = p.ttlRemainingSec == null || p.ttlRemainingSec > 0;
        if (!isOnline || !isUnlocked || !hasTtl) {
          suppressedStats.lockedOrOfflineHidden++;
          continue;
        }

        var certRes = LegalGuardrails.validateProviderCertification(p, nowMs);
        if (!certRes.allowed) {
          suppressedStats.lockedOrOfflineHidden++;
          continue;
        }

        if (targetDomain === 'ELDERCARE') {
          // C6: 若長輩需身體移位/擦澡或有輕度失智，強制屏蔽無照服資格之陪伴員
          if ((elderMobility === 'PHYSICAL_CARE' || hasMildDementia) && p.role === 'ELDER_COMPANION') {
            suppressedStats.companionPhysicalHidden++;
            continue;
          }
          var elderLoc = 'BUYER_HOME';
          available.push({
            provider: p,
            capacityMeta: { role: p.role, lockedAddress: null },
            effectiveLocationType: elderLoc
          });
          continue;
        }

        // C2: 主寶寶未滿 2 歲，或同行幼兒含未滿 2 歲 (reqUnder2 > 0)，強制屏蔽所有陪玩師
        if ((ageMonths < 24 || reqUnder2 > 0) && p.role === 'PLAYMATE') {
          suppressedStats.under2PlaymateHidden++;
          continue;
        }

        var effectiveLoc = requestedLoc;
        if (requestedLoc === 'ANY') {
          if (p.role === 'PLAYMATE') {
            effectiveLoc = 'BUYER_HOME';
          } else if (p.approvedServiceType === 'IN_HOME' || p.approvedServiceType === 'BOTH') {
            effectiveLoc = 'PROVIDER_HOME';
          } else {
            effectiveLoc = 'BUYER_HOME';
          }
        }

        var capRes = LegalGuardrails.checkNannyCapacityLock(p, reqCount, reqUnder2, isFullDay, effectiveLoc, false);
        if (!capRes.allowed) {
          var isLocIssue = capRes.blockers.some(function (b) {
            return b.code === 'ERR_C3_SERVICE_LOCATION_MISMATCH' || b.code === 'ERR_C2_PLAYMATE_IN_HOME_FORBIDDEN';
          });
          if (isLocIssue) {
            suppressedStats.locationMismatchHidden++;
          } else {
            suppressedStats.capacityFullHidden++;
          }
          continue;
        }

        available.push({
          provider: p,
          capacityMeta: capRes.meta,
          effectiveLocationType: effectiveLoc
        });
      }

      available.sort(function (a, b) {
        return a.provider.distanceKm - b.provider.distanceKm;
      });

      return {
        available: available,
        suppressedStats: suppressedStats
      };
    },

    /**
     * C2 陪玩師結帳送單強制規則檢查
     */
    assertPlaymateBookingRules: function (booking, provider) {
      var basis = '《兒童及少年福利與權益保障法》第 25–26 條';
      if (!provider || provider.role !== 'PLAYMATE') {
        return { allowed: true, blockers: [], meta: {} };
      }

      var blockers = [];
      if (Number(booking.childAgeMonths) < 24 || Number(booking.requestUnder2Count || 0) > 0) {
        blockers.push({
          code: 'ERR_C2_UNDER2_PLAYMATE_FORBIDDEN',
          message: '預約名單包含未滿 2 歲（24 個月）嬰幼兒，依規定嚴禁由陪玩夥伴承接，請改選合法登記保母。',
          legalBasis: basis
        });
      }
      if (booking.serviceLocationType !== 'BUYER_HOME') {
        blockers.push({
          code: 'ERR_C2_PLAYMATE_IN_HOME_FORBIDDEN',
          message: '陪玩夥伴僅限到府陪伴（嚴禁於陪玩住家在宅收托）。',
          legalBasis: basis
        });
      }
      if (booking.playmateParentPresentConfirmed !== true) {
        blockers.push({
          code: 'ERR_C2_PARENT_PRESENT_REQUIRED',
          message: '請務必勾選確認「家長或監護人全程同屋簷下在場」。',
          legalBasis: basis
        });
      }
      if (booking.playmateNoMedicalBathConfirmed !== true) {
        blockers.push({
          code: 'ERR_C2_NO_MEDICAL_BATH_REQUIRED',
          message: '請務必勾選確認「嚴禁餵藥、禁洗澡、禁生理醫療照護行為」。',
          legalBasis: basis
        });
      }

      return {
        allowed: blockers.length === 0,
        blockers: blockers,
        meta: { role: 'PLAYMATE' }
      };
    },

    /**
     * C6 & C9 銀髮建檔硬鎖（嚴禁侵入性醫療行為 + 119緊急送醫授權）
     */
    assertElderIntakeRules: function (draft) {
      var blockers = [];
      if (draft && draft.hasInvasiveMedicalNeed === true) {
        blockers.push({
          code: 'ERR_C6_INVASIVE_MEDICAL_FORBIDDEN',
          message: '本平台嚴禁抽痰、打針（含胰島素）、更換鼻胃管／導尿管或任何侵入性醫療處置，依《醫師法》§28 及《護理人員法》§37 屬刑事紅線，系統已阻斷發單；請聯繫合法長照機構或居家護理所。',
          legalBasis: '《醫師法》第 28 條 ×《護理人員法》第 37 條'
        });
      }
      if (!draft || draft.elderEmergency119Consent !== true ||
          !String(draft.emergencyContactName || '').trim() ||
          !String(draft.emergencyContactPhone || '').trim()) {
        blockers.push({
          code: 'ERR_C9_EMERGENCY_119_REQUIRED',
          message: '依 C9 銀髮安全規範，發單前必須填妥緊急聯絡人姓名與電話，並勾選「119 緊急直接送醫授權」。',
          legalBasis: '《緊急醫療救護法》第 14-2 條 × 平台 C9 風險控管'
        });
      }
      return {
        allowed: blockers.length === 0,
        blockers: blockers,
        meta: { serviceDomain: 'ELDERCARE' }
      };
    },

    /**
     * C6 & C7 銀髮下單強制規則檢查
     */
    assertElderBookingRules: function (booking, provider) {
      var blockers = [];
      if (booking.hasInvasiveMedicalNeed === true) {
        blockers.push({
          code: 'ERR_C6_INVASIVE_MEDICAL_FORBIDDEN',
          message: '含侵入性醫療或管路護理需求，依 C6 刑事紅線禁止透過本平台委託。',
          legalBasis: '《醫師法》第 28 條 ×《護理人員法》第 37 條'
        });
      }
      if (provider && provider.role === 'ELDER_COMPANION' &&
          (booking.elderMobilityLevel === 'PHYSICAL_CARE' || booking.hasMildDementia)) {
        blockers.push({
          code: 'ERR_C6_COMPANION_PHYSICAL_FORBIDDEN',
          message: '長輩需協助移位／擦澡或有輕度失智走失風險，依 C6 規範嚴禁派給無照服資格之陪伴員，請選擇具照服員資格之人員。',
          legalBasis: '《護理人員法》第 24 條 × C6 雙軌隔離'
        });
      }
      if (booking.elderNonInstitutionalConfirmed !== true) {
        blockers.push({
          code: 'ERR_C7_NON_INSTITUTIONAL_REQUIRED',
          message: '請先勾選確認「本次為私人自費臨時陪伴／生活協助，非長照機構派案或政府長照 2.0 補助核銷」。',
          legalBasis: '《長期照顧服務法》第 19、23、47 條'
        });
      }
      if (booking.elderNoMedicalConfirmed !== true) {
        blockers.push({
          code: 'ERR_C6_NO_INVASIVE_CONFIRMED_REQUIRED',
          message: '請先勾選確認「服務期間嚴禁抽痰、打針、換管路或醫療行為」。',
          legalBasis: '《醫師法》第 28 條 ×《護理人員法》第 37 條'
        });
      }
      return {
        allowed: blockers.length === 0,
        blockers: blockers,
        meta: { role: provider ? provider.role : null }
      };
    },

    /**
     * C4/C8 特種個資《個資法》第 6 條同意鎖
     */
    guardSensitiveMedicalFields: function (careCardInput, medicalConsentChecked, serviceDomain) {
      var allergies = String((careCardInput && careCardInput.allergies) || '').trim();
      var medicalNotes = String((careCardInput && careCardInput.medicalNotes) || '').trim();
      if ((allergies.length > 0 || medicalNotes.length > 0) && medicalConsentChecked !== true) {
        return {
          allowed: false,
          blockers: [{
            code: serviceDomain === 'ELDERCARE' ? 'ERR_C8_ART6_CONSENT_REQUIRED' : 'ERR_C4_ART6_CONSENT_REQUIRED',
            message: serviceDomain === 'ELDERCARE'
              ? '已填寫長輩慢性病史、失智狀況或用藥備註，依《個資法》第 6 條（C8）須單獨勾選特種健康個資同意框後方可送出。'
              : '已填寫幼兒過敏史或醫療用藥備註，依《個資法》第 6 條須單獨勾選特種個資同意框後方可送出。',
            legalBasis: '《個人資料保護法》第 6 條'
          }],
          meta: { hasSensitiveInput: true }
        };
      }
      return {
        allowed: true,
        blockers: [],
        meta: { hasSensitiveInput: allergies.length > 0 || medicalNotes.length > 0 }
      };
    },

    /**
     * C4/C8 接單前檢視最小化遮罩 DTO
     */
    getVisibleOrderForProvider: function (order, providerStatus) {
      if (!order) return null;
      var isPreAccept = order.status === 'WAIT_PROVIDER_ACCEPT' || providerStatus === 'PENDING_ACCEPT';
      var card = order.careCardSnapshot || {};
      var isElder = order.serviceDomain === 'ELDERCARE';
      var mobilityText = isElder
        ? (ELDER_MOBILITY_LABELS[order.elderMobilityLevel] || '銀髮陪伴') + (order.hasMildDementia ? ' · 輕度失智留意' : '')
        : '';

      if (order.isSensitiveMasked) {
        return {
          id: order.id,
          status: order.status,
          serviceDomain: order.serviceDomain || 'CHILDCARE',
          isPreAcceptHidden: false,
          isSensitiveMasked: true,
          maskedAt: order.maskedAt,
          locationDisplay: MASKED_TEXT,
          allergiesDisplay: MASKED_TEXT,
          medicalNotesDisplay: MASKED_TEXT,
          emergencyContactDisplay: MASKED_TEXT,
          childLabel: isElder
            ? (card.elderNickname || card.childNickname || '長輩') + '（' + mobilityText + '）'
            : card.childNickname + '（' + formatAgeLabel(order.childAgeMonths) + '）',
          emergencyReason: order.emergencyReason
        };
      }

      if (isPreAccept) {
        return {
          id: order.id,
          status: order.status,
          serviceDomain: order.serviceDomain || 'CHILDCARE',
          isPreAcceptHidden: true,
          isSensitiveMasked: false,
          locationDisplay: (order.regionDistrictLabel || '指定生活圈') + ' · 距您 ' + (order.distanceKm || '1.5') + ' km（接單後解鎖完整地址）',
          allergiesDisplay: (card.allergies && card.allergies.trim())
            ? (isElder ? '🔒 已附銀髮健康交接卡與 119 授權，接單後解鎖檢視' : '🔒 已附安全交接卡，按「立即接單」後解鎖檢視')
            : (isElder ? '無填寫慢性病/過敏史' : '無填寫過敏史'),
          medicalNotesDisplay: (card.medicalNotes && card.medicalNotes.trim()) ? '🔒 醫療／用藥備註已加密，接單後解鎖' : '無填寫特殊用藥',
          emergencyContactDisplay: '🔒 119 送醫授權與緊急聯絡人接單後解鎖',
          childLabel: isElder ? mobilityText : (formatAgeLabel(order.childAgeMonths) + '（' + order.requestChildCount + ' 位）'),
          emergencyReason: order.emergencyReason
        };
      }

      return {
        id: order.id,
        status: order.status,
        serviceDomain: order.serviceDomain || 'CHILDCARE',
        isPreAcceptHidden: false,
        isSensitiveMasked: false,
        locationDisplay: order.serviceAddressSnapshot || card.exactAddress || '已確認地址',
        allergiesDisplay: (card.allergies && card.allergies.trim()) ? card.allergies : (isElder ? '無慢性病/過敏紀錄' : '無過敏紀錄'),
        medicalNotesDisplay: (card.medicalNotes && card.medicalNotes.trim()) ? card.medicalNotes : '無特殊用藥備註',
        emergencyContactDisplay: isElder
          ? ((card.emergencyContactName || '緊急聯絡人') + ' ' + (card.emergencyContactPhone || '') + (card.preferredHospital ? ' · 指定醫院：' + card.preferredHospital : ''))
          : '',
        childLabel: isElder
          ? ((card.elderNickname || '長輩') + ' · ' + mobilityText)
          : ((card.childNickname || '寶寶') + ' · ' + formatAgeLabel(order.childAgeMonths)),
        emergencyReason: order.emergencyReason
      };
    },

    /**
     * C4/C8 結案滿 24 小時不可逆個資遮罩鎖
     */
    maskExpiredOrderSensitiveData: function (order, nowMs) {
      if (!order || order.completedAt == null || order.isSensitiveMasked) {
        return { masked: false, order: order };
      }
      if ((nowMs - order.completedAt) >= TWENTY_FOUR_HOURS_MS) {
        if (!order.careCardSnapshot) order.careCardSnapshot = {};
        order.careCardSnapshot.allergies = MASKED_TEXT;
        order.careCardSnapshot.medicalNotes = MASKED_TEXT;
        order.careCardSnapshot.exactAddress = MASKED_TEXT;
        if (order.careCardSnapshot.emergencyContactName) {
          order.careCardSnapshot.emergencyContactName = MASKED_TEXT;
        }
        if (order.careCardSnapshot.emergencyContactPhone) {
          order.careCardSnapshot.emergencyContactPhone = MASKED_TEXT;
        }
        order.serviceAddressSnapshot = MASKED_TEXT;
        order.isSensitiveMasked = true;
        order.maskedAt = nowMs;
        return { masked: true, order: order };
      }
      return { masked: false, order: order };
    },

    /**
     * C5 真承攬零罰款與 3-A 零代收尾款不變量檢查
     */
    assertZeroPenaltyAndZeroEscrowCompliance: function (state) {
      var basis = '《勞動基準法》承攬獨立性、《電子支付機構管理條例》3-A 零代收付';
      var blockers = [];
      var forbiddenProviderKeys = ['penaltyBalance', 'fineAmount', 'deductionRate', 'mandatoryShiftId'];
      var forbiddenOrderKeys = ['escrowWageAmount', 'providerWalletBalance', 'payoutStatus'];

      var providers = (state && state.providers) || [];
      for (var i = 0; i < providers.length; i++) {
        var p = providers[i];
        for (var k = 0; k < forbiddenProviderKeys.length; k++) {
          if (Object.prototype.hasOwnProperty.call(p, forbiddenProviderKeys[k]) && p[forbiddenProviderKeys[k]] != null) {
            blockers.push({
              code: 'ERR_C5_FORBIDDEN_PENALTY_FIELD',
              message: '偵測到違法懲罰／強制班表欄位：' + forbiddenProviderKeys[k],
              legalBasis: basis
            });
          }
        }
      }

      var orders = (state && state.orders) || [];
      for (var j = 0; j < orders.length; j++) {
        var o = orders[j];
        if (Number(o.platformCommissionRate || 0) !== 0) {
          blockers.push({
            code: 'ERR_C5_COMMISSION_NON_ZERO',
            message: '訂單 ' + o.id + ' 抽成率大於 0，違反 1-A/3-A 規範。',
            legalBasis: basis
          });
        }
        for (var m = 0; m < forbiddenOrderKeys.length; m++) {
          if (Object.prototype.hasOwnProperty.call(o, forbiddenOrderKeys[m]) && o[forbiddenOrderKeys[m]] != null) {
            blockers.push({
              code: 'ERR_C5_FORBIDDEN_ESCROW_FIELD',
              message: '偵測到違法代收付／錢包欄位：' + forbiddenOrderKeys[m],
              legalBasis: basis
            });
          }
        }
        if (!o.directPaymentNotice) {
          blockers.push({
            code: 'ERR_C5_MISSING_DIRECT_PAY_NOTICE',
            message: '訂單 ' + o.id + ' 缺少 3-A 現場直付聲明。',
            legalBasis: basis
          });
        }
      }

      return {
        allowed: blockers.length === 0,
        blockers: blockers,
        meta: {
          checkedProvidersCount: providers.length,
          checkedOrdersCount: orders.length
        }
      };
    }
  };

  // =========================================================================
  // 4. Q5 計費策略、Q6 空間偽門 CTR 與 50 單 HR 戰報計算
  // =========================================================================

  function evaluateCheckoutBilling(billingMode, buyerProfile) {
    var strategy = BILLING_STRATEGIES[billingMode] || BILLING_STRATEGIES.FREE_PROMO;
    var hasPass = !!(buyerProfile && buyerProfile.hasActiveSafetyPass);

    if (strategy.mode === 'SAFETY_MONTHLY_PASS' && hasPass) {
      return {
        mode: strategy.mode,
        feeDueNowNTD: 0,
        isPassCovered: true,
        badgeText: '已持安心月票 · 本單軟體費 $0',
        checkoutNotice: '您已持有安心通行月票（$199/月），本單免收鎖單費；人員時薪尾款仍採現場直付。'
      };
    }

    return {
      mode: strategy.mode,
      feeDueNowNTD: strategy.platformLockFeeNTD,
      isPassCovered: false,
      badgeText: strategy.badgeText,
      checkoutNotice: strategy.checkoutNotice
    };
  }

  function calculateFakeDoorMetrics(events, regionId) {
    var list = events || [];
    var scoped = regionId ? list.filter(function (e) { return e.regionId === regionId; }) : list;
    var viewBuyers = {};
    var clickBuyers = {};
    var dist = { '200_300': 0, '300_450': 0, '450_PLUS': 0 };

    for (var i = 0; i < scoped.length; i++) {
      var ev = scoped[i];
      if (ev.eventType === 'VIEW_CHECKOUT') {
        viewBuyers[ev.buyerId] = true;
      } else if (ev.eventType === 'CLICK_SPACE_CARD') {
        clickBuyers[ev.buyerId] = true;
      } else if (ev.eventType === 'SUBMIT_PRICE_POLL' && ev.expectedPriceTier && dist[ev.expectedPriceTier] != null) {
        dist[ev.expectedPriceTier]++;
      }
    }

    var uniqueViews = Object.keys(viewBuyers).length;
    var uniqueClicks = Object.keys(clickBuyers).length;
    var ctr = uniqueViews === 0 ? 0 : uniqueClicks / uniqueViews;

    return {
      uniqueViews: uniqueViews,
      uniqueClicks: uniqueClicks,
      ctr: ctr,
      ctrPercentText: (ctr * 100).toFixed(1) + '%',
      isPhase2Ready: ctr > 0.15,
      priceDistribution: dist
    };
  }

  function calculateHrReport(state) {
    var regionId = state.regionId;
    var region = REGION_CONFIGS[regionId] || REGION_CONFIGS.taichung_beitun;
    var surveys = (state.hrImpactSurveys || []).filter(function (s) {
      return s.regionId === regionId;
    });
    var regionOrders = (state.orders || []).filter(function (o) {
      return o.regionId === regionId && o.status === 'CLOSED_ARCHIVED';
    });

    var completedCount = Math.max(surveys.length, regionOrders.length);
    var totalSavedHours = 0;
    var byReason = {};
    var byIndustry = {
      TECH_SEMI: 0,
      FINANCE: 0,
      HEALTHCARE: 0,
      MANUFACTURING: 0,
      SERVICE_OTHER: 0
    };
    var positiveTags = { PATIENT: 0, PUNCTUAL: 0, SAFE_DETAIL: 0 };

    for (var i = 0; i < surveys.length; i++) {
      var s = surveys[i];
      totalSavedHours += Number(s.savedLeaveHours || 0);
      var r = s.triggerReason || '突發育兒缺口';
      byReason[r] = (byReason[r] || 0) + 1;
      if (s.industryCategory && byIndustry[s.industryCategory] != null) {
        byIndustry[s.industryCategory]++;
      }
      if (s.positiveTag && positiveTags[s.positiveTag] != null) {
        positiveTags[s.positiveTag]++;
      }
    }

    var avgSavedHours = surveys.length > 0 ? Number((totalSavedHours / surveys.length).toFixed(1)) : 0;
    var estimatedProductivityNTD = Math.round(totalSavedHours * 650);

    var maskExecutedCount = (state.legalAuditLogs || []).filter(function (l) {
      return l.actionType === 'MASK_EXECUTED';
    }).length;
    var blockedCount = (state.legalAuditLogs || []).filter(function (l) {
      return l.actionType === 'BLOCKED';
    }).length;
    var complianceResult = LegalGuardrails.assertZeroPenaltyAndZeroEscrowCompliance(state);

    var regionProviders = (state.providers || []).filter(function (p) { return p.regionId === regionId; });
    var coffeeUnlockedCount = regionProviders.filter(function (p) { return p.morningCoffeeStreak >= 5; }).length;

    return {
      regionId: regionId,
      regionName: region.name,
      hrTargetCluster: region.hrTargetCluster,
      landmarks: region.landmarks,
      completedCount: completedCount,
      targetCount: 50,
      is50Unlocked: completedCount >= 50,
      progressPercent: Math.min(100, Math.round((completedCount / 50) * 100)),
      totalSavedHours: Number(totalSavedHours.toFixed(1)),
      avgSavedHours: avgSavedHours,
      estimatedProductivityNTD: estimatedProductivityNTD,
      byReason: byReason,
      byIndustry: byIndustry,
      positiveTags: positiveTags,
      coffeeUnlockedCount: coffeeUnlockedCount,
      maskExecutedCount: maskExecutedCount,
      blockedCount: blockedCount,
      compliancePassed: complianceResult.allowed,
      opsInterventionCount: state.opsInterventionCount || 0,
      fakeDoorMetrics: calculateFakeDoorMetrics(state.fakeDoorEvents, regionId)
    };
  }

  // =========================================================================
  // 5. 種子建構器與 4 種開局情境 (Seed Scenarios)
  // =========================================================================

  function buildProvidersFromConfigs(nowMs, scenario) {
    var list = [];
    var regionKeys = Object.keys(REGION_CONFIGS);
    for (var r = 0; r < regionKeys.length; r++) {
      var reg = REGION_CONFIGS[regionKeys[r]];
      for (var i = 0; i < reg.seedProviders.length; i++) {
        var sp = reg.seedProviders[i];
        var status = sp.initialStatus;
        if (scenario === 'zero_supply') {
          status = 'AUTO_SLEEP';
        }
        var isLit = status === 'ONLINE_LIGHTING' || status === 'TTL_WARNING';
        list.push({
          id: sp.id,
          serviceDomain: sp.serviceDomain || 'CHILDCARE',
          regionId: reg.regionId,
          name: sp.name,
          role: sp.role,
          avatarTag: sp.avatarTag,
          ratingBadge: sp.ratingBadge,
          repurchaseCount: sp.repurchaseCount || 8,
          voiceIntroDurationSec: sp.voiceIntroDurationSec,
          voiceTranscript: sp.voiceTranscript,
          hourlyRateNTD: sp.hourlyRateNTD,
          surgeBonusPercent: sp.surgeBonusPercent,
          surgeEnabled: sp.surgeEnabled,
          nannyRegistryNo: sp.nannyRegistryNo || null,
          caregiverCertNo: sp.caregiverCertNo || null,
          approvedServiceType: sp.approvedServiceType,
          approvedAddress: sp.approvedAddress,
          certExpiresAt: nowMs + sp.certExpiresAtOffsetDays * TWENTY_FOUR_HOURS_MS,
          policeClearanceExpiresAt: nowMs + sp.policeClearanceExpiresAtOffsetDays * TWENTY_FOUR_HOURS_MS,
          studentOrDegreeVerified: sp.studentOrDegreeVerified,
          currentTotalChildren: sp.currentTotalChildren,
          currentUnder2Children: sp.currentUnder2Children,
          currentHasFullDayOrNight: sp.currentHasFullDayOrNight,
          status: status,
          morningCoffeeStreak: sp.morningCoffeeStreak,
          morningShiftAwardedToday: false,
          activeLightingAccumulatedSec: isLit ? 600 : 0, // 預設已點亮 10m 方便展示
          distanceKm: sp.distanceKm,
          coords: cloneDeep(sp.coords),
          selectedSlots: ['09-12'],
          radiusKm: 5,
          ttlRemainingSec: isLit ? TTL_DURATION_SEC : 0,
          acceptRemainingSec: 0,
          activeLockOrderId: null,
          lastBlockedReason: null,
          lastSleepReason: scenario === 'zero_supply' ? '區域模擬全員離線休眠中（0 罰款）' : null
        });
      }
    }
    return list;
  }

  function createDefaultBuyerDraft(regionId, nowMs) {
    var reg = REGION_CONFIGS[regionId] || REGION_CONFIGS.taichung_beitun;
    return {
      buyerId: 'buyer_demo_lin',
      buyerName: '林小姐（雙薪工程師家庭）',
      regionId: regionId,
      childNickname: '小湯圓',
      birthYearMonth: birthYearMonthForAge(15, nowMs), // 1歲3個月 (15m) -> 預設測 <2歲屏蔽
      emergencyReason: '幼兒園突發微燒通知接回',
      requestChildCount: 1,
      requestUnder2Count: 1,
      isFullDayOrNight: false,
      preferredLocationMode: 'ANY',
      exactAddress: reg.buyerDefaultLocation.label,
      regionDistrictLabel: reg.buyerDefaultLocation.district,
      allergies: '',
      medicalNotes: '',
      medicalConsentChecked: false,
      industryCategory: 'TECH_SEMI',
      // 銀髮急援專屬欄位 (C6–C9)
      elderNickname: '林爺爺（78 歲）',
      elderMobilityLevel: 'ASSISTED_WALK',
      hasMildDementia: false,
      hasInvasiveMedicalNeed: false,
      elderEmergencyReason: '外籍看護臨時休假請假',
      elderEmergency119Consent: true,
      emergencyContactName: '林小姐',
      emergencyContactPhone: '0912-345-678',
      preferredHospital: regionId === 'kaohsiung_zuoying' ? '高雄榮民總醫院' : '中國醫藥大學附設醫院'
    };
  }

  function seedPre50thOrdersAndSurveys(state, nowMs) {
    var reg = REGION_CONFIGS[state.regionId] || REGION_CONFIGS.taichung_beitun;
    var reasons = [
      '幼兒園突發微燒通知接回',
      '原托育保母臨時家庭急事請假',
      '跨國產線緊急會議撞期',
      '長輩醫院急診突發陪診缺口'
    ];
    var industries = ['TECH_SEMI', 'TECH_SEMI', 'TECH_SEMI', 'FINANCE', 'HEALTHCARE', 'MANUFACTURING', 'SERVICE_OTHER'];
    var tags = ['PATIENT', 'PUNCTUAL', 'SAFE_DETAIL'];
    var hoursChoices = [3, 4, 4, 5, 6, 8];

    for (var i = 1; i <= 49; i++) {
      var orderId = 'ord_seed_' + state.regionId + '_' + i;
      var completedAt = nowMs - ((50 - i) * 6 + 26) * 3600000; // 全部結案逾 26 小時 -> 示範已完成 24h 遮罩
      var reason = reasons[i % reasons.length];
      var ind = industries[i % industries.length];
      var tag = tags[i % tags.length];
      var hrs = hoursChoices[i % hoursChoices.length];

      state.orders.push({
        id: orderId,
        regionId: state.regionId,
        buyerId: 'buyer_hist_' + (i % 18 + 1),
        buyerName: '去識別化園區家庭 #' + i,
        providerId: reg.seedProviders[i % 3].id,
        providerNameSnapshot: reg.seedProviders[i % 3].name,
        providerRoleSnapshot: reg.seedProviders[i % 3].role,
        status: 'CLOSED_ARCHIVED',
        childAgeMonths: (i % 4 === 0) ? 16 : 38,
        requestChildCount: 1,
        requestUnder2Count: (i % 4 === 0) ? 1 : 0,
        isFullDayOrNight: false,
        preferredLocationMode: 'ANY',
        serviceLocationType: reg.seedProviders[i % 3].approvedServiceType === 'IN_HOME' ? 'PROVIDER_HOME' : 'BUYER_HOME',
        serviceAddressSnapshot: MASKED_TEXT,
        regionDistrictLabel: reg.buyerDefaultLocation.district,
        distanceKm: reg.seedProviders[i % 3].distanceKm,
        emergencyReason: reason,
        careCardSnapshot: {
          childNickname: '幼兒 #' + i,
          allergies: MASKED_TEXT,
          medicalNotes: MASKED_TEXT,
          exactAddress: MASKED_TEXT,
          art6ConsentChecked: true
        },
        playmateParentPresentConfirmed: reg.seedProviders[i % 3].role === 'PLAYMATE',
        playmateNoMedicalBathConfirmed: reg.seedProviders[i % 3].role === 'PLAYMATE',
        reassignCount: 0,
        attemptedProviderIds: [reg.seedProviders[i % 3].id],
        billingMode: 'FREE_PROMO',
        platformLockFeeNTD: 0,
        platformCommissionRate: 0,
        hourlyRateSnapshot: reg.seedProviders[i % 3].hourlyRateNTD,
        directPaymentNotice: DIRECT_PAY_NOTICE,
        matchedAt: completedAt - hrs * 3600000,
        arrivedAt: completedAt - hrs * 3600000 + 900000,
        completedAt: completedAt,
        isSensitiveMasked: true,
        maskedAt: completedAt + TWENTY_FOUR_HOURS_MS,
        acceptRemainingSec: 0
      });

      state.hrImpactSurveys.push({
        id: 'srv_seed_' + i,
        orderId: orderId,
        regionId: state.regionId,
        savedLeaveHours: hrs,
        industryCategory: ind,
        triggerReason: reason,
        positiveTag: tag,
        createdAt: completedAt + 600000
      });
    }

    // 預載去重後 CTR 約 19.0% 的空間偽門歷史事件 (8 / 42 UV > 15% 達標燈)
    for (var b = 1; b <= 42; b++) {
      var buyerId = 'buyer_fd_seed_' + b;
      var draftId = 'draft_fd_' + b;
      state.fakeDoorEvents.push({
        id: 'fd_v_' + b,
        buyerId: buyerId,
        orderDraftId: draftId,
        regionId: state.regionId,
        eventType: 'VIEW_CHECKOUT',
        expectedPriceTier: null,
        timestamp: nowMs - b * 3600000
      });
      if (b <= 8) {
        state.fakeDoorEvents.push({
          id: 'fd_c_' + b,
          buyerId: buyerId,
          orderDraftId: draftId,
          regionId: state.regionId,
          eventType: 'CLICK_SPACE_CARD',
          expectedPriceTier: null,
          timestamp: nowMs - b * 3600000 + 5000
        });
        var tier = b <= 3 ? '200_300' : (b <= 7 ? '300_450' : '450_PLUS');
        state.fakeDoorEvents.push({
          id: 'fd_p_' + b,
          buyerId: buyerId,
          orderDraftId: draftId,
          regionId: state.regionId,
          eventType: 'SUBMIT_PRICE_POLL',
          expectedPriceTier: tier,
          timestamp: nowMs - b * 3600000 + 12000
        });
      }
    }

    state.legalAuditLogs.push({
      id: uid('aud'),
      ruleCode: 'C4',
      actionType: 'MASK_EXECUTED',
      actorRole: 'SYSTEM_CRON',
      targetOrderId: 'ord_seed_' + state.regionId + '_49',
      targetProviderId: null,
      detail: '已針對 49 筆歷史結案逾 24 小時訂單自動完成不可逆個資遮罩（***已依個資法遮罩***）。',
      legalBasis: '《個人資料保護法》第 6 條',
      timestamp: nowMs - 1800000
    });
  }

  function seedMatched23hOrder(state, nowMs) {
    var reg = REGION_CONFIGS[state.regionId] || REGION_CONFIGS.taichung_beitun;
    var isElder = state.serviceMode === 'ELDERCARE';
    var provider = state.providers.find(function (p) {
      return p.regionId === state.regionId && (isElder ? p.role === 'ELDER_CAREGIVER' : p.role === 'NANNY');
    }) || state.providers[0];
    var completedAt = nowMs - (23 * 3600 + 55 * 60) * 1000; // 23 小時 55 分前結案！剩 5 分鐘滿 24h
    var orderId = 'ord_23h_mask_demo';

    var order = {
      id: orderId,
      serviceDomain: isElder ? 'ELDERCARE' : 'CHILDCARE',
      regionId: state.regionId,
      buyerId: 'buyer_demo_lin',
      buyerName: '林小姐（24h 遮罩臨界示範）',
      providerId: provider.id,
      providerNameSnapshot: provider.name,
      providerRoleSnapshot: provider.role,
      status: 'CLOSED_ARCHIVED',
      childAgeMonths: 15,
      requestChildCount: 1,
      requestUnder2Count: 1,
      isFullDayOrNight: false,
      elderMobilityLevel: 'ASSISTED_WALK',
      hasMildDementia: false,
      preferredLocationMode: 'ANY',
      serviceLocationType: provider.approvedServiceType === 'IN_HOME' ? 'PROVIDER_HOME' : 'BUYER_HOME',
      serviceAddressSnapshot: provider.approvedServiceType === 'IN_HOME' ? provider.approvedAddress : reg.buyerDefaultLocation.label,
      regionDistrictLabel: reg.buyerDefaultLocation.district,
      distanceKm: provider.distanceKm,
      emergencyReason: isElder ? '外籍看護臨時休假請假' : '寶寶突發過敏不適返家觀察',
      careCardSnapshot: isElder
        ? {
            elderNickname: '林爺爺（78 歲）',
            allergies: '青黴素藥物過敏、第二型糖尿病留意低血糖',
            medicalNotes: '飯後半小時提醒服用降血糖藥（嚴禁自行配藥）',
            exactAddress: reg.buyerDefaultLocation.label,
            emergencyContactName: '林小姐',
            emergencyContactPhone: '0912-345-678',
            preferredHospital: state.regionId === 'kaohsiung_zuoying' ? '高雄榮民總醫院' : '中國醫藥大學附設醫院',
            art6ConsentChecked: true
          }
        : {
            childNickname: '小湯圓',
            allergies: '花生與奇異果過敏（禁止食用堅果製品）',
            medicalNotes: '昨晚微燒 37.6°C，包包附醫生處方抗組織胺藥水',
            exactAddress: reg.buyerDefaultLocation.label,
            art6ConsentChecked: true
          },
      playmateParentPresentConfirmed: false,
      playmateNoMedicalBathConfirmed: false,
      elderNonInstitutionalConfirmed: isElder,
      elderNoMedicalConfirmed: isElder,
      reassignCount: 0,
      attemptedProviderIds: [provider.id],
      billingMode: state.featureFlags.billingMode,
      platformLockFeeNTD: 0,
      platformCommissionRate: 0,
      hourlyRateSnapshot: computeEffectiveHourlyRate(provider),
      directPaymentNotice: DIRECT_PAY_NOTICE,
      matchedAt: completedAt - 3 * 3600000,
      arrivedAt: completedAt - 3 * 3600000 + 600000,
      completedAt: completedAt,
      isSensitiveMasked: false,
      maskedAt: null,
      acceptRemainingSec: 0
    };

    state.orders.push(order);
    state.hrImpactSurveys.push({
      id: 'srv_23h_demo',
      orderId: orderId,
      regionId: state.regionId,
      savedLeaveHours: 4,
      industryCategory: 'TECH_SEMI',
      triggerReason: isElder ? '外籍看護臨時休假請假' : '幼兒園突發微燒通知接回',
      positiveTag: 'SAFE_DETAIL',
      createdAt: completedAt + 300000
    });
    state.buyerFlow.stage = 'CLOSED_ARCHIVED';
    state.buyerFlow.activeOrderId = orderId;
    state.ui.selectedProviderId = provider.id;
    state.ui.supplierTab = 'history';

    state.legalAuditLogs.push({
      id: uid('aud'),
      ruleCode: isElder ? 'C8' : 'C4',
      actionType: 'PASSED',
      actorRole: 'BUYER',
      targetOrderId: orderId,
      targetProviderId: provider.id,
      detail: '預載結案滿 23 小時 55 分鐘訂單（尚餘 5 分鐘滿 24h，快轉 +10m 或 +24h 即可見證自動永久遮罩）。',
      legalBasis: '《個人資料保護法》第 6 條',
      timestamp: nowMs
    });
  }

  function buildInitialState(scenario, regionOverride, billingOverride, serviceModeOverride) {
    var baseNow = Date.now();
    var regionId = regionOverride && REGION_CONFIGS[regionOverride] ? regionOverride : 'taichung_beitun';
    var billingMode = billingOverride && BILLING_STRATEGIES[billingOverride] ? billingOverride : 'FREE_PROMO';
    var serviceMode = (serviceModeOverride === 'CHILDCARE' || serviceModeOverride === 'ELDERCARE') ? serviceModeOverride : 'ELDERCARE';
    var sc = scenario || 'fresh';
    var providers = buildProvidersFromConfigs(baseNow, sc);

    var defaultProv = providers.find(function (p) {
      return p.regionId === regionId && (p.serviceDomain || 'CHILDCARE') === serviceMode && p.status === 'OFFLINE_DRAFT' && p.id.indexOf('expired') === -1;
    }) || providers.find(function (p) {
      return p.regionId === regionId && (p.serviceDomain || 'CHILDCARE') === serviceMode;
    }) || providers.find(function (p) { return p.regionId === regionId; });

    var state = {
      schemaVersion: SCHEMA_VERSION,
      scenario: sc,
      serviceMode: serviceMode,
      regionId: regionId,
      clockOffsetMs: 0,
      clockSpeed: 1,
      isMorningWindowSimulated: true,
      featureFlags: {
        billingMode: billingMode
      },
      buyerProfile: {
        id: 'buyer_demo_lin',
        name: '林小姐',
        hasActiveSafetyPass: false
      },
      ui: {
        viewMode: 'split', // 'split' | 'focus_buyer' | 'focus_supplier' | 'cockpit'
        utilityCollapsed: false,
        selectedProviderId: defaultProv ? defaultProv.id : null,
        supplierTab: 'workspace', // 'workspace' | 'history'
        radarLocationFilter: 'ANY',
        selectedOrderProviderIdForCheckout: null,
        checkoutLocationType: 'BUYER_HOME',
        playmateParentPresentConfirmed: false,
        playmateNoMedicalBathConfirmed: false,
        elderNonInstitutionalConfirmed: false,
        elderNoMedicalConfirmed: false,
        fakeDoorModalOpen: false,
        fakeDoorVotedInModal: false,
        audioPlayingProviderId: null,
        audioElapsedSec: 0,
        auditFilter: 'ALL',
        lastToast: null,
        celebrate50Shown: false
      },
      buyerDraft: createDefaultBuyerDraft(regionId, baseNow),
      buyerFlow: {
        stage: 'INTAKE_DRAFT', // corresponds to 10-state machine
        activeOrderId: null,
        lastGuardrailError: null,
        lastRadarResult: null
      },
      providers: providers,
      orders: [],
      fakeDoorEvents: [],
      hrImpactSurveys: [],
      opsInterventionCount: 0,
      legalAuditLogs: []
    };

    state.legalAuditLogs.push({
      id: uid('aud'),
      ruleCode: 'C5',
      actionType: 'PASSED',
      actorRole: 'SYSTEM_INIT',
      targetOrderId: null,
      targetProviderId: null,
      detail: '初始化合規不變量檢查通過：0% 平台抽成、0 懲罰欄位、3-A 尾款現場直付聲明完整。',
      legalBasis: '《勞動基準法》×《電子支付機構管理條例》',
      timestamp: baseNow
    });

    if (sc === 'zero_supply') {
      state.buyerFlow.stage = 'RADAR_BROWSING';
      state.legalAuditLogs.push({
        id: uid('aud'),
        ruleCode: 'OPS',
        actionType: 'PASSED',
        actorRole: 'DEMO_SCENARIO',
        targetOrderId: null,
        targetProviderId: null,
        detail: '載入「空窗 0 人亮燈」場景：全區人員已休眠，可直接演練一鍵呼叫營運人工兜底。',
        legalBasis: '營運安全兜底機制',
        timestamp: baseNow
      });
    } else if (sc === 'pre_50th_order') {
      seedPre50thOrdersAndSurveys(state, baseNow);
    } else if (sc === 'matched_23h') {
      seedMatched23hOrder(state, baseNow);
    }

    return state;
  }

  // =========================================================================
  // 6. Store 管理、持久化與雙端狀態機 Actions
  // =========================================================================

  var _state = null;
  var _listeners = [];

  function getNowMs() {
    var offset = _state ? Number(_state.clockOffsetMs || 0) : 0;
    return Date.now() + offset;
  }

  function appendAuditLog(ruleCode, actionType, actorRole, targetOrderId, targetProviderId, detail, legalBasis) {
    _state.legalAuditLogs.unshift({
      id: uid('aud'),
      ruleCode: ruleCode,
      actionType: actionType,
      actorRole: actorRole,
      targetOrderId: targetOrderId || null,
      targetProviderId: targetProviderId || null,
      detail: detail,
      legalBasis: legalBasis || '平台合規內控規範',
      timestamp: getNowMs()
    });
    if (_state.legalAuditLogs.length > 150) {
      _state.legalAuditLogs.length = 150;
    }
  }

  function setToast(type, message) {
    _state.ui.lastToast = {
      id: uid('toast'),
      type: type, // 'success' | 'warning' | 'error' | 'info'
      message: message,
      timestamp: getNowMs()
    };
  }

  function saveState() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
      }
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function loadOrInitState() {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.schemaVersion === SCHEMA_VERSION && Array.isArray(parsed.providers)) {
            return parsed;
          }
        }
      }
    } catch (e) {
      // fallback to clean seed
    }
    return buildInitialState('fresh', 'taichung_beitun', 'FREE_PROMO');
  }

  function notify(reason) {
    saveState();
    for (var i = 0; i < _listeners.length; i++) {
      try {
        _listeners[i](_state, reason || 'mutation');
      } catch (err) {
        // isolate listener failures
      }
    }
  }

  function getProviderById(id) {
    return _state.providers.find(function (p) { return p.id === id; }) || null;
  }

  function getOrderById(id) {
    return _state.orders.find(function (o) { return o.id === id; }) || null;
  }

  function buildRadarQueryFromState() {
    var d = _state.buyerDraft;
    var ageMonths = computeAgeMonths(d.birthYearMonth, getNowMs());
    var reqCount = Math.max(1, Math.min(4, Number(d.requestChildCount || 1)));
    var minUnder2 = ageMonths < 24 ? 1 : 0;
    var reqU2 = Math.min(reqCount, Math.max(minUnder2, Number(d.requestUnder2Count != null ? d.requestUnder2Count : (ageMonths < 24 ? reqCount : 0))));
    return {
      regionId: _state.regionId,
      childAgeMonths: ageMonths,
      requestChildCount: reqCount,
      requestUnder2Count: reqU2,
      isFullDayOrNight: !!d.isFullDayOrNight,
      serviceLocationType: _state.ui.radarLocationFilter || d.preferredLocationMode || 'ANY'
    };
  }

  function sweep24hSensitiveMasks(nowMs) {
    var maskedAny = false;
    for (var i = 0; i < _state.orders.length; i++) {
      var ord = _state.orders[i];
      var res = LegalGuardrails.maskExpiredOrderSensitiveData(ord, nowMs);
      if (res.masked) {
        maskedAny = true;
        appendAuditLog(
          ord.serviceDomain === 'ELDERCARE' ? 'C8' : 'C4',
          'MASK_EXECUTED',
          'SYSTEM_CRON',
          ord.id,
          ord.providerId,
          '訂單結案滿 24 小時，系統已不可逆覆寫健康病史、緊急聯絡與完整地址為「***已依個資法遮罩***」。',
          '《個人資料保護法》第 6 條'
        );
      }
    }
    return maskedAny;
  }

  function reassignOrInterveneOrder(order, declinedProviderId, reasonText) {
    var nowMs = getNowMs();
    order.status = 'AUTO_REASSIGNING';

    if (order.reassignCount >= 3) {
      order.status = 'OPS_MANUAL_INTERVENTION';
      order.opsInterventionReason = '已達 3 輪自動候補轉推上限，由營運人工兜底接手。';
      order.acceptRemainingSec = 0;
      appendAuditLog(
        'OPS',
        'PASSED',
        'AUTO_REASSIGN',
        order.id,
        declinedProviderId,
        '轉推已達 3 次上限，訂單無縫轉入 OPS_MANUAL_INTERVENTION 等待人工救援。',
        '營運安全兜底機制'
      );
      if (_state.buyerFlow.activeOrderId === order.id) {
        _state.buyerFlow.stage = 'OPS_MANUAL_INTERVENTION';
      }
      return true;
    }

    // 依買家原始條件搜尋尚未推送過之合規亮燈人員
    var query = {
      serviceMode: order.serviceDomain || 'CHILDCARE',
      regionId: order.regionId,
      childAgeMonths: order.childAgeMonths,
      requestChildCount: order.requestChildCount,
      requestUnder2Count: order.requestUnder2Count,
      isFullDayOrNight: order.isFullDayOrNight,
      elderMobilityLevel: order.elderMobilityLevel,
      hasMildDementia: !!order.hasMildDementia,
      serviceLocationType: order.preferredLocationMode || order.serviceLocationType || 'ANY'
    };
    var radar = LegalGuardrails.filterAvailableProviders(_state.providers, query, nowMs);
    var nextEntry = radar.available.find(function (item) {
      return order.attemptedProviderIds.indexOf(item.provider.id) === -1;
    });

    if (!nextEntry) {
      order.status = 'OPS_MANUAL_INTERVENTION';
      order.opsInterventionReason = reasonText + '，且目前無其他亮燈合規人員，系統已自動通報營運團隊介入。';
      order.acceptRemainingSec = 0;
      appendAuditLog(
        'OPS',
        'PASSED',
        'AUTO_REASSIGN',
        order.id,
        declinedProviderId,
        '無下一位亮燈人員可轉推，立即切換至 OPS_MANUAL_INTERVENTION 人工兜底。',
        '營運安全兜底機制'
      );
      if (_state.buyerFlow.activeOrderId === order.id) {
        _state.buyerFlow.stage = 'OPS_MANUAL_INTERVENTION';
      }
      return true;
    }

    var nextP = nextEntry.provider;
    order.reassignCount += 1;
    order.attemptedProviderIds.push(nextP.id);
    order.providerId = nextP.id;
    order.providerNameSnapshot = nextP.name;
    order.providerRoleSnapshot = nextP.role;
    order.serviceLocationType = nextEntry.effectiveLocationType;
    if (nextEntry.effectiveLocationType === 'PROVIDER_HOME' && nextP.approvedAddress) {
      order.serviceAddressSnapshot = nextP.approvedAddress;
    } else {
      order.serviceAddressSnapshot = order.careCardSnapshot.exactAddress;
    }
    order.hourlyRateSnapshot = computeEffectiveHourlyRate(nextP);
    order.distanceKm = nextP.distanceKm;
    order.status = 'WAIT_PROVIDER_ACCEPT';
    order.acceptRemainingSec = ACCEPT_TIMEOUT_SEC;

    nextP.status = 'PENDING_ACCEPT';
    nextP.activeLockOrderId = order.id;
    nextP.acceptRemainingSec = ACCEPT_TIMEOUT_SEC;

    appendAuditLog(
      'REASSIGN',
      'PASSED',
      'SYSTEM_ENGINE',
      order.id,
      nextP.id,
      reasonText + '；自動進行第 ' + order.reassignCount + ' 輪候補轉推給「' + nextP.name + '」（5 分鐘應答鎖定）。',
      '1-A 即時媒合調度規則'
    );
    if (_state.buyerFlow.activeOrderId === order.id) {
      _state.buyerFlow.stage = 'WAIT_PROVIDER_ACCEPT';
    }
    setToast('warning', '原人員未接單，系統已自動轉推第 ' + order.reassignCount + ' 輪候補：' + nextP.name);
    return true;
  }

  function evaluateMorningCoffeeReward(provider, addedLightingSec) {
    if (!_state.isMorningWindowSimulated) return false;
    provider.activeLightingAccumulatedSec = Number(provider.activeLightingAccumulatedSec || 0) + addedLightingSec;
    if (!provider.morningShiftAwardedToday && provider.activeLightingAccumulatedSec >= TTL_DURATION_SEC) {
      provider.morningShiftAwardedToday = true;
      provider.morningCoffeeStreak = Math.min(5, Number(provider.morningCoffeeStreak || 0) + 1);
      appendAuditLog(
        'Q4',
        'PASSED',
        'PROVIDER',
        null,
        provider.id,
        provider.name + ' 早班有效亮燈累計滿 45 分鐘，早班咖啡進度升級為 ' + provider.morningCoffeeStreak + '/5 ☕（純正向激勵・0 懲罰）。',
        'Q4 正向激勵機制'
      );
      if (provider.morningCoffeeStreak === 5) {
        setToast('success', '☕ 恭喜 ' + provider.name + ' 達標 5/5！已解鎖早班精品咖啡券！');
      }
      return true;
    }
    return false;
  }

  function advanceSimulationClock(deltaSec) {
    var sec = Math.max(0, Math.round(Number(deltaSec || 0)));
    if (sec === 0) return false;

    _state.clockOffsetMs += sec * 1000;
    var nowMs = getNowMs();
    var structuralChanged = false;

    // 1. 檢查供給端 TTL 倒數 (35m 續燈警報 & 45m 溫和休眠)
    for (var i = 0; i < _state.providers.length; i++) {
      var p = _state.providers[i];
      if (p.status === 'ONLINE_LIGHTING' || p.status === 'TTL_WARNING') {
        var prevTtl = Number(p.ttlRemainingSec || 0);
        var actualLitSec = Math.min(prevTtl, sec);
        if (actualLitSec > 0 && evaluateMorningCoffeeReward(p, actualLitSec)) {
          structuralChanged = true;
        }
        p.ttlRemainingSec = Math.max(0, prevTtl - sec);

        if (p.ttlRemainingSec === 0) {
          p.status = 'AUTO_SLEEP';
          p.lastSleepReason = '45 分鐘空檔已自然結束自動休眠（C5 保障：0 罰款、0 扣薪、不影響排名）';
          structuralChanged = true;
          appendAuditLog(
            'C5',
            'PASSED',
            'SYSTEM_CRON',
            null,
            p.id,
            p.name + ' TTL 45 分鐘歸零進入溫和休眠（AUTO_SLEEP），嚴守 C5 零罰款規則。',
            '《勞動基準法》真承攬保護'
          );
        } else if (p.ttlRemainingSec <= TTL_WARNING_THRESHOLD_SEC && p.status === 'ONLINE_LIGHTING') {
          p.status = 'TTL_WARNING';
          structuralChanged = true;
          setToast('warning', '⏰ ' + p.name + ' 亮燈剩餘 ' + Math.ceil(p.ttlRemainingSec / 60) + ' 分鐘，請點「續亮燈 +45m」');
        }
      }
    }

    // 2. 檢查待應答急單 5 分鐘超時轉推
    for (var j = 0; j < _state.orders.length; j++) {
      var ord = _state.orders[j];
      if (ord.status === 'WAIT_PROVIDER_ACCEPT') {
        ord.acceptRemainingSec = Math.max(0, Number(ord.acceptRemainingSec || 0) - sec);
        var lockedProvider = getProviderById(ord.providerId);
        if (lockedProvider && lockedProvider.status === 'PENDING_ACCEPT') {
          lockedProvider.acceptRemainingSec = ord.acceptRemainingSec;
        }
        if (ord.acceptRemainingSec === 0) {
          structuralChanged = true;
          if (lockedProvider) {
            lockedProvider.activeLockOrderId = null;
            lockedProvider.status = 'AUTO_SLEEP';
            lockedProvider.acceptRemainingSec = 0;
            lockedProvider.lastSleepReason = '急單 5 分鐘應答逾時，已溫和休眠並自動轉推下一位（C5：0 扣薪、0 罰則）';
            appendAuditLog(
              'C5',
              'PASSED',
              'SYSTEM_CRON',
              ord.id,
              lockedProvider.id,
              lockedProvider.name + ' 接單 5 分鐘超時釋放佔位鎖並休眠，0 罰款、0 黑名單紀錄。',
              '《勞動基準法》真承攬保護'
            );
          }
          reassignOrInterveneOrder(ord, ord.providerId, '5 分鐘應答超時未回覆');
        }
      }
    }

    // 3. 檢查結案 24 小時不可逆個資遮罩
    if (sweep24hSensitiveMasks(nowMs)) {
      structuralChanged = true;
      setToast('info', '🔒 已自動執行結案滿 24 小時特種個資不可逆遮罩（***已依個資法遮罩***）');
    }

    return structuralChanged;
  }

  // =========================================================================
  // 7. 公開 Actions 接口
  // =========================================================================

  var actions = {
    resetDemo: function (scenario, keepRegionAndBilling) {
      var reg = keepRegionAndBilling ? _state.regionId : (_state ? _state.regionId : 'taichung_beitun');
      var bill = keepRegionAndBilling ? _state.featureFlags.billingMode : (_state ? _state.featureFlags.billingMode : 'FREE_PROMO');
      var mode = keepRegionAndBilling ? _state.serviceMode : (_state ? _state.serviceMode : 'ELDERCARE');
      var viewMode = _state ? _state.ui.viewMode : 'split';
      _state = buildInitialState(scenario || 'fresh', reg, bill, mode);
      _state.ui.viewMode = viewMode;
      setToast('info', '已載入場景：「' + (scenario || 'fresh') + '」');
      notify('reset');
    },

    setServiceMode: function (mode) {
      if ((mode !== 'CHILDCARE' && mode !== 'ELDERCARE') || _state.serviceMode === mode) return;
      _state.serviceMode = mode;
      var defaultProv = _state.providers.find(function (p) {
        return p.regionId === _state.regionId && (p.serviceDomain || 'CHILDCARE') === mode && p.status === 'OFFLINE_DRAFT' && p.id.indexOf('expired') === -1;
      }) || _state.providers.find(function (p) {
        return p.regionId === _state.regionId && (p.serviceDomain || 'CHILDCARE') === mode;
      });
      if (defaultProv) {
        _state.ui.selectedProviderId = defaultProv.id;
      }
      _state.buyerFlow.stage = 'INTAKE_DRAFT';
      _state.buyerFlow.activeOrderId = null;
      _state.buyerFlow.lastGuardrailError = null;
      _state.ui.selectedOrderProviderIdForCheckout = null;
      _state.ui.audioPlayingProviderId = null;
      setToast('info', mode === 'ELDERCARE'
        ? '🧓 已切換至「銀髮急援」模式（含 C6–C9 長照與護理紅線硬鎖）'
        : '👶 已切換至「親子急援」模式（含 C1–C5 兒少托育硬鎖）');
      notify('service_mode_change');
    },

    setRegion: function (regionId) {
      if (!REGION_CONFIGS[regionId] || _state.regionId === regionId) return;
      _state.regionId = regionId;
      var reg = REGION_CONFIGS[regionId];

      // 如果處於預設第49單或23h情境，切換城市時為該城市重建對應種子以便現場演示
      if (_state.scenario === 'pre_50th_order' || _state.scenario === 'matched_23h' || _state.scenario === 'zero_supply') {
        var vm = _state.ui.viewMode;
        var bill = _state.featureFlags.billingMode;
        var sm = _state.serviceMode;
        _state = buildInitialState(_state.scenario, regionId, bill, sm);
        _state.ui.viewMode = vm;
      } else {
        var defaultProv = _state.providers.find(function (p) {
          return p.regionId === regionId && (p.serviceDomain || 'CHILDCARE') === _state.serviceMode && p.status === 'OFFLINE_DRAFT' && p.id.indexOf('expired') === -1;
        }) || _state.providers.find(function (p) {
          return p.regionId === regionId && (p.serviceDomain || 'CHILDCARE') === _state.serviceMode;
        });
        _state.ui.selectedProviderId = defaultProv ? defaultProv.id : null;
        _state.buyerDraft.regionId = regionId;
        _state.buyerDraft.exactAddress = reg.buyerDefaultLocation.label;
        _state.buyerDraft.regionDistrictLabel = reg.buyerDefaultLocation.district;
        _state.buyerDraft.preferredHospital = regionId === 'kaohsiung_zuoying' ? '高雄榮民總醫院' : '中國醫藥大學附設醫院';
        if (_state.buyerFlow.stage === 'CHECKOUT_FLAG_GATE') {
          _state.buyerFlow.stage = 'RADAR_BROWSING';
        }
      }

      setToast('info', '生活圈已切換至：' + reg.name);
      notify('region_change');
    },

    setBillingMode: function (mode) {
      if (!BILLING_STRATEGIES[mode]) return;
      _state.featureFlags.billingMode = mode;
      setToast('info', 'Q5 計費模式已切換為：' + BILLING_STRATEGIES[mode].label);
      notify('billing_change');
    },

    toggleBuyerSafetyPass: function (hasPass) {
      _state.buyerProfile.hasActiveSafetyPass = !!hasPass;
      notify('safety_pass_change');
    },

    setViewMode: function (viewMode) {
      _state.ui.viewMode = viewMode;
      notify('view_mode_change');
    },

    toggleUtilityCollapsed: function () {
      _state.ui.utilityCollapsed = !_state.ui.utilityCollapsed;
      notify('ui_toggle');
    },

    setClockSpeed: function (speed) {
      _state.clockSpeed = speed === 60 ? 60 : 1;
      notify('clock_speed');
    },

    tick: function (baseSec) {
      var mult = _state.clockSpeed === 60 ? 60 : 1;
      var step = (baseSec || 1) * mult;
      var changed = advanceSimulationClock(step);
      if (changed) {
        notify('tick_structural');
      } else {
        saveState();
        for (var i = 0; i < _listeners.length; i++) {
          try {
            _listeners[i](_state, 'tick_timer');
          } catch (e) {}
        }
      }
    },

    advanceTime: function (seconds) {
      var changed = advanceSimulationClock(seconds);
      if (!changed) {
        setToast('info', '虛擬時鐘已推進 +' + Math.round(seconds / 60) + ' 分鐘');
      }
      notify('time_warp');
    },

    jumpTo35mWarning: function () {
      var sel = getProviderById(_state.ui.selectedProviderId);
      var target = (sel && sel.status === 'ONLINE_LIGHTING' && sel.ttlRemainingSec > TTL_WARNING_THRESHOLD_SEC)
        ? sel
        : _state.providers.find(function (p) {
            return p.regionId === _state.regionId && (p.serviceDomain || 'CHILDCARE') === _state.serviceMode && p.status === 'ONLINE_LIGHTING' && p.ttlRemainingSec > TTL_WARNING_THRESHOLD_SEC;
          }) || _state.providers.find(function (p) {
            return p.regionId === _state.regionId && p.status === 'ONLINE_LIGHTING' && p.ttlRemainingSec > TTL_WARNING_THRESHOLD_SEC;
          });

      if (!target) {
        setToast('warning', '請先在右側供給端手機點擊「確認亮燈」，再測試第 35 分續燈提醒！');
        notify('toast');
        return;
      }
      var delta = Math.max(1, target.ttlRemainingSec - TTL_WARNING_THRESHOLD_SEC);
      advanceSimulationClock(delta);
      notify('time_warp_35m');
    },

    jumpTo45mAutoSleep: function () {
      var sel = getProviderById(_state.ui.selectedProviderId);
      var target = (sel && (sel.status === 'ONLINE_LIGHTING' || sel.status === 'TTL_WARNING') && sel.ttlRemainingSec > 0)
        ? sel
        : _state.providers.find(function (p) {
            return p.regionId === _state.regionId && (p.serviceDomain || 'CHILDCARE') === _state.serviceMode && (p.status === 'ONLINE_LIGHTING' || p.status === 'TTL_WARNING') && p.ttlRemainingSec > 0;
          }) || _state.providers.find(function (p) {
            return p.regionId === _state.regionId && (p.status === 'ONLINE_LIGHTING' || p.status === 'TTL_WARNING') && p.ttlRemainingSec > 0;
          });

      if (!target) {
        setToast('warning', '目前沒有亮燈倒數中的人員可觸發 45m 到期休眠。');
        notify('toast');
        return;
      }
      var delta = Math.max(1, target.ttlRemainingSec);
      advanceSimulationClock(delta);
      notify('time_warp_45m');
    },

    advanceAccept5m: function () {
      var waiting = _state.orders.find(function (o) {
        return o.status === 'WAIT_PROVIDER_ACCEPT' && o.acceptRemainingSec > 0;
      });
      var delta = waiting ? waiting.acceptRemainingSec : ACCEPT_TIMEOUT_SEC;
      advanceSimulationClock(delta);
      notify('time_warp_5m');
    },

    advanceOrder24hMask: function () {
      advanceSimulationClock(TWENTY_FOUR_HOURS_MS / 1000 + 60);
      notify('time_warp_24h');
    },

    // ------------------ 供給端 Actions ------------------
    selectActiveProvider: function (providerId) {
      var p = getProviderById(providerId);
      if (!p) return;
      _state.ui.selectedProviderId = p.id;
      notify('provider_selected');
    },

    setSupplierTab: function (tab) {
      _state.ui.supplierTab = tab === 'history' ? 'history' : 'workspace';
      notify('supplier_tab');
    },

    toggleMorningWindowSimulated: function (enabled) {
      _state.isMorningWindowSimulated = !!enabled;
      notify('morning_toggle');
    },

    updateProviderDraft: function (providerId, patch) {
      var p = getProviderById(providerId);
      if (!p) return;
      if (patch.selectedSlots) p.selectedSlots = patch.selectedSlots;
      if (patch.toggleSlot) {
        var idx = p.selectedSlots.indexOf(patch.toggleSlot);
        if (idx >= 0 && p.selectedSlots.length > 1) {
          p.selectedSlots.splice(idx, 1);
        } else if (idx === -1) {
          p.selectedSlots.push(patch.toggleSlot);
        }
      }
      if (patch.surgeEnabled != null) p.surgeEnabled = !!patch.surgeEnabled;
      if (patch.radiusKm != null) p.radiusKm = Number(patch.radiusKm);
      if (patch.currentTotalChildren != null) {
        p.currentTotalChildren = Math.max(0, Math.min(5, Number(patch.currentTotalChildren)));
        if (p.currentUnder2Children > p.currentTotalChildren) {
          p.currentUnder2Children = p.currentTotalChildren;
        }
      }
      if (patch.currentUnder2Children != null) {
        p.currentUnder2Children = Math.max(0, Math.min(p.currentTotalChildren, Number(patch.currentUnder2Children)));
      }
      if (patch.currentHasFullDayOrNight != null) {
        p.currentHasFullDayOrNight = !!patch.currentHasFullDayOrNight;
      }
      notify('provider_draft_update');
    },

    lightUpProvider: function (providerId) {
      var p = getProviderById(providerId);
      if (!p) return { ok: false };
      var nowMs = getNowMs();

      // Step 1: C1 / C6 資格檢核
      var c1 = LegalGuardrails.validateProviderCertification(p, nowMs);
      if (!c1.allowed) {
        p.status = 'PRECHECK_BLOCKED';
        p.lastBlockedReason = c1.blockers;
        var errRuleCode = p.serviceDomain === 'ELDERCARE' ? 'C6' : 'C1';
        appendAuditLog(
          errRuleCode,
          'BLOCKED',
          'PROVIDER',
          null,
          p.id,
          '攔截「' + p.name + '」亮燈請求：' + c1.blockers.map(function (b) { return b.code + '（' + b.message + '）'; }).join('；'),
          c1.blockers[0].legalBasis
        );
        setToast('error', '🚨 ' + errRuleCode + ' 法務阻擋：' + c1.blockers[0].message);
        notify('provider_blocked_c1');
        return { ok: false, blockers: c1.blockers };
      }

      // Step 2: C3 拋竿剩餘名額預檢 (代入 requestChildCount = 1, requestUnder2Count = 0)
      var c3 = LegalGuardrails.checkNannyCapacityLock(p, 1, 0, false, p.approvedServiceType === 'IN_HOME' ? 'PROVIDER_HOME' : 'BUYER_HOME', true);
      if (!c3.allowed) {
        p.status = 'PRECHECK_BLOCKED';
        p.lastBlockedReason = c3.blockers;
        appendAuditLog(
          'C3',
          'BLOCKED',
          'PROVIDER',
          null,
          p.id,
          '攔截「' + p.name + '」亮燈請求：' + c3.blockers.map(function (b) { return b.code + '（' + b.message + '）'; }).join('；'),
          c3.blockers[0].legalBasis
        );
        setToast('error', '🚨 C3 法定名額阻擋：' + c3.blockers[0].message);
        notify('provider_blocked_c3');
        return { ok: false, blockers: c3.blockers };
      }

      p.status = 'ONLINE_LIGHTING';
      p.ttlRemainingSec = TTL_DURATION_SEC;
      p.activeLightingAccumulatedSec = 0;
      p.lastBlockedReason = null;
      p.lastSleepReason = null;

      appendAuditLog(
        p.serviceDomain === 'ELDERCARE' ? 'C6' : 'C1/C3',
        'PASSED',
        'PROVIDER',
        null,
        p.id,
        '「' + p.name + '」資格檢核通過，成功開啟 45 分鐘安全空檔亮燈（時薪 $' + computeEffectiveHourlyRate(p) + '/hr）。',
        p.serviceDomain === 'ELDERCARE'
          ? '《護理人員法》×《長期照顧服務法》雙軌隔離'
          : '《兒少法》第 25–26 條 ×《居家托育辦法》第 7 條'
      );
      setToast('success', '✅ ' + p.name + ' 已亮燈上線（45:00 空檔倒數開始），左側買家雷達已同步更新！');
      notify('provider_online');
      return { ok: true };
    },

    prepareProviderDraft: function (providerId) {
      var p = getProviderById(providerId);
      if (!p) return;
      p.status = 'OFFLINE_DRAFT';
      p.lastBlockedReason = null;
      p.lastSleepReason = null;
      notify('provider_draft');
    },

    renewProviderLight: function (providerId) {
      var p = getProviderById(providerId);
      if (!p || (p.status !== 'ONLINE_LIGHTING' && p.status !== 'TTL_WARNING')) return;
      p.status = 'ONLINE_LIGHTING';
      p.ttlRemainingSec = TTL_DURATION_SEC;
      setToast('success', '🔄 ' + p.name + ' 已續亮燈 +45 分鐘！');
      notify('provider_renew');
    },

    turnOffProviderLight: function (providerId) {
      var p = getProviderById(providerId);
      if (!p) return;
      p.status = 'AUTO_SLEEP';
      p.ttlRemainingSec = 0;
      p.lastSleepReason = '您已手動關燈休息（C5 保障：0 罰款、隨時可重新亮燈）';
      appendAuditLog('C5', 'PASSED', 'PROVIDER', null, p.id, p.name + ' 手動關燈休息，無任何罰款或停權。', '《勞動基準法》真承攬');
      notify('provider_sleep');
    },

    respondToOrder: function (providerId, orderId, decision) {
      var p = getProviderById(providerId);
      var ord = getOrderById(orderId);
      if (!p || !ord || ord.providerId !== p.id || ord.status !== 'WAIT_PROVIDER_ACCEPT') return;
      var nowMs = getNowMs();

      if (decision === 'ACCEPT') {
        ord.status = 'MATCHED_CONFIRMED';
        ord.matchedAt = nowMs;
        ord.acceptRemainingSec = 0;
        p.status = 'MATCHED_ACTIVE';
        p.ttlRemainingSec = 0;
        p.acceptRemainingSec = 0;

        appendAuditLog(
          'C4',
          'PASSED',
          'PROVIDER',
          ord.id,
          p.id,
          p.name + ' 5 分鐘內完成接單（MATCHED_CONFIRMED），已解鎖防災安全交接卡與現場直付聯絡（1-A/3-A）。',
          '1-A 純媒合 × 3-A 現場直付 × C4 交接卡解鎖'
        );
        if (_state.buyerFlow.activeOrderId === ord.id) {
          _state.buyerFlow.stage = 'MATCHED_CONFIRMED';
        }
        setToast('success', '🎉 ' + p.name + ' 已立即接單！買家端已同步進入「鎖單成功與防災交接卡」');
        notify('order_accepted');
      } else {
        p.activeLockOrderId = null;
        p.status = 'AUTO_SLEEP';
        p.acceptRemainingSec = 0;
        p.lastSleepReason = '已婉拒急單並為您轉入溫和休眠（C5 保障：0 罰款、0 扣薪、不影響後續亮燈）';
        appendAuditLog(
          'C5',
          'PASSED',
          'PROVIDER',
          ord.id,
          p.id,
          p.name + ' 主動婉拒急單並轉為 AUTO_SLEEP，系統執行 0 罰款保護並觸發自動轉推。',
          '《勞動基準法》真承攬保護'
        );
        reassignOrInterveneOrder(ord, p.id, p.name + ' 本次婉拒急單');
        notify('order_declined');
      }
    },

    checkInOrder: function (providerId, orderId) {
      var p = getProviderById(providerId);
      var ord = getOrderById(orderId);
      if (!p || !ord || ord.status !== 'MATCHED_CONFIRMED') return;
      ord.status = 'IN_SERVICE';
      ord.arrivedAt = getNowMs();
      if (_state.buyerFlow.activeOrderId === ord.id) {
        _state.buyerFlow.stage = 'IN_SERVICE';
      }
      setToast('success', '📍 已完成安全到場打卡！買家端已顯示安心綠標');
      notify('order_checkin');
    },

    completeOrder: function (providerId, orderId) {
      var p = getProviderById(providerId);
      var ord = getOrderById(orderId);
      if (!p || !ord || (ord.status !== 'IN_SERVICE' && ord.status !== 'MATCHED_CONFIRMED')) return;
      var nowMs = getNowMs();
      if (!ord.arrivedAt) ord.arrivedAt = nowMs - 3600000;
      ord.status = 'COMPLETED_AWAIT_SURVEY';
      ord.completedAt = nowMs;

      p.activeLockOrderId = null;
      p.status = 'OFFLINE_DRAFT';
      p.acceptRemainingSec = 0;
      p.repurchaseCount = Number(p.repurchaseCount || 0) + 1;

      if (_state.buyerFlow.activeOrderId === ord.id) {
        _state.buyerFlow.stage = 'COMPLETED_AWAIT_SURVEY';
      }

      appendAuditLog(
        'C5/C4',
        'PASSED',
        'PROVIDER',
        ord.id,
        p.id,
        p.name + ' 完成服務結案打卡（尾款現場直付結清）；系統已啟動 C4 24 小時個資遮罩倒數計時。',
        '3-A 零代收 ×《個資法》第 6 條'
      );
      setToast('success', '✅ 服務結案！尾款請現場直付結清，買家手機已彈出 2 題 HR 問卷');
      notify('order_completed');
    },

    // ------------------ 買家端 Actions ------------------
    setBuyerPresetChild: function (months) {
      var nowMs = getNowMs();
      var m = Number(months);
      var d = _state.buyerDraft;
      d.birthYearMonth = birthYearMonthForAge(m, nowMs);
      var minUnder2 = m < 24 ? 1 : 0;
      if (m < 24) {
        d.requestUnder2Count = Math.min(d.requestChildCount, Math.max(minUnder2, Number(d.requestUnder2Count || 0)));
      } else {
        d.requestUnder2Count = 0;
      }
      _state.buyerFlow.lastGuardrailError = null;
      notify('buyer_child_preset');
    },

    updateIntakeDraft: function (patch) {
      var d = _state.buyerDraft;
      Object.keys(patch).forEach(function (k) {
        d[k] = patch[k];
      });
      d.requestChildCount = Math.max(1, Math.min(4, Number(d.requestChildCount || 1)));
      var ageMonths = computeAgeMonths(d.birthYearMonth, getNowMs());
      var minUnder2 = ageMonths < 24 ? 1 : 0;
      if (patch.birthYearMonth != null && ageMonths >= 24 && patch.requestUnder2Count == null) {
        d.requestUnder2Count = 0;
      }
      d.requestUnder2Count = Math.max(minUnder2, Math.min(d.requestChildCount, Number(d.requestUnder2Count || 0)));
      if (patch.medicalConsentChecked === false) {
        // 取消第6條同意時保留鎖死狀態，並清空未送出的敏感提示錯誤
        _state.buyerFlow.lastGuardrailError = null;
      }
      notify('buyer_draft_update');
    },

    fillSampleAllergy: function () {
      var d = _state.buyerDraft;
      if (!d.medicalConsentChecked) return;
      if (_state.serviceMode === 'ELDERCARE') {
        d.allergies = '高血壓、第二型糖尿病、對青黴素過敏';
        d.medicalNotes = '飯後半小時提醒服用降血糖藥（僅口頭提醒，嚴禁自行配藥）';
      } else {
        d.allergies = '對花生、堅果過敏（禁食相關製品）';
        d.medicalNotes = '隨身背包備有抗組織胺藥水，若有紅疹請先致電家長確認';
      }
      _state.buyerFlow.lastGuardrailError = null;
      notify('buyer_fill_sample');
    },

    submitIntakeToRadar: function () {
      var d = _state.buyerDraft;
      var mode = _state.serviceMode || 'CHILDCARE';

      if (mode === 'ELDERCARE') {
        var elderIntake = LegalGuardrails.assertElderIntakeRules(d);
        if (!elderIntake.allowed) {
          var firstBlocker = elderIntake.blockers[0];
          var codePrefix = firstBlocker.code.indexOf('C9') >= 0 ? 'C9' : 'C6';
          _state.buyerFlow.lastGuardrailError = firstBlocker;
          appendAuditLog(codePrefix, 'BLOCKED', 'BUYER', null, null, '攔截銀髮急援建檔送出：' + firstBlocker.message, firstBlocker.legalBasis);
          setToast('error', '🚨 ' + codePrefix + ' 法務阻擋：' + firstBlocker.message);
          notify('buyer_elder_blocked');
          return { ok: false, blockers: elderIntake.blockers };
        }
      }

      var c4Res = LegalGuardrails.guardSensitiveMedicalFields(
        { allergies: d.allergies, medicalNotes: d.medicalNotes },
        d.medicalConsentChecked,
        mode
      );
      if (!c4Res.allowed) {
        var cCode = mode === 'ELDERCARE' ? 'C8' : 'C4';
        _state.buyerFlow.lastGuardrailError = c4Res.blockers[0];
        appendAuditLog(
          cCode,
          'BLOCKED',
          'BUYER',
          null,
          null,
          '攔截防災建檔送出：' + c4Res.blockers[0].message,
          c4Res.blockers[0].legalBasis
        );
        setToast('error', c4Res.blockers[0].message);
        notify('buyer_c4_blocked');
        return { ok: false, blockers: c4Res.blockers };
      }

      _state.buyerFlow.lastGuardrailError = null;
      _state.ui.radarLocationFilter = mode === 'ELDERCARE' ? 'BUYER_HOME' : (d.preferredLocationMode || 'ANY');
      _state.buyerFlow.stage = 'RADAR_BROWSING';
      appendAuditLog(
        mode === 'ELDERCARE' ? 'C6/C8/C9' : 'C4',
        'PASSED',
        'BUYER',
        null,
        null,
        mode === 'ELDERCARE'
          ? '銀髮急援交接卡建檔完成（行動能力：' + (ELDER_MOBILITY_LABELS[d.elderMobilityLevel] || d.elderMobilityLevel) + (d.hasMildDementia ? '，含輕度失智留意' : '') + '，已勾 119 緊急送醫授權）。'
          : '防災安全交接卡建檔完成（幼兒月齡：' + computeAgeMonths(d.birthYearMonth, getNowMs()) + ' 個月' + (d.medicalConsentChecked ? '，已取得第 6 條醫療個資同意' : '，未填醫療特種個資') + '）。',
        mode === 'ELDERCARE' ? '《個人資料保護法》第 6 條 ×《緊急醫療救護法》第 14-2 條' : '《個人資料保護法》第 6 條'
      );
      notify('buyer_enter_radar');
      return { ok: true };
    },

    setRadarLocationFilter: function (loc) {
      _state.ui.radarLocationFilter = loc;
      notify('radar_filter');
    },

    backToIntake: function () {
      _state.buyerFlow.stage = 'INTAKE_DRAFT';
      _state.buyerFlow.lastGuardrailError = null;
      notify('buyer_back_intake');
    },

    backToRadar: function () {
      _state.ui.audioPlayingProviderId = null;
      _state.buyerFlow.stage = 'RADAR_BROWSING';
      _state.buyerFlow.lastGuardrailError = null;
      notify('buyer_back_radar');
    },

    selectProviderForCheckout: function (providerId) {
      var p = getProviderById(providerId);
      if (!p) return;
      _state.ui.selectedOrderProviderIdForCheckout = p.id;
      _state.ui.playmateParentPresentConfirmed = false;
      _state.ui.playmateNoMedicalBathConfirmed = false;
      _state.ui.elderNonInstitutionalConfirmed = false;
      _state.ui.elderNoMedicalConfirmed = false;
      _state.ui.fakeDoorModalOpen = false;
      _state.ui.fakeDoorVotedInModal = false;
      _state.buyerFlow.lastGuardrailError = null;

      if (p.role === 'PLAYMATE' || p.approvedServiceType === 'AT_BUYER_HOME') {
        _state.ui.checkoutLocationType = 'BUYER_HOME';
      } else if (p.approvedServiceType === 'IN_HOME') {
        _state.ui.checkoutLocationType = 'PROVIDER_HOME';
      } else {
        _state.ui.checkoutLocationType = (_state.ui.radarLocationFilter === 'BUYER_HOME') ? 'BUYER_HOME' : 'PROVIDER_HOME';
      }

      // 寫入 Q6 偽門瀏覽 UV 事件
      _state.fakeDoorEvents.push({
        id: uid('fd'),
        buyerId: _state.buyerProfile.id,
        orderDraftId: 'draft_' + p.id,
        regionId: _state.regionId,
        eventType: 'VIEW_CHECKOUT',
        expectedPriceTier: null,
        timestamp: getNowMs()
      });

      _state.buyerFlow.stage = 'CHECKOUT_FLAG_GATE';
      notify('buyer_enter_checkout');
    },

    updateCheckoutOptions: function (patch) {
      if (patch.checkoutLocationType != null) _state.ui.checkoutLocationType = patch.checkoutLocationType;
      if (patch.playmateParentPresentConfirmed != null) _state.ui.playmateParentPresentConfirmed = !!patch.playmateParentPresentConfirmed;
      if (patch.playmateNoMedicalBathConfirmed != null) _state.ui.playmateNoMedicalBathConfirmed = !!patch.playmateNoMedicalBathConfirmed;
      if (patch.elderNonInstitutionalConfirmed != null) _state.ui.elderNonInstitutionalConfirmed = !!patch.elderNonInstitutionalConfirmed;
      if (patch.elderNoMedicalConfirmed != null) _state.ui.elderNoMedicalConfirmed = !!patch.elderNoMedicalConfirmed;
      _state.buyerFlow.lastGuardrailError = null;
      notify('checkout_options');
    },

    openFakeDoorModal: function () {
      _state.ui.fakeDoorModalOpen = true;
      _state.ui.fakeDoorVotedInModal = false;
      _state.fakeDoorEvents.push({
        id: uid('fd'),
        buyerId: _state.buyerProfile.id,
        orderDraftId: 'draft_' + (_state.ui.selectedOrderProviderIdForCheckout || 'general'),
        regionId: _state.regionId,
        eventType: 'CLICK_SPACE_CARD',
        expectedPriceTier: null,
        timestamp: getNowMs()
      });
      notify('fake_door_open');
    },

    submitFakeDoorPoll: function (expectedPriceTier) {
      _state.fakeDoorEvents.push({
        id: uid('fd'),
        buyerId: _state.buyerProfile.id,
        orderDraftId: 'draft_' + (_state.ui.selectedOrderProviderIdForCheckout || 'general'),
        regionId: _state.regionId,
        eventType: 'SUBMIT_PRICE_POLL',
        expectedPriceTier: expectedPriceTier,
        timestamp: getNowMs()
      });
      _state.ui.fakeDoorVotedInModal = true;
      setToast('success', '感謝投票！已紀錄您的離峰安全包廂期望價位，不影響本次預約。');
      notify('fake_door_voted');
    },

    closeFakeDoorModal: function () {
      _state.ui.fakeDoorModalOpen = false;
      notify('fake_door_close');
    },

    toggleAudioIntro: function (providerId) {
      if (_state.ui.audioPlayingProviderId === providerId) {
        _state.ui.audioPlayingProviderId = null;
      } else {
        _state.ui.audioPlayingProviderId = providerId;
        _state.ui.audioElapsedSec = 0;
      }
      notify('audio_toggle');
    },

    confirmAndLockOrder: function () {
      var nowMs = getNowMs();
      var p = getProviderById(_state.ui.selectedOrderProviderIdForCheckout);
      if (!p) {
        setToast('error', '請先選擇合規服務人員');
        notify('toast');
        return { ok: false };
      }

      if (p.activeLockOrderId != null || (p.status !== 'ONLINE_LIGHTING' && p.status !== 'TTL_WARNING')) {
        setToast('error', '此人員剛被其他急單佔位鎖定或已休眠，請返回雷達選擇其他人！');
        _state.buyerFlow.stage = 'RADAR_BROWSING';
        notify('lock_conflict');
        return { ok: false };
      }

      // P2-1 / C1 資格縱深覆檢
      var c1 = LegalGuardrails.validateProviderCertification(p, nowMs);
      if (!c1.allowed) {
        _state.buyerFlow.lastGuardrailError = c1.blockers[0];
        appendAuditLog('C1', 'BLOCKED', 'BUYER', null, p.id, '結帳資格覆檢攔截：' + c1.blockers[0].message, c1.blockers[0].legalBasis);
        setToast('error', '🚨 C1 資格覆檢阻擋：' + c1.blockers[0].message);
        notify('checkout_blocked_c1');
        return { ok: false, blockers: c1.blockers };
      }

      var d = _state.buyerDraft;
      var mode = _state.serviceMode || 'CHILDCARE';
      var isElder = mode === 'ELDERCARE' || p.serviceDomain === 'ELDERCARE';
      var ageMonths = computeAgeMonths(d.birthYearMonth, nowMs);
      var effectiveChildCount = Math.max(1, Math.min(4, Number(d.requestChildCount || 1)));
      var effectiveUnder2 = Math.min(effectiveChildCount, Math.max(Number(d.requestUnder2Count || 0), ageMonths < 24 ? 1 : 0));
      var locType = isElder ? 'BUYER_HOME' : _state.ui.checkoutLocationType;

      // C4 / C8 檢查
      var c4 = LegalGuardrails.guardSensitiveMedicalFields(
        { allergies: d.allergies, medicalNotes: d.medicalNotes },
        d.medicalConsentChecked,
        isElder ? 'ELDERCARE' : 'CHILDCARE'
      );
      if (!c4.allowed) {
        _state.buyerFlow.lastGuardrailError = c4.blockers[0];
        appendAuditLog(isElder ? 'C8' : 'C4', 'BLOCKED', 'BUYER', null, p.id, c4.blockers[0].message, c4.blockers[0].legalBasis);
        notify('checkout_blocked_c4');
        return { ok: false, blockers: c4.blockers };
      }

      var lockedAddress = d.exactAddress;
      if (isElder) {
        var elderIntakeChk = LegalGuardrails.assertElderIntakeRules(d);
        if (!elderIntakeChk.allowed) {
          _state.buyerFlow.lastGuardrailError = elderIntakeChk.blockers[0];
          appendAuditLog('C6/C9', 'BLOCKED', 'BUYER', null, p.id, '銀髮結帳攔截：' + elderIntakeChk.blockers[0].message, elderIntakeChk.blockers[0].legalBasis);
          setToast('error', '🚨 ' + elderIntakeChk.blockers[0].message);
          notify('checkout_blocked_elder');
          return { ok: false, blockers: elderIntakeChk.blockers };
        }
        var elderChk = LegalGuardrails.assertElderBookingRules({
          hasInvasiveMedicalNeed: !!d.hasInvasiveMedicalNeed,
          elderMobilityLevel: d.elderMobilityLevel || 'INDEPENDENT',
          hasMildDementia: !!d.hasMildDementia,
          elderNonInstitutionalConfirmed: _state.ui.elderNonInstitutionalConfirmed,
          elderNoMedicalConfirmed: _state.ui.elderNoMedicalConfirmed
        }, p);
        if (!elderChk.allowed) {
          var eCode = elderChk.blockers[0].code.indexOf('C7') >= 0 ? 'C7' : 'C6';
          _state.buyerFlow.lastGuardrailError = elderChk.blockers[0];
          appendAuditLog(eCode, 'BLOCKED', 'BUYER', null, p.id, '銀髮結帳攔截：' + elderChk.blockers[0].message, elderChk.blockers[0].legalBasis);
          setToast('error', '🚨 ' + eCode + ' 安全鎖攔截：' + elderChk.blockers[0].message);
          notify('checkout_blocked_elder');
          return { ok: false, blockers: elderChk.blockers };
        }
      } else {
        // C2 陪玩檢查（含同行未滿 2 歲幼兒檢查）
        var c2 = LegalGuardrails.assertPlaymateBookingRules({
          childAgeMonths: ageMonths,
          requestUnder2Count: effectiveUnder2,
          serviceLocationType: locType,
          playmateParentPresentConfirmed: _state.ui.playmateParentPresentConfirmed,
          playmateNoMedicalBathConfirmed: _state.ui.playmateNoMedicalBathConfirmed
        }, p);
        if (!c2.allowed) {
          _state.buyerFlow.lastGuardrailError = c2.blockers[0];
          appendAuditLog('C2', 'BLOCKED', 'BUYER', null, p.id, '結帳攔截：' + c2.blockers[0].message, c2.blockers[0].legalBasis);
          setToast('error', '🛡️ C2 安全鎖攔截：' + c2.blockers[0].message);
          notify('checkout_blocked_c2');
          return { ok: false, blockers: c2.blockers };
        }

        // C3 保母名額與地址鎖檢查
        var c3 = LegalGuardrails.checkNannyCapacityLock(
          p,
          effectiveChildCount,
          effectiveUnder2,
          !!d.isFullDayOrNight,
          locType,
          false
        );
        if (!c3.allowed) {
          _state.buyerFlow.lastGuardrailError = c3.blockers[0];
          appendAuditLog('C3', 'BLOCKED', 'BUYER', null, p.id, '結帳攔截：' + c3.blockers[0].message, c3.blockers[0].legalBasis);
          setToast('error', '🚨 C3 容量/地點鎖攔截：' + c3.blockers[0].message);
          notify('checkout_blocked_c3');
          return { ok: false, blockers: c3.blockers };
        }
        lockedAddress = c3.meta.lockedAddress || d.exactAddress;
      }

      var billingEval = evaluateCheckoutBilling(_state.featureFlags.billingMode, _state.buyerProfile);
      var orderId = uid('ord');

      var order = {
        id: orderId,
        serviceDomain: isElder ? 'ELDERCARE' : 'CHILDCARE',
        regionId: _state.regionId,
        buyerId: _state.buyerProfile.id,
        buyerName: d.buyerName,
        providerId: p.id,
        providerNameSnapshot: p.name,
        providerRoleSnapshot: p.role,
        status: 'WAIT_PROVIDER_ACCEPT',
        childAgeMonths: ageMonths,
        requestChildCount: effectiveChildCount,
        requestUnder2Count: effectiveUnder2,
        isFullDayOrNight: !!d.isFullDayOrNight,
        elderMobilityLevel: d.elderMobilityLevel || 'INDEPENDENT',
        hasMildDementia: !!d.hasMildDementia,
        preferredLocationMode: isElder ? 'BUYER_HOME' : (d.preferredLocationMode || 'ANY'),
        serviceLocationType: locType,
        serviceAddressSnapshot: lockedAddress,
        regionDistrictLabel: d.regionDistrictLabel,
        distanceKm: p.distanceKm,
        emergencyReason: isElder ? (d.elderEmergencyReason || '外籍看護臨時休假請假') : d.emergencyReason,
        industryCategory: d.industryCategory || 'TECH_SEMI',
        careCardSnapshot: isElder
          ? {
              elderNickname: d.elderNickname || '長輩',
              allergies: d.medicalConsentChecked ? (d.allergies || '') : '',
              medicalNotes: d.medicalConsentChecked ? (d.medicalNotes || '') : '',
              exactAddress: d.exactAddress,
              emergencyContactName: d.emergencyContactName || '',
              emergencyContactPhone: d.emergencyContactPhone || '',
              preferredHospital: d.preferredHospital || '',
              art6ConsentChecked: !!d.medicalConsentChecked
            }
          : {
              childNickname: d.childNickname || '寶寶',
              allergies: d.medicalConsentChecked ? (d.allergies || '') : '',
              medicalNotes: d.medicalConsentChecked ? (d.medicalNotes || '') : '',
              exactAddress: d.exactAddress,
              art6ConsentChecked: !!d.medicalConsentChecked
            },
        playmateParentPresentConfirmed: !!_state.ui.playmateParentPresentConfirmed,
        playmateNoMedicalBathConfirmed: !!_state.ui.playmateNoMedicalBathConfirmed,
        elderNonInstitutionalConfirmed: !!_state.ui.elderNonInstitutionalConfirmed,
        elderNoMedicalConfirmed: !!_state.ui.elderNoMedicalConfirmed,
        reassignCount: 0,
        attemptedProviderIds: [p.id],
        billingMode: _state.featureFlags.billingMode,
        platformLockFeeNTD: billingEval.feeDueNowNTD,
        platformCommissionRate: 0,
        hourlyRateSnapshot: computeEffectiveHourlyRate(p),
        directPaymentNotice: DIRECT_PAY_NOTICE,
        matchedAt: null,
        arrivedAt: null,
        completedAt: null,
        isSensitiveMasked: false,
        maskedAt: null,
        acceptRemainingSec: ACCEPT_TIMEOUT_SEC
      };

      // 原子佔位鎖
      p.activeLockOrderId = orderId;
      p.status = 'PENDING_ACCEPT';
      p.acceptRemainingSec = ACCEPT_TIMEOUT_SEC;

      _state.orders.unshift(order);
      _state.buyerFlow.activeOrderId = orderId;
      _state.buyerFlow.stage = 'WAIT_PROVIDER_ACCEPT';
      _state.ui.audioPlayingProviderId = null;

      appendAuditLog(
        isElder ? 'C6/C7/C8/C9' : 'C2/C3/C5',
        'PASSED',
        'BUYER',
        orderId,
        p.id,
        '建立急單並原子鎖定「' + p.name + '」（軟體鎖單費 $' + billingEval.feeDueNowNTD + '，人員尾款採 3-A 現場直付）。',
        isElder ? 'C6-C9 銀髮合規檢核通過' : '全合規檢核通過'
      );
      setToast('info', '⚡ 已送出鎖單！右側供給手機已收到 5:00 急單通知');
      notify('order_locked');
      return { ok: true, orderId: orderId };
    },

    cancelWaitingOrder: function () {
      var ord = getOrderById(_state.buyerFlow.activeOrderId);
      if (ord && ord.status === 'WAIT_PROVIDER_ACCEPT') {
        var p = getProviderById(ord.providerId);
        if (p && p.activeLockOrderId === ord.id) {
          p.activeLockOrderId = null;
          p.status = 'ONLINE_LIGHTING';
          p.acceptRemainingSec = 0;
          if (!p.ttlRemainingSec || p.ttlRemainingSec <= 0) {
            p.ttlRemainingSec = 900;
          }
        }
        ord.status = 'CANCELLED';
      }
      _state.buyerFlow.activeOrderId = null;
      _state.buyerFlow.stage = 'RADAR_BROWSING';
      setToast('info', '已取消等待並釋放佔位鎖，請重新選擇服務人員。');
      notify('order_cancelled');
    },

    triggerOpsFallbackFromZeroSupply: function () {
      var nowMs = getNowMs();
      var d = _state.buyerDraft;
      var isElder = _state.serviceMode === 'ELDERCARE';
      var orderId = uid('ord_ops');
      var order = {
        id: orderId,
        serviceDomain: isElder ? 'ELDERCARE' : 'CHILDCARE',
        regionId: _state.regionId,
        buyerId: _state.buyerProfile.id,
        buyerName: d.buyerName,
        providerId: null,
        providerNameSnapshot: isElder ? '待營運指派特約備援照服員' : '待營運指派特約備援',
        providerRoleSnapshot: isElder ? 'ELDER_CAREGIVER' : 'NANNY',
        status: 'OPS_MANUAL_INTERVENTION',
        opsInterventionReason: '目前區域雷達 0 人亮燈，買家呼叫營運人工緊急兜底調度。',
        childAgeMonths: computeAgeMonths(d.birthYearMonth, nowMs),
        requestChildCount: d.requestChildCount,
        requestUnder2Count: d.requestUnder2Count,
        isFullDayOrNight: !!d.isFullDayOrNight,
        elderMobilityLevel: d.elderMobilityLevel || 'INDEPENDENT',
        hasMildDementia: !!d.hasMildDementia,
        preferredLocationMode: isElder ? 'BUYER_HOME' : (d.preferredLocationMode || 'ANY'),
        serviceLocationType: 'BUYER_HOME',
        serviceAddressSnapshot: d.exactAddress,
        regionDistrictLabel: d.regionDistrictLabel,
        distanceKm: 1.5,
        emergencyReason: isElder ? (d.elderEmergencyReason || '外籍看護臨時休假請假') : d.emergencyReason,
        industryCategory: d.industryCategory || 'TECH_SEMI',
        careCardSnapshot: isElder
          ? {
              elderNickname: d.elderNickname || '長輩',
              allergies: d.medicalConsentChecked ? (d.allergies || '') : '',
              medicalNotes: d.medicalConsentChecked ? (d.medicalNotes || '') : '',
              exactAddress: d.exactAddress,
              emergencyContactName: d.emergencyContactName || '',
              emergencyContactPhone: d.emergencyContactPhone || '',
              preferredHospital: d.preferredHospital || '',
              art6ConsentChecked: !!d.medicalConsentChecked
            }
          : {
              childNickname: d.childNickname || '寶寶',
              allergies: d.medicalConsentChecked ? (d.allergies || '') : '',
              medicalNotes: d.medicalConsentChecked ? (d.medicalNotes || '') : '',
              exactAddress: d.exactAddress,
              art6ConsentChecked: !!d.medicalConsentChecked
            },
        playmateParentPresentConfirmed: false,
        playmateNoMedicalBathConfirmed: false,
        elderNonInstitutionalConfirmed: isElder,
        elderNoMedicalConfirmed: isElder,
        reassignCount: 0,
        attemptedProviderIds: [],
        billingMode: _state.featureFlags.billingMode,
        platformLockFeeNTD: evaluateCheckoutBilling(_state.featureFlags.billingMode, _state.buyerProfile).feeDueNowNTD,
        platformCommissionRate: 0,
        hourlyRateSnapshot: isElder ? 380 : 320,
        directPaymentNotice: DIRECT_PAY_NOTICE,
        matchedAt: null,
        arrivedAt: null,
        completedAt: null,
        isSensitiveMasked: false,
        maskedAt: null,
        acceptRemainingSec: 0
      };
      _state.orders.unshift(order);
      _state.buyerFlow.activeOrderId = orderId;
      _state.buyerFlow.stage = 'OPS_MANUAL_INTERVENTION';

      appendAuditLog(
        'OPS',
        'PASSED',
        'BUYER',
        orderId,
        null,
        '區域空窗 0 人亮燈，買家一鍵呼叫「營運人工兜底救援」，中控台已亮紅燈通知調度。',
        '營運安全兜底機制'
      );
      setToast('warning', '🆘 已通知營運兜底中心！請至「營運・法務・HR 戰報」一鍵指派備援保母');
      notify('ops_fallback_requested');
    },

    submitHrSurvey: function (orderId, surveyData) {
      var ord = getOrderById(orderId);
      if (!ord) return;
      var nowMs = getNowMs();
      var exists = _state.hrImpactSurveys.some(function (s) { return s.orderId === orderId; });
      if (!exists) {
        _state.hrImpactSurveys.push({
          id: uid('srv'),
          orderId: orderId,
          regionId: ord.regionId,
          savedLeaveHours: Number(surveyData.savedLeaveHours || 4),
          industryCategory: ord.industryCategory || _state.buyerDraft.industryCategory || 'TECH_SEMI',
          triggerReason: ord.emergencyReason || '突發育兒缺口',
          positiveTag: surveyData.positiveTag || 'SAFE_DETAIL',
          createdAt: nowMs
        });
      }
      ord.status = 'CLOSED_ARCHIVED';
      if (_state.buyerFlow.activeOrderId === orderId) {
        _state.buyerFlow.stage = 'CLOSED_ARCHIVED';
      }

      var report = calculateHrReport(_state);
      if (report.is50Unlocked && !_state.ui.celebrate50Shown) {
        _state.ui.celebrate50Shown = true;
        setToast('success', '🏆 突破第 50 單！已正式解鎖「企業 HR 實績敲門戰報」，快切至戰報面板查看！');
      } else {
        setToast('success', '💛 感謝填寫挽回工時問卷！目前區域累計：' + report.completedCount + ' / 50 單');
      }
      notify('survey_submitted');
    },

    startNewBuyerOrder: function () {
      _state.buyerFlow.activeOrderId = null;
      _state.buyerFlow.stage = 'INTAKE_DRAFT';
      _state.buyerFlow.lastGuardrailError = null;
      _state.ui.selectedOrderProviderIdForCheckout = null;
      notify('buyer_new_order');
    },

    // ------------------ 營運人工兜底中控台 Actions ------------------
    interveneAssignBackup: function (orderId, note) {
      var ord = getOrderById(orderId);
      if (!ord || ord.status !== 'OPS_MANUAL_INTERVENTION') return;
      var reg = REGION_CONFIGS[ord.regionId] || REGION_CONFIGS.taichung_beitun;
      var isElder = ord.serviceDomain === 'ELDERCARE';
      var backup = isElder ? reg.backupElderCaregiver : reg.backupNanny;
      var nowMs = getNowMs();

      ord.providerId = backup.id;
      ord.providerNameSnapshot = backup.name;
      ord.providerRoleSnapshot = backup.role;
      ord.hourlyRateSnapshot = backup.hourlyRateNTD;
      ord.serviceLocationType = 'BUYER_HOME';
      ord.serviceAddressSnapshot = ord.careCardSnapshot.exactAddress;
      ord.status = 'MATCHED_CONFIRMED';
      ord.matchedAt = nowMs;
      ord.opsInterventionNote = note || (isElder ? '營運緊急啟動區域特約備援照服員上線支援' : '營運緊急啟動區域特約備援保母上線支援');

      // 若該備援尚未加入 providers 池，暫時建一張實體以便右側供給機也能切換打卡結案！
      var existingBackup = getProviderById(backup.id);
      if (!existingBackup) {
        existingBackup = {
          id: backup.id,
          serviceDomain: isElder ? 'ELDERCARE' : 'CHILDCARE',
          regionId: ord.regionId,
          name: backup.name,
          role: backup.role,
          avatarTag: backup.avatarTag,
          ratingBadge: '官方認證緊急備援 · 隨時待命',
          repurchaseCount: 32,
          voiceIntroDurationSec: 15,
          voiceTranscript: isElder
            ? '「您好！我是平台緊急備援調度照服員，已收到營運中心指派，立即前往協助！」'
            : '「您好！我是平台緊急備援調度保母，已收到營運中心指派，立即前往支援！」',
          hourlyRateNTD: backup.hourlyRateNTD,
          surgeBonusPercent: 0,
          surgeEnabled: false,
          nannyRegistryNo: backup.nannyRegistryNo || null,
          caregiverCertNo: backup.caregiverCertNo || null,
          approvedServiceType: 'AT_BUYER_HOME',
          approvedAddress: null,
          certExpiresAt: nowMs + 365 * TWENTY_FOUR_HOURS_MS,
          policeClearanceExpiresAt: nowMs + 365 * TWENTY_FOUR_HOURS_MS,
          studentOrDegreeVerified: true,
          currentTotalChildren: 0,
          currentUnder2Children: 0,
          currentHasFullDayOrNight: false,
          status: 'MATCHED_ACTIVE',
          morningCoffeeStreak: 5,
          morningShiftAwardedToday: true,
          activeLightingAccumulatedSec: 0,
          distanceKm: backup.distanceKm,
          coords: { x: 50, y: 50 },
          selectedSlots: ['09-12'],
          radiusKm: 5,
          ttlRemainingSec: 0,
          acceptRemainingSec: 0,
          activeLockOrderId: ord.id,
          lastBlockedReason: null,
          lastSleepReason: null
        };
        _state.providers.push(existingBackup);
      } else {
        existingBackup.status = 'MATCHED_ACTIVE';
        existingBackup.activeLockOrderId = ord.id;
      }

      _state.opsInterventionCount = Number(_state.opsInterventionCount || 0) + 1;
      _state.ui.selectedProviderId = existingBackup.id;
      if (_state.buyerFlow.activeOrderId === ord.id) {
        _state.buyerFlow.stage = 'MATCHED_CONFIRMED';
      }

      appendAuditLog(
        'OPS',
        'PASSED',
        'OPS_DISPATCH',
        ord.id,
        backup.id,
        '營運人工兜底派單成功：指派「' + backup.name + '」救援接單（買家端已同步進入鎖單成功）。',
        '營運安全兜底機制'
      );
      setToast('success', '🚨 人工兜底救援成功！已指派 ' + backup.name + '，雙機已同步鎖單');
      notify('ops_intervened');
    },

    // ------------------ 單機訪談助理快捷鍵 ------------------
    interviewSimulateIncomingOrderOnSupplier: function () {
      var p = getProviderById(_state.ui.selectedProviderId);
      if (!p) return;
      if (p.status !== 'ONLINE_LIGHTING' && p.status !== 'TTL_WARNING') {
        setToast('warning', '請先讓目前供給人員點擊「確認亮燈」，才能模擬買家發送急單！');
        notify('toast');
        return;
      }
      var nowMs = getNowMs();
      var reg = REGION_CONFIGS[_state.regionId] || REGION_CONFIGS.taichung_beitun;
      var isElder = p.serviceDomain === 'ELDERCARE';
      var orderId = uid('ord_sim');
      var locType = (!isElder && p.approvedServiceType === 'IN_HOME') ? 'PROVIDER_HOME' : 'BUYER_HOME';
      var order = {
        id: orderId,
        serviceDomain: isElder ? 'ELDERCARE' : 'CHILDCARE',
        regionId: _state.regionId,
        buyerId: 'buyer_sim_interview',
        buyerName: '王先生（訪談模擬急單）',
        providerId: p.id,
        providerNameSnapshot: p.name,
        providerRoleSnapshot: p.role,
        status: 'WAIT_PROVIDER_ACCEPT',
        childAgeMonths: p.role === 'PLAYMATE' ? 40 : 15,
        requestChildCount: 1,
        requestUnder2Count: p.role === 'PLAYMATE' ? 0 : 1,
        isFullDayOrNight: false,
        elderMobilityLevel: p.role === 'ELDER_CAREGIVER' ? 'PHYSICAL_CARE' : 'INDEPENDENT',
        hasMildDementia: false,
        preferredLocationMode: isElder ? 'BUYER_HOME' : 'ANY',
        serviceLocationType: locType,
        serviceAddressSnapshot: locType === 'PROVIDER_HOME' ? p.approvedAddress : reg.buyerDefaultLocation.label,
        regionDistrictLabel: reg.buyerDefaultLocation.district,
        distanceKm: p.distanceKm,
        emergencyReason: isElder ? '外籍看護臨時休假請假 3 小時' : '突發會議撞期需要緊急後援 3 小時',
        industryCategory: 'TECH_SEMI',
        careCardSnapshot: isElder
          ? {
              elderNickname: '王爺爺（81 歲）',
              allergies: '輕度高血壓、對海鮮過敏',
              medicalNotes: '需協助上下輪椅移位（已勾 119 緊急送醫授權）',
              exactAddress: reg.buyerDefaultLocation.label,
              emergencyContactName: '王先生',
              emergencyContactPhone: '0922-888-777',
              preferredHospital: _state.regionId === 'kaohsiung_zuoying' ? '高雄榮民總醫院' : '中國醫藥大學附設醫院',
              art6ConsentChecked: true
            }
          : {
              childNickname: '小星',
              allergies: '輕微乳糖不耐（請避開鮮奶）',
              medicalNotes: '午睡習慣抱安撫巾',
              exactAddress: reg.buyerDefaultLocation.label,
              art6ConsentChecked: true
            },
        playmateParentPresentConfirmed: p.role === 'PLAYMATE',
        playmateNoMedicalBathConfirmed: p.role === 'PLAYMATE',
        elderNonInstitutionalConfirmed: isElder,
        elderNoMedicalConfirmed: isElder,
        reassignCount: 0,
        attemptedProviderIds: [p.id],
        billingMode: _state.featureFlags.billingMode,
        platformLockFeeNTD: 0,
        platformCommissionRate: 0,
        hourlyRateSnapshot: computeEffectiveHourlyRate(p),
        directPaymentNotice: DIRECT_PAY_NOTICE,
        matchedAt: null,
        arrivedAt: null,
        completedAt: null,
        isSensitiveMasked: false,
        maskedAt: null,
        acceptRemainingSec: ACCEPT_TIMEOUT_SEC
      };
      p.activeLockOrderId = orderId;
      p.status = 'PENDING_ACCEPT';
      p.acceptRemainingSec = ACCEPT_TIMEOUT_SEC;
      _state.orders.unshift(order);
      setToast('info', '⚡ 訪談助理已模擬買家發送 5:00 新急單給 ' + p.name);
      notify('interview_sim_order');
    },

    setAuditFilter: function (filter) {
      _state.ui.auditFilter = filter || 'ALL';
      notify('audit_filter');
    },

    clearToast: function () {
      _state.ui.lastToast = null;
      notify('clear_toast');
    },

    reloadFromStorage: function () {
      _state = loadOrInitState();
      for (var i = 0; i < _listeners.length; i++) {
        try {
          _listeners[i](_state, 'external_storage_sync');
        } catch (e) {}
      }
    }
  };

  function getState() {
    return _state;
  }

  function subscribe(listener) {
    if (typeof listener === 'function') {
      _listeners.push(listener);
    }
    return function unsubscribe() {
      var idx = _listeners.indexOf(listener);
      if (idx >= 0) _listeners.splice(idx, 1);
    };
  }

  // 初始化狀態
  _state = loadOrInitState();

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    TTL_DURATION_SEC: TTL_DURATION_SEC,
    TTL_WARNING_THRESHOLD_SEC: TTL_WARNING_THRESHOLD_SEC,
    ACCEPT_TIMEOUT_SEC: ACCEPT_TIMEOUT_SEC,
    TWENTY_FOUR_HOURS_MS: TWENTY_FOUR_HOURS_MS,
    MASKED_TEXT: MASKED_TEXT,
    DIRECT_PAY_NOTICE: DIRECT_PAY_NOTICE,
    ELDER_MOBILITY_LABELS: ELDER_MOBILITY_LABELS,
    BILLING_STRATEGIES: BILLING_STRATEGIES,
    REGION_CONFIGS: REGION_CONFIGS,
    LegalGuardrails: LegalGuardrails,
    evaluateCheckoutBilling: evaluateCheckoutBilling,
    calculateFakeDoorMetrics: calculateFakeDoorMetrics,
    calculateHrReport: calculateHrReport,
    computeAgeMonths: computeAgeMonths,
    formatAgeLabel: formatAgeLabel,
    computeEffectiveHourlyRate: computeEffectiveHourlyRate,
    getState: getState,
    getNowMs: getNowMs,
    subscribe: subscribe,
    actions: actions
  };

  root.LBDState = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
