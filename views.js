/**
 * 人生後援系統 Phase 1 MVP — 純離線 HTML/SVG 視圖渲染引擎
 * Zero-Build / No external CDN / Inline SVG icons & charts
 */
(function (root) {
  'use strict';

  var RING_RADIUS = 46;
  var RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~289.03

  function esc(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMMSS(totalSec) {
    var s = Math.max(0, Math.floor(Number(totalSec || 0)));
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function formatHHMMSS(totalMs) {
    var s = Math.max(0, Math.floor(Number(totalMs || 0) / 1000));
    var hh = Math.floor(s / 3600);
    var mm = Math.floor((s % 3600) / 60);
    var ss = s % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function formatClockTime(ms) {
    var d = new Date(ms);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    return y + '-' + m + '-' + day + ' ' + hh + ':' + mm + ':' + ss;
  }

  var SVG = {
    pin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    shield: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    speaker: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    check: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    building: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/></svg>',
    lock: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    zap: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    heart: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    baby: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12h6"/><path d="M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5"/><path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1"/></svg>',
    send: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>'
  };

  // =========================================================================
  // 1. 頂部 Demo 模擬控制列 (Top Utility Control Bar)
  // =========================================================================

  function renderTopBar(state, LBD) {
    var nowMs = LBD.getNowMs();
    var regKeys = Object.keys(LBD.REGION_CONFIGS);
    var billingKeys = Object.keys(LBD.BILLING_STRATEGIES);
    var viewModes = [
      { id: 'split', label: '📱 雙機連動並排' },
      { id: 'focus_buyer', label: '🔍 買家單機訪談' },
      { id: 'focus_supplier', label: '🔍 供給單機訪談' },
      { id: 'cockpit', label: '🎛️ 營運兜底＆法務＆50單HR戰報' }
    ];
    var scenarios = [
      { id: 'fresh', label: '乾淨開局' },
      { id: 'zero_supply', label: '空窗0人兜底' },
      { id: 'pre_50th_order', label: '第49單衝刺' },
      { id: 'matched_23h', label: '23h遮罩臨界' }
    ];

    var regOptions = regKeys.map(function (rk) {
      var r = LBD.REGION_CONFIGS[rk];
      return '<option value="' + esc(rk) + '"' + (state.regionId === rk ? ' selected' : '') + '>' + esc(r.name) + '</option>';
    }).join('');

    var billingBtns = billingKeys.map(function (bk) {
      var b = LBD.BILLING_STRATEGIES[bk];
      var active = state.featureFlags.billingMode === bk;
      return '<button type="button" class="ctrl-btn ' + (active ? 'active-coral' : '') + '" data-action="setBillingMode" data-value="' + esc(bk) + '">' + esc(b.shortLabel) + '</button>';
    }).join('');

    var serviceModeBtns =
      '<button type="button" class="ctrl-btn ' + (state.serviceMode === 'ELDERCARE' ? 'active-coral' : '') + '" data-action="setServiceMode" data-value="ELDERCARE">🧓 銀髮急援</button>' +
      '<button type="button" class="ctrl-btn ' + (state.serviceMode === 'CHILDCARE' ? 'active' : '') + '" data-action="setServiceMode" data-value="CHILDCARE">👶 親子急援</button>';

    var passToggle = state.featureFlags.billingMode === 'SAFETY_MONTHLY_PASS'
      ? '<label class="pass-check-mini"><input type="checkbox" data-input="toggleBuyerSafetyPass"' + (state.buyerProfile.hasActiveSafetyPass ? ' checked' : '') + '>已持月票($0)</label>'
      : '';

    var viewBtns = viewModes.map(function (vm) {
      var active = state.ui.viewMode === vm.id;
      return '<button type="button" class="ctrl-btn ' + (active ? 'active' : '') + '" data-action="setViewMode" data-value="' + esc(vm.id) + '">' + esc(vm.label) + '</button>';
    }).join('');

    var scenarioBtns = scenarios.map(function (sc) {
      var active = state.scenario === sc.id;
      return '<button type="button" class="ctrl-btn ' + (active ? 'active-amber' : '') + '" data-action="resetDemo" data-value="' + esc(sc.id) + '">' + esc(sc.label) + '</button>';
    }).join('');

    return (
      '<div class="utility-row">' +
        '<div class="brand-pill"><span class="brand-dot"></span>人生後援 MVP 模擬器</div>' +
        '<div class="ctrl-group">' +
          '<span class="ctrl-label">服務場景</span>' +
          serviceModeBtns +
        '</div>' +
        '<div class="ctrl-group">' +
          '<span class="ctrl-label">城市圈</span>' +
          '<select class="ctrl-select" data-input="setRegion" aria-label="切換城市生活圈">' + regOptions + '</select>' +
        '</div>' +
        '<div class="ctrl-group">' +
          '<span class="ctrl-label">Q5 Billing</span>' +
          billingBtns + passToggle +
        '</div>' +
        '<div class="ctrl-group ml-auto">' +
          viewBtns +
          '<button type="button" class="ctrl-btn" data-action="toggleUtilityCollapsed" title="隱藏控制列以專注訪談">▲ 收合</button>' +
        '</div>' +
      '</div>' +
      '<div class="utility-row">' +
        '<div class="ctrl-group">' +
          '<span class="ctrl-label">⏱️ 虛擬時鐘</span>' +
          '<span class="clock-readout" data-timer="virtual-clock">' + esc(formatClockTime(nowMs)) + '</span>' +
          '<button type="button" class="ctrl-btn ' + (state.clockSpeed === 1 ? 'active' : '') + '" data-action="setClockSpeed" data-value="1">1x</button>' +
          '<button type="button" class="ctrl-btn ' + (state.clockSpeed === 60 ? 'active-amber' : '') + '" data-action="setClockSpeed" data-value="60">60x</button>' +
          '<button type="button" class="ctrl-btn warp-btn" data-action="advanceTime" data-value="600">+10m</button>' +
          '<button type="button" class="ctrl-btn warp-btn" data-action="jumpTo35mWarning">跳至第35m續燈提醒</button>' +
          '<button type="button" class="ctrl-btn warp-btn" data-action="jumpTo45mAutoSleep">跳至第45m自動休眠</button>' +
          '<button type="button" class="ctrl-btn warp-btn" data-action="advanceAccept5m">接單+5m超時轉推</button>' +
          '<button type="button" class="ctrl-btn warp-btn" data-action="advanceOrder24hMask">結案+24h個資遮罩</button>' +
        '</div>' +
        '<div class="ctrl-group ml-auto">' +
          '<span class="ctrl-label">開局腳本</span>' +
          scenarioBtns +
          '<button type="button" class="ctrl-btn danger-btn" data-action="resetDemo" data-value="fresh">↺ 一鍵重置</button>' +
        '</div>' +
      '</div>'
    );
  }

  // =========================================================================
  // 2. 買家端 iPhone 視圖 (Buyer LIFF 10-State Machine)
  // =========================================================================

  function renderNeighborhoodMapSvg(region, availableEntries) {
    var pins = availableEntries.map(function (entry) {
      var p = entry.provider;
      var cls = (p.role === 'NANNY' || p.role === 'ELDER_CAREGIVER') ? 'nanny' : 'playmate';
      var shortName = p.name.split(' ')[0];
      return (
        '<button type="button" class="map-pin" style="left:' + p.coords.x + '%;top:' + p.coords.y + '%;border:none;background:none;padding:0;" ' +
        'data-action="selectProviderForCheckout" data-value="' + esc(p.id) + '" title="點選查看 ' + esc(p.name) + ' 信任護照">' +
          '<span class="map-pin-bubble ' + cls + '">' + esc(shortName) + ' · ' + p.distanceKm + 'km</span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="radar-map-box">' +
        '<svg class="radar-map-svg" viewBox="0 0 360 146" preserveAspectRatio="none">' +
          '<rect width="360" height="146" fill="#E6F4F1"/>' +
          '<path d="M0 35 L360 52 M0 96 L360 80 M90 0 L120 146 M245 0 L225 146" stroke="#FFFFFF" stroke-width="6"/>' +
          '<path d="M165 0 C175 55, 195 95, 175 146" stroke="#BAE6FD" stroke-width="10" fill="none"/>' +
          '<rect x="28" y="50" width="48" height="28" rx="6" fill="#BBF7D0" opacity="0.7"/>' +
          '<rect x="262" y="18" width="66" height="32" rx="6" fill="#FDE68A" opacity="0.55"/>' +
          '<circle cx="180" cy="76" r="56" fill="none" stroke="#10B981" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.65"/>' +
          '<text x="14" y="20" font-size="9" font-weight="700" fill="#475569">' + esc(region.landmarks[0] || '') + '</text>' +
          '<text x="265" y="136" font-size="9" font-weight="700" fill="#475569">' + esc(region.landmarks[3] || '') + '</text>' +
        '</svg>' +
        '<div class="map-pin" style="left:50%;top:56%;pointer-events:none;">' +
          '<span class="map-pin-bubble user">📍 我在這</span>' +
        '</div>' +
        pins +
      '</div>'
    );
  }

  function renderFakeDoorModal(state) {
    if (!state.ui.fakeDoorModalOpen) return '';
    if (state.ui.fakeDoorVotedInModal) {
      return (
        '<div class="phone-sheet-backdrop">' +
          '<div class="phone-sheet">' +
            '<div class="success-hero" style="padding:6px 0;">' +
              '<div class="success-check-circle" style="width:46px;height:46px;background:#F59E0B;">' + SVG.check + '</div>' +
              '<h4 style="margin:6px 0;font-size:16px;">感謝投票！已紀錄您的空間需求</h4>' +
              '<p class="tiny-muted" style="margin:0 0 14px;line-height:1.5;">此為 Phase 2「鄰近商旅/親子離峰安全包廂」試點調查，未來開放 4 折加購將第一時間通知您。您的原本預約完全不受影響！</p>' +
              '<button type="button" class="btn-primary-coral" data-action="closeFakeDoorModal">無縫回到本單結帳</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="phone-sheet-backdrop">' +
        '<div class="phone-sheet">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
            '<span class="badge-pill amber">🏠 Q6 鄰近 4 折離峰安全包廂調查</span>' +
            '<button type="button" style="border:none;background:none;font-size:18px;color:#64748B;" data-action="closeFakeDoorModal">✕</button>' +
          '</div>' +
          '<h4 style="margin:0 0 6px;font-size:15px;line-height:1.4;">不想在家被打擾遠距會議？若合作飯店/親子空間提供 4 折離峰安全包廂，您期望每小時加價區間？</h4>' +
          '<p class="tiny-muted" style="margin:0 0 12px;">僅需 1 秒點擊（不產生費用、不阻斷目前搶救鎖單）</p>' +
          '<button type="button" class="poll-option-btn" data-action="submitFakeDoorPoll" data-value="200_300"><span>$200 – $300 / 小時</span><span>選擇 →</span></button>' +
          '<button type="button" class="poll-option-btn" data-action="submitFakeDoorPoll" data-value="300_450"><span>$300 – $450 / 小時</span><span>選擇 →</span></button>' +
          '<button type="button" class="poll-option-btn" data-action="submitFakeDoorPoll" data-value="450_PLUS"><span>$450+ / 小時（含獨立哺乳與會議桌）</span><span>選擇 →</span></button>' +
          '<button type="button" class="btn-secondary" style="margin-top:4px;" data-action="closeFakeDoorModal">先不用，回到預約</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderBuyerPhone(state, LBD) {
    var nowMs = LBD.getNowMs();
    var reg = LBD.REGION_CONFIGS[state.regionId] || LBD.REGION_CONFIGS.taichung_beitun;
    var stage = state.buyerFlow.stage;
    var d = state.buyerDraft;
    var ageMonths = LBD.computeAgeMonths(d.birthYearMonth, nowMs);
    var ageLabel = LBD.formatAgeLabel(ageMonths);
    var billingEval = LBD.evaluateCheckoutBilling(state.featureFlags.billingMode, state.buyerProfile);
    var activeOrder = state.buyerFlow.activeOrderId
      ? state.orders.find(function (o) { return o.id === state.buyerFlow.activeOrderId; })
      : null;

    var step1Cls = stage === 'INTAKE_DRAFT' ? 'active' : 'done';
    var step2Cls = stage === 'RADAR_BROWSING' ? 'active' : (['CHECKOUT_FLAG_GATE', 'WAIT_PROVIDER_ACCEPT', 'AUTO_REASSIGNING', 'OPS_MANUAL_INTERVENTION', 'MATCHED_CONFIRMED', 'IN_SERVICE', 'COMPLETED_AWAIT_SURVEY', 'CLOSED_ARCHIVED'].indexOf(stage) >= 0 ? 'done' : '');
    var step3Cls = (step1Cls === 'done' && step2Cls === 'done') ? 'active' : '';
    var stepperHtml =
      '<div class="stepper-bar">' +
        '<div class="step-chip ' + step1Cls + '">1. 防災卡</div>' +
        '<div class="step-chip ' + step2Cls + '">2. 即時雷達</div>' +
        '<div class="step-chip ' + step3Cls + '">3. 鎖單交接</div>' +
      '</div>';

    var errorHtml = state.buyerFlow.lastGuardrailError
      ? '<div class="app-card danger-card" style="padding:10px;font-size:12px;color:#991B1B;font-weight:700;">' +
          '<div>🚨 ' + esc(state.buyerFlow.lastGuardrailError.code) + '：' + esc(state.buyerFlow.lastGuardrailError.message) + '</div>' +
          '<div style="font-size:10px;margin-top:4px;color:#B91C1C;">法源：' + esc(state.buyerFlow.lastGuardrailError.legalBasis) + '</div>' +
        '</div>'
      : '';

    var bodyHtml = '';

    var isElderMode = state.serviceMode === 'ELDERCARE';
    var modeSwitcherBar =
      '<div class="chip-grid" style="margin-bottom:8px;">' +
        '<button type="button" class="choice-pill ' + (isElderMode ? 'active-coral' : '') + '" style="flex:1;" data-action="setServiceMode" data-value="ELDERCARE">🧓 銀髮急援 (陪伴/照服)</button>' +
        '<button type="button" class="choice-pill ' + (!isElderMode ? 'active-mint' : '') + '" style="flex:1;" data-action="setServiceMode" data-value="CHILDCARE">👶 親子急援 (保母/陪玩)</button>' +
      '</div>';

    // -----------------------------------------------------------------------
    // Buyer Stage 1: INTAKE_DRAFT (防災交接卡 + C4/C8 第6條強制鎖 + C6/C9 銀髮檢查)
    // -----------------------------------------------------------------------
    if (stage === 'INTAKE_DRAFT' && isElderMode) {
      var elderReasons = ['外籍看護臨時休假請假', '門診回診突發陪診缺口', '家屬臨時加班出差喘息', '出院返家短時生活照應'];
      var elderReasonChips = elderReasons.map(function (r) {
        return '<button type="button" class="choice-pill ' + (d.elderEmergencyReason === r ? 'active-coral' : '') + '" data-action="setElderReason" data-value="' + esc(r) + '">' + esc(r.slice(0, 9)) + '</button>';
      }).join('');
      var lockDisabledAttrE = d.medicalConsentChecked ? '' : ' disabled';
      var needCaregiverOnly = d.elderMobilityLevel === 'PHYSICAL_CARE' || !!d.hasMildDementia;

      bodyHtml =
        modeSwitcherBar +
        stepperHtml +
        errorHtml +
        '<div class="app-card">' +
          '<div class="card-heading"><span>🧓 長輩行動能力與 C6 雙軌隔離</span><span class="badge-pill ' + (needCaregiverOnly ? 'amber' : 'green') + '">' + (needCaregiverOnly ? '限照服員資格' : '陪伴+照服皆可') + '</span></div>' +
          '<div class="chip-grid" style="margin-bottom:8px;">' +
            '<button type="button" class="choice-pill ' + (d.elderMobilityLevel === 'INDEPENDENT' ? 'active-coral' : '') + '" data-action="setElderMobility" data-value="INDEPENDENT">可自行走動（陪聊/散步）</button>' +
            '<button type="button" class="choice-pill ' + (d.elderMobilityLevel === 'ASSISTED_WALK' ? 'active-coral' : '') + '" data-action="setElderMobility" data-value="ASSISTED_WALK">需輔具/輪椅外出陪診</button>' +
            '<button type="button" class="choice-pill ' + (d.elderMobilityLevel === 'PHYSICAL_CARE' ? 'active-coral' : '') + '" data-action="setElderMobility" data-value="PHYSICAL_CARE">需移位/進食/擦澡（限照服）</button>' +
          '</div>' +
          '<div class="field-row" style="margin-bottom:8px;"><label>長輩稱呼</label><input class="field-input" type="text" data-input="elderNickname" value="' + esc(d.elderNickname) + '"></div>' +
          '<div class="stepper-inline">' +
            '<span>有輕度失智 / 走失留意需求 <small class="tiny-muted">(自動屏蔽無照服陪伴員)</small></span>' +
            '<button type="button" class="toggle-switch ' + (d.hasMildDementia ? 'on' : '') + '" data-action="toggleElderMildDementia" aria-label="輕度失智開關"></button>' +
          '</div>' +
          '<div class="stepper-inline">' +
            '<span>含抽痰／打針／鼻胃管／導尿管 <small class="tiny-muted" style="color:#DC2626;">(C6 刑事紅線)</small></span>' +
            '<button type="button" class="toggle-switch ' + (d.hasInvasiveMedicalNeed ? 'on' : '') + '" data-action="toggleElderInvasiveMedical" aria-label="侵入性醫療紅線開關"></button>' +
          '</div>' +
          (d.hasInvasiveMedicalNeed
            ? '<div style="margin-top:6px;padding:8px;border-radius:8px;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;font-size:11px;font-weight:700;">🚨 依《醫師法》§28 及《護理人員法》§37，侵入性醫療／管路處置屬刑事紅線，系統將直接阻斷發單，請聯繫合法長照機構或居家護理所。</div>'
            : '<div class="age-status-badge ' + (needCaregiverOnly ? 'under2' : 'over2') + '">' +
                SVG.shield + ' <span>' + (needCaregiverOnly ? 'C6 已啟動：系統將自動隱藏無身體照護資格之陪診員，僅匹配具「照服員結業/技術士證」人員。' : 'C6 合規：非身體侵入性陪伴，可同時媒合良民證陪伴員與具照服資格人員。') + '</span>' +
              '</div>') +
        '</div>' +

        '<div class="app-card">' +
          '<div class="card-heading"><span>📍 急難事由・C9 119 緊急送醫授權</span><span class="badge-pill ' + (d.elderEmergency119Consent ? 'green' : 'red') + '">' + (d.elderEmergency119Consent ? '119 已授權' : '未授權') + '</span></div>' +
          '<div class="chip-grid" style="margin-bottom:8px;">' + elderReasonChips + '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;">' +
            '<div class="field-row" style="margin:0;"><label>緊急聯絡人 (C9必填)</label><input class="field-input" type="text" data-input="emergencyContactName" value="' + esc(d.emergencyContactName) + '"></div>' +
            '<div class="field-row" style="margin:0;"><label>緊急聯絡電話 (C9必填)</label><input class="field-input" type="text" data-input="emergencyContactPhone" value="' + esc(d.emergencyContactPhone) + '"></div>' +
          '</div>' +
          '<div class="field-row" style="margin-bottom:8px;"><label>緊急優先送醫指定醫院</label><input class="field-input" type="text" data-input="preferredHospital" value="' + esc(d.preferredHospital) + '"></div>' +
          '<div class="field-row" style="margin-bottom:8px;"><label>長輩住所 / 陪診會合地址（接單後解鎖）</label><input class="field-input" type="text" data-input="buyerAddress" value="' + esc(d.exactAddress) + '"></div>' +
          '<div class="art6-consent-box" style="margin-bottom:0;background:#FFF7ED;border-color:#FDBA74;">' +
            '<label class="consent-label">' +
              '<input type="checkbox" data-input="elderEmergency119Consent"' + (d.elderEmergency119Consent ? ' checked' : '') + '>' +
              '<span><b>C9 119 緊急送醫授權</b>：服務期間若長輩突發跌倒、意識不清或急症，授權人員第一時間直接撥打 119 送醫，不因聯絡未果延誤救護。</span>' +
            '</label>' +
          '</div>' +
        '</div>' +

        '<div class="app-card">' +
          '<div class="card-heading"><span>🩺 C8 特種健康與用藥交接卡</span><span class="badge-pill ' + (d.medicalConsentChecked ? 'green' : 'amber') + '">' + (d.medicalConsentChecked ? '已同意解鎖' : '🔒 未勾鎖死') + '</span></div>' +
          '<div class="art6-consent-box ' + (d.medicalConsentChecked ? '' : 'locked') + '">' +
            '<label class="consent-label">' +
              '<input type="checkbox" id="buyer-art6-consent" data-input="medicalConsentChecked"' + (d.medicalConsentChecked ? ' checked' : '') + '>' +
              '<span>我依<b>《個資法》第 6 條</b>單獨明確同意提供長輩慢性病史、過敏與用藥提醒給接單人員（結案滿 24 小時不可逆永久遮罩）。</span>' +
            '</label>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '<span class="tiny-muted">' + (d.medicalConsentChecked ? '✅ 特種欄位已解鎖' : '🔒 未勾選第 6 條同意框前，下方欄位強制鎖死') + '</span>' +
            '<button type="button" class="choice-pill" data-action="fillSampleAllergy"' + lockDisabledAttrE + '>+ 填入銀髮範例</button>' +
          '</div>' +
          '<div class="field-row">' +
            '<label>慢性病史 / 藥物過敏</label>' +
            '<input class="field-input" type="text" data-input="buyerAllergies" value="' + esc(d.allergies) + '" placeholder="' + (d.medicalConsentChecked ? '例如：高血壓、第二型糖尿病、青黴素過敏' : '🔒 請先勾選上方《個資法》第 6 條同意書') + '"' + lockDisabledAttrE + '>' +
          '</div>' +
          '<div class="field-row" style="margin-bottom:0;">' +
            '<label>用藥提醒與生活照護備註（禁自行配藥）</label>' +
            '<textarea class="field-textarea" rows="2" data-input="buyerMedicalNotes" placeholder="' + (d.medicalConsentChecked ? '例如：飯後半小時口頭提醒服藥' : '🔒 請先勾選上方《個資法》第 6 條同意書') + '"' + lockDisabledAttrE + '>' + esc(d.medicalNotes) + '</textarea>' +
          '</div>' +
        '</div>' +

        '<button type="button" class="btn-primary-coral" data-action="submitIntakeToRadar">🚀 30 秒搜尋合規銀髮空檔人員</button>';
    }
    else if (stage === 'INTAKE_DRAFT') {
      var reasons = ['幼兒園突發微燒通知接回', '原保母臨時家庭急事請假', '緊急會議撞期需要後援', '長輩就醫突發陪診缺口'];
      var reasonChips = reasons.map(function (r) {
        return '<button type="button" class="choice-pill ' + (d.emergencyReason === r ? 'active-coral' : '') + '" data-action="setBuyerReason" data-value="' + esc(r) + '">' + esc(r.slice(0, 8)) + '</button>';
      }).join('');

      var lockDisabledAttr = d.medicalConsentChecked ? '' : ' disabled';
      var minUnder2 = ageMonths < 24 ? 1 : 0;
      var curUnder2 = Math.min(d.requestChildCount, Math.max(minUnder2, Number(d.requestUnder2Count || 0)));

      bodyHtml =
        modeSwitcherBar +
        stepperHtml +
        errorHtml +
        '<div class="app-card">' +
          '<div class="card-heading"><span>👶 寶寶月齡與 C2 適齡檢查</span><span class="badge-pill ' + (ageMonths < 24 ? 'amber' : 'green') + '">' + (ageMonths < 24 ? '<2歲 僅顯示保母' : '≥2歲 保母+陪玩') + '</span></div>' +
          '<div class="chip-grid" style="margin-bottom:8px;">' +
            '<button type="button" class="choice-pill ' + (ageMonths === 14 ? 'active-coral' : '') + '" data-action="setBuyerPresetChild" data-value="14">1歲2個月 (14m)</button>' +
            '<button type="button" class="choice-pill ' + (ageMonths === 15 ? 'active-coral' : '') + '" data-action="setBuyerPresetChild" data-value="15">1歲3個月 (15m)</button>' +
            '<button type="button" class="choice-pill ' + (ageMonths === 42 ? 'active-coral' : '') + '" data-action="setBuyerPresetChild" data-value="42">3歲6個月 (42m)</button>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            '<div class="field-row" style="margin:0;"><label>寶寶暱稱</label><input class="field-input" type="text" data-input="buyerNickname" value="' + esc(d.childNickname) + '"></div>' +
            '<div class="field-row" style="margin:0;"><label>出生年月 (YYYY-MM)</label><input class="field-input" type="month" data-input="buyerBirthYM" value="' + esc(d.birthYearMonth) + '"></div>' +
          '</div>' +
          '<div class="age-status-badge ' + (ageMonths < 24 ? 'under2' : 'over2') + '">' +
            SVG.shield + ' <span>目前計算：<b>' + esc(ageLabel) + '</b> — ' +
            (ageMonths < 24 ? '未滿 2 歲，C2 將自動屏蔽所有陪玩師，只匹配合法登記保母' : '滿 2 歲，可選登記保母或幼保陪玩（陪玩須家長同在場）') +
            '</span>' +
          '</div>' +
        '</div>' +

        '<div class="app-card">' +
          '<div class="card-heading"><span>📍 急難事由・人數・托育型態 (C3 檢核)</span></div>' +
          '<div class="chip-grid" style="margin-bottom:8px;">' + reasonChips + '</div>' +
          '<div class="stepper-inline">' +
            '<span>本次預約孩子總數</span>' +
            '<div class="stepper-ctrl">' +
              '<button type="button" class="stepper-btn" data-action="buyerStepChildCount" data-value="-1"' + (d.requestChildCount <= 1 ? ' disabled' : '') + '>-</button>' +
              '<b>' + d.requestChildCount + ' 位</b>' +
              '<button type="button" class="stepper-btn" data-action="buyerStepChildCount" data-value="1"' + (d.requestChildCount >= 4 ? ' disabled' : '') + '>+</button>' +
            '</div>' +
          '</div>' +
          '<div class="stepper-inline">' +
            '<span>其中未滿 2 歲人數 <small class="tiny-muted">' + (ageMonths < 24 ? '(主寶寶<2歲，至少 1 位)' : '(含同行<2歲幼童)') + '</small></span>' +
            '<div class="stepper-ctrl">' +
              '<button type="button" class="stepper-btn" data-action="buyerStepUnder2Count" data-value="-1"' + (curUnder2 <= minUnder2 ? ' disabled' : '') + '>-</button>' +
              '<b>' + curUnder2 + ' 位</b>' +
              '<button type="button" class="stepper-btn" data-action="buyerStepUnder2Count" data-value="1"' + (curUnder2 >= d.requestChildCount ? ' disabled' : '') + '>+</button>' +
            '</div>' +
          '</div>' +
          '<div class="stepper-inline">' +
            '<span>含全日托 / 夜托 <small class="tiny-muted">(上限緊縮為2人)</small></span>' +
            '<button type="button" class="toggle-switch ' + (d.isFullDayOrNight ? 'on' : '') + '" data-action="toggleBuyerFullDay" aria-label="全日托開關"></button>' +
          '</div>' +
          '<div class="field-row" style="margin-top:6px;">' +
            '<label>買家所屬產業別 <small class="tiny-muted">(用於去識別化 HR 戰報統計)</small></label>' +
            '<select class="field-select" data-input="buyerIndustry">' +
              '<option value="TECH_SEMI"' + (d.industryCategory === 'TECH_SEMI' ? ' selected' : '') + '>科技 / 半導體園區 (中科/楠梓)</option>' +
              '<option value="FINANCE"' + (d.industryCategory === 'FINANCE' ? ' selected' : '') + '>金融保險業</option>' +
              '<option value="HEALTHCARE"' + (d.industryCategory === 'HEALTHCARE' ? ' selected' : '') + '>醫療照護體系</option>' +
              '<option value="MANUFACTURING"' + (d.industryCategory === 'MANUFACTURING' ? ' selected' : '') + '>精密製造業</option>' +
              '<option value="SERVICE_OTHER"' + (d.industryCategory === 'SERVICE_OTHER' ? ' selected' : '') + '>其他雙薪服務業</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-row" style="margin-top:6px;">' +
            '<label>地點型態偏好</label>' +
            '<div class="chip-grid">' +
              '<button type="button" class="choice-pill ' + (d.preferredLocationMode === 'ANY' ? 'active-mint' : '') + '" data-action="setBuyerLocMode" data-value="ANY">皆可（最快配對）</button>' +
              '<button type="button" class="choice-pill ' + (d.preferredLocationMode === 'PROVIDER_HOME' ? 'active-mint' : '') + '" data-action="setBuyerLocMode" data-value="PROVIDER_HOME">去保母家</button>' +
              '<button type="button" class="choice-pill ' + (d.preferredLocationMode === 'BUYER_HOME' ? 'active-mint' : '') + '" data-action="setBuyerLocMode" data-value="BUYER_HOME">專人到府</button>' +
            '</div>' +
          '</div>' +
          '<div class="field-row" style="margin:0;"><label>買家所在地址（到府時顯示給接單人員）</label><input class="field-input" type="text" data-input="buyerAddress" value="' + esc(d.exactAddress) + '"></div>' +
        '</div>' +

        '<div class="app-card">' +
          '<div class="card-heading"><span>🩺 C4 特種醫療與過敏防災卡</span><span class="badge-pill ' + (d.medicalConsentChecked ? 'green' : 'amber') + '">' + (d.medicalConsentChecked ? '已同意解鎖' : '🔒 未勾鎖死') + '</span></div>' +
          '<div class="art6-consent-box ' + (d.medicalConsentChecked ? '' : 'locked') + '">' +
            '<label class="consent-label">' +
              '<input type="checkbox" id="buyer-art6-consent" data-input="medicalConsentChecked"' + (d.medicalConsentChecked ? ' checked' : '') + '>' +
              '<span>我依<b>《個資法》第 6 條</b>單獨明確同意提供幼兒過敏與用藥備註給接單人員（結案滿 24 小時系統將不可逆永久遮罩）。</span>' +
            '</label>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '<span class="tiny-muted">' + (d.medicalConsentChecked ? '✅ 特種欄位已解鎖，可填寫過敏與照護提醒' : '🔒 未勾選第 6 條同意框前，下方醫療欄位強制 disabled 鎖死') + '</span>' +
            '<button type="button" class="choice-pill" data-action="fillSampleAllergy"' + lockDisabledAttr + '>+ 填入範例</button>' +
          '</div>' +
          '<div class="field-row">' +
            '<label>食物 / 藥物過敏史</label>' +
            '<input class="field-input" type="text" data-input="buyerAllergies" value="' + esc(d.allergies) + '" placeholder="' + (d.medicalConsentChecked ? '例如：對花生、奇異果過敏' : '🔒 請先勾選上方《個資法》第 6 條同意書') + '"' + lockDisabledAttr + '>' +
          '</div>' +
          '<div class="field-row" style="margin-bottom:0;">' +
            '<label>特殊用藥與照護備註</label>' +
            '<textarea class="field-textarea" rows="2" data-input="buyerMedicalNotes" placeholder="' + (d.medicalConsentChecked ? '例如：隨身備有醫生處方抗組織胺藥水' : '🔒 請先勾選上方《個資法》第 6 條同意書') + '"' + lockDisabledAttr + '>' + esc(d.medicalNotes) + '</textarea>' +
          '</div>' +
        '</div>' +

        '<button type="button" class="btn-primary-coral" data-action="submitIntakeToRadar">🚀 30 秒搜尋合規空檔人員</button>';
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 2: RADAR_BROWSING (即時空檔雷達)
    // -----------------------------------------------------------------------
    else if (stage === 'RADAR_BROWSING') {
      var minU2Radar = ageMonths < 24 ? 1 : 0;
      var reqU2 = Math.min(d.requestChildCount, Math.max(minU2Radar, Number(d.requestUnder2Count != null ? d.requestUnder2Count : (ageMonths < 24 ? d.requestChildCount : 0))));
      var radarRes = LBD.LegalGuardrails.filterAvailableProviders(state.providers, {
        serviceMode: state.serviceMode || 'CHILDCARE',
        regionId: state.regionId,
        childAgeMonths: ageMonths,
        requestChildCount: d.requestChildCount,
        requestUnder2Count: reqU2,
        isFullDayOrNight: !!d.isFullDayOrNight,
        elderMobilityLevel: d.elderMobilityLevel || 'INDEPENDENT',
        hasMildDementia: !!d.hasMildDementia,
        serviceLocationType: isElderMode ? 'BUYER_HOME' : (state.ui.radarLocationFilter || 'ANY')
      }, nowMs);

      var suppressed = radarRes.suppressedStats;
      var c2ReasonText = ageMonths < 24
        ? '寶寶 <b>' + esc(ageLabel) + '（&lt;2 歲）</b>'
        : '同行幼兒含 <b>' + reqU2 + ' 位未滿 2 歲</b>';
      var c2Banner = '';
      if (isElderMode && suppressed.companionPhysicalHidden > 0) {
        c2Banner =
          '<div class="app-card warm-card" style="padding:9px 11px;font-size:11px;font-weight:700;color:#9A3412;">' +
            '🛡️ 依 C6 雙軌隔離規範，長輩需身體照顧或失智留意，已自動屏蔽 <b>' + suppressed.companionPhysicalHidden + '</b> 位無照服資格之陪伴員，僅呈現具照服員資格人員。' +
          '</div>';
      } else if (!isElderMode && suppressed.under2PlaymateHidden > 0) {
        c2Banner =
          '<div class="app-card warm-card" style="padding:9px 11px;font-size:11px;font-weight:700;color:#9A3412;">' +
            '🛡️ 依《兒少法》第 25 條，' + c2ReasonText + '，已自動屏蔽 <b>' + suppressed.under2PlaymateHidden + '</b> 位陪玩夥伴，僅呈現合法登記保母。' +
          '</div>';
      }

      var c3Banner = (!isElderMode && (suppressed.capacityFullHidden > 0 || suppressed.locationMismatchHidden > 0))
        ? '<div class="app-card" style="padding:8px 11px;font-size:11px;background:#FEF2F2;border-color:#FECACA;color:#991B1B;font-weight:700;">' +
            '⚖️ C3 法定名額/地點過濾：已排除 ' + (suppressed.capacityFullHidden + suppressed.locationMismatchHidden) + ' 位不符本次人數／全日上限或地點型態之人員。' +
          '</div>'
        : '';

      var cardsHtml = '';
      if (radarRes.available.length === 0) {
        cardsHtml =
          '<div class="app-card danger-card" style="text-align:center;padding:18px 14px;">' +
            '<div style="font-size:30px;margin-bottom:6px;">📡</div>' +
            '<h4 style="margin:0 0 6px;font-size:15px;color:#991B1B;">目前區域內無符合條件之亮燈人員 (0 人)</h4>' +
            '<p class="tiny-muted" style="margin:0 0 12px;color:#7F1D1D;">可能是區域空窗或已達法定條件限制，別擔心，我們提供官方人工兜底緊急調度！</p>' +
            '<button type="button" class="btn-primary-coral" data-action="triggerOpsFallbackFromZeroSupply">🆘 一鍵呼叫營運人工兜底救援</button>' +
          '</div>';
      } else {
        cardsHtml = radarRes.available.map(function (entry) {
          var p = entry.provider;
          var cls = (p.role === 'NANNY' || p.role === 'ELDER_CAREGIVER') ? 'nanny' : 'playmate';
          var effRate = LBD.computeEffectiveHourlyRate(p);
          var slotText = (p.selectedSlots && p.selectedSlots.length) ? p.selectedSlots[0] : '09-12';
          var displaySlot = slotText === '09-12' ? '09:00-12:00' : (slotText === '13-17' ? '13:00-17:00' : '18:00-21:00');
          var roleBadgeLabel = p.role === 'NANNY'
            ? '登記保母'
            : (p.role === 'PLAYMATE'
              ? '幼保陪玩'
              : (p.role === 'ELDER_CAREGIVER' ? '照服資格' : '銀髮陪伴'));
          var locTag = p.serviceDomain === 'ELDERCARE'
            ? '到府/陪診'
            : (entry.effectiveLocationType === 'PROVIDER_HOME' ? '核准在宅' : '專人到府');

          return (
            '<div class="provider-radar-card">' +
              '<div class="avatar-circle ' + cls + '">' + esc(p.avatarTag) + '<span class="avatar-verified-dot">✓</span></div>' +
              '<div class="provider-card-main">' +
                '<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">' +
                  '<span class="golden-pill">黃金釋出</span>' +
                  '<span class="badge-pill ' + (cls === 'nanny' ? 'green' : 'amber') + '">' + roleBadgeLabel + ' · ' + locTag + '</span>' +
                '</div>' +
                '<div class="slot-time-text">' + esc(p.name) + ' · ' + esc(displaySlot) + ' ' + SVG.speaker + '</div>' +
                '<div class="provider-meta-sub">' + esc(p.ratingBadge) + ' · <b>$' + effRate + '/hr</b>' + (p.surgeEnabled ? ' (含+' + p.surgeBonusPercent + '%)' : '') + ' · 距 ' + p.distanceKm + 'km</div>' +
              '</div>' +
              '<button type="button" class="btn-view-passport" data-action="selectProviderForCheckout" data-value="' + esc(p.id) + '">看護照</button>' +
            '</div>'
          );
        }).join('') +
        '<div style="text-align:center;margin-top:6px;">' +
          '<button type="button" class="btn-secondary" style="font-size:11px;" data-action="triggerOpsFallbackFromZeroSupply">模擬空窗 / 找不到人？一鍵呼叫營運人工兜底</button>' +
        '</div>';
      }

      var radarSummary = isElderMode
        ? esc((LBD.ELDER_MOBILITY_LABELS && LBD.ELDER_MOBILITY_LABELS[d.elderMobilityLevel]) || '銀髮陪伴') + (d.hasMildDementia ? ' · 輕度失智' : '')
        : esc(ageLabel) + ' · ' + d.requestChildCount + '位' + (reqU2 > 0 ? ' (含' + reqU2 + '位&lt;2歲)' : '') + (d.isFullDayOrNight ? '·全日托' : '');

      var radarLocBar = isElderMode
        ? '<div class="chip-grid" style="margin-bottom:9px;">' +
            '<span class="badge-pill green" style="padding:6px 10px;">📍 私人自費到府／門診陪診（合規 ' + radarRes.available.length + ' 人）</span>' +
          '</div>'
        : '<div class="chip-grid" style="margin-bottom:9px;">' +
            '<button type="button" class="choice-pill ' + (state.ui.radarLocationFilter === 'ANY' ? 'active-mint' : '') + '" data-action="setRadarLocationFilter" data-value="ANY">全部合規 (' + radarRes.available.length + ')</button>' +
            '<button type="button" class="choice-pill ' + (state.ui.radarLocationFilter === 'PROVIDER_HOME' ? 'active-mint' : '') + '" data-action="setRadarLocationFilter" data-value="PROVIDER_HOME">去保母家</button>' +
            '<button type="button" class="choice-pill ' + (state.ui.radarLocationFilter === 'BUYER_HOME' ? 'active-mint' : '') + '" data-action="setRadarLocationFilter" data-value="BUYER_HOME">專人到府</button>' +
          '</div>';

      bodyHtml =
        stepperHtml +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
          '<button type="button" class="choice-pill" data-action="backToIntake">' + (isElderMode ? '← 修改長輩資料' : '← 修改寶寶資料') + '</button>' +
          '<span class="tiny-muted">' + radarSummary + '</span>' +
        '</div>' +
        renderNeighborhoodMapSvg(reg, radarRes.available) +
        radarLocBar +
        c2Banner + c3Banner + cardsHtml;
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 3: CHECKOUT_FLAG_GATE (3秒信任護照 + Q6 空間偽門 + Q5閘門)
    // -----------------------------------------------------------------------
    else if (stage === 'CHECKOUT_FLAG_GATE') {
      var selP = state.providers.find(function (p) { return p.id === state.ui.selectedOrderProviderIdForCheckout; });
      if (!selP) {
        bodyHtml = '<div class="app-card"><button type="button" class="btn-secondary" data-action="backToRadar">返回雷達選擇人員</button></div>';
      } else {
        var isPlaying = state.ui.audioPlayingProviderId === selP.id;
        var effRate = LBD.computeEffectiveHourlyRate(selP);
        var cls = (selP.role === 'NANNY' || selP.role === 'ELDER_CAREGIVER') ? 'nanny' : 'playmate';
        var isElderProv = selP.serviceDomain === 'ELDERCARE';
        var canInHome = selP.role === 'NANNY' && (selP.approvedServiceType === 'IN_HOME' || selP.approvedServiceType === 'BOTH');
        var canAtHome = isElderProv || selP.role === 'PLAYMATE' || selP.approvedServiceType === 'AT_BUYER_HOME' || selP.approvedServiceType === 'BOTH';
        var selectedLoc = isElderProv ? 'BUYER_HOME' : state.ui.checkoutLocationType;
        var lockedAddr = selectedLoc === 'PROVIDER_HOME' ? selP.approvedAddress : d.exactAddress;

        var barsHtml = '';
        var barHeights = [30, 55, 85, 42, 95, 60, 75, 35, 88, 52, 96, 68, 40, 82, 58, 90, 44, 72, 36, 64, 48, 32];
        for (var b = 0; b < barHeights.length; b++) {
          barsHtml += '<span class="waveform-bar" style="--bar-h:' + barHeights[b] + '%;--bar-delay:' + ((b % 6) * 0.09) + 's;"></span>';
        }

        var roleSubtitle = selP.role === 'NANNY'
          ? esc(selP.nannyRegistryNo)
          : (selP.role === 'ELDER_CAREGIVER'
            ? esc(selP.caregiverCertNo) + ' · 良民證已驗證'
            : (selP.role === 'ELDER_COMPANION' ? '良民證＋台語陪診實名已驗證' : '大專幼保學歷實名＋良民證已驗證'));

        var safetyLockCard = '';
        if (isElderProv) {
          safetyLockCard =
            '<div class="app-card danger-card">' +
              '<div class="card-heading" style="color:#991B1B;"><span>🛡️ C6/C7 銀髮安全與長照隔離雙鎖（必勾）</span><span class="badge-pill red">《長照法》合規</span></div>' +
              '<div style="font-size:11px;font-weight:800;color:#991B1B;margin-bottom:8px;">⚠️ 刑事紅線：本平台嚴禁抽痰、打針／胰島素、換鼻胃管／導尿管等醫療護理行為。</div>' +
              '<label class="consent-label" style="margin-bottom:8px;">' +
                '<input type="checkbox" data-input="elderNonInstitutionalConfirmed"' + (state.ui.elderNonInstitutionalConfirmed ? ' checked' : '') + '>' +
                '<span>我確認本次為家屬與個人間之<b>私人自費臨時陪伴／生活協助</b>，非長照機構派案，亦不申請政府長照 2.0 補助核銷（C7）。</span>' +
              '</label>' +
              '<label class="consent-label">' +
                '<input type="checkbox" data-input="elderNoMedicalConfirmed"' + (state.ui.elderNoMedicalConfirmed ? ' checked' : '') + '>' +
                '<span>我明確同意服務期間<b>嚴禁抽痰、打針、換管路或醫療行為</b>（C6 刑事紅線）。</span>' +
              '</label>' +
            '</div>';
        } else if (selP.role === 'PLAYMATE') {
          safetyLockCard =
            '<div class="app-card warm-card">' +
              '<div class="card-heading"><span>🛡️ C2 陪玩安全硬鎖（兩項必勾）</span><span class="badge-pill amber">《兒少法》合規</span></div>' +
              '<label class="consent-label" style="margin-bottom:8px;">' +
                '<input type="checkbox" data-input="playmateParentPresentConfirmed"' + (state.ui.playmateParentPresentConfirmed ? ' checked' : '') + '>' +
                '<span>我確認<b>家長或監護人將全程同屋簷下在場</b>（陪玩夥伴僅提供陪伴與互動，非獨立托育）。</span>' +
              '</label>' +
              '<label class="consent-label">' +
                '<input type="checkbox" data-input="playmateNoMedicalBathConfirmed"' + (state.ui.playmateNoMedicalBathConfirmed ? ' checked' : '') + '>' +
                '<span>我明確同意陪玩期間<b>嚴禁餵藥、禁洗澡、禁任何生理醫療照護行為</b>。</span>' +
              '</label>' +
            '</div>';
        }

        var checkoutReady = isElderProv
          ? (state.ui.elderNonInstitutionalConfirmed && state.ui.elderNoMedicalConfirmed)
          : (selP.role !== 'PLAYMATE' || (state.ui.playmateParentPresentConfirmed && state.ui.playmateNoMedicalBathConfirmed));

        var locBlockHtml = isElderProv
          ? '<div style="font-size:12px;font-weight:800;margin-bottom:6px;">📍 預約服務地點（C6 限到府 / 門診會合）</div>' +
            '<div style="background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:10px;padding:8px 10px;font-size:11px;color:#334155;">' +
              SVG.lock + ' <b>私人住所／陪診會合地址（接單後解鎖）：</b><br>' + esc(lockedAddr) +
            '</div>'
          : '<div style="font-size:12px;font-weight:800;margin-bottom:6px;">📍 預約服務地點（C3 法定場所鎖定）</div>' +
            '<div class="chip-grid" style="margin-bottom:8px;">' +
              '<button type="button" class="choice-pill ' + (selectedLoc === 'PROVIDER_HOME' ? 'active-mint' : '') + '" data-action="setCheckoutLocation" data-value="PROVIDER_HOME"' + (canInHome ? '' : ' disabled') + '>去保母核准在宅</button>' +
              '<button type="button" class="choice-pill ' + (selectedLoc === 'BUYER_HOME' ? 'active-mint' : '') + '" data-action="setCheckoutLocation" data-value="BUYER_HOME"' + (canAtHome ? '' : ' disabled') + '>專人到我家服務</button>' +
            '</div>' +
            '<div style="background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:10px;padding:8px 10px;font-size:11px;color:#334155;">' +
              SVG.lock + ' <b>' + (selectedLoc === 'PROVIDER_HOME' ? '社會局核准登記地址（唯讀鎖死）' : '買家到府服務地址') + '：</b><br>' + esc(lockedAddr) +
            '</div>';

        bodyHtml =
          stepperHtml +
          errorHtml +
          '<button type="button" class="choice-pill" style="margin-bottom:8px;" data-action="backToRadar">← 返回即時空檔雷達</button>' +
          '<div class="app-card">' +
            '<div style="display:flex;align-items:center;gap:12px;">' +
              '<div class="avatar-circle ' + cls + '" style="width:56px;height:56px;font-size:21px;">' + esc(selP.avatarTag) + '<span class="avatar-verified-dot">✓</span></div>' +
              '<div style="flex:1;">' +
                '<div style="font-size:16px;font-weight:900;">' + esc(selP.name) + '</div>' +
                '<div class="tiny-muted" style="margin:2px 0 5px;">' + roleSubtitle + '</div>' +
                '<span class="badge-pill red" style="background:#FFF1F2;color:#E11D48;">' + SVG.heart + ' ' + selP.repurchaseCount + ' 家庭回購 · $' + effRate + '/hr</span>' +
              '</div>' +
            '</div>' +

            '<div class="voice-capsule ' + (isPlaying ? 'is-playing' : '') + '">' +
              '<button type="button" class="voice-play-btn" data-action="toggleAudioIntro" data-value="' + esc(selP.id) + '" aria-label="播放語音自介">' + (isPlaying ? '❚❚' : '▶') + '</button>' +
              '<div class="waveform-bars">' + barsHtml + '</div>' +
              '<span data-timer="audio-elapsed" style="font-size:11px;font-weight:800;font-variant-numeric:tabular-nums;">' + (isPlaying ? formatMMSS(state.ui.audioElapsedSec) + '/' : '') + selP.voiceIntroDurationSec + 's</span>' +
            '</div>' +
            '<div class="voice-transcript-bubble">' + esc(selP.voiceTranscript) + '</div>' +
            locBlockHtml +
          '</div>' +

          safetyLockCard +

          '<button type="button" class="fake-door-cta" data-action="openFakeDoorModal">' +
            '<div class="fake-door-icon">' + SVG.building + '</div>' +
            '<div style="flex:1;">' +
              '<div style="font-size:13px;font-weight:900;">🔥 加購 4 折離峰安全包廂</div>' +
              '<div style="font-size:11px;opacity:0.92;">鄰近商旅 / 家庭喘息安全獨立空間 · 點擊填 1 題期望價位</div>' +
            '</div>' +
            '<span style="font-weight:900;font-size:14px;">→</span>' +
          '</button>' +

          '<div class="app-card mint-card">' +
            '<div class="card-heading"><span>💳 Q5 平台軟體費 × 3-A 現場直付</span><span class="badge-pill green">' + esc(billingEval.badgeText) + '</span></div>' +
            '<div style="font-size:12px;font-weight:700;color:#065F46;margin-bottom:4px;">' +
              '平台今日鎖單軟體費：<b>NT$ ' + billingEval.feeDueNowNTD + '</b>' +
            '</div>' +
            '<div class="tiny-muted" style="color:#047857;line-height:1.45;">' + esc(billingEval.checkoutNotice) + '</div>' +
            '<div style="margin-top:6px;padding-top:6px;border-top:1px dashed #6EE7B7;font-size:11px;font-weight:800;color:#065F46;">' +
              '💵 人員時薪參考：NT$ ' + effRate + '/hr（結案時直接現金/轉帳給服務人員，平台 0% 抽成）' +
            '</div>' +
          '</div>' +

          '<button type="button" class="btn-primary-coral" data-action="confirmAndLockOrder"' + (checkoutReady ? '' : ' disabled') + '>' +
            (checkoutReady ? '⚡ 一鍵秒抓・送出 5 分鐘鎖單' : (isElderProv ? '🔒 請先勾選上方 C6/C7 銀髮安全雙確認框' : '🔒 請先勾選上方陪玩安全雙確認框')) +
          '</button>';
      }
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 4: WAIT_PROVIDER_ACCEPT / AUTO_REASSIGNING
    // -----------------------------------------------------------------------
    else if ((stage === 'WAIT_PROVIDER_ACCEPT' || stage === 'AUTO_REASSIGNING') && activeOrder) {
      var attemptChips = (activeOrder.attemptedProviderIds || []).map(function (pid, idx) {
        var pr = state.providers.find(function (x) { return x.id === pid; });
        return '<span class="badge-pill ' + (pid === activeOrder.providerId ? 'amber' : 'gray') + '">第 ' + (idx + 1) + ' 順：' + esc(pr ? pr.name.split(' ')[0] : '人員') + '</span>';
      }).join(' ');

      bodyHtml =
        stepperHtml +
        '<div class="app-card warm-card" style="text-align:center;padding:20px 14px;">' +
          '<div class="countdown-amber-pill" style="font-size:20px;padding:6px 16px;margin-bottom:10px;" data-timer="order-accept">' + formatMMSS(activeOrder.acceptRemainingSec) + '</div>' +
          '<h3 style="margin:0 0 6px;font-size:17px;">正在等待「' + esc(activeOrder.providerNameSnapshot) + '」應答接單</h3>' +
          '<p class="tiny-muted" style="margin:0 0 12px;line-height:1.5;">右側供給端 iPhone 已彈出 5 分鐘閃電急單通知！若逾時或婉拒，系統將自動無縫轉推下一位合規人員（最多 3 輪 ➡️ 營運兜底）。</p>' +
          '<div class="chip-grid" style="justify-content:center;margin-bottom:12px;">' + attemptChips + '</div>' +
          '<div style="font-size:11px;font-weight:700;color:#92400E;">目前候補輪次：第 ' + activeOrder.reassignCount + ' / 3 輪</div>' +
        '</div>' +
        '<button type="button" class="btn-secondary" data-action="cancelWaitingOrder">取消等待，返回雷達改選其他人</button>';
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 5: OPS_MANUAL_INTERVENTION
    // -----------------------------------------------------------------------
    else if (stage === 'OPS_MANUAL_INTERVENTION' && activeOrder) {
      bodyHtml =
        stepperHtml +
        '<div class="app-card danger-card" style="padding:18px 14px;text-align:center;">' +
          '<div style="font-size:32px;margin-bottom:6px;">🛡️</div>' +
          '<h3 style="margin:0 0 6px;font-size:16px;color:#991B1B;">已啟動營運人工緊急兜底！</h3>' +
          '<p style="font-size:12px;color:#7F1D1D;line-height:1.55;margin:0 0 12px;">' + esc(activeOrder.opsInterventionReason || '系統偵測無即時亮燈人員，已通報中控台立即調度官方特約備援保母。') + '</p>' +
          '<div class="badge-pill amber" style="margin-bottom:12px;">營運調度組正在線派單（0 額外加價）</div>' +
          '<button type="button" class="btn-primary-coral" data-action="setViewMode" data-value="cockpit">前往「營運兜底中控台」一鍵派單救援 →</button>' +
        '</div>';
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 6: MATCHED_CONFIRMED / IN_SERVICE
    // -----------------------------------------------------------------------
    else if ((stage === 'MATCHED_CONFIRMED' || stage === 'IN_SERVICE') && activeOrder) {
      var inSvc = stage === 'IN_SERVICE';
      var card = activeOrder.careCardSnapshot || {};
      bodyHtml =
        '<div class="app-card mint-card">' +
          '<div class="success-hero">' +
            '<div class="success-check-circle">' + SVG.check + '</div>' +
            '<h3 style="margin:0 0 4px;font-size:20px;font-weight:900;color:#065F46;">' + (inSvc ? '安全到場 · 服務進行中' : '鎖單成功！') + '</h3>' +
            '<div style="font-size:12px;color:#047857;font-weight:700;">接單人員：' + esc(activeOrder.providerNameSnapshot) + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="app-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
            '<span class="direct-pay-pill">現場直付</span>' +
            '<span style="font-size:14px;font-weight:900;color:#0F172A;">$' + activeOrder.hourlyRateSnapshot + ' / hr</span>' +
          '</div>' +
          '<div style="font-size:11px;color:#475569;line-height:1.5;margin-bottom:8px;">' +
            '<b>3-A 約定：</b>時薪尾款請於服務結束時直接支付給人員（平台 0% 抽成）。已解鎖 1-A 雙方直接通話／LINE 聯繫！' +
          '</div>' +
          '<div class="chip-grid" style="margin-bottom:8px;">' +
            '<button type="button" class="choice-pill active-mint" data-action="demoDirectContact" data-value="LINE">💬 開啟 LINE 直接聯繫 (1-A)</button>' +
            '<button type="button" class="choice-pill" data-action="demoDirectContact" data-value="PHONE">📞 撥打電話</button>' +
          '</div>' +
          '<div style="background:#F8FAFC;border-radius:10px;padding:8px 10px;font-size:11px;color:#334155;">' +
            '<b>服務地點：</b>' + esc(activeOrder.serviceAddressSnapshot) +
          '</div>' +
        '</div>' +

        '<div class="care-handover-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
            '<span style="font-size:14px;font-weight:900;color:#78350F;display:flex;align-items:center;gap:6px;">' + SVG.baby + (activeOrder.serviceDomain === 'ELDERCARE' ? ' 銀髮安全交接卡' : ' 防災交接卡') + '</span>' +
            '<span class="badge-pill green">' + SVG.shield + ' 24h後自動遮罩</span>' +
          '</div>' +
          '<div style="font-size:12px;color:#78350F;line-height:1.6;">' +
            (activeOrder.serviceDomain === 'ELDERCARE'
              ? '<div><b>長輩：</b>' + esc(card.elderNickname || '長輩') + '</div>' +
                '<div><b>慢性病/過敏：</b>' + esc(card.allergies || '無填寫') + '</div>' +
                '<div><b>用藥提醒：</b>' + esc(card.medicalNotes || '無填寫') + '</div>' +
                '<div><b>C9 緊急聯絡：</b>' + esc((card.emergencyContactName || '') + ' ' + (card.emergencyContactPhone || '')) + (card.preferredHospital ? ' · ' + esc(card.preferredHospital) : '') + '</div>'
              : '<div><b>寶寶：</b>' + esc(card.childNickname) + '（' + esc(LBD.formatAgeLabel(activeOrder.childAgeMonths)) + '）</div>' +
                '<div><b>過敏史：</b>' + esc(card.allergies || '無填寫') + '</div>' +
                '<div><b>醫療備註：</b>' + esc(card.medicalNotes || '無填寫') + '</div>') +
          '</div>' +
          '<div style="margin-top:8px;display:flex;justify-content:flex-end;">' +
            '<span style="width:32px;height:32px;border-radius:50%;background:#10B981;color:#fff;display:inline-flex;align-items:center;justify-content:center;">' + SVG.send + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="tiny-muted" style="text-align:center;">👉 請至右側供給端手機操作「安全到場打卡」與「結案打卡」</div>';
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 7: COMPLETED_AWAIT_SURVEY (結案 2 題 HR 問卷)
    // -----------------------------------------------------------------------
    else if (stage === 'COMPLETED_AWAIT_SURVEY' && activeOrder) {
      var hrNow = LBD.calculateHrReport(state);
      bodyHtml =
        '<div class="app-card mint-card" style="text-align:center;">' +
          '<div class="success-check-circle" style="width:46px;height:46px;">' + SVG.check + '</div>' +
          '<h3 style="margin:6px 0 4px;font-size:17px;color:#065F46;">安全結案打卡完成！</h3>' +
          '<div class="tiny-muted" style="color:#047857;">請現場直付結清人員時薪尾款（$' + activeOrder.hourlyRateSnapshot + '/hr）。系統已啟動 24 小時個資自動遮罩計時。</div>' +
        '</div>' +

        '<div class="app-card">' +
          '<div class="card-heading"><span>📊 2 題極簡問卷（計入 50 單 HR 戰報）</span><span class="badge-pill amber">' + hrNow.completedCount + ' / 50</span></div>' +
          '<div class="field-row">' +
            '<label>1. 本次救援幫您挽回了多少請假／工作工時？</label>' +
            '<select class="field-select" id="survey-hours-select">' +
              '<option value="2">2 小時（緊急會議／就醫）</option>' +
              '<option value="4" selected>4 小時（半天特休挽回）</option>' +
              '<option value="6">6 小時（大半天產線值守）</option>' +
              '<option value="8">8 小時（整日全天挽回）</option>' +
            '</select>' +
          '</div>' +
          '<div class="field-row">' +
            '<label>2. 最想給「' + esc(activeOrder.providerNameSnapshot) + '」哪個正向標籤？</label>' +
            '<select class="field-select" id="survey-tag-select">' +
              '<option value="SAFE_DETAIL">🛡️ 安全細節滿分 (SAFE_DETAIL)</option>' +
              '<option value="PUNCTUAL">⏱️ 準時可靠到場 (PUNCTUAL)</option>' +
              '<option value="PATIENT">💛 超有耐心安撫 (PATIENT)</option>' +
            '</select>' +
          '</div>' +
          '<button type="button" class="btn-primary-coral" data-action="submitHrSurvey" data-value="' + esc(activeOrder.id) + '">送出問卷並累計戰報 (+1 單)</button>' +
        '</div>';
    }

    // -----------------------------------------------------------------------
    // Buyer Stage 8: CLOSED_ARCHIVED (歸檔 + 24h 個資遮罩狀態)
    // -----------------------------------------------------------------------
    else if (stage === 'CLOSED_ARCHIVED' && activeOrder) {
      var cardSnap = activeOrder.careCardSnapshot || {};
      var masked = !!activeOrder.isSensitiveMasked;
      var remainMs = activeOrder.completedAt ? Math.max(0, (activeOrder.completedAt + LBD.TWENTY_FOUR_HOURS_MS) - nowMs) : 0;

      bodyHtml =
        '<div class="app-card ' + (masked ? '' : 'warm-card') + '">' +
          '<div class="card-heading"><span>📁 訂單已歸檔 · C4 個資 24h 保護狀態</span>' +
            (masked ? '<span class="badge-pill purple">已永久遮罩</span>' : '<span class="badge-pill amber" data-timer="order-mask-24h" data-completed-at="' + activeOrder.completedAt + '">倒數 ' + formatHHMMSS(remainMs) + '</span>') +
          '</div>' +
          '<div style="font-size:12px;line-height:1.65;">' +
            '<div><b>服務人員：</b>' + esc(activeOrder.providerNameSnapshot) + '</div>' +
            '<div><b>過敏史：</b>' + (masked ? '<span class="masked-chip">' + esc(cardSnap.allergies) + '</span>' : esc(cardSnap.allergies || '無填寫')) + '</div>' +
            '<div><b>醫療備註：</b>' + (masked ? '<span class="masked-chip">' + esc(cardSnap.medicalNotes) + '</span>' : esc(cardSnap.medicalNotes || '無填寫')) + '</div>' +
            '<div><b>詳細地址：</b>' + (masked ? '<span class="masked-chip">' + esc(activeOrder.serviceAddressSnapshot) + '</span>' : esc(activeOrder.serviceAddressSnapshot)) + '</div>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="btn-primary-coral" data-action="startNewBuyerOrder">+ 發起下一筆救援預約</button>';
    }

    return (
      '<div class="phone-role-caption buyer-cap">' + (isElderMode ? '🧓 家屬端 iPhone（銀髮急援 LIFF）' : '👩‍👧‍👦 買家端 iPhone（雙薪爸媽 LIFF）') + '</div>' +
      '<div class="iphone-frame">' +
        '<div class="iphone-screen buyer-theme">' +
          '<div class="iphone-statusbar">' +
            '<span>9:41</span>' +
            '<div class="dynamic-island"></div>' +
            '<span class="status-icons">5G 🔋</span>' +
          '</div>' +
          '<div class="liff-header">' +
            '<div class="liff-title-block">' +
              '<div class="liff-title">' + (isElderMode ? '人生後援 · 銀髮急援' : '人生後援 · 極速抓空檔') + '</div>' +
              '<div class="liff-subtitle">' + esc(billingEval.badgeText) + '</div>' +
            '</div>' +
            '<div class="location-pill">' + SVG.pin + ' ' + esc(reg.shortBadge) + '</div>' +
          '</div>' +
          '<div class="iphone-scroll-body">' + bodyHtml + '</div>' +
          renderFakeDoorModal(state) +
          '<div class="iphone-home-bar"></div>' +
        '</div>' +
      '</div>'
    );
  }

  // =========================================================================
  // 3. 供給端 iPhone 視圖 (Supplier LINE Bot + LIFF 7-State Machine)
  // =========================================================================

  function renderSupplierPhone(state, LBD) {
    var nowMs = LBD.getNowMs();
    var isElderMode = state.serviceMode === 'ELDERCARE';
    var regionProviders = state.providers.filter(function (p) {
      return p.regionId === state.regionId && (p.serviceDomain || 'CHILDCARE') === (state.serviceMode || 'CHILDCARE');
    });
    var activeP = regionProviders.find(function (p) { return p.id === state.ui.selectedProviderId; }) || regionProviders[0];
    if (!activeP) return '';

    // 檢查同區是否有別的人員正在 PENDING_ACCEPT 搶接急單
    var otherPending = regionProviders.find(function (p) {
      return p.id !== activeP.id && p.status === 'PENDING_ACCEPT';
    });

    var pendingBanner = otherPending
      ? '<div class="app-card warm-card" style="padding:8px 10px;border:1.5px solid #F59E0B;display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<div style="font-size:11px;font-weight:800;color:#92400E;">⚡ 轉推急單通知：<b>' + esc(otherPending.name.split(' ')[0]) + '</b> 收到 5:00 急單！</div>' +
          '<button type="button" class="choice-pill active-line" data-action="selectActiveProvider" data-value="' + esc(otherPending.id) + '">切換接單</button>' +
        '</div>'
      : '';

    var switcherPills = regionProviders.map(function (p) {
      var dotCls = '';
      if (p.status === 'ONLINE_LIGHTING') dotCls = 'online';
      else if (p.status === 'TTL_WARNING') dotCls = 'warn';
      else if (p.status === 'PENDING_ACCEPT') dotCls = 'pending';
      else if (p.status === 'PRECHECK_BLOCKED') dotCls = 'blocked';
      else if (p.status === 'MATCHED_ACTIVE') dotCls = 'matched';
      var isSel = p.id === activeP.id;
      var roleTag = p.role === 'PLAYMATE'
        ? '(陪玩)'
        : (p.role === 'NANNY' ? '(保母)' : (p.role === 'ELDER_CAREGIVER' ? '(照服)' : '(陪診)'));
      var shortLabel = p.name.split('（')[0].split(' ')[0] + (p.id.indexOf('expired') >= 0 ? '(過期)' : roleTag);

      return (
        '<button type="button" class="prov-switch-pill ' + (isSel ? 'active' : '') + '" data-action="selectActiveProvider" data-value="' + esc(p.id) + '">' +
          '<span class="status-dot-mini ' + dotCls + '"></span>' +
          esc(shortLabel) +
        '</button>'
      );
    }).join('');

    var effRate = LBD.computeEffectiveHourlyRate(activeP);
    var bodyHtml = '';

    // -----------------------------------------------------------------------
    // 結案歷史與 24 小時不可逆遮罩檢驗分頁
    // -----------------------------------------------------------------------
    if (state.ui.supplierTab === 'history') {
      var completedOrders = state.orders.filter(function (o) {
        return o.regionId === state.regionId && (o.status === 'COMPLETED_AWAIT_SURVEY' || o.status === 'CLOSED_ARCHIVED');
      }).slice(0, 8);

      if (completedOrders.length === 0) {
        bodyHtml =
          '<div class="app-card" style="text-align:center;padding:22px 14px;">' +
            '<div style="font-size:26px;margin-bottom:6px;">📋</div>' +
            '<div style="font-size:13px;font-weight:800;">尚無本區結案歷史訂單</div>' +
            '<div class="tiny-muted" style="margin-top:4px;">完成一筆服務結案，或點頂部「23h遮罩臨界」即可實測結案 24h 自動永久遮罩。</div>' +
          '</div>';
      } else {
        bodyHtml =
          '<div class="app-card" style="padding:10px;background:#F0FDF4;border-color:#BBF7D0;font-size:11px;font-weight:700;color:#166534;">' +
            '🔒 C4 法務規則：服務結案滿 24 小時後，系統不可逆覆寫買家門牌與醫療過敏紀錄為「' + esc(LBD.MASKED_TEXT) + '」。' +
          '</div>' +
          completedOrders.map(function (ord) {
            var snap = ord.careCardSnapshot || {};
            var masked = !!ord.isSensitiveMasked;
            var remainMs = ord.completedAt ? Math.max(0, (ord.completedAt + LBD.TWENTY_FOUR_HOURS_MS) - nowMs) : 0;
            return (
              '<div class="app-card">' +
                '<div class="card-heading">' +
                  '<span>' + esc(ord.providerNameSnapshot) + ' · ' + esc(snap.elderNickname || snap.childNickname || (ord.serviceDomain === 'ELDERCARE' ? '長輩' : '幼兒')) + '</span>' +
                  (masked
                    ? '<span class="badge-pill purple">已依個資法遮罩</span>'
                    : '<span class="badge-pill amber" data-timer="order-mask-24h" data-completed-at="' + ord.completedAt + '">24h 倒數 ' + formatHHMMSS(remainMs) + '</span>') +
                '</div>' +
                '<div style="font-size:11px;line-height:1.6;">' +
                  '<div><b>門牌地址：</b>' + (masked ? '<span class="masked-chip">' + esc(ord.serviceAddressSnapshot) + '</span>' : esc(ord.serviceAddressSnapshot)) + '</div>' +
                  '<div><b>慢性病/過敏：</b>' + (masked ? '<span class="masked-chip">' + esc(snap.allergies) + '</span>' : esc(snap.allergies || '無')) + '</div>' +
                  '<div><b>醫療/用藥備註：</b>' + (masked ? '<span class="masked-chip">' + esc(snap.medicalNotes) + '</span>' : esc(snap.medicalNotes || '無')) + '</div>' +
                '</div>' +
              '</div>'
            );
          }).join('');
      }
    }

    // -----------------------------------------------------------------------
    // 供給端 7 狀態機工作台
    // -----------------------------------------------------------------------
    else {
      var st = activeP.status;
      var streakPct = Math.min(100, Math.round((activeP.morningCoffeeStreak / 5) * 100));

      if (st === 'OFFLINE_DRAFT') {
        var slots = ['09-12', '13-17', '18-21'];
        var slotBtns = slots.map(function (sl) {
          var isSel = activeP.selectedSlots && activeP.selectedSlots.indexOf(sl) >= 0;
          return '<button type="button" class="choice-pill ' + (isSel ? 'active-line' : '') + '" style="flex:1;padding:9px 4px;font-size:13px;" data-action="toggleProviderSlot" data-value="' + esc(sl) + '">' + esc(sl) + '</button>';
        }).join('');

        // 預估名額合規提示
        var capPreview = LBD.LegalGuardrails.checkNannyCapacityLock(
          activeP, 1, 0, false,
          activeP.approvedServiceType === 'IN_HOME' ? 'PROVIDER_HOME' : 'BUYER_HOME',
          true
        );
        var maxCap = activeP.currentHasFullDayOrNight ? 2 : 4;

        var nannyGuardPanel = '';
        if (activeP.role === 'ELDER_CAREGIVER') {
          nannyGuardPanel =
            '<div class="app-card mint-card" style="font-size:11px;line-height:1.55;color:#065F46;">' +
              '<div style="font-weight:900;margin-bottom:4px;">🛡️ C6/C7 照服資格即時核驗通過</div>' +
              '<div>• 證照字號：<b>' + esc(activeP.caregiverCertNo || '已驗證') + '</b> + 良民證</div>' +
              '<div>• 服務性質：私人自費臨時生活協助（非長照機構派案 / C7）</div>' +
              '<div style="color:#B91C1C;font-weight:800;margin-top:3px;">⚠️ 嚴禁抽痰、打針、換鼻胃管／導尿管等侵入性醫療行為（C6）</div>' +
            '</div>';
        } else if (activeP.role === 'ELDER_COMPANION') {
          nannyGuardPanel =
            '<div class="app-card warm-card" style="font-size:11px;line-height:1.55;color:#92400E;">' +
              '<div style="font-weight:900;margin-bottom:4px;">🛡️ C6 銀髮陪伴／陪診員合規範圍</div>' +
              '<div>• 僅承接陪聊、門診陪診、散步與短時看顧（具基本自理長輩）</div>' +
              '<div style="color:#B91C1C;font-weight:800;margin-top:3px;">⚠️ 無照服資格者嚴禁移位、洗澡、翻身或接觸失智高風險個案</div>' +
            '</div>';
        } else if (activeP.role === 'NANNY') {
          nannyGuardPanel =
            '<div class="app-card">' +
              '<div class="card-heading">' +
                '<span style="display:flex;align-items:center;gap:6px;">' + SVG.shield + ' C3 托育法定名額即時防呆</span>' +
                '<span class="badge-pill ' + (capPreview.allowed ? 'green' : 'red') + '">&lt;= ' + maxCap + ' 人</span>' +
              '</div>' +
              '<div class="stepper-inline">' +
                '<span>當下在場總兒童數 <small class="tiny-muted">(含己身&lt;3歲子女)</small></span>' +
                '<div class="stepper-ctrl">' +
                  '<button type="button" class="stepper-btn" data-action="stepProvTotal" data-value="-1">-</button>' +
                  '<b>' + activeP.currentTotalChildren + ' 人</b>' +
                  '<button type="button" class="stepper-btn" data-action="stepProvTotal" data-value="1">+</button>' +
                '</div>' +
              '</div>' +
              '<div class="stepper-inline">' +
                '<span>其中未滿 2 歲人數 <small class="tiny-muted">(上限2)</small></span>' +
                '<div class="stepper-ctrl">' +
                  '<button type="button" class="stepper-btn" data-action="stepProvUnder2" data-value="-1">-</button>' +
                  '<b>' + activeP.currentUnder2Children + ' 人</b>' +
                  '<button type="button" class="stepper-btn" data-action="stepProvUnder2" data-value="1">+</button>' +
                '</div>' +
              '</div>' +
              '<div class="stepper-inline">' +
                '<span>目前已有全日/夜托 <small class="tiny-muted">(總上限縮至2)</small></span>' +
                '<button type="button" class="toggle-switch ' + (activeP.currentHasFullDayOrNight ? 'on' : '') + '" data-action="toggleProvFullDay"></button>' +
              '</div>' +
              (!capPreview.allowed ? '<div style="margin-top:6px;padding:7px;border-radius:8px;background:#FEF2F2;color:#991B1B;font-size:11px;font-weight:700;">⚠️ ' + esc(capPreview.blockers[0].message) + '</div>' : '') +
            '</div>';
        } else {
          nannyGuardPanel =
            '<div class="app-card mint-card" style="font-size:11px;font-weight:700;color:#065F46;">' +
              '🛡️ 陪玩夥伴合規規則：已驗證幼保學歷與良民證；僅承接 ≥ 2 歲且家長全程同在場之到府服務。' +
            '</div>';
        }

        bodyHtml =
          pendingBanner +
          '<div class="line-chat-bubble">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
              '<span style="font-size:13px;font-weight:900;">☀️ 早班 10 秒拋竿亮燈</span>' +
              '<span class="badge-pill gray">' + esc(activeP.name) + '</span>' +
            '</div>' +
            '<div class="tiny-muted" style="margin-bottom:8px;">點擊今日可接急單時段，立即進入 45 分鐘安全空檔（無強制班表・0 罰款）</div>' +
            '<div style="display:flex;gap:7px;">' + slotBtns + '</div>' +
            '<div class="coffee-progress-wrap">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#92400E;">' +
                '<span>連續早班亮燈激勵 (滿45m)</span>' +
                '<span>' + activeP.morningCoffeeStreak + '/5 ☕</span>' +
              '</div>' +
              '<div class="coffee-bar-track"><div class="coffee-bar-fill" style="width:' + streakPct + '%;"></div></div>' +
              '<label style="display:flex;align-items:center;gap:6px;font-size:10px;color:#78350F;cursor:pointer;">' +
                '<input type="checkbox" data-input="toggleMorningWindow"' + (state.isMorningWindowSimulated ? ' checked' : '') + '>' +
                '<span>模擬本地 07:00–09:00 早班時段（亮燈滿45m即升至5/5兌換咖啡券）</span>' +
              '</label>' +
            '</div>' +
          '</div>' +

          nannyGuardPanel +

          '<div class="app-card">' +
            '<div class="stepper-inline" style="padding:2px 0;">' +
              '<div>' +
                '<div style="font-size:12px;font-weight:800;">⚡ 急單即時加價開關</div>' +
                '<div class="tiny-muted">原 $' + activeP.hourlyRateNTD + '/hr ➡️ 目前實拿 <b>$' + effRate + '/hr</b>（3-A 現場直付）</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
                '<span class="badge-pill amber">+' + activeP.surgeBonusPercent + '%</span>' +
                '<button type="button" class="toggle-switch ' + (activeP.surgeEnabled ? 'on' : '') + '" data-action="toggleProvSurge"></button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<button type="button" class="btn-primary-line" data-action="lightUpProvider">確認亮燈（開啟 45:00 安全空檔）</button>';
      }

      else if (st === 'PRECHECK_BLOCKED') {
        var blockers = activeP.lastBlockedReason || [];
        var blockerRows = blockers.map(function (b) {
          return (
            '<div style="background:#FFFFFF;border:1px solid #FECACA;border-radius:10px;padding:9px;margin-top:8px;">' +
              '<div style="font-size:11px;font-weight:900;color:#B91C1C;">' + esc(b.code) + '</div>' +
              '<div style="font-size:12px;font-weight:700;color:#7F1D1D;margin:3px 0;">' + esc(b.message) + '</div>' +
              '<div style="font-size:10px;color:#991B1B;">法源：' + esc(b.legalBasis) + '</div>' +
            '</div>'
          );
        }).join('');

        bodyHtml =
          pendingBanner +
          '<div class="app-card danger-card">' +
            '<div class="card-heading" style="color:#991B1B;"><span>🚨 PRECHECK_BLOCKED 法務資格未過</span><span class="badge-pill red">已寫入稽核牆</span></div>' +
            '<div style="font-size:12px;color:#7F1D1D;">帳號：<b>' + esc(activeP.name) + '</b> 觸發 Zero-Tolerance 硬阻擋，亮燈按鈕已物理鎖死：</div>' +
            blockerRows +
          '</div>' +
          '<button type="button" class="btn-primary-line" disabled style="margin-bottom:8px;">🔒 資格或名額不符，禁止亮燈</button>' +
          '<button type="button" class="btn-secondary" data-action="prepareProviderDraft">返回草稿調整條件 / 切換其他人員</button>';
      }

      else if (st === 'ONLINE_LIGHTING' || st === 'TTL_WARNING') {
        var isWarn = st === 'TTL_WARNING';
        var ratio = Math.max(0, Math.min(1, Number(activeP.ttlRemainingSec || 0) / LBD.TTL_DURATION_SEC));
        var dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

        bodyHtml =
          pendingBanner +
          (isWarn
            ? '<div class="app-card warm-card" style="border:2px solid #F59E0B;">' +
                '<div style="font-size:13px;font-weight:900;color:#92400E;">⏰ 第 35 分續燈提醒！</div>' +
                '<div style="font-size:11px;color:#78350F;margin-top:3px;">剩不到 10 分鐘將為您溫和休眠（0 罰款）。若還方便接單，請點「續亮燈」！</div>' +
              '</div>'
            : '') +

          '<div class="ttl-card">' +
            '<div class="ttl-ring-wrap">' +
              '<svg class="ttl-ring-svg" viewBox="0 0 112 112">' +
                '<circle class="ttl-ring-bg" cx="56" cy="56" r="' + RING_RADIUS + '"/>' +
                '<circle class="ttl-ring-fg ' + (isWarn ? 'warning' : '') + '" data-timer="provider-ring" data-provider-id="' + esc(activeP.id) + '" ' +
                  'cx="56" cy="56" r="' + RING_RADIUS + '" ' +
                  'stroke-dasharray="' + RING_CIRCUMFERENCE.toFixed(2) + '" ' +
                  'stroke-dashoffset="' + dashOffset.toFixed(2) + '"/>' +
              '</svg>' +
              '<div class="ttl-ring-center">' +
                '<span class="ttl-time-big" data-timer="provider-ttl" data-provider-id="' + esc(activeP.id) + '">' + formatMMSS(activeP.ttlRemainingSec) + '</span>' +
                '<span class="ttl-time-sub">' + (isWarn ? '即將休眠' : '亮燈剩餘') + '</span>' +
              '</div>' +
            '</div>' +
            '<div style="flex:1;min-width:0;">' +
              '<div class="badge-pill ' + (isWarn ? 'amber' : 'green') + '" style="margin-bottom:6px;">' + (isWarn ? 'TTL_WARNING 續燈預警' : 'ONLINE_LIGHTING 雷達亮燈中') + '</div>' +
              '<div style="font-size:14px;font-weight:900;">' + esc(activeP.name) + '</div>' +
              '<div class="tiny-muted" style="margin:3px 0 8px;">時薪 $' + effRate + '/hr · 時段 ' + esc((activeP.selectedSlots || ['09-12']).join(',')) + '</div>' +
              '<button type="button" class="btn-primary-line" style="padding:8px 12px;font-size:12px;" data-action="renewProviderLight">🔄 續亮燈 (+45m)</button>' +
            '</div>' +
          '</div>' +

          '<div class="app-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;">' +
              '<span>☕ 早班咖啡激勵進度</span>' +
              '<span>' + activeP.morningCoffeeStreak + ' / 5 ☕</span>' +
            '</div>' +
            '<div class="coffee-bar-track"><div class="coffee-bar-fill" style="width:' + streakPct + '%;"></div></div>' +
            '<div class="tiny-muted">' + (activeP.morningCoffeeStreak >= 5 ? '🎉 5/5 達標！已解鎖早班咖啡券！' : '早班有效亮燈累計滿 45 分鐘即自動升級（可透過上方「跳至第45m」實測）') + '</div>' +
          '</div>' +

          '<button type="button" class="btn-secondary" data-action="turnOffProviderLight">暫時不接了・手動關燈休眠（0 罰款）</button>';
      }

      else if (st === 'AUTO_SLEEP') {
        bodyHtml =
          pendingBanner +
          '<div class="app-card" style="text-align:center;padding:18px 14px;">' +
            '<div style="font-size:32px;margin-bottom:6px;">🌙</div>' +
            '<h3 style="margin:0 0 6px;font-size:17px;">已溫和休眠（AUTO_SLEEP）</h3>' +
            '<p class="tiny-muted" style="margin:0 0 10px;line-height:1.5;">' + esc(activeP.lastSleepReason || '已為您自動結束本次空檔訊號。') + '</p>' +
            '<div class="badge-pill green" style="padding:5px 10px;">🛡️ C5 保障：0 罰款 · 0 扣薪 · 不計黑名單</div>' +
            (activeP.morningCoffeeStreak >= 5
              ? '<div class="coffee-progress-wrap" style="margin-top:12px;text-align:left;"><b>☕ 5/5 早班咖啡券已解鎖！</b><div class="tiny-muted">感謝今日早班亮燈守護雙薪家庭，正向獎勵已發放。</div></div>'
              : '') +
          '</div>' +
          '<button type="button" class="btn-primary-line" data-action="prepareProviderDraft">重新準備拋竿亮燈</button>';
      }

      else if (st === 'PENDING_ACCEPT') {
        var lockedOrd = state.orders.find(function (o) { return o.id === activeP.activeLockOrderId; });
        var dto = LBD.LegalGuardrails.getVisibleOrderForProvider(lockedOrd, 'PENDING_ACCEPT');
        bodyHtml =
          '<div class="urgent-order-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
              '<span style="font-size:17px;font-weight:900;color:#9A3412;">⚡ 新急單！</span>' +
              '<span class="countdown-amber-pill" data-timer="order-accept">' + formatMMSS(activeP.acceptRemainingSec) + '</span>' +
            '</div>' +
            (dto
              ? '<div style="background:rgba(255,255,255,0.85);border-radius:12px;padding:10px;font-size:12px;line-height:1.6;margin-bottom:12px;">' +
                  '<div><b>' + (dto.serviceDomain === 'ELDERCARE' ? '服務對象：' : '寶寶條件：') + '</b>' + esc(dto.childLabel) + '</div>' +
                  '<div><b>急難事由：</b>' + esc(dto.emergencyReason) + '</div>' +
                  '<div><b>預估區域：</b>' + esc(dto.locationDisplay) + '</div>' +
                  '<div><b>健康/醫療：</b><span style="color:#B45309;font-weight:700;">' + esc(dto.allergiesDisplay) + '</span></div>' +
                  (dto.serviceDomain === 'ELDERCARE' ? '<div><b>119授權：</b><span style="color:#B45309;font-weight:700;">' + esc(dto.emergencyContactDisplay) + '</span></div>' : '') +
                  '<div style="margin-top:5px;padding-top:5px;border-top:1px dashed #FCD34D;font-weight:800;color:#065F46;">💵 時薪 $' + lockedOrd.hourlyRateSnapshot + '/hr（3-A 結案現場直付・0 抽成）</div>' +
                '</div>'
              : '') +
            '<button type="button" class="btn-primary-line" data-action="acceptLockedOrder" data-value="' + esc(activeP.activeLockOrderId) + '">立即接單（解鎖聯繫與安全卡）</button>' +
            '<button type="button" class="btn-secondary" style="margin-top:8px;background:rgba(255,255,255,0.75);" data-action="declineLockedOrder" data-value="' + esc(activeP.activeLockOrderId) + '">本次不方便・婉拒（0 罰款並自動轉推）</button>' +
          '</div>';
      }

      else if (st === 'MATCHED_ACTIVE') {
        var mOrd = state.orders.find(function (o) { return o.id === activeP.activeLockOrderId; });
        var fullDto = LBD.LegalGuardrails.getVisibleOrderForProvider(mOrd, 'MATCHED_ACTIVE');
        var isCheckedIn = mOrd && mOrd.status === 'IN_SERVICE';

        bodyHtml =
          '<div class="app-card mint-card">' +
            '<div class="card-heading"><span>✅ 已接單任務進行中</span><span class="badge-pill blue">' + (isCheckedIn ? '已安全到場' : '前往報到中') + '</span></div>' +
            (fullDto
              ? '<div style="font-size:12px;line-height:1.65;color:#064E3B;">' +
                  '<div><b>' + (fullDto.serviceDomain === 'ELDERCARE' ? '服務對象：' : '幼兒資訊：') + '</b>' + esc(fullDto.childLabel) + '</div>' +
                  '<div><b>解鎖地址：</b>' + esc(fullDto.locationDisplay) + '</div>' +
                  '<div><b>' + (fullDto.serviceDomain === 'ELDERCARE' ? '慢性病/過敏：' : '過敏史：') + '</b>' + esc(fullDto.allergiesDisplay) + '</div>' +
                  '<div><b>醫療備註：</b>' + esc(fullDto.medicalNotesDisplay) + '</div>' +
                  (fullDto.serviceDomain === 'ELDERCARE' && fullDto.emergencyContactDisplay ? '<div><b>C9 緊急聯絡：</b>' + esc(fullDto.emergencyContactDisplay) + '</div>' : '') +
                '</div>'
              : '') +
            '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed #6EE7B7;font-size:11px;font-weight:800;color:#065F46;">' +
              '💵 結案請直接向家長收取時薪尾款（$' + (mOrd ? mOrd.hourlyRateSnapshot : effRate) + '/hr），平台 0% 抽成。' +
            '</div>' +
          '</div>' +
          (!isCheckedIn
            ? '<button type="button" class="btn-primary-line" data-action="checkInOrder" data-value="' + esc(mOrd ? mOrd.id : '') + '">📍 安全到場打卡</button>'
            : '<button type="button" class="btn-primary-coral" data-action="completeOrder" data-value="' + esc(mOrd ? mOrd.id : '') + '">✅ 服務完成・結案打卡（現場已直付）</button>');
      }
    }

    return (
      '<div class="phone-role-caption supplier-cap">' + (isElderMode ? '🩺 供給端 iPhone（照服 / 陪診 LINE Bot）' : '👩‍🏫 供給端 iPhone（保母 / 陪玩 LINE Bot）') + '</div>' +
      '<div class="iphone-frame">' +
        '<div class="iphone-screen supplier-theme">' +
          '<div class="iphone-statusbar">' +
            '<span>9:41</span>' +
            '<div class="dynamic-island"></div>' +
            '<span class="status-icons">5G 🔋</span>' +
          '</div>' +
          '<div class="line-header">' +
            '<div style="display:flex;align-items:center;gap:8px;font-weight:800;font-size:14px;">‹ 人生後援 夥伴接單通</div>' +
            '<span class="badge-pill green" style="background:#06C755;color:#fff;">LIFF</span>' +
          '</div>' +
          '<div class="line-provider-switcher">' +
            '<div class="provider-pills-scroll">' + switcherPills + '</div>' +
            '<div class="supplier-tabs-row">' +
              '<button type="button" class="supplier-tab-btn ' + (state.ui.supplierTab === 'workspace' ? 'active' : '') + '" data-action="setSupplierTab" data-value="workspace">接單工作台</button>' +
              '<button type="button" class="supplier-tab-btn ' + (state.ui.supplierTab === 'history' ? 'active' : '') + '" data-action="setSupplierTab" data-value="history">結案紀錄 (驗24h遮罩)</button>' +
            '</div>' +
          '</div>' +
          '<div class="iphone-scroll-body">' + bodyHtml + '</div>' +
          '<div class="iphone-home-bar"></div>' +
        '</div>' +
      '</div>'
    );
  }

  // =========================================================================
  // 4. 第三分頁：營運兜底 × 法務稽核 × 50 單 HR 戰報中控台
  // =========================================================================

  function renderCockpit(state, LBD) {
    var report = LBD.calculateHrReport(state);
    var fd = report.fakeDoorMetrics;
    var opsQueue = state.orders.filter(function (o) { return o.status === 'OPS_MANUAL_INTERVENTION'; });
    var compliance = LBD.LegalGuardrails.assertZeroPenaltyAndZeroEscrowCompliance(state);

    var celebrationBanner = report.is50Unlocked
      ? '<div class="celebration-50-banner">' +
          '<div style="flex:1;min-width:260px;">' +
            '<div style="font-size:12px;font-weight:800;opacity:0.95;">50 單 B2C 實績里程碑正式達標！</div>' +
            '<h2 style="margin:4px 0;font-size:22px;font-weight:900;">🏆 企業 HR 實績敲門戰報 × 完整談判包已解鎖</h2>' +
            '<div style="font-size:13px;opacity:0.95;">目標聚落：' + esc(report.hrTargetCluster) + ' · 累計挽回 ' + report.totalSavedHours + ' 小時企業工時 · 保留產值約 NT$ ' + report.estimatedProductivityNTD.toLocaleString() + '</div>' +
            '<div style="margin-top:8px;padding:8px 12px;border-radius:10px;background:rgba(15,23,42,0.22);font-size:12px;line-height:1.5;">' +
              '<b>💼 HR 談判包建議方案：</b>企業員工家庭照顧緊急津貼專案（補助「安心通行月票 $199/人」或單次鎖單券），零承攬與二清連帶法務風險，平均每單為企業挽回 <b>' + report.avgSavedHours + ' 小時</b>關鍵產線/研發工時。' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn-secondary" style="width:auto;background:#FFFFFF;color:#065F46;border:none;padding:10px 16px;" data-action="copyHrSummary">📋 複製 HR 簡報數據摘要</button>' +
        '</div>'
      : '<div class="cockpit-panel" style="background:linear-gradient(135deg,#FFFBEB,#FEF3C7);border-color:#FDE68A;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
            '<div>' +
              '<div style="font-size:14px;font-weight:900;color:#92400E;">🎯 50 單企業 HR 敲門戰報累積中：<b>' + report.completedCount + ' / 50 單</b></div>' +
              '<div class="tiny-muted" style="color:#78350F;margin-top:3px;">提示：點上方快捷腳本「<b>第49單衝刺</b>」並跑完最後 1 單問卷，立即見證 50/50 達標解鎖！</div>' +
            '</div>' +
            '<div style="min-width:200px;flex:0 0 240px;">' +
              '<div class="bar-chart-track" style="height:12px;background:#FDE68A;"><div class="bar-chart-fill amber" style="width:' + report.progressPercent + '%;"></div></div>' +
            '</div>' +
          '</div>' +
        '</div>';

    // 營運人工兜底救援台
    var opsHtml = opsQueue.length === 0
      ? '<div style="padding:14px;border-radius:12px;background:#F0FDF4;border:1px solid #BBF7D0;color:#166534;font-size:13px;font-weight:700;">✅ 目前無待救援異常訂單（0 人亮燈或 3 輪轉推逾時之案件會自動閃紅燈出現於此）。</div>'
      : opsQueue.map(function (ord) {
          return (
            '<div style="padding:14px;border-radius:12px;background:#FEF2F2;border:2px solid #EF4444;margin-bottom:10px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
                '<span class="badge-pill red">🚨 緊急兜底案件 · ' + esc(ord.id) + '</span>' +
                '<span class="tiny-muted">' + esc(ord.regionDistrictLabel) + '</span>' +
              '</div>' +
              '<div style="font-size:13px;font-weight:800;color:#7F1D1D;margin-bottom:4px;">' + esc(ord.buyerName) + ' · ' + esc(ord.serviceDomain === 'ELDERCARE' ? ((LBD.ELDER_MOBILITY_LABELS && LBD.ELDER_MOBILITY_LABELS[ord.elderMobilityLevel]) || '銀髮急援') : LBD.formatAgeLabel(ord.childAgeMonths)) + '</div>' +
              '<div style="font-size:12px;color:#991B1B;margin-bottom:10px;">觸發原因：' + esc(ord.opsInterventionReason) + '</div>' +
              '<button type="button" class="btn-primary-coral" data-action="interveneAssignBackup" data-value="' + esc(ord.id) + '">🚨 立即指派官方特約備援人員（雙機即時鎖單）</button>' +
            '</div>'
          );
        }).join('');

    // 50 單 4 維度資料計算
    var indLabels = { TECH_SEMI: '科技 / 半導體', FINANCE: '金融保險', HEALTHCARE: '醫療照護', MANUFACTURING: '精密製造', SERVICE_OTHER: '服務 / 其他' };
    var totalInd = Object.keys(report.byIndustry).reduce(function (acc, k) { return acc + report.byIndustry[k]; }, 0) || 1;
    var indBars = Object.keys(report.byIndustry).map(function (k) {
      var v = report.byIndustry[k];
      var pct = Math.round((v / totalInd) * 100);
      return '<div class="bar-chart-row"><div class="bar-chart-labels"><span>' + indLabels[k] + '</span><span>' + v + ' 單 (' + pct + '%)</span></div><div class="bar-chart-track"><div class="bar-chart-fill" style="width:' + pct + '%;"></div></div></div>';
    }).join('');

    var reasonKeys = Object.keys(report.byReason);
    var reasonBars = reasonKeys.length === 0
      ? '<div class="tiny-muted">尚無結案問卷數據</div>'
      : reasonKeys.map(function (rk) {
          var v = report.byReason[rk];
          var pct = Math.round((v / Math.max(1, report.completedCount)) * 100);
          return '<div class="bar-chart-row"><div class="bar-chart-labels"><span>' + esc(rk) + '</span><span>' + v + ' 單</span></div><div class="bar-chart-track"><div class="bar-chart-fill coral" style="width:' + pct + '%;"></div></div></div>';
        }).join('');

    var tagTotal = (report.positiveTags.PATIENT + report.positiveTags.PUNCTUAL + report.positiveTags.SAFE_DETAIL) || 1;
    var tagBars = [
      { label: '🛡️ 安全細節滿分 (SAFE_DETAIL)', count: report.positiveTags.SAFE_DETAIL },
      { label: '⏱️ 準時可靠 (PUNCTUAL)', count: report.positiveTags.PUNCTUAL },
      { label: '💛 超有耐心 (PATIENT)', count: report.positiveTags.PATIENT }
    ].map(function (item) {
      var pct = Math.round((item.count / tagTotal) * 100);
      return '<div class="bar-chart-row"><div class="bar-chart-labels"><span>' + item.label + '</span><span>' + item.count + ' 次 (' + pct + '%)</span></div><div class="bar-chart-track"><div class="bar-chart-fill amber" style="width:' + pct + '%;"></div></div></div>';
    }).join('');

    // Q6 偽門價位分佈
    var priceTotal = (fd.priceDistribution['200_300'] + fd.priceDistribution['300_450'] + fd.priceDistribution['450_PLUS']) || 1;
    var fdBars = [
      { label: '$200–$300 / hr', val: fd.priceDistribution['200_300'] },
      { label: '$300–$450 / hr', val: fd.priceDistribution['300_450'] },
      { label: '$450+ / hr', val: fd.priceDistribution['450_PLUS'] }
    ].map(function (row) {
      var pct = Math.round((row.val / priceTotal) * 100);
      return '<div class="bar-chart-row"><div class="bar-chart-labels"><span>' + row.label + '</span><span>' + row.val + ' 票</span></div><div class="bar-chart-track"><div class="bar-chart-fill purple" style="width:' + pct + '%;"></div></div></div>';
    }).join('');

    // 法務 Audit Log 過濾
    var filteredLogs = state.legalAuditLogs.filter(function (l) {
      if (state.ui.auditFilter === 'ALL') return true;
      return l.actionType === state.ui.auditFilter;
    }).slice(0, 40);

    var auditRows = filteredLogs.map(function (log) {
      return (
        '<div class="audit-item ' + esc(log.actionType) + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
            '<div><span class="audit-badge ' + esc(log.actionType) + '">' + esc(log.ruleCode) + ' · ' + esc(log.actionType) + '</span><b>' + esc(log.actorRole) + '</b></div>' +
            '<span class="tiny-muted">' + esc(formatClockTime(log.timestamp)) + '</span>' +
          '</div>' +
          '<div style="color:#1E293B;line-height:1.45;">' + esc(log.detail) + '</div>' +
          '<div class="tiny-muted" style="margin-top:3px;">法源：' + esc(log.legalBasis) + '</div>' +
        '</div>'
      );
    }).join('');

    return (
      celebrationBanner +
      '<div class="cockpit-kpi-grid">' +
        '<div class="kpi-card"><div class="kpi-label">區域已完成單數（目標 50 單）</div><div class="kpi-value">' + report.completedCount + ' / 50</div><div class="kpi-sub">' + esc(report.regionName) + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">累計挽回企業出勤工時</div><div class="kpi-value" style="color:#059669;">' + report.totalSavedHours + ' hrs</div><div class="kpi-sub">平均每單挽回 ' + report.avgSavedHours + ' 小時 · 約保留 NT$ ' + report.estimatedProductivityNTD.toLocaleString() + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Q6 空間偽門去重點擊率 (UV CTR)</div><div class="kpi-value" style="color:#D97706;">' + fd.ctrPercentText + '</div><div class="kpi-sub">點擊 ' + fd.uniqueClicks + ' UV / 瀏覽 ' + fd.uniqueViews + ' UV（門檻 &gt;15% ' + (fd.isPhase2Ready ? '🟢 已達標' : '🟡 觀測中') + '）</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">C1–C9 法務與 3-A 合規狀態</div><div class="kpi-value" style="color:' + (compliance.allowed ? '#10B981' : '#EF4444') + ';">' + (compliance.allowed ? '100% 合規' : '異常警示') + '</div><div class="kpi-sub">已攔截違規 ' + report.blockedCount + ' 次 · 24h遮罩 ' + report.maskExecutedCount + ' 次 · 0 平台代收</div></div>' +
      '</div>' +

      '<div class="cockpit-panel">' +
        '<div class="panel-title-row"><h3 class="panel-title">🆘 營運人工兜底救援派單台 (Ops Manual Intervention)</h3><span class="badge-pill blue">累計人工介入救援：' + report.opsInterventionCount + ' 單</span></div>' +
        opsHtml +
      '</div>' +

      '<div class="cockpit-panel">' +
        '<div class="panel-title-row"><h3 class="panel-title">📈 50 單企業 HR 實績戰報（4 大核心維度）</h3><span class="badge-pill green">' + esc(report.hrTargetCluster) + '</span></div>' +
        '<div class="hr-dimensions-grid">' +
          '<div class="hr-dim-card"><div class="hr-dim-title"><span>維度 1｜出勤挽回工時 &amp; 產業分佈</span><span class="badge-pill green">' + report.totalSavedHours + ' hr</span></div>' + indBars + '</div>' +
          '<div class="hr-dim-card"><div class="hr-dim-title"><span>維度 2｜無後援突發事由 &amp; 熱點</span><span class="badge-pill red">熱點圖</span></div>' + reasonBars + '<div class="chip-grid" style="margin-top:8px;">' + report.landmarks.map(function (lm) { return '<span class="badge-pill gray">📍 ' + esc(lm) + '</span>'; }).join('') + '</div></div>' +
          '<div class="hr-dim-card"><div class="hr-dim-title"><span>維度 3｜ESG 家庭友善正向回饋</span><span class="badge-pill amber">' + report.coffeeUnlockedCount + ' 位滿咖啡券</span></div>' + tagBars + '</div>' +
          '<div class="hr-dim-card"><div class="hr-dim-title"><span>維度 4｜100% 法務與 3-A 零風險稽核</span><span class="badge-pill green">Zero-Tolerance</span></div>' +
            '<div style="font-size:12px;line-height:1.7;color:#334155;">' +
              '<div>✅ <b>C1/C2/C3 硬鎖攔截次數：</b>' + report.blockedCount + ' 次（100% 擋下）</div>' +
              '<div>🔒 <b>C4 24h 個資遮罩執行：</b>' + report.maskExecutedCount + ' 筆（不可逆清洗）</div>' +
              '<div>⚖️ <b>C5 承攬懲罰欄位掃描：</b>0 個違規欄位（0 扣薪/0 停權）</div>' +
              '<div>💳 <b>3-A 零代收付掃描：</b>platformCommissionRate = 0.00%</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="cockpit-two-col">' +
        '<div class="cockpit-panel">' +
          '<div class="panel-title-row"><h3 class="panel-title">🏠 Q6 空間偽門（Fake Door）即時儀表</h3><span class="badge-pill ' + (fd.isPhase2Ready ? 'green' : 'amber') + '">' + (fd.isPhase2Ready ? '🟢 >15% 可啟動空間合作' : '🟡 待衝破 15% 門檻') + '</span></div>' +
          '<div style="font-size:12px;color:#475569;margin-bottom:10px;">以 <code>buyerId</code> 嚴格去重：同位買家反覆點擊僅計 <b>1 UV</b>，杜絕灌水失真。</div>' +
          '<div class="bar-chart-row"><div class="bar-chart-labels"><span>獨立買家點擊率 CTR（門檻 15.0%）</span><span><b>' + fd.ctrPercentText + '</b> (' + fd.uniqueClicks + '/' + fd.uniqueViews + ')</span></div><div class="bar-chart-track" style="height:12px;"><div class="bar-chart-fill ' + (fd.isPhase2Ready ? '' : 'amber') + '" style="width:' + Math.min(100, Math.round(fd.ctr * 100)) + '%;"></div></div></div>' +
          '<h4 style="margin:14px 0 8px;font-size:13px;">期望加價區間分布</h4>' + fdBars +
        '</div>' +

        '<div class="cockpit-panel">' +
          '<div class="panel-title-row">' +
            '<h3 class="panel-title">⚖️ Frank 法務即時 Audit Log 流水牆</h3>' +
            '<div class="chip-grid">' +
              '<button type="button" class="choice-pill ' + (state.ui.auditFilter === 'ALL' ? 'active-mint' : '') + '" data-action="setAuditFilter" data-value="ALL">全部</button>' +
              '<button type="button" class="choice-pill ' + (state.ui.auditFilter === 'BLOCKED' ? 'active-coral' : '') + '" data-action="setAuditFilter" data-value="BLOCKED">🔴 攔截</button>' +
              '<button type="button" class="choice-pill ' + (state.ui.auditFilter === 'PASSED' ? 'active-mint' : '') + '" data-action="setAuditFilter" data-value="PASSED">🟢 放行</button>' +
              '<button type="button" class="choice-pill ' + (state.ui.auditFilter === 'MASK_EXECUTED' ? 'active-mint' : '') + '" data-action="setAuditFilter" data-value="MASK_EXECUTED">🟣 遮罩</button>' +
            '</div>' +
          '</div>' +
          '<div class="audit-stream">' + auditRows + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // =========================================================================
  // 5. 單機訪談隱藏條時的半透明右下角助理鈕
  // =========================================================================

  function renderInterviewHelper(state, interviewMenuOpen) {
    if (!state.ui.utilityCollapsed && state.ui.viewMode === 'split') return '';
    var isBuyerFocus = state.ui.viewMode === 'focus_buyer';
    var isSupplierFocus = state.ui.viewMode === 'focus_supplier';
    var waitingOrder = state.orders.find(function (o) { return o.status === 'WAIT_PROVIDER_ACCEPT'; });

    var popover = interviewMenuOpen
      ? '<div class="interview-helper-popover">' +
          '<div style="font-size:12px;font-weight:900;color:#34D399;">🎛️ 現場訪談主控小抄</div>' +
          (state.ui.utilityCollapsed ? '<button type="button" class="ctrl-btn active" data-action="toggleUtilityCollapsed">▼ 展開頂部完整控制列</button>' : '') +
          '<button type="button" class="ctrl-btn warp-btn" data-action="setViewMode" data-value="split">📱 切回雙機並排模式</button>' +
          (isBuyerFocus && waitingOrder ? '<button type="button" class="ctrl-btn active" data-action="interviewAcceptWaitingOrder">⚡ 模擬供給端立即接單</button>' : '') +
          (isBuyerFocus && waitingOrder ? '<button type="button" class="ctrl-btn warp-btn" data-action="advanceAccept5m">⏱️ 模擬5分鐘超時轉推</button>' : '') +
          (isSupplierFocus ? '<button type="button" class="ctrl-btn active" data-action="interviewSimIncomingOrder">📩 模擬買家發送新急單 (5:00)</button>' : '') +
          '<button type="button" class="ctrl-btn warp-btn" data-action="jumpTo35mWarning">⏩ 跳至第 35m 續燈提醒</button>' +
          '<button type="button" class="ctrl-btn warp-btn" data-action="advanceOrder24hMask">🔒 結案 +24h 個資遮罩</button>' +
        '</div>'
      : '';

    return popover + '<button type="button" class="interview-helper-fab" data-action="toggleInterviewMenu">🎛️ 訪談助理</button>';
  }

  root.LBDViews = {
    formatMMSS: formatMMSS,
    formatHHMMSS: formatHHMMSS,
    formatClockTime: formatClockTime,
    RING_CIRCUMFERENCE: RING_CIRCUMFERENCE,
    renderTopBar: renderTopBar,
    renderBuyerPhone: renderBuyerPhone,
    renderSupplierPhone: renderSupplierPhone,
    renderCockpit: renderCockpit,
    renderInterviewHelper: renderInterviewHelper
  };
})(typeof window !== 'undefined' ? window : globalThis);
