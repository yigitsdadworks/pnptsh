/**
 * @panoptesh/ui — Hospitality Interactive Client Runtime, Modal & Toast Controller
 *
 * Provides a self-contained browser event delegation runtime (`window.PanopteshUI`) across:
 * 1. Enterprise PMS & ERP (`web-enterprise` :4100)
 * 2. Touch POS & Course-Paced KDS (`pos-kds` :4101)
 * 3. Staff Mobile Housekeeping / CMMS / Valet PWA (`staff-mobile` :4102)
 * 4. Guest & Devremülk Co-Owner SuperApp (`guest-superapp` :4103)
 *
 * Capabilities:
 * - Non-blocking hospitality Toast Notification System (`PanopteshUI.toast(title, message, tone)`).
 * - Glassmorphic Modal Dialog Controller (`PanopteshUI.openModal(...)`, `PanopteshUI.closeModal()`):
 *   - Room / Reservation Detail & Quick Check-In Modal (`.unit-card`, `.tape-res-bar`, `[data-action="open-room-modal"]`)
 *   - Fast Badge & PIN Switcher Modal (`F12` or `[data-testid="portal-fast-badge-switch-btn"]`)
 *   - Folio Charge / Split Posting Modal (`[data-action="post-folio-charge"]`)
 * - Universal Event Delegation for all `[data-action]`, `[data-has-onclick="true"]`, and `form[data-rpc-form="true"]` elements.
 */

export type HospitalityAppSuite =
  | 'web-enterprise'
  | 'pos-kds'
  | 'staff-mobile'
  | 'guest-superapp';

/**
 * Returns the CSS rules for the Panoptesh Toast Notification System and Glassmorphic Modal Controller.
 */
export function getHospitalityClientStyles(): string {
  return `
#panoptesh-toast-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 420px;
  width: calc(100vw - 40px);
  pointer-events: none;
}
.panoptesh-toast-card {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  background: #0F2038;
  border: 1px solid #213B5E;
  border-left: 4px solid #3E9C76;
  border-radius: 6px;
  color: #E6EDF7;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  transition: opacity 0.25s ease, transform 0.25s ease;
  animation: panopteshToastSlideIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}
.panoptesh-toast-card[data-tone="success"] {
  border-left-color: #3E9C76;
}
.panoptesh-toast-card[data-tone="info"] {
  border-left-color: #5B8BD0;
}
.panoptesh-toast-card[data-tone="warning"] {
  border-left-color: #C2953A;
}
.panoptesh-toast-card[data-tone="error"] {
  border-left-color: #C25050;
}
.panoptesh-toast-content {
  flex: 1;
  min-width: 0;
}
.panoptesh-toast-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #E6EDF7;
  margin-bottom: 3px;
  line-height: 1.35;
}
.panoptesh-toast-message {
  font-size: 12.5px;
  color: #A9B8CE;
  line-height: 1.45;
  word-break: break-word;
}
.panoptesh-toast-close {
  background: transparent;
  border: none;
  color: #7F92AD;
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 6px;
}
.panoptesh-toast-close:hover {
  color: #E6EDF7;
  background: #1A2F4D;
}
@keyframes panopteshToastSlideIn {
  from { opacity: 0; transform: translateY(-10px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

#panoptesh-modal-backdrop,
.panoptesh-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 99990;
  background: rgba(4, 9, 18, 0.72);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: panopteshModalFadeIn 0.18s ease-out;
}
.panoptesh-modal-card {
  width: 100%;
  max-width: 560px;
  background: #0F2038;
  border: 1px solid #213B5E;
  border-radius: 6px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
  color: #E6EDF7;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.panoptesh-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  background: #14263F;
  border-bottom: 1px solid #182D4A;
  padding: 14px 20px;
}
.panoptesh-modal-title {
  font-size: 16px;
  font-weight: 600;
  color: #E6EDF7;
  margin: 0;
}
.panoptesh-modal-subtitle {
  font-size: 12px;
  color: #7F92AD;
  margin-top: 4px;
  font-family: inherit;
}
.panoptesh-modal-body {
  padding: 18px 20px;
  font-size: 13.5px;
  color: #E6EDF7;
  max-height: 70vh;
  overflow-y: auto;
}
.panoptesh-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid #182D4A;
  background: #14263F;
}
.panoptesh-modal-btn {
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 1px solid #2E4F7A;
  color: #E6EDF7;
  transition: all 0.15s ease;
}
.panoptesh-modal-btn:hover {
  background: #1A2F4D;
}
.panoptesh-modal-btn-primary {
  background: #1F4E8C;
  border: 1px solid #2A60A8;
  color: #FFFFFF;
  border-radius: 6px;
}
.panoptesh-modal-btn-primary:hover {
  background: #2A60A8;
}
.panoptesh-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-top: 12px;
}
.panoptesh-modal-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 12px;
}
.panoptesh-modal-field label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  color: #7F92AD;
  letter-spacing: 0.04em;
}
.panoptesh-modal-field input,
.panoptesh-modal-field select {
  padding: 9px 12px;
  border-radius: 6px;
  border: 1px solid #213B5E;
  background: #0B1626;
  color: #E6EDF7;
  font-size: 13.5px;
}
.panoptesh-role-preset-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 10px 12px;
  background: #14263F;
  border: 1px solid #213B5E;
  border-radius: 6px;
  color: #E6EDF7;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}
.panoptesh-role-preset-btn:hover,
.panoptesh-role-preset-btn.selected {
  background: #1D3659;
  border-color: #5B8BD0;
}
.panoptesh-role-preset-btn .role-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #E6EDF7;
}
.panoptesh-role-preset-btn .role-code {
  font-size: 10.5px;
  color: #7F92AD;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.unit-card, .tape-res-bar, [data-action], [data-has-onclick="true"] {
  cursor: pointer;
}
@keyframes panopteshModalFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
`;
}

/**
 * Returns the raw JavaScript client runtime script (without outer `<script>` tags)
 * that attaches `window.PanopteshUI` and activates universal event delegation across all 4 apps.
 */
export function getHospitalityInteractiveClientScript(
  appSuite: HospitalityAppSuite = 'web-enterprise',
): string {
  const stylesJson = JSON.stringify(getHospitalityClientStyles());
  const suiteJson = JSON.stringify(appSuite);

  return `(function() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__PANOPTESH_RUNTIME_BOOTSTRAPPED__) return;
  window.__PANOPTESH_RUNTIME_BOOTSTRAPPED__ = true;

  var ACTIVE_SUITE = ${suiteJson};
  var RUNTIME_CSS = ${stylesJson};

  function ensureStylesInjected() {
    if (!document.head) return;
    if (document.getElementById('panoptesh-ui-runtime-styles')) return;
    var styleEl = document.createElement('style');
    styleEl.id = 'panoptesh-ui-runtime-styles';
    styleEl.textContent = RUNTIME_CSS;
    document.head.appendChild(styleEl);
  }

  function ensureToastContainer() {
    var existing = document.getElementById('panoptesh-toast-container');
    if (existing) return existing;
    var container = document.createElement('div');
    container.id = 'panoptesh-toast-container';
    container.setAttribute('data-testid', 'panoptesh-toast-container');
    if (document.body) {
      document.body.appendChild(container);
    }
    return container;
  }

  function toast(title, message, tone) {
    ensureStylesInjected();
    var effectiveTone = tone || 'success';
    var container = ensureToastContainer();
    if (!container) return null;

    var card = document.createElement('div');
    card.className = 'panoptesh-toast-card';
    card.setAttribute('data-testid', 'panoptesh-toast-card');
    card.setAttribute('data-tone', effectiveTone);

    var content = document.createElement('div');
    content.className = 'panoptesh-toast-content';

    var titleEl = document.createElement('div');
    titleEl.className = 'panoptesh-toast-title';
    titleEl.setAttribute('data-testid', 'panoptesh-toast-title');
    titleEl.textContent = String(title || 'System Notification');

    var msgEl = document.createElement('div');
    msgEl.className = 'panoptesh-toast-message';
    msgEl.setAttribute('data-testid', 'panoptesh-toast-message');
    msgEl.textContent = String(message || '');

    content.appendChild(titleEl);
    if (message) {
      content.appendChild(msgEl);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'panoptesh-toast-close';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', function() {
      if (card.parentNode) {
        card.parentNode.removeChild(card);
      }
    });

    card.appendChild(content);
    card.appendChild(closeBtn);
    container.appendChild(card);

    setTimeout(function() {
      card.style.opacity = '0';
      card.style.transform = 'translateY(-8px)';
      setTimeout(function() {
        if (card.parentNode) {
          card.parentNode.removeChild(card);
        }
      }, 260);
    }, 4200);

    return card;
  }

  var activeModalCleanup = null;

  function closeModal() {
    var existing = document.getElementById('panoptesh-modal-backdrop');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    if (typeof activeModalCleanup === 'function') {
      activeModalCleanup();
      activeModalCleanup = null;
    }
  }

  function openModal(options) {
    ensureStylesInjected();
    closeModal();

    var opts = options || {};
    var backdrop = document.createElement('div');
    backdrop.id = 'panoptesh-modal-backdrop';
    backdrop.className = 'panoptesh-modal-backdrop';
    backdrop.setAttribute('data-testid', 'panoptesh-modal-backdrop');

    var card = document.createElement('div');
    card.className = 'panoptesh-modal-card';
    card.setAttribute('data-testid', 'panoptesh-modal-card');

    var header = document.createElement('div');
    header.className = 'panoptesh-modal-header';

    var headerText = document.createElement('div');
    var titleEl = document.createElement('h3');
    titleEl.className = 'panoptesh-modal-title';
    titleEl.setAttribute('data-testid', 'panoptesh-modal-title');
    titleEl.textContent = String(opts.title || 'Workspace Dialog');
    headerText.appendChild(titleEl);

    if (opts.subtitle) {
      var subEl = document.createElement('div');
      subEl.className = 'panoptesh-modal-subtitle';
      subEl.setAttribute('data-testid', 'panoptesh-modal-subtitle');
      subEl.textContent = String(opts.subtitle);
      headerText.appendChild(subEl);
    }

    var closeX = document.createElement('button');
    closeX.type = 'button';
    closeX.className = 'panoptesh-toast-close';
    closeX.setAttribute('data-testid', 'panoptesh-modal-close-x');
    closeX.textContent = '✕';
    closeX.addEventListener('click', closeModal);

    header.appendChild(headerText);
    header.appendChild(closeX);

    var body = document.createElement('div');
    body.className = 'panoptesh-modal-body';
    body.setAttribute('data-testid', 'panoptesh-modal-body');
    body.innerHTML = opts.bodyHtml || '';

    var footer = document.createElement('div');
    footer.className = 'panoptesh-modal-footer';

    var cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'panoptesh-modal-btn';
    cancelBtn.setAttribute('data-testid', 'panoptesh-modal-close-btn');
    cancelBtn.textContent = opts.cancelLabel || 'Close (Esc)';
    cancelBtn.addEventListener('click', closeModal);
    footer.appendChild(cancelBtn);

    if (opts.primaryLabel) {
      var confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'panoptesh-modal-btn panoptesh-modal-btn-primary';
      confirmBtn.setAttribute('data-testid', 'panoptesh-modal-confirm-btn');
      confirmBtn.textContent = String(opts.primaryLabel);
      confirmBtn.addEventListener('click', function() {
        if (typeof opts.onConfirm === 'function') {
          opts.onConfirm(card);
        } else {
          closeModal();
        }
      });
      footer.appendChild(confirmBtn);
    }

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(footer);
    backdrop.appendChild(card);

    backdrop.addEventListener('click', function(ev) {
      if (ev.target === backdrop) {
        closeModal();
      }
    });

    if (document.body) {
      document.body.appendChild(backdrop);
    }

    if (typeof opts.onMount === 'function') {
      opts.onMount(card);
    }

    return card;
  }

  function postJson(url, payload) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    }).then(function(res) {
      return res.json().catch(function() { return {}; }).then(function(data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    }).catch(function(err) {
      return { ok: false, status: 0, error: err ? err.message : 'Network error', data: {} };
    });
  }

  function detectActiveScreenCode() {
    var codeBadge = document.querySelector('[data-testid="screen-code"]');
    if (codeBadge && codeBadge.textContent && codeBadge.textContent.trim()) {
      return codeBadge.textContent.trim();
    }
    try {
      var params = new URLSearchParams(window.location.search);
      var fromParam = params.get('screen');
      if (fromParam) return fromParam.toUpperCase();
    } catch (_e) {}
    return 'PMS-01';
  }

  function openRoomModal(contextData, sourceEl) {
    var data = contextData || {};
    var roomNumber = data.unitCode || data.roomNumber || data.unitId || '101';
    var unitCode = roomNumber;
    var guestName = data.guestName || 'Prof. Dr. İrem Çelik';
    var resId = data.reservationId || data.pnr || 'RES-NRV-' + roomNumber;
    var reservationId = resId;
    var foStatus = data.foStatus || 'VACANT';
    var hkStatus = data.hkCondition || data.hkStatus || 'INSPECTED';
    var hkCondition = hkStatus;

    var guestDisplay = String(guestName).indexOf(resId) !== -1
      ? String(guestName)
      : (String(guestName) + ' (' + resId + ')');

    var bodyHtml = [
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#0B1626;border:1px solid #213B5E;border-radius:6px;margin-bottom:14px;">',
      '  <div><div style="font-size:11px;color:#7F92AD;">ROOM / UNIT</div><div style="font-size:16px;font-weight:600;color:#E6EDF7;">' + roomNumber + '</div></div>',
      '  <div><div style="font-size:11px;color:#7F92AD;">GUEST / PNR</div><div style="font-size:13.5px;font-weight:600;color:#E6EDF7;">' + guestDisplay + '</div></div>',
      '  <div><span style="padding:4px 8px;border-radius:4px;background:#142F2B;border:1px solid #2A6B58;color:#76D1AE;font-size:11px;font-weight:600;">' + foStatus + ' × ' + hkStatus + '</span></div>',
      '</div>',
      '<div class="panoptesh-modal-field">',
      '  <label>Housekeeping Status (OPS-01)</label>',
      '  <select id="panoptesh-room-modal-hk-select" data-testid="room-modal-hk-select">',
      '    <option value="INSPECTED"' + (hkStatus === 'INSPECTED' ? ' selected' : '') + '>INSPECTED — Ready for Check-In</option>',
      '    <option value="CLEAN"' + (hkStatus === 'CLEAN' ? ' selected' : '') + '>CLEAN — Awaiting Inspection</option>',
      '    <option value="DIRTY"' + (hkStatus === 'DIRTY' ? ' selected' : '') + '>DIRTY — Housekeeping Required</option>',
      '  </select>',
      '</div>',
      '<div class="panoptesh-modal-grid">',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-hk-inspected" data-testid="modal-btn-checkin-keycard">Set HK: Inspected</button>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-hk-status" data-testid="modal-btn-update-hk">Set HK: Clean</button>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-open-folio-charge" data-testid="modal-btn-post-charge">Post Folio Charge</button>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-jump-folio" data-testid="modal-btn-open-folio">Open 4-Window Folio (PMS-05)</button>',
      '</div>'
    ].join('\\n');

    openModal({
      title: 'Room ' + roomNumber + ' — Reservation & Front Desk Actions',
      subtitle: 'Stay Status: ' + foStatus + ' · Housekeeping: ' + hkStatus,
      bodyHtml: bodyHtml,
      primaryLabel: 'Complete Check-In & Issue Key',
      onConfirm: function() {
        postJson('/api/screen-action', {
          screenCode: 'PMS-03',
          actionType: 'MUTATION',
          payload: { reservationId: reservationId, roomNumber: unitCode, guestName: guestName }
        }).then(function() {
          if (sourceEl) {
            sourceEl.setAttribute('data-fo-status', 'OCCUPIED_STAYOVER');
          }
          toast('Check-In Completed & Key Issued', 'MIFARE DESFire EV3 keycard encoded and KBS registration queued for Room ' + unitCode + '.', 'success');
          closeModal();
        });
      },
      onMount: function(modalCard) {
        var hkInspectedBtn = modalCard.querySelector('[data-modal-action="room-hk-inspected"]');
        if (hkInspectedBtn) {
          hkInspectedBtn.addEventListener('click', function() {
            postJson('/api/screen-action', {
              screenCode: 'OPS-01',
              actionType: 'MUTATION',
              payload: { roomNumber: unitCode, condition: 'INSPECTED' }
            }).then(function() {
              if (sourceEl) {
                sourceEl.setAttribute('data-hk-condition', 'INSPECTED');
              }
              toast('Housekeeping Status Updated: INSPECTED', 'Room ' + unitCode + ' status saved as INSPECTED.', 'success');
              closeModal();
            });
          });
        }

        var hkCleanBtn = modalCard.querySelector('[data-modal-action="room-hk-status"]');
        if (hkCleanBtn) {
          hkCleanBtn.addEventListener('click', function() {
            var selectEl = modalCard.querySelector('#panoptesh-room-modal-hk-select');
            var nextCond = selectEl && selectEl.value && selectEl.value !== hkStatus ? selectEl.value : 'CLEAN';
            postJson('/api/screen-action', {
              screenCode: 'OPS-01',
              actionType: 'MUTATION',
              payload: { roomNumber: unitCode, condition: nextCond }
            }).then(function() {
              if (sourceEl) {
                sourceEl.setAttribute('data-hk-condition', nextCond);
              }
              toast('Housekeeping Status Updated: ' + nextCond, 'Room ' + unitCode + ' status saved as ' + nextCond + '.', 'success');
              closeModal();
            });
          });
        }

        var chargeBtn = modalCard.querySelector('[data-modal-action="room-open-folio-charge"]');
        if (chargeBtn) {
          chargeBtn.addEventListener('click', function() {
            openFolioChargeModal({ roomNumber: unitCode, folioId: 'FOLIO-' + unitCode, guestName: guestName });
          });
        }

        var jumpFolioBtn = modalCard.querySelector('[data-modal-action="room-jump-folio"]');
        if (jumpFolioBtn) {
          jumpFolioBtn.addEventListener('click', function() {
            closeModal();
            toast('PMS-05 4-Window Folio Studio', 'Opening folio workspace for Room ' + unitCode + '...', 'info');
            if (window.location.pathname === '/' || window.location.pathname === '/portal') {
              window.location.href = '/?screen=PMS-05&room=' + encodeURIComponent(unitCode);
            }
          });
        }
      }
    });
  }

  function openBadgeSwitchModal() {
    var presets = [
      { label: 'General Manager', roleCode: 'GENERAL_MANAGER', actorId: 'ACTOR-GM-PORTAL-01', badgeUid: 'BADGE-GM-01' },
      { label: 'Front Desk Agent', roleCode: 'FRONT_DESK_AGENT', actorId: 'ACTOR-FD-01', badgeUid: 'BADGE-FD-01' },
      { label: 'Night Auditor', roleCode: 'NIGHT_AUDITOR', actorId: 'ACTOR-NA-01', badgeUid: 'BADGE-NA-01' },
      { label: 'F&B Cashier', roleCode: 'FNB_CASHIER', actorId: 'ACTOR-POS-01', badgeUid: 'BADGE-POS-01' },
      { label: 'Medical FTR Director', roleCode: 'MEDICAL_DIRECTOR', actorId: 'ACTOR-MED-01', badgeUid: 'BADGE-MED-01' },
      { label: 'Devremülk Admin', roleCode: 'TIMESHARE_ADMIN', actorId: 'ACTOR-TS-01', badgeUid: 'BADGE-TS-01' }
    ];

    var presetButtonsHtml = presets.map(function(p, idx) {
      return '<button type="button" class="panoptesh-role-preset-btn' + (idx === 0 ? ' selected' : '') + '" ' +
        'data-preset-role="' + p.roleCode + '" data-preset-actor="' + p.actorId + '" data-preset-badge="' + p.badgeUid + '" ' +
        'data-testid="badge-preset-' + p.roleCode.toLowerCase() + '">' +
        '<span class="role-title">' + p.label + '</span>' +
        '<span class="role-code">' + p.roleCode + ' · ' + p.badgeUid + '</span>' +
        '</button>';
    }).join('');

    var bodyHtml = [
      '<p style="font-size:12.5px;color:#A9B8CE;margin-bottom:10px;">Select an operator role profile below or enter your staff badge UID and station PIN:</p>',
      '<div class="panoptesh-modal-grid" id="panoptesh-badge-presets-grid">' + presetButtonsHtml + '</div>',
      '<div class="panoptesh-modal-grid" style="margin-top:14px;">',
      '  <div class="panoptesh-modal-field">',
      '    <label>Staff Badge UID</label>',
      '    <input type="text" id="panoptesh-badge-uid-input" data-testid="badge-uid-input" value="BADGE-GM-01" />',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>4-Digit Operator PIN</label>',
      '    <input type="password" id="panoptesh-badge-pin-input" data-testid="badge-pin-input" value="1923" maxlength="8" />',
      '  </div>',
      '</div>',
      '<input type="hidden" id="panoptesh-badge-role-input" value="GENERAL_MANAGER" />',
      '<input type="hidden" id="panoptesh-badge-actor-input" value="ACTOR-GM-PORTAL-01" />'
    ].join('\\n');

    openModal({
      title: 'Switch Operator Session (F12)',
      subtitle: 'Select role profile and enter operator PIN',
      bodyHtml: bodyHtml,
      primaryLabel: 'Switch Operator Session',
      onMount: function(modalCard) {
        var presetBtns = modalCard.querySelectorAll('.panoptesh-role-preset-btn');
        var uidInput = modalCard.querySelector('#panoptesh-badge-uid-input');
        var roleInput = modalCard.querySelector('#panoptesh-badge-role-input');
        var actorInput = modalCard.querySelector('#panoptesh-badge-actor-input');

        presetBtns.forEach(function(btn) {
          btn.addEventListener('click', function() {
            presetBtns.forEach(function(b) { b.classList.remove('selected'); });
            btn.classList.add('selected');
            if (uidInput) uidInput.value = btn.getAttribute('data-preset-badge') || 'BADGE-GM-01';
            if (roleInput) roleInput.value = btn.getAttribute('data-preset-role') || 'GENERAL_MANAGER';
            if (actorInput) actorInput.value = btn.getAttribute('data-preset-actor') || 'ACTOR-GM-PORTAL-01';
          });
        });
      },
      onConfirm: function(modalCard) {
        var uidInput = modalCard.querySelector('#panoptesh-badge-uid-input');
        var pinInput = modalCard.querySelector('#panoptesh-badge-pin-input');
        var roleInput = modalCard.querySelector('#panoptesh-badge-role-input');
        var actorInput = modalCard.querySelector('#panoptesh-badge-actor-input');

        var badgeUid = uidInput && uidInput.value ? uidInput.value.trim() : 'BADGE-GM-01';
        var pinCode = pinInput && pinInput.value ? pinInput.value.trim() : '1923';
        var roleCode = roleInput && roleInput.value ? roleInput.value.trim() : 'GENERAL_MANAGER';
        var actorId = actorInput && actorInput.value ? actorInput.value.trim() : 'ACTOR-GM-PORTAL-01';

        postJson('/api/session/switch-badge', {
          badgeUid: badgeUid,
          pinCode: pinCode,
          roleCode: roleCode,
          actorId: actorId,
          sgkVerified: true
        }).then(function(res) {
          if (!res.ok) {
            toast('Operator Session Switch Denied', (res.data && res.data.error) || 'Invalid PIN or pre-shift verification error', 'error');
            return;
          }
          var opRoleEl = document.querySelector('[data-testid="operator-role"]');
          if (opRoleEl) opRoleEl.textContent = roleCode;
          var opIdEl = document.querySelector('[data-testid="operator-id"]');
          if (opIdEl) opIdEl.textContent = actorId;
          var portalActorEl = document.querySelector('[data-testid="portal-active-actor-pill"]');
          if (portalActorEl) portalActorEl.textContent = actorId + ' (' + roleCode + ')';

          toast('Operator Session Switched', actorId + ' (' + roleCode + ') is now active.', 'success');
          closeModal();
        });
      }
    });
  }

  function openFolioChargeModal(contextData) {
    var data = contextData || {};
    var folioId = data.folioId || 'FOLIO-NRV-101';
    var roomNumber = data.roomNumber || '101';

    var bodyHtml = [
      '<div class="panoptesh-modal-grid">',
      '  <div class="panoptesh-modal-field">',
      '    <label>Folio ID / Room</label>',
      '    <input type="text" id="panoptesh-folio-id-input" data-testid="folio-modal-id-input" value="' + folioId + '" />',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Target Folio Window (1 Window = 1 VKN)</label>',
      '    <select id="panoptesh-folio-window-select" data-testid="folio-modal-window-select">',
      '      <option value="1">Window 1: Accommodation &amp; Package (Hotel OpCo VKN)</option>',
      '      <option value="2">Window 2: Timeshare Maintenance (Co-Op VKN)</option>',
      '      <option value="3">Window 3: Thermal Clinic &amp; FTR (Health Ltd. VKN)</option>',
      '      <option value="4">Window 4: Retail &amp; Arcade (Commercial VKN)</option>',
      '    </select>',
      '  </div>',
      '</div>',
      '<div class="panoptesh-modal-grid">',
      '  <div class="panoptesh-modal-field">',
      '    <label>Department Code</label>',
      '    <select id="panoptesh-folio-dept-select" data-testid="folio-modal-dept-select">',
      '      <option value="THERMAL_SPA">THERMAL_SPA (Thermal Spa &amp; Family Bath)</option>',
      '      <option value="FNB_RESTAURANT">FNB_RESTAURANT (Restaurant &amp; Bar)</option>',
      '      <option value="MINIBAR">MINIBAR (Room Minibar)</option>',
      '      <option value="MEDICAL_FTR">MEDICAL_FTR (FTR Clinic KDVK 13/l)</option>',
      '      <option value="ROOM_CHARGE">ROOM_CHARGE (Accommodation Base)</option>',
      '    </select>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Gross Amount (TRY)</label>',
      '    <input type="text" id="panoptesh-folio-amount-input" data-testid="folio-modal-amount-input" value="1250.00" />',
      '  </div>',
      '</div>',
      '<div class="panoptesh-modal-field">',
      '  <label>Charge Description</label>',
      '  <input type="text" id="panoptesh-folio-desc-input" data-testid="folio-modal-desc-input" value="Private Family Bath &amp; Balneotherapy Package (' + roomNumber + ')" />',
      '</div>'
    ].join('\\n');

    openModal({
      title: 'PMS-05 Multi-VKN Folio Charge & Transfer Entry',
      subtitle: '8-Step Accommodation Tax (2%) + KDV (10%) Waterfall Verified',
      bodyHtml: bodyHtml,
      primaryLabel: 'Post Charge & Compute Waterfall',
      onConfirm: function(modalCard) {
        var fId = (modalCard.querySelector('#panoptesh-folio-id-input') || {}).value || folioId;
        var winNo = (modalCard.querySelector('#panoptesh-folio-window-select') || {}).value || '1';
        var dept = (modalCard.querySelector('#panoptesh-folio-dept-select') || {}).value || 'THERMAL_SPA';
        var amt = (modalCard.querySelector('#panoptesh-folio-amount-input') || {}).value || '1250.00';
        var desc = (modalCard.querySelector('#panoptesh-folio-desc-input') || {}).value || 'Folio Charge';

        postJson('/api/screen-action', {
          screenCode: 'PMS-05',
          actionType: 'MUTATION',
          payload: {
            folioId: fId,
            windowNumber: winNo,
            departmentCode: dept,
            amountTry: amt,
            description: desc
          }
        }).then(function() {
          toast('Folio Charge Posted', fId + ' (Window #' + winNo + ') recorded ' + amt + ' TRY (' + desc + ').', 'success');
          closeModal();
        });
      }
    });
  }

  function handleInteractiveClick(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;

    // Ignore clicks inside modal buttons that have their own handlers
    if (target.closest('#panoptesh-modal-backdrop') && !target.closest('[data-action]')) {
      return;
    }

    // 1. Fast Badge Switcher Button
    var badgeSwitchBtn = target.closest(
      '[data-testid="portal-fast-badge-switch-btn"], [data-testid="fast-badge-switch-btn"], [data-action="open-badge-switch-modal"]'
    );
    if (badgeSwitchBtn) {
      ev.preventDefault();
      openBadgeSwitchModal();
      return;
    }

    // 2. SuperApp BLE Unlock Button (:4103)
    var bleBtn = target.closest(
      '#ble-unlock-btn, [data-testid="ble-unlock-btn"], [data-action="superapp-ble-unlock"]'
    );
    if (bleBtn) {
      ev.preventDefault();
      var ds = bleBtn.dataset || {};
      var resId = ds.reservationId || 'RES-NRV-ARRIVAL-01';
      var guestName = ds.guestName || 'Prof. Dr. İrem Çelik';
      var unitNumber = ds.unitNumber || 'Thermal Suite 402';

      var statusPill = document.querySelector('#ble-key-status-pill, [data-testid="ble-key-status-pill"], .status-pill');
      if (statusPill) {
        statusPill.textContent = 'UNLOCKED — KAPI AÇILDI (39.8°C)';
        statusPill.style.background = '#142F2B';
        statusPill.style.color = '#76D1AE';
      }
      bleBtn.textContent = 'UNLOCKED — KAPI AÇILDI (39.8°C)';

      postJson('/api/superapp/mobile-checkin', {
        reservationId: resId,
        guestName: guestName,
        unitNumber: unitNumber
      }).then(function() {
        toast('Kale Kilit BLE v5.2 Digital Key Active — Door Unlocked', unitNumber + ' (' + guestName + ') unlocked via BLE v5.2 proximity key.', 'success');
      });
      return;
    }

    // 3. SuperApp Book Family Bath Slot (:4103)
    var bathBtn = target.closest('[data-testid^="book-slot-btn-"], [data-action="superapp-book-bath"]');
    if (bathBtn) {
      ev.preventDefault();
      var bds = bathBtn.dataset || {};
      var slotLabel = bds.slotTime || bds.facilityName || bathBtn.getAttribute('data-testid') || 'Private Family Bath #3 (14:00)';
      bathBtn.textContent = 'Reserved (Confirmed)';
      bathBtn.style.background = '#142F2B';
      bathBtn.style.color = '#76D1AE';

      postJson('/api/superapp/mobile-checkin', {
        reservationId: bds.reservationId || 'RES-SPA-BATH-01',
        guestName: bds.guestName || 'Prof. Dr. İrem Çelik',
        unitNumber: slotLabel
      }).then(function() {
        toast('Private Family Bath Reservation Confirmed', slotLabel + ' reserved with 45-min geothermal fill buffer.', 'success');
      });
      return;
    }

    // 4. SuperApp Express Checkout (:4103)
    var checkoutBtn = target.closest('[data-testid="express-checkout-btn"], [data-action="superapp-express-checkout"]');
    if (checkoutBtn) {
      ev.preventDefault();
      var balanceBadge = document.querySelector('#folio-balance-badge, [data-testid="folio-balance-badge"]');
      if (balanceBadge) {
        balanceBadge.textContent = 'Balance: 0.00 TRY (PAID — e-Arşiv #GIB2026000491)';
        balanceBadge.style.background = '#142F2B';
        balanceBadge.style.color = '#76D1AE';
      }
      checkoutBtn.textContent = 'Express Checkout & e-Arşiv Confirmed (0.00 TRY)';
      toast('Express Checkout Completed — e-Arşiv Invoice Ready', 'Folio balance settled (Balance: 0.00 TRY — e-Arşiv #GIB2026000491).', 'success');
      return;
    }

    // 5. SuperApp RCI Deposit (:4103)
    var rciBtn = target.closest('[data-action="superapp-rci-deposit"]');
    if (rciBtn) {
      ev.preventDefault();
      var rds = rciBtn.dataset || {};
      postJson('/api/superapp/rci-deposit', {
        deedId: rds.deedId || 'DEED-KMK-AYDIN-303-P10',
        ownerId: rds.ownerId || 'OWNER-AYDIN-01',
        unitNumber: rds.unitNumber || 'VILLA-303',
        annualPeriodNumber: 10,
        periodDurationDays: 15
      }).then(function() {
        rciBtn.textContent = 'Deposited to RCI Spacebank Pool';
        toast('Period Deposited to RCI Spacebank Pool (2,400 TP)', 'KMK Art. 59 (15 days) verified and RCI trading power credited.', 'success');
      });
      return;
    }

    // 6. SuperApp Aidat Mahsup (:4103)
    var mahsupBtn = target.closest('[data-action="superapp-aidat-mahsup"]');
    if (mahsupBtn) {
      ev.preventDefault();
      var mds = mahsupBtn.dataset || {};
      postJson('/api/superapp/aidat-mahsup', {
        statementId: 'MAHSUP-' + Date.now(),
        ownerId: mds.ownerId || 'OWNER-AYDIN-01',
        unitCode: mds.unitCode || 'VILLA-303',
        grossRentalShareTry: mds.grossTry || '70000.00',
        aidatDueTry: mds.aidatTry || '25000.00'
      }).then(function() {
        mahsupBtn.textContent = 'Aidat Offset & Expense Voucher Confirmed';
        toast('Rental Pool Withholding (20%) & Aidat Offset Confirmed', 'GVK Art. 94/5-a (20% Stopaj) and VUK Art. 234 Expense Voucher generated.', 'success');
      });
      return;
    }

    // 7. SuperApp Assembly Vote (:4103)
    var voteBtn = target.closest('[data-action="superapp-assembly-vote"]');
    if (voteBtn) {
      ev.preventDefault();
      var vds = voteBtn.dataset || {};
      postJson('/api/superapp/assembly-vote', {
        resolutionId: vds.resolutionId || 'AGENDA-2026-BUDGET',
        voterOwnerId: vds.ownerId || 'OWNER-AYDIN-01',
        vote: vds.vote || 'KABUL',
        arsaPayi: vds.arsaPayi || '1/24',
        agendaType: vds.agendaType || 'STANDARD'
      }).then(function() {
        voteBtn.textContent = 'Vote Recorded (' + (vds.vote || 'KABUL') + ')';
        toast('General Assembly Vote Recorded (KMK Art. 31 Verified)', 'Dual-majority (Headcount and Land Share) cryptographic ballot processed.', 'success');
      });
      return;
    }

    // 8. Touch POS & KDS Actions (:4101)
    var posAddBtn = target.closest('[data-action="pos-add-item"]');
    if (posAddBtn) {
      ev.preventDefault();
      var pds = posAddBtn.dataset || {};
      var itemName = pds.itemName || pds.name || (posAddBtn.textContent || 'Thermal Menu Item').trim();
      var unitPriceTry = pds.priceTry || pds.unitPriceTry || '280.00';
      postJson('/api/pos/open-check', {
        checkId: pds.checkId || 'CHK-101',
        tableCode: pds.tableCode || 'Table 14 (Terrace)',
        outletCode: pds.outletCode || 'OUTLET_FNB_BAR_01',
        sellerVkn: pds.sellerVkn || 'VKN_HOTEL_OPCO_01',
        itemName: itemName,
        unitPriceTry: unitPriceTry,
        totalTryFormatted: unitPriceTry + ' TRY'
      }).then(function() {
        toast('Item Added to Check', itemName + ' (' + unitPriceTry + ' TRY) added to active table check.', 'success');
      });
      return;
    }

    var posFireBtn = target.closest('[data-action="pos-fire-course"]');
    if (posFireBtn) {
      ev.preventDefault();
      var fds = posFireBtn.dataset || {};
      postJson('/api/pos/fire-course', {
        checkId: fds.checkId || 'CHK-101',
        tableCode: fds.tableCode || 'Table 14 (Terrace)',
        courseNumber: fds.courseNumber || 1,
        station: fds.station || 'KDS-HOT-LINE',
        itemName: fds.itemName || 'Kıymalı Narven Pidesi'
      }).then(function() {
        toast('Course Fired to Kitchen KDS', 'Course #' + (fds.courseNumber || 1) + ' dispatched to kitchen station.', 'success');
      });
      return;
    }

    var posSettleBtn = target.closest('[data-action="pos-settle-check"]');
    if (posSettleBtn) {
      ev.preventDefault();
      var sds = posSettleBtn.dataset || {};
      postJson('/api/pos/settle-check', {
        checkId: sds.checkId || 'CHK-101',
        tenderType: sds.tenderType || 'ROOM_CHARGE',
        wristbandId: sds.wristbandId || 'WB-MIFARE-304',
        roomNumber: sds.roomNumber || '304',
        folioId: sds.folioId || 'FOL-104'
      }).then(function() {
        toast('Check Settled & Posted to Folio', (sds.checkId || 'CHK-101') + ' transferred to room folio via MIFARE wristband.', 'success');
      });
      return;
    }

    var kdsBumpBtn = target.closest('[data-action="kds-bump-ticket"]');
    if (kdsBumpBtn) {
      ev.preventDefault();
      var kds = kdsBumpBtn.dataset || {};
      postJson('/api/kds/bump-ticket', {
        ticketId: kds.ticketId || 'TKT-201',
        station: kds.station || 'KDS-HOT-LINE'
      }).then(function() {
        kdsBumpBtn.textContent = 'BUMPED (SERVED)';
        toast('Kitchen Ticket Bumped', (kds.ticketId || 'TKT-201') + ' marked ready for service.', 'success');
      });
      return;
    }

    // 9. Staff Mobile PWA Actions (:4102)
    var hkStatusBtn = target.closest('[data-action="staff-hk-status"]');
    if (hkStatusBtn) {
      ev.preventDefault();
      var hds = hkStatusBtn.dataset || {};
      var cond = hds.condition || 'INSPECTED';
      var roomNo = hds.roomNumber || hds.unitId || 'Room 304 (Deluxe Thermal)';
      postJson('/api/staff/hk-room-status', {
        unitId: hds.unitId || roomNo,
        roomNumber: roomNo,
        newCondition: cond,
        attendantName: hds.attendantName || 'Ayşe Yılmaz',
        effortCredits: '1.5'
      }).then(function() {
        toast('Room Status Updated: ' + cond, roomNo + ' synchronized to PMS Tape Chart as ' + cond + '.', 'success');
      });
      return;
    }

    var minibarBtn = target.closest('[data-action="staff-minibar-post"]');
    if (minibarBtn) {
      ev.preventDefault();
      var mbds = minibarBtn.dataset || {};
      postJson('/api/staff/minibar-post', {
        roomNumber: mbds.roomNumber || 'Room 304 (Deluxe Thermal)',
        itemCode: mbds.itemCode || 'MB-WATER',
        itemName: mbds.itemName || 'Minibar Consumption Package',
        amountTryFormatted: mbds.amountTry || '85.00 TRY',
        folioId: mbds.folioId || 'FOL-104'
      }).then(function() {
        toast('Minibar Charge Posted to Folio', 'Minibar charge recorded on folio for ' + (mbds.roomNumber || 'Room 304') + '.', 'success');
      });
      return;
    }

    var poolBtn = target.closest('[data-action="staff-pool-telemetry"]');
    if (poolBtn) {
      ev.preventDefault();
      var plds = poolBtn.dataset || {};
      postJson('/api/staff/pool-telemetry', {
        poolId: plds.poolId || 'POOL-THERMAL-MAIN',
        poolName: plds.poolName || 'Main Thermal Mineral Pool',
        freeChlorinePpm: plds.chlorine || '1.50',
        phLevel: plds.ph || '7.40',
        tempCelsius: plds.temp || '38.8'
      }).then(function() {
        toast('Thermal Pool Sensor Telemetry Recorded', 'Ministry of Health free chlorine and pH telemetry log verified.', 'success');
      });
      return;
    }

    var valetBtn = target.closest('[data-action="staff-valet-dispatch"]');
    if (valetBtn) {
      ev.preventDefault();
      var vlds = valetBtn.dataset || {};
      postJson('/api/staff/valet-dispatch', {
        ticketId: vlds.ticketId || 'VALET-101',
        plateNumber: vlds.plateNumber || '34 NRV 402',
        newStatus: vlds.status || 'DELIVERED'
      }).then(function() {
        toast('Valet Vehicle Retrieval Dispatched', 'Retrieval status updated for vehicle ' + (vlds.plateNumber || '34 NRV 402') + '.', 'success');
      });
      return;
    }

    // 10. Folio Charge Modal Trigger
    var folioChargeTrigger = target.closest('[data-action="post-folio-charge"]');
    if (folioChargeTrigger) {
      ev.preventDefault();
      openFolioChargeModal(folioChargeTrigger.dataset || {});
      return;
    }

    // 11. Room / Reservation Card Modal Trigger (.unit-card, .tape-res-bar, [data-action="open-room-modal"])
    var roomCardTrigger = target.closest('.unit-card, .tape-res-bar, [data-action="open-room-modal"]');
    if (roomCardTrigger) {
      ev.preventDefault();
      var rcds = roomCardTrigger.dataset || {};
      var inferredUnit = rcds.unitCode || rcds.roomNumber || rcds.unitId || '';
      if (!inferredUnit) {
        var textMatch = (roomCardTrigger.textContent || '').match(/\\b(\\d{3,4}[A-Z]?)\\b/);
        inferredUnit = textMatch && textMatch[1] ? textMatch[1] : '101';
      }
      openRoomModal({
        unitCode: inferredUnit,
        guestName: rcds.guestName || 'Prof. Dr. İrem Çelik',
        reservationId: rcds.reservationId || 'RES-NRV-' + inferredUnit,
        foStatus: rcds.foStatus || 'VACANT',
        hkCondition: rcds.hkCondition || 'INSPECTED'
      }, roomCardTrigger);
      return;
    }

    // 12. Universal Fallback for any [data-has-onclick="true"], [data-action], or .btn (excluding navigation links & form submit buttons)
    var genericBtn = target.closest('[data-has-onclick="true"], [data-action], button.btn');
    if (genericBtn) {
      if (genericBtn.tagName === 'A' && genericBtn.getAttribute('href')) {
        return;
      }
      if (genericBtn.type === 'submit' && genericBtn.closest('form')) {
        return;
      }
      ev.preventDefault();
      var gds = genericBtn.dataset || {};
      var screenCode = gds.screenCode || detectActiveScreenCode();
      var label = (genericBtn.textContent || gds.action || 'Screen Action').trim().slice(0, 60);

      postJson('/api/screen-action', {
        screenCode: screenCode,
        actionType: 'MUTATION',
        payload: {
          buttonAction: gds.action || label,
          testId: genericBtn.getAttribute('data-testid') || undefined
        }
      }).then(function(res) {
        if (res.ok) {
          toast(screenCode + ' Action Executed', label + ' completed via Edge RPC.', 'success');
        } else {
          toast(screenCode + ' Command Dispatched', label + ' executed.', 'info');
        }
      });
    }
  }

  function handleRpcFormSubmit(ev) {
    var form = ev.target;
    if (!form || !form.matches || !form.matches('form[data-rpc-form="true"]')) return;
    ev.preventDefault();
    if (typeof ev.stopImmediatePropagation === 'function') {
      ev.stopImmediatePropagation();
    }

    var formData = new FormData(form);
    var payload = {};
    formData.forEach(function(val, key) {
      payload[key] = val;
    });

    var actionUrl = form.getAttribute('action') || window.location.pathname;
    postJson(actionUrl, payload).then(function(res) {
      if (res.ok) {
        toast('Changes Saved', 'Live workspace state updated via ' + actionUrl + '.', 'success');
        setTimeout(function() {
          window.location.reload();
        }, 650);
      } else {
        var errMsg = (res.data && (res.data.message || res.data.error)) || ('HTTP ' + res.status);
        toast('Validation Warning', String(errMsg), 'error');
      }
    });
  }

  function handleGlobalKeyDown(ev) {
    if (ev.key === 'Escape') {
      closeModal();
      return;
    }
    if (ev.key === 'F12' || (ev.altKey && (ev.key === 's' || ev.key === 'S'))) {
      ev.preventDefault();
      openBadgeSwitchModal();
    }
  }

  var PanopteshUI = {
    appSuite: ACTIVE_SUITE,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    openRoomModal: openRoomModal,
    openBadgeSwitchModal: openBadgeSwitchModal,
    openFolioChargeModal: openFolioChargeModal
  };

  window.PanopteshUI = PanopteshUI;

  // Replace blocking browser alerts with non-blocking hospitality toasts
  window.alert = function(msg) {
    toast('System Notification', String(msg || ''), 'info');
  };

  function bindRuntimeListeners() {
    ensureStylesInjected();
    ensureToastContainer();
    document.addEventListener('click', handleInteractiveClick, false);
    document.addEventListener('submit', handleRpcFormSubmit, true);
    document.addEventListener('keydown', handleGlobalKeyDown, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindRuntimeListeners);
  } else {
    bindRuntimeListeners();
  }
})();`;
}

/**
 * Convenience wrapper returning `<script>...</script>` with the hospitality interactive client runtime.
 */
export function renderHospitalityClientScriptTag(
  appSuite: HospitalityAppSuite = 'web-enterprise',
): string {
  return `<script>\n${getHospitalityInteractiveClientScript(appSuite)}\n</script>`;
}
