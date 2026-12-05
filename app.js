/**
 * 人生後援系統 Phase 1 MVP — 控制器、1Hz 虛擬心搏、事件委派與離線語音合成
 * Zero-Build / file:// compatible
 */
(function (root) {
  'use strict';

  var LBD = root.LBDState;
  var Views = root.LBDViews;

  var topBarMount = document.getElementById('top-bar-mount');
  var toastMount = document.getElementById('toast-mount');
  var dualPhonesStage = document.getElementById('dual-phones-stage');
  var buyerPhoneMount = document.getElementById('buyer-phone-mount');
  var supplierPhoneMount = document.getElementById('supplier-phone-mount');
  var syncBridgeEl = document.querySelector('.sync-bridge');
  var cockpitMount = document.getElementById('cockpit-mount');
  var interviewHelperMount = document.getElementById('interview-helper-mount');

  var interviewMenuOpen = false;
  var lastRenderedToastId = null;
  var toastHideTimer = null;
  var audioCtx = null;
  var audioCadenceTimer = null;
  var activeAudioProviderId = null;
  var isImeComposing = false;

  // =========================================================================
  // 1. 離線 Web Audio API 溫和音效與 15 秒語音波形模擬
  // =========================================================================

  function ensureAudioCtx() {
    try {
      var Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function playTone(freq, durationSec, type, volume) {
    var ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(volume || 0.05, ctx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (durationSec || 0.25));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (durationSec || 0.25) + 0.02);
    } catch (e) {}
  }

  function playChime(kind) {
    if (kind === 'urgent') {
      playTone(659.25, 0.16, 'triangle', 0.06);
      setTimeout(function () { playTone(880.0, 0.24, 'triangle', 0.06); }, 160);
    } else if (kind === 'success') {
      playTone(523.25, 0.15, 'sine', 0.05);
      setTimeout(function () { playTone(659.25, 0.15, 'sine', 0.05); }, 120);
      setTimeout(function () { playTone(783.99, 0.28, 'sine', 0.05); }, 240);
    }
  }

  function syncAudioPlayback(state) {
    var playingId = state.ui.audioPlayingProviderId;
    if (playingId === activeAudioProviderId) return;

    if (audioCadenceTimer) {
      clearInterval(audioCadenceTimer);
      audioCadenceTimer = null;
    }
    activeAudioProviderId = playingId;
    if (!playingId) return;

    var prov = state.providers.find(function (p) { return p.id === playingId; });
    var maxSec = prov ? Number(prov.voiceIntroDurationSec || 15) : 15;
    var notes = [392.0, 440.0, 493.88, 523.25, 440.0, 392.0, 523.25, 587.33];
    var step = 0;

    playTone(notes[0], 0.22, 'sine', 0.04);
    audioCadenceTimer = setInterval(function () {
      var st = LBD.getState();
      if (!st.ui.audioPlayingProviderId || st.ui.audioPlayingProviderId !== playingId) {
        clearInterval(audioCadenceTimer);
        audioCadenceTimer = null;
        return;
      }
      st.ui.audioElapsedSec = Math.min(maxSec, (st.ui.audioElapsedSec || 0) + 1);
      step++;
      if (step % 2 === 0) {
        playTone(notes[(step / 2) % notes.length], 0.2, 'sine', 0.035);
      }
      if (st.ui.audioElapsedSec >= maxSec) {
        LBD.actions.toggleAudioIntro(playingId);
      } else {
        // 僅局部更新秒數標籤，不重繪整顆卡片
        var audioTimerEl = buyerPhoneMount.querySelector('[data-timer="audio-elapsed"]');
        if (audioTimerEl) {
          audioTimerEl.textContent = Views.formatMMSS(st.ui.audioElapsedSec) + '/' + maxSec + 's';
        }
      }
    }, 1000);
  }

  // =========================================================================
  // 2. 完整視圖同步與 1Hz 局部 DOM Patch（避免輸入框與 IME 中斷）
  // =========================================================================

  function applyViewModeVisibility(state) {
    var mode = state.ui.viewMode || 'split';

    if (state.ui.utilityCollapsed) {
      topBarMount.classList.add('is-collapsed');
    } else {
      topBarMount.classList.remove('is-collapsed');
    }

    if (mode === 'cockpit') {
      dualPhonesStage.classList.add('hidden');
      cockpitMount.classList.remove('hidden');
      dualPhonesStage.classList.remove('is-focus-mode');
    } else if (mode === 'focus_buyer') {
      dualPhonesStage.classList.remove('hidden');
      cockpitMount.classList.add('hidden');
      dualPhonesStage.classList.add('is-focus-mode');
      buyerPhoneMount.classList.remove('hidden');
      supplierPhoneMount.classList.add('hidden');
      if (syncBridgeEl) syncBridgeEl.classList.add('hidden');
    } else if (mode === 'focus_supplier') {
      dualPhonesStage.classList.remove('hidden');
      cockpitMount.classList.add('hidden');
      dualPhonesStage.classList.add('is-focus-mode');
      buyerPhoneMount.classList.add('hidden');
      supplierPhoneMount.classList.remove('hidden');
      if (syncBridgeEl) syncBridgeEl.classList.add('hidden');
    } else {
      dualPhonesStage.classList.remove('hidden');
      cockpitMount.classList.add('hidden');
      dualPhonesStage.classList.remove('is-focus-mode');
      buyerPhoneMount.classList.remove('hidden');
      supplierPhoneMount.classList.remove('hidden');
      if (syncBridgeEl) syncBridgeEl.classList.remove('hidden');
    }
  }

  function patchTimersInPlace(state) {
    var nowMs = LBD.getNowMs();

    var clockEl = topBarMount.querySelector('[data-timer="virtual-clock"]');
    if (clockEl) {
      clockEl.textContent = Views.formatClockTime(nowMs);
    }

    // 供給端 TTL 倒數文字與環形進度條
    var ttlEls = supplierPhoneMount.querySelectorAll('[data-timer="provider-ttl"]');
    for (var i = 0; i < ttlEls.length; i++) {
      var pid = ttlEls[i].getAttribute('data-provider-id');
      var prov = state.providers.find(function (p) { return p.id === pid; });
      if (prov) {
        ttlEls[i].textContent = Views.formatMMSS(prov.ttlRemainingSec);
      }
    }

    var ringEls = supplierPhoneMount.querySelectorAll('[data-timer="provider-ring"]');
    for (var r = 0; r < ringEls.length; r++) {
      var rpid = ringEls[r].getAttribute('data-provider-id');
      var rprov = state.providers.find(function (p) { return p.id === rpid; });
      if (rprov) {
        var ratio = Math.max(0, Math.min(1, Number(rprov.ttlRemainingSec || 0) / LBD.TTL_DURATION_SEC));
        ringEls[r].setAttribute('stroke-dashoffset', (Views.RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2));
      }
    }

    // 急單 5 分鐘倒數 (買家等待 + 供給搶單卡片)
    var activeOrder = state.buyerFlow.activeOrderId
      ? state.orders.find(function (o) { return o.id === state.buyerFlow.activeOrderId; })
      : null;
    var acceptBuyerEl = buyerPhoneMount.querySelector('[data-timer="order-accept"]');
    if (acceptBuyerEl && activeOrder) {
      acceptBuyerEl.textContent = Views.formatMMSS(activeOrder.acceptRemainingSec);
    }

    var selProv = state.providers.find(function (p) { return p.id === state.ui.selectedProviderId; });
    var acceptSuppEl = supplierPhoneMount.querySelector('[data-timer="order-accept"]');
    if (acceptSuppEl && selProv) {
      acceptSuppEl.textContent = Views.formatMMSS(selProv.acceptRemainingSec);
    }

    // 結案 24h 個資遮罩倒數
    var maskEls = document.querySelectorAll('[data-timer="order-mask-24h"]');
    for (var m = 0; m < maskEls.length; m++) {
      var compAt = Number(maskEls[m].getAttribute('data-completed-at') || 0);
      if (compAt > 0) {
        var remain = Math.max(0, (compAt + LBD.TWENTY_FOUR_HOURS_MS) - nowMs);
        var prefix = maskEls[m].textContent.indexOf('24h') >= 0 ? '24h 倒數 ' : '倒數 ';
        maskEls[m].textContent = prefix + Views.formatHHMMSS(remain);
      }
    }
  }

  function renderToast(state) {
    var t = state.ui.lastToast;
    if (!t) {
      toastMount.innerHTML = '';
      lastRenderedToastId = null;
      return;
    }
    if (t.id === lastRenderedToastId) return;
    lastRenderedToastId = t.id;

    var cls = 'toast-' + (t.type || 'info');
    toastMount.innerHTML =
      '<div class="toast-banner ' + cls + '">' +
        '<span>' + t.message.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>' +
        '<button type="button" class="toast-close" data-action="clearToast" aria-label="關閉通知">✕</button>' +
      '</div>';

    if (toastHideTimer) clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(function () {
      toastMount.innerHTML = '';
    }, 4800);
  }

  function renderFull(state, reason) {
    applyViewModeVisibility(state);

    // 保存捲動位置與目前聚焦欄位
    var buyerBody = buyerPhoneMount.querySelector('.iphone-scroll-body');
    var buyerScroll = buyerBody ? buyerBody.scrollTop : 0;
    var suppBody = supplierPhoneMount.querySelector('.iphone-scroll-body');
    var suppScroll = suppBody ? suppBody.scrollTop : 0;

    var activeEl = document.activeElement;
    var activeInBuyerText = activeEl && buyerPhoneMount.contains(activeEl) &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') &&
      activeEl.type !== 'checkbox' && activeEl.type !== 'month';

    topBarMount.innerHTML = Views.renderTopBar(state, LBD);

    // 若使用者正於買家端輸入中，不重置買家 Phone DOM 以保護中文輸入法 (IME)
    if (!(reason === 'buyer_draft_update' && activeInBuyerText)) {
      buyerPhoneMount.innerHTML = Views.renderBuyerPhone(state, LBD);
      var newBuyerBody = buyerPhoneMount.querySelector('.iphone-scroll-body');
      if (newBuyerBody) newBuyerBody.scrollTop = buyerScroll;
    }

    supplierPhoneMount.innerHTML = Views.renderSupplierPhone(state, LBD);
    var newSuppBody = supplierPhoneMount.querySelector('.iphone-scroll-body');
    if (newSuppBody) newSuppBody.scrollTop = suppScroll;

    if (state.ui.viewMode === 'cockpit') {
      cockpitMount.innerHTML = Views.renderCockpit(state, LBD);
    } else {
      cockpitMount.innerHTML = '';
    }

    interviewHelperMount.innerHTML = Views.renderInterviewHelper(state, interviewMenuOpen);
    renderToast(state);
    syncAudioPlayback(state);

    if (reason === 'order_locked' || reason === 'interview_sim_order') {
      playChime('urgent');
    } else if (reason === 'order_accepted' || reason === 'ops_intervened' || reason === 'survey_submitted') {
      playChime('success');
    }
  }

  // =========================================================================
  // 3. 全域事件委派 (Delegated Click & Input Handlers)
  // =========================================================================

  function getSelectedProviderId(state) {
    var mode = state.serviceMode || 'CHILDCARE';
    var regProviders = state.providers.filter(function (p) {
      return p.regionId === state.regionId && (p.serviceDomain || 'CHILDCARE') === mode;
    });
    var found = regProviders.find(function (p) { return p.id === state.ui.selectedProviderId; });
    return found ? found.id : (regProviders[0] ? regProviders[0].id : null);
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var val = btn.getAttribute('data-value');
    var state = LBD.getState();
    var activeProvId = getSelectedProviderId(state);

    switch (action) {
      case 'setBillingMode':
        LBD.actions.setBillingMode(val);
        break;
      case 'setServiceMode':
        interviewMenuOpen = false;
        LBD.actions.setServiceMode(val);
        break;
      case 'setViewMode':
        interviewMenuOpen = false;
        LBD.actions.setViewMode(val);
        break;
      case 'toggleUtilityCollapsed':
        interviewMenuOpen = false;
        LBD.actions.toggleUtilityCollapsed();
        break;
      case 'setClockSpeed':
        LBD.actions.setClockSpeed(Number(val));
        break;
      case 'advanceTime':
        LBD.actions.advanceTime(Number(val));
        break;
      case 'jumpTo35mWarning':
        LBD.actions.jumpTo35mWarning();
        break;
      case 'jumpTo45mAutoSleep':
        LBD.actions.jumpTo45mAutoSleep();
        break;
      case 'advanceAccept5m':
        LBD.actions.advanceAccept5m();
        break;
      case 'advanceOrder24hMask':
        LBD.actions.advanceOrder24hMask();
        break;
      case 'resetDemo':
        interviewMenuOpen = false;
        LBD.actions.resetDemo(val, true);
        break;

      // Buyer actions
      case 'setBuyerPresetChild':
        LBD.actions.setBuyerPresetChild(Number(val));
        break;
      case 'setElderMobility':
        LBD.actions.updateIntakeDraft({ elderMobilityLevel: val });
        break;
      case 'toggleElderMildDementia':
        LBD.actions.updateIntakeDraft({ hasMildDementia: !state.buyerDraft.hasMildDementia });
        break;
      case 'toggleElderInvasiveMedical':
        LBD.actions.updateIntakeDraft({ hasInvasiveMedicalNeed: !state.buyerDraft.hasInvasiveMedicalNeed });
        break;
      case 'setElderReason':
        LBD.actions.updateIntakeDraft({ elderEmergencyReason: val });
        break;
      case 'setBuyerReason':
        LBD.actions.updateIntakeDraft({ emergencyReason: val });
        break;
      case 'buyerStepChildCount':
        LBD.actions.updateIntakeDraft({
          requestChildCount: Number(state.buyerDraft.requestChildCount || 1) + Number(val)
        });
        break;
      case 'buyerStepUnder2Count':
        LBD.actions.updateIntakeDraft({
          requestUnder2Count: Number(state.buyerDraft.requestUnder2Count || 0) + Number(val)
        });
        break;
      case 'toggleBuyerFullDay':
        LBD.actions.updateIntakeDraft({ isFullDayOrNight: !state.buyerDraft.isFullDayOrNight });
        break;
      case 'setBuyerLocMode':
        LBD.actions.updateIntakeDraft({ preferredLocationMode: val });
        break;
      case 'fillSampleAllergy':
        LBD.actions.fillSampleAllergy();
        break;
      case 'submitIntakeToRadar':
        LBD.actions.submitIntakeToRadar();
        break;
      case 'backToIntake':
        LBD.actions.backToIntake();
        break;
      case 'backToRadar':
        LBD.actions.backToRadar();
        break;
      case 'setRadarLocationFilter':
        LBD.actions.setRadarLocationFilter(val);
        break;
      case 'selectProviderForCheckout':
        LBD.actions.selectProviderForCheckout(val);
        break;
      case 'toggleAudioIntro':
        ensureAudioCtx();
        LBD.actions.toggleAudioIntro(val);
        break;
      case 'setCheckoutLocation':
        LBD.actions.updateCheckoutOptions({ checkoutLocationType: val });
        break;
      case 'openFakeDoorModal':
        LBD.actions.openFakeDoorModal();
        break;
      case 'submitFakeDoorPoll':
        LBD.actions.submitFakeDoorPoll(val);
        break;
      case 'closeFakeDoorModal':
        LBD.actions.closeFakeDoorModal();
        break;
      case 'confirmAndLockOrder':
        ensureAudioCtx();
        LBD.actions.confirmAndLockOrder();
        break;
      case 'cancelWaitingOrder':
        LBD.actions.cancelWaitingOrder();
        break;
      case 'triggerOpsFallbackFromZeroSupply':
        LBD.actions.triggerOpsFallbackFromZeroSupply();
        break;
      case 'submitHrSurvey': {
        var hoursSel = document.getElementById('survey-hours-select');
        var tagSel = document.getElementById('survey-tag-select');
        LBD.actions.submitHrSurvey(val, {
          savedLeaveHours: hoursSel ? Number(hoursSel.value) : 4,
          positiveTag: tagSel ? tagSel.value : 'SAFE_DETAIL'
        });
        break;
      }
      case 'startNewBuyerOrder':
        LBD.actions.startNewBuyerOrder();
        break;
      case 'demoDirectContact': {
        toastMount.innerHTML =
          '<div class="toast-banner toast-success">' +
            '<span>✅ 1-A 純媒合政策：已開放雙方直接透過 ' + (val === 'LINE' ? 'LINE' : '電話') + ' 聯繫，平台不阻擋、不扣點！</span>' +
            '<button type="button" class="toast-close" data-action="clearToast" aria-label="關閉通知">✕</button>' +
          '</div>';
        if (toastHideTimer) clearTimeout(toastHideTimer);
        toastHideTimer = setTimeout(function () {
          toastMount.innerHTML = '';
        }, 4200);
        break;
      }

      // Supplier actions
      case 'selectActiveProvider':
        LBD.actions.selectActiveProvider(val);
        break;
      case 'setSupplierTab':
        LBD.actions.setSupplierTab(val);
        break;
      case 'toggleProviderSlot':
        LBD.actions.updateProviderDraft(activeProvId, { toggleSlot: val });
        break;
      case 'stepProvTotal': {
        var pTotal = state.providers.find(function (p) { return p.id === activeProvId; });
        if (pTotal) {
          LBD.actions.updateProviderDraft(activeProvId, {
            currentTotalChildren: Number(pTotal.currentTotalChildren || 0) + Number(val)
          });
        }
        break;
      }
      case 'stepProvUnder2': {
        var pU2 = state.providers.find(function (p) { return p.id === activeProvId; });
        if (pU2) {
          LBD.actions.updateProviderDraft(activeProvId, {
            currentUnder2Children: Number(pU2.currentUnder2Children || 0) + Number(val)
          });
        }
        break;
      }
      case 'toggleProvFullDay': {
        var pFd = state.providers.find(function (p) { return p.id === activeProvId; });
        if (pFd) {
          LBD.actions.updateProviderDraft(activeProvId, {
            currentHasFullDayOrNight: !pFd.currentHasFullDayOrNight
          });
        }
        break;
      }
      case 'toggleProvSurge': {
        var pSg = state.providers.find(function (p) { return p.id === activeProvId; });
        if (pSg) {
          LBD.actions.updateProviderDraft(activeProvId, { surgeEnabled: !pSg.surgeEnabled });
        }
        break;
      }
      case 'lightUpProvider':
        LBD.actions.lightUpProvider(activeProvId);
        break;
      case 'prepareProviderDraft':
        LBD.actions.prepareProviderDraft(activeProvId);
        break;
      case 'renewProviderLight':
        LBD.actions.renewProviderLight(activeProvId);
        break;
      case 'turnOffProviderLight':
        LBD.actions.turnOffProviderLight(activeProvId);
        break;
      case 'acceptLockedOrder':
        ensureAudioCtx();
        LBD.actions.respondToOrder(activeProvId, val, 'ACCEPT');
        break;
      case 'declineLockedOrder':
        LBD.actions.respondToOrder(activeProvId, val, 'DECLINE');
        break;
      case 'checkInOrder':
        LBD.actions.checkInOrder(activeProvId, val);
        break;
      case 'completeOrder':
        LBD.actions.completeOrder(activeProvId, val);
        break;

      // Cockpit & Interview Helper actions
      case 'interveneAssignBackup':
        LBD.actions.interveneAssignBackup(val, '營運中控台人工兜底一鍵救援');
        break;
      case 'setAuditFilter':
        LBD.actions.setAuditFilter(val);
        break;
      case 'copyHrSummary': {
        var rpt = LBD.calculateHrReport(state);
        var summary = '【人生後援系統 HR 實績戰報】\n生活圈：' + rpt.regionName + '\n完成救援單數：' + rpt.completedCount + ' / 50 單\n累計挽回工時：' + rpt.totalSavedHours + ' 小時（約保留產值 NT$ ' + rpt.estimatedProductivityNTD.toLocaleString() + '）\nQ6 空間偽門 CTR：' + rpt.fakeDoorMetrics.ctrPercentText + '\n合規狀態：100% 通過 C1–C5 硬鎖與 3-A 零代收稽核';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).then(function () {
            root.alert('已複製 HR 簡報數據摘要至剪貼簿！\n\n' + summary);
          }).catch(function () {
            root.alert(summary);
          });
        } else {
          root.alert(summary);
        }
        break;
      }
      case 'toggleInterviewMenu':
        interviewMenuOpen = !interviewMenuOpen;
        interviewHelperMount.innerHTML = Views.renderInterviewHelper(state, interviewMenuOpen);
        break;
      case 'interviewAcceptWaitingOrder': {
        var waitOrd = state.orders.find(function (o) { return o.status === 'WAIT_PROVIDER_ACCEPT'; });
        if (waitOrd) {
          LBD.actions.respondToOrder(waitOrd.providerId, waitOrd.id, 'ACCEPT');
        }
        interviewMenuOpen = false;
        break;
      }
      case 'interviewSimIncomingOrder':
        LBD.actions.interviewSimulateIncomingOrderOnSupplier();
        interviewMenuOpen = false;
        break;
      case 'clearToast':
        LBD.actions.clearToast();
        break;
    }
  });

  document.addEventListener('compositionstart', function () {
    isImeComposing = true;
  });
  document.addEventListener('compositionend', function (e) {
    isImeComposing = false;
    var el = e.target;
    if (el && el.getAttribute && el.getAttribute('data-input')) {
      handleInputControl(el, true);
    }
  });

  function handleInputControl(el, isChangeOrEnd) {
    var key = el.getAttribute('data-input');
    if (!key) return;
    switch (key) {
      case 'setRegion':
        LBD.actions.setRegion(el.value);
        break;
      case 'toggleBuyerSafetyPass':
        LBD.actions.toggleBuyerSafetyPass(el.checked);
        break;
      case 'buyerNickname':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ childNickname: el.value });
        break;
      case 'buyerBirthYM':
        LBD.actions.updateIntakeDraft({ birthYearMonth: el.value });
        break;
      case 'buyerIndustry':
        LBD.actions.updateIntakeDraft({ industryCategory: el.value });
        break;
      case 'buyerAddress':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ exactAddress: el.value });
        break;
      case 'medicalConsentChecked':
        LBD.actions.updateIntakeDraft({ medicalConsentChecked: el.checked });
        break;
      case 'buyerAllergies':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ allergies: el.value });
        break;
      case 'buyerMedicalNotes':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ medicalNotes: el.value });
        break;
      case 'playmateParentPresentConfirmed':
        LBD.actions.updateCheckoutOptions({ playmateParentPresentConfirmed: el.checked });
        break;
      case 'playmateNoMedicalBathConfirmed':
        LBD.actions.updateCheckoutOptions({ playmateNoMedicalBathConfirmed: el.checked });
        break;
      case 'elderNickname':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ elderNickname: el.value });
        break;
      case 'emergencyContactName':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ emergencyContactName: el.value });
        break;
      case 'emergencyContactPhone':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ emergencyContactPhone: el.value });
        break;
      case 'preferredHospital':
        if (!isImeComposing) LBD.actions.updateIntakeDraft({ preferredHospital: el.value });
        break;
      case 'elderEmergency119Consent':
        LBD.actions.updateIntakeDraft({ elderEmergency119Consent: el.checked });
        break;
      case 'elderNonInstitutionalConfirmed':
        LBD.actions.updateCheckoutOptions({ elderNonInstitutionalConfirmed: el.checked });
        break;
      case 'elderNoMedicalConfirmed':
        LBD.actions.updateCheckoutOptions({ elderNoMedicalConfirmed: el.checked });
        break;
      case 'toggleMorningWindow':
        LBD.actions.toggleMorningWindowSimulated(el.checked);
        break;
    }
  }

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'month') return;
    handleInputControl(el, false);
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    handleInputControl(el, true);
  });

  // =========================================================================
  // 4. 訂閱狀態、啟動 1Hz 心搏與跨分頁同步
  // =========================================================================

  LBD.subscribe(function (state, reason) {
    if (reason === 'tick_timer') {
      patchTimersInPlace(state);
      return;
    }
    renderFull(state, reason);
  });

  root.addEventListener('storage', function (e) {
    if (e.key === LBD.STORAGE_KEY) {
      LBD.actions.reloadFromStorage();
    }
  });

  // 初始渲染
  renderFull(LBD.getState(), 'init');

  // 1Hz 實時心搏
  setInterval(function () {
    LBD.actions.tick(1);
  }, 1000);

})(window);
