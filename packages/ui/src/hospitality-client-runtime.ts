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

import { UI_ACTION_RPC_REGISTRY } from './ui-action-registry.js';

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
  top: auto;
  bottom: 20px;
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
  background: var(--surface-overlay, #151922);
  border: 1px solid var(--border-subtle, rgba(255,255,255,0.11));
  border-left: 3px solid var(--status-ok, #22C55E);
  border-radius: var(--radius-md, 10px);
  color: var(--text-primary, #F3F5F8);
  box-shadow: var(--shadow-elevated, 0 12px 32px rgba(0, 0, 0, 0.55));
  font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  transition: opacity 0.25s ease, transform 0.25s ease;
  animation: panopteshToastSlideIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}
.panoptesh-toast-card[data-tone="success"] {
  border-left-color: var(--status-ok, #22C55E);
}
.panoptesh-toast-card[data-tone="info"] {
  border-left-color: var(--status-info, #38BDF8);
}
.panoptesh-toast-card[data-tone="warning"] {
  border-left-color: var(--status-warn, #F59E0B);
}
.panoptesh-toast-card[data-tone="error"] {
  border-left-color: var(--status-danger, #F43F5E);
}
.panoptesh-toast-content {
  flex: 1;
  min-width: 0;
}
.panoptesh-toast-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary, #F3F5F8);
  margin-bottom: 3px;
  line-height: 1.35;
}
.panoptesh-toast-message {
  font-size: 12.5px;
  color: var(--text-secondary, #9CA5B4);
  line-height: 1.45;
  word-break: break-word;
}
.panoptesh-toast-close {
  background: transparent;
  border: none;
  color: var(--text-muted, #687385);
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 6px;
}
.panoptesh-toast-close:hover {
  color: var(--text-primary, #F3F5F8);
  background: var(--surface-3, #1E2430);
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
  background: var(--nv-overlay, rgba(5, 7, 10, 0.78));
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
  background: var(--surface-overlay, #151922);
  border: 1px solid var(--border-subtle, rgba(255,255,255,0.11));
  border-radius: var(--radius-lg, 14px);
  box-shadow: var(--shadow-elevated, 0 16px 48px rgba(0, 0, 0, 0.65));
  color: var(--text-primary, #F3F5F8);
  overflow: hidden;
  font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
}
.panoptesh-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  background: var(--surface-1, #11141B);
  border-bottom: 1px solid var(--border-hairline, rgba(255,255,255,0.065));
  padding: 14px 20px;
}
.panoptesh-modal-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #F3F5F8);
  margin: 0;
}
.panoptesh-modal-subtitle {
  font-size: 12px;
  color: var(--text-muted, #687385);
  margin-top: 4px;
  font-family: inherit;
}
.panoptesh-modal-body {
  padding: 18px 20px;
  font-size: 13.5px;
  color: var(--text-primary, #F3F5F8);
  max-height: 70vh;
  overflow-y: auto;
}
.panoptesh-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid var(--border-hairline, rgba(255,255,255,0.065));
  background: var(--surface-1, #11141B);
}
.panoptesh-modal-btn {
  padding: 8px 16px;
  border-radius: var(--radius-sm, 6px);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  background: var(--surface-2, #171B24);
  border: 1px solid var(--border-subtle, rgba(255,255,255,0.11));
  color: var(--text-primary, #F3F5F8);
  transition: all 0.15s ease;
}
.panoptesh-modal-btn:hover {
  background: var(--surface-3, #1E2430);
}
.panoptesh-modal-btn-primary {
  background: var(--accent-primary, #2DD4BF);
  border: 1px solid var(--accent-primary, #2DD4BF);
  color: var(--text-inverse, #090B0F);
  font-weight: 600;
  border-radius: var(--radius-sm, 6px);
}
.panoptesh-modal-btn-primary:hover {
  background: var(--accent-primary-hv, #14B8A6);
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
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary, #9CA5B4);
}
.panoptesh-modal-field input,
.panoptesh-modal-field select {
  padding: 9px 12px;
  border-radius: var(--radius-sm, 6px);
  border: 1px solid var(--border-subtle, rgba(255,255,255,0.11));
  background: var(--surface-2, #171B24);
  color: var(--text-primary, #F3F5F8);
  font-size: 13.5px;
}
.panoptesh-role-preset-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 10px 12px;
  background: var(--surface-2, #171B24);
  border: 1px solid var(--border-hairline, rgba(255,255,255,0.065));
  border-radius: var(--radius-sm, 6px);
  color: var(--text-primary, #F3F5F8);
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}
.panoptesh-role-preset-btn:hover,
.panoptesh-role-preset-btn.selected {
  background: var(--surface-3, #1E2430);
  border-color: var(--accent-primary, #2DD4BF);
}
.panoptesh-role-preset-btn .role-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary, #F3F5F8);
}
.panoptesh-role-preset-btn .role-code {
  font-size: 11px;
  color: var(--text-muted, #687385);
  font-family: var(--font-mono, ui-monospace, monospace);
}
.unit-card, .tape-res-bar, [data-action], [data-has-onclick="true"] {
  cursor: pointer;
}
.tape-bar-dragging {
  opacity: 0.65;
  outline: 2px dashed var(--accent-primary, #2DD4BF);
  background-color: var(--accent-cobalt-bg, rgba(59,130,246,0.14)) !important;
  border-color: var(--accent-cobalt, #3B82F6) !important;
  color: var(--text-primary, #F3F5F8) !important;
  cursor: grabbing !important;
  box-shadow: var(--shadow-elevated);
}
.tape-drop-target-hover {
  background-color: var(--surface-3, #1E2430) !important;
  outline: 2px solid var(--accent-primary, #2DD4BF);
  border-color: var(--accent-primary, #2DD4BF) !important;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}
.tape-horizon-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background-color: var(--surface-2, #171B24);
  border: 1px solid var(--border-hairline, rgba(255,255,255,0.065));
  border-radius: var(--radius-sm, 6px);
  color: var(--text-primary, #F3F5F8);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 11.5px;
}
.folio-line-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.sharer-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  background-color: var(--surface-2, #171B24);
  border: 1px solid var(--border-hairline, rgba(255,255,255,0.065));
  border-radius: 4px;
  color: var(--text-primary, #F3F5F8);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 10.5px;
  font-weight: 600;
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
    var roomNumber = data.unitCode || data.roomNumber || data.unitId || '';
    var unitCode = roomNumber;
    var guestName = data.guestName || '';
    var resId = data.reservationId || data.pnr || '';
    var reservationId = resId;
    var foStatus = data.foStatus || 'VACANT';
    var hkStatus = data.hkCondition || data.hkStatus || 'INSPECTED';
    var hkCondition = hkStatus;

    var guestDisplay = guestName
      ? (resId && String(guestName).indexOf(resId) === -1
          ? (String(guestName) + ' (' + resId + ')')
          : String(guestName))
      : (resId || '—');

    var bodyHtml = [
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--surface-2, #F7F5F0);border:1px solid var(--border-subtle, #E6E0D5);border-radius:6px;margin-bottom:14px;">',
      '  <div><div style="font-size:11px;color:var(--text-muted, #6B655D);">ROOM / UNIT</div><div style="font-size:16px;font-weight:600;color:var(--text-primary, #1C1A17);">' + roomNumber + '</div></div>',
      '  <div><div style="font-size:11px;color:var(--text-muted, #6B655D);">GUEST / PNR</div><div style="font-size:13.5px;font-weight:600;color:var(--text-primary, #1C1A17);">' + guestDisplay + '</div></div>',
      '  <div><span style="padding:4px 8px;border-radius:4px;background:#EBF5F0;border:1px solid #1E4D45;color:#1E4D45;font-size:11px;font-weight:600;">' + foStatus + ' × ' + hkStatus + '</span></div>',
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
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-edit-guest-profile" data-action="open-guest-profile-modal" data-testid="modal-btn-edit-guest-profile">Edit Guest Profile &amp; Sharers</button>',
      '  <div style="display:flex;gap:6px;">',
      '    <button type="button" class="panoptesh-modal-btn" style="flex:1;" data-modal-action="room-resize-minus" data-action="resize-stay-minus" data-testid="modal-btn-resize-stay-minus">Stay -1d</button>',
      '    <button type="button" class="panoptesh-modal-btn" style="flex:1;" data-modal-action="room-resize-plus" data-action="resize-stay-plus" data-testid="modal-btn-resize-stay-plus">Stay +1d</button>',
      '  </div>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-checkout" data-testid="modal-btn-checkout">Check-Out Stay</button>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-no-show" data-testid="modal-btn-no-show">Mark No-Show</button>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-early-late-fee" data-testid="modal-btn-early-late-fee">Post Early CI / Late CO Fee</button>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-reissue-keycard" data-testid="modal-btn-reissue-keycard">Revoke &amp; Re-Encode Keycard</button>',
      '</div>',
      '<div class="panoptesh-modal-field" style="margin-top:8px;display:flex;gap:6px;align-items:flex-end;">',
      '  <div style="flex:1;"><label for="room-modal-move-target">Room Move Target Unit (Vacant + Inspected)</label><select id="room-modal-move-target" data-modal-field="moveTargetUnitId" data-testid="room-modal-move-target-select"><option value="">Loading available inspected units...</option></select></div>',
      '  <button type="button" class="panoptesh-modal-btn" data-modal-action="room-move" data-testid="modal-btn-room-move">Room Move</button>',
      '</div>'
    ].join('\\n');

    openModal({
      title: 'Room ' + roomNumber + ' — Reservation & Front Desk Actions',
      subtitle: 'Stay Status: ' + foStatus + ' · Housekeeping: ' + hkStatus,
      bodyHtml: bodyHtml + '<div class="field-row" style="margin-top:8px"><label for="room-modal-tckn">TCKN / Passport (KBS Required)</label><input id="room-modal-tckn" data-modal-field="tcknOrPassport" type="text" placeholder="11-digit TCKN or Passport No" required /></div><div class="field-row" style="margin-top:8px"><label for="room-modal-gender">Gender (KBS Law 1774) *</label><select id="room-modal-gender" data-modal-field="gender" required><option value="">Select gender...</option><option value="M">M — Male</option><option value="F">F — Female</option></select></div>',
      primaryLabel: 'Complete Check-In & Issue Key',
      onConfirm: function(modalCard) {
        var tcknInput = modalCard && modalCard.querySelector('[data-modal-field="tcknOrPassport"]');
        var tcknVal = tcknInput && tcknInput.value ? String(tcknInput.value).trim() : '';
        var genderInput = modalCard && modalCard.querySelector('[data-modal-field="gender"]');
        var genderVal = genderInput && genderInput.value ? String(genderInput.value).trim() : '';
        if (!reservationId) {
          toast('Reservation Required', 'No reservation ID is bound to Room ' + unitCode + '.', 'error');
          return;
        }
        if (!tcknVal) {
          toast('KBS Identity Required', 'TCKN or Passport number is mandatory for front-desk check-in.', 'error');
          return;
        }
        if (!genderVal) {
          toast('KBS Identity Required', 'Guest gender (M/F) is mandatory for KBS Law 1774 check-in.', 'error');
          return;
        }
        postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/status', {
          status: 'CHECKED_IN',
          targetStatus: 'CHECKED_IN',
          reservationId: reservationId,
          roomNumber: unitCode,
          guestName: guestName,
          tcknOrPassport: tcknVal,
          gender: genderVal
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast('Check-In Rejected', String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : 'ERROR'))), 'error');
            return;
          }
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
            var targetUnitKey = data.unitId || unitCode;
            postJson('/api/core-pms/units/' + encodeURIComponent(targetUnitKey) + '/hk-status', {
              unitId: targetUnitKey,
              roomNumber: unitCode,
              hkConditionStatus: 'INSPECTED',
              nextStatus: 'INSPECTED'
            }).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('HK Update Rejected', String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : 'ERROR'))), 'error');
                return;
              }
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
            var targetUnitKey = data.unitId || unitCode;
            postJson('/api/core-pms/units/' + encodeURIComponent(targetUnitKey) + '/hk-status', {
              unitId: targetUnitKey,
              roomNumber: unitCode,
              hkConditionStatus: nextCond,
              nextStatus: nextCond
            }).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('HK Update Rejected', String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : 'ERROR'))), 'error');
                return;
              }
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
            openFolioChargeModal({ reservationId: reservationId, roomNumber: unitCode, folioId: data.folioId || (unitCode ? 'FOLIO-' + unitCode : ''), guestName: guestName });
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

        var editGuestProfileBtn = modalCard.querySelector('[data-modal-action="room-edit-guest-profile"]');
        if (editGuestProfileBtn) {
          editGuestProfileBtn.addEventListener('click', function() {
            openGuestProfileModal({
              reservationId: reservationId,
              unitId: unitCode,
              guestName: guestName
            });
          });
        }

        var resizeMinusBtn = modalCard.querySelector('[data-modal-action="room-resize-minus"]');
        if (resizeMinusBtn) {
          resizeMinusBtn.addEventListener('click', function() {
            resizeTapeChartStay(reservationId, unitCode, -1);
          });
        }

        var resizePlusBtn = modalCard.querySelector('[data-modal-action="room-resize-plus"]');
        if (resizePlusBtn) {
          resizePlusBtn.addEventListener('click', function() {
            resizeTapeChartStay(reservationId, unitCode, 1);
          });
        }

        var moveTargetSelect = modalCard.querySelector('[data-modal-field="moveTargetUnitId"]');
        if (moveTargetSelect && typeof fetch === 'function') {
          var excludeParam = data.unitId ? ('?excludeUnitId=' + encodeURIComponent(String(data.unitId))) : '';
          fetch('/api/core-pms/units/available' + excludeParam, { credentials: 'same-origin' })
            .then(function(r) { return r.json(); })
            .then(function(payload) {
              var units = (payload && Array.isArray(payload.units)) ? payload.units : [];
              moveTargetSelect.innerHTML = '';
              var placeholderOpt = document.createElement('option');
              placeholderOpt.value = '';
              placeholderOpt.textContent = units.length > 0
                ? 'Select Vacant + Inspected unit (' + units.length + ' ready)...'
                : 'No Vacant + Inspected units available';
              moveTargetSelect.appendChild(placeholderOpt);
              for (var ui = 0; ui < units.length; ui++) {
                var u = units[ui];
                var opt = document.createElement('option');
                opt.value = String(u.unitId || u.unit_id || '');
                opt.textContent = String(u.unitNumber || u.unit_number || '') + ' · ' + String(u.categoryName || u.categoryCode || 'Standard') + ' · ' + String(u.hkConditionStatus || 'INSPECTED');
                moveTargetSelect.appendChild(opt);
              }
            })
            .catch(function() {
              moveTargetSelect.innerHTML = '<option value="">Unable to load available units</option>';
            });
        }

        var moveRoomBtn = modalCard.querySelector('[data-modal-action="room-move"]');
        if (moveRoomBtn) {
          moveRoomBtn.addEventListener('click', function() {
            var targetInput = modalCard.querySelector('[data-modal-field="moveTargetUnitId"]');
            var targetUnitId = targetInput && targetInput.value ? String(targetInput.value).trim() : '';
            if (!reservationId || !targetUnitId) {
              toast('Room Move Required', 'Select a Vacant + Inspected target unit for Room Move.', 'error');
              return;
            }
            postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/move-room', {
              targetUnitId: targetUnitId,
              recalculateRate: true,
              reason: 'Front Desk Room Move from ' + unitCode
            }).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('Room Move Rejected', String(rData.message || rData.error || 'Move failed'), 'error');
                return;
              }
              toast('Room Move Completed', 'Vacated Room ' + unitCode + ' set to VACANT/DIRTY; guest moved to target unit.', 'success');
              closeModal();
            });
          });
        }

        var checkoutBtn = modalCard.querySelector('[data-modal-action="room-checkout"]');
        if (checkoutBtn) {
          checkoutBtn.addEventListener('click', function() {
            if (!reservationId) {
              toast('Check-Out Failed', 'No active reservationId on room card.', 'error');
              return;
            }
            postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/status', {
              status: 'CHECKED_OUT'
            }).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('Check-Out Rejected', String(rData.message || rData.error || 'Open folio balance or guard violation'), 'error');
                return;
              }
              if (sourceEl) {
                sourceEl.setAttribute('data-fo-status', 'VACANT');
                sourceEl.setAttribute('data-hk-condition', 'DIRTY');
              }
              toast('Check-Out Completed', 'Room ' + unitCode + ' set to VACANT/DIRTY, keys revoked & KBS exit queued.', 'success');
              closeModal();
            });
          });
        }

        var noShowBtn = modalCard.querySelector('[data-modal-action="room-no-show"]');
        if (noShowBtn) {
          noShowBtn.addEventListener('click', function() {
            if (!reservationId) {
              toast('No-Show Failed', 'No active reservationId on room card.', 'error');
              return;
            }
            postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/status', {
              status: 'NO_SHOW',
              cancellationReason: 'Marked No-Show at Front Desk'
            }).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('No-Show Rejected', String(rData.message || rData.error || 'Failed to mark No-Show'), 'error');
                return;
              }
              if (sourceEl) {
                sourceEl.setAttribute('data-fo-status', 'VACANT');
              }
              toast('Marked No-Show', 'Reservation ' + reservationId + ' marked NO_SHOW and unit released.', 'success');
              closeModal();
            });
          });
        }

        var earlyLateFeeBtn = modalCard.querySelector('[data-modal-action="room-early-late-fee"]');
        if (earlyLateFeeBtn) {
          earlyLateFeeBtn.addEventListener('click', function() {
            if (!reservationId) {
              toast('Fee Posting Failed', 'No active reservationId on room card.', 'error');
              return;
            }
            var rawAmt = window.prompt('Enter Early Check-In / Late Check-Out fee amount (TRY):', '1500');
            var amountTry = Number(rawAmt);
            if (!rawAmt || !Number.isFinite(amountTry) || amountTry <= 0) return;
            postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/early-late-fee', {
              feeType: foStatus === 'VACANT' || foStatus === 'RESERVED' ? 'EARLY_CHECKIN_FEE' : 'LATE_CHECKOUT_FEE',
              amountTry: amountTry
            }).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('Fee Posting Rejected', String(rData.message || rData.error || 'Failed to post fee'), 'error');
                return;
              }
              toast('Fee Posted to Folio', amountTry.toFixed(2) + ' TRY fee posted to W1 folio.', 'success');
            });
          });
        }

        var reissueKeyBtn = modalCard.querySelector('[data-modal-action="room-reissue-keycard"]');
        if (reissueKeyBtn) {
          reissueKeyBtn.addEventListener('click', function() {
            if (!reservationId) {
              toast('Keycard Re-Encode Failed', 'No active reservationId on room card.', 'error');
              return;
            }
            postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/reissue-keycard', {}).then(function(res) {
              var rData = (res && res.data) || {};
              if (!res || !res.ok || rData.ok === false) {
                toast('Keycard Re-Encode Rejected', String(rData.message || rData.error || 'Failed to re-encode keycard'), 'error');
                return;
              }
              toast(
                'Lost Key Revoked & Re-Encoded',
                'Revoked ' + String(rData.revokedCount || 0) + ' prior key(s); new Seq #' + String(rData.kaleKeySeqCounter || 1) + ' (' + String(rData.mifareUidHex || '') + ').',
                'success'
              );
            });
          });
        }
      }
    });
  }

  function openWalkInModal(contextData) {
    var data = contextData || {};
    var defaultDeparture = String(data.departureDate || liveTodayIso(1));
    var bodyHtml = [
      '<form id="panoptesh-walk-in-form" data-testid="walk-in-modal-form" onsubmit="return false;">',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Guest Full Name *</label>',
      '      <input type="text" name="guestName" id="panoptesh-walkin-name" data-testid="walk-in-guest-name-input" placeholder="e.g. Kerem Demir" required />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>TCKN / Passport (KBS 1774) *</label>',
      '      <input type="text" name="tcknOrPassport" id="panoptesh-walkin-tckn" data-testid="walk-in-tckn-input" placeholder="11-digit TCKN or Passport No" required />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Date of Birth (KBS 1774) *</label>',
      '      <input type="date" name="birthDate" id="panoptesh-walkin-dob" data-testid="walk-in-dob-input" required />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Gender (KBS 1774) *</label>',
      '      <select name="gender" id="panoptesh-walkin-gender" data-testid="walk-in-gender-select" required>',
      '        <option value="">Select gender...</option>',
      '        <option value="M">M — Male</option>',
      '        <option value="F">F — Female</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Citizenship</label>',
      '      <select name="citizenshipCountry" id="panoptesh-walkin-country" data-testid="walk-in-country-select" required>',
      '        <option value="" selected>—</option>',
      '        <option value="TR">TR — Turkey</option>',
      '        <option value="DE">DE — Germany</option>',
      '        <option value="GB">GB — United Kingdom</option>',
      '        <option value="RU">RU — Russia</option>',
      '        <option value="NL">NL — Netherlands</option>',
      '        <option value="US">US — United States</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Room (Vacant + Inspected) *</label>',
      '      <select name="unitId" id="panoptesh-walkin-unit" data-testid="walk-in-unit-select" required>',
      '        <option value="">Loading available inspected units...</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Departure Date *</label>',
      '      <input type="date" name="departureDate" id="panoptesh-walkin-departure" data-testid="walk-in-departure-input" value="' + defaultDeparture + '" required />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Rate Plan</label>',
      '      <select name="ratePlanId" id="panoptesh-walkin-rateplan" data-testid="walk-in-rateplan-select">',
      '        <option value="">Default Rate Plan</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field" style="display:flex;gap:8px;">',
      '      <div style="flex:1;"><label>Adults *</label><input type="number" min="1" max="8" name="adultCount" id="panoptesh-walkin-adults" data-testid="walk-in-adults-input" value="2" /></div>',
      '      <div style="flex:1;"><label>Children</label><input type="number" min="0" max="6" name="childCount" id="panoptesh-walkin-children" data-testid="walk-in-children-input" value="0" /></div>',
      '    </div>',
      '  </div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'Walk-In Express Check-In (PMS-01)',
      subtitle: 'Single-step atomic Guest Profile + Reservation + Immediate IN_HOUSE Check-In & KBS Queue',
      bodyHtml: bodyHtml,
      primaryLabel: 'Check-In Walk-In Guest',
      onMount: function(modalCard) {
        var unitSel = modalCard.querySelector('#panoptesh-walkin-unit');
        var rpSel = modalCard.querySelector('#panoptesh-walkin-rateplan');
        var depInput = modalCard.querySelector('#panoptesh-walkin-departure');
        if (typeof fetch === 'function') {
          fetch('/api/core-pms/units/available', { credentials: 'same-origin' })
            .then(function(r) { return r.json(); })
            .then(function(payload) {
              var units = (payload && Array.isArray(payload.units)) ? payload.units : [];
              if (unitSel) {
                unitSel.innerHTML = '';
                var firstOpt = document.createElement('option');
                firstOpt.value = '';
                firstOpt.textContent = units.length > 0
                  ? 'Select Vacant + Inspected unit (' + units.length + ' ready)...'
                  : 'No Vacant + Inspected units available';
                unitSel.appendChild(firstOpt);
                for (var ui = 0; ui < units.length; ui++) {
                  var u = units[ui];
                  var opt = document.createElement('option');
                  opt.value = String(u.unitId || u.unit_id || '');
                  opt.textContent = String(u.unitNumber || u.unit_number || '') + ' · ' + String(u.categoryName || u.categoryCode || 'Standard') + ' · ' + String(u.hkConditionStatus || 'INSPECTED');
                  unitSel.appendChild(opt);
                }
              }
              var ratePlans = (payload && Array.isArray(payload.ratePlans)) ? payload.ratePlans : [];
              if (rpSel && ratePlans.length > 0) {
                rpSel.innerHTML = '';
                for (var ri = 0; ri < ratePlans.length; ri++) {
                  var rp = ratePlans[ri];
                  var rpOpt = document.createElement('option');
                  rpOpt.value = String(rp.ratePlanId || '');
                  rpOpt.textContent = String(rp.ratePlanCode || '') + ' — ' + String(rp.ratePlanName || '');
                  rpSel.appendChild(rpOpt);
                }
              }
              if (depInput && payload && typeof payload.businessDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.businessDate)) {
                var nextMs = Date.parse(payload.businessDate + 'T00:00:00Z') + 86400000;
                if (Number.isFinite(nextMs)) {
                  depInput.value = new Date(nextMs).toISOString().slice(0, 10);
                }
              }
            })
            .catch(function() {
              if (unitSel) unitSel.innerHTML = '<option value="">Unable to load available units</option>';
            });
        }
      },
      onConfirm: function(modalCard) {
        var guestName = String(((modalCard.querySelector('#panoptesh-walkin-name') || {}).value || '')).trim();
        var tcknOrPassport = String(((modalCard.querySelector('#panoptesh-walkin-tckn') || {}).value || '')).trim();
        var birthDate = String(((modalCard.querySelector('#panoptesh-walkin-dob') || {}).value || '')).trim();
        var gender = String(((modalCard.querySelector('#panoptesh-walkin-gender') || {}).value || '')).trim();
        var citizenshipCountry = String(((modalCard.querySelector('#panoptesh-walkin-country') || {}).value || 'TR')).trim();
        var unitId = String(((modalCard.querySelector('#panoptesh-walkin-unit') || {}).value || '')).trim();
        var departureDate = String(((modalCard.querySelector('#panoptesh-walkin-departure') || {}).value || '')).trim();
        var ratePlanId = String(((modalCard.querySelector('#panoptesh-walkin-rateplan') || {}).value || '')).trim();
        var adultCount = parseInt(String(((modalCard.querySelector('#panoptesh-walkin-adults') || {}).value || '2')), 10) || 2;
        var childCount = parseInt(String(((modalCard.querySelector('#panoptesh-walkin-children') || {}).value || '0')), 10) || 0;

        if (!guestName) {
          toast('Guest Name Required', 'Enter the Walk-In guest full name.', 'error');
          return;
        }
        if (!tcknOrPassport || !birthDate || !gender) {
          toast('KBS 1774 Identity Required', 'TCKN/Passport, Date of Birth, and Gender are mandatory for Walk-In check-in.', 'error');
          return;
        }
        if (!unitId) {
          toast('Room Selection Required', 'Select an available Vacant + Inspected unit.', 'error');
          return;
        }

        postJson('/api/core-pms/walk-in', {
          guestName: guestName,
          tcknOrPassport: tcknOrPassport,
          birthDate: birthDate,
          gender: gender,
          citizenshipCountry: citizenshipCountry,
          unitId: unitId,
          departureDate: departureDate,
          ratePlanId: ratePlanId || undefined,
          adultCount: adultCount,
          childCount: childCount
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast('Walk-In Check-In Rejected', String(rData.message || rData.error || 'Walk-In failed'), 'error');
            return;
          }
          toast(
            'Walk-In Check-In Completed',
            'PNR ' + String(rData.pnrCode || '') + ' checked IN_HOUSE to Room ' + String(rData.assignedUnitNumber || '') + ' (KBS queued).',
            'success'
          );
          closeModal();
          if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function') {
            window.location.reload();
          }
        });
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
      '    <input type="password" id="panoptesh-badge-pin-input" data-testid="badge-pin-input" value="" placeholder="Enter operator PIN" maxlength="8" />',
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
        var pinInput = modalCard.querySelector('#panoptesh-badge-pin-input');
        var roleInput = modalCard.querySelector('#panoptesh-badge-role-input');
        var actorInput = modalCard.querySelector('#panoptesh-badge-actor-input');

        presetBtns.forEach(function(btn) {
          btn.addEventListener('click', function() {
            presetBtns.forEach(function(b) { b.classList.remove('selected'); });
            btn.classList.add('selected');
            if (uidInput) uidInput.value = btn.getAttribute('data-preset-badge') || '';
            if (pinInput) {
              pinInput.value = '';
              pinInput.focus();
            }
            if (roleInput) roleInput.value = btn.getAttribute('data-preset-role') || 'GENERAL_MANAGER';
            if (actorInput) actorInput.value = btn.getAttribute('data-preset-actor') || '';
          });
        });
      },
      onConfirm: function(modalCard) {
        var uidInput = modalCard.querySelector('#panoptesh-badge-uid-input');
        var pinInput = modalCard.querySelector('#panoptesh-badge-pin-input');
        var roleInput = modalCard.querySelector('#panoptesh-badge-role-input');
        var actorInput = modalCard.querySelector('#panoptesh-badge-actor-input');

        var badgeUid = uidInput && uidInput.value ? uidInput.value.trim() : 'BADGE-GM-01';
        var pinCode = pinInput && pinInput.value ? pinInput.value.trim() : '';
        if (!pinCode) {
          toast('Operator PIN Required', 'Please enter your operator PIN before switching sessions.', 'error');
          return;
        }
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

  function openShortcutsHelpModal() {
    var shortcuts = [
      { key: 'F1', label: 'Help & Keyboard Shortcuts', target: null, desc: 'Open this ERP keyboard shortcut reference' },
      { key: 'F2', label: 'Tape Chart (PMS-01)', target: '/?screen=PMS-01', desc: 'Room Rack & Reservation Timeline' },
      { key: 'F3', label: 'Reservations (PMS-02-RES)', target: '/?screen=PMS-02-RES', desc: 'CRS & Reservation Workspace' },
      { key: 'F4', label: 'Express Check-In (PMS-03)', target: '/?screen=PMS-03', desc: 'Front Desk Check-In & KBS Verification' },
      { key: 'F5', label: '4-Window Folio (PMS-05)', target: '/?screen=PMS-05', desc: 'Guest Folio Ledger & Billing Studio' },
      { key: 'F6', label: 'Housekeeping (OPS-01)', target: '/?screen=OPS-01', desc: 'Room Turnover & Inspection Board' },
      { key: 'F7', label: 'Engineering / CMMS (OPS-05)', target: '/?screen=OPS-05', desc: 'Work Orders, Pool & Geothermal Plant' },
      { key: 'F8', label: 'Service Tickets (PMS-15)', target: '/?screen=PMS-15', desc: 'Unified Guest & Dept Ticket SLA Queue' },
      { key: 'F9', label: 'Night Audit (PMS-10)', target: '/?screen=PMS-10', desc: 'End-of-Day Rollover & Trial Balance' },
      { key: 'F10', label: 'Morning Flash (EXEC-01A)', target: '/?screen=EXEC-01A', desc: 'Executive Daily Flash & KPI Summary' },
      { key: 'F11', label: 'God View Wall (EXEC-01B)', target: '/?screen=EXEC-01B', desc: 'Live PostgreSQL Executive Command Wall' },
      { key: 'F12', label: 'Fast Badge Switch', target: 'BADGE_SWITCH', desc: 'Switch active operator session & PIN' },
      { key: 'Cmd/Ctrl+K', label: 'Command Omnibox', target: null, desc: 'Search screens, reports, and tools' }
    ];
    var rowsHtml = shortcuts.map(function(s) {
      var actionCell = s.target && s.target.indexOf('/?') === 0
        ? '<a href="' + s.target + '" style="color:var(--accent-primary, #1E4D45);text-decoration:none;font-weight:600;">' + s.label + ' →</a>'
        : '<span style="color:var(--text-primary, #1C1A17);font-weight:600;">' + s.label + '</span>';
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 10px;border-bottom:1px solid var(--border-hairline, #E6E0D5);">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<kbd style="display:inline-block;min-width:44px;text-align:center;padding:2px 6px;border-radius:4px;background:var(--surface-2, #F7F5F0);border:1px solid var(--border-subtle, #D6CFC2);color:var(--text-primary, #1C1A17);font-size:11px;font-family:ui-monospace,monospace;">' + s.key + '</kbd>' +
          '<div>' + actionCell + '<div style="font-size:11px;color:var(--text-muted, #6B655D);">' + s.desc + '</div></div>' +
        '</div>' +
      '</div>';
    }).join('');
    openModal({
      title: 'ERP Portal Keyboard Shortcuts (F1–F12)',
      subtitle: 'Direct function-key navigation across core hospitality workstations',
      bodyHtml: '<div data-testid="shortcuts-help-drawer" style="border:1px solid var(--border-subtle, #E6E0D5);border-radius:6px;background:var(--surface-1, #FFFFFF);overflow:hidden;">' + rowsHtml + '</div>'
    });
  }

  function openFolioChargeModal(contextData) {
    var data = contextData || {};
    var folioId = data.folioId || '';
    var roomNumber = data.roomNumber || '';

    var bodyHtml = [
      '<div class="panoptesh-modal-grid">',
      '  <div class="panoptesh-modal-field">',
      '    <label>Folio ID / Room</label>',
      '    <input type="text" id="panoptesh-folio-id-input" data-testid="folio-modal-id-input" value="' + folioId + '" placeholder="Folio ID" />',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Target Folio Window (W1–W8 · 1 Window = 1 VKN)</label>',
      '    <select id="panoptesh-folio-window-select" data-testid="folio-modal-window-select">',
      '      <option value="1">W1 — Room &amp; Tax (Hotel OpCo VKN)</option>',
      '      <option value="2">W2 — Guest Extras / F&amp;B (Restaurants &amp; Bars)</option>',
      '      <option value="3">W3 — Thermal Spa / Medical (FTR Clinic VKN)</option>',
      '      <option value="4">W4 — Minibar / Laundry &amp; Retail Outlets</option>',
      '      <option value="5">W5 — Agency / B2B Master</option>',
      '      <option value="6">W6 — Corporate / Group Master</option>',
      '      <option value="7">W7 — Devremülk / Owner Mahsup</option>',
      '      <option value="8">W8 — Deposits / Incidental Hold</option>',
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
      '    <input type="text" id="panoptesh-folio-amount-input" data-testid="folio-modal-amount-input" value="' + String(data.amountTry || data.amount || '') + '" placeholder="0.00" />',
      '  </div>',
      '</div>',
      '<div class="panoptesh-modal-field">',
      '  <label>Charge Description</label>',
      '  <input type="text" id="panoptesh-folio-desc-input" data-testid="folio-modal-desc-input" value="' + String(data.description || '') + '" placeholder="Charge description" />',
      '</div>'
    ].join('\\n');

    openModal({
      title: 'PMS-05 Multi-VKN Folio Charge & Transfer Entry',
      subtitle: '8-Step Accommodation Tax (2%) + KDV (10%) Waterfall Verified',
      bodyHtml: bodyHtml,
      primaryLabel: 'Post Charge & Compute Waterfall',
      onConfirm: function(modalCard) {
        var fId = ((modalCard.querySelector('#panoptesh-folio-id-input') || {}).value || folioId).trim();
        var winNo = (modalCard.querySelector('#panoptesh-folio-window-select') || {}).value || '1';
        var dept = (modalCard.querySelector('#panoptesh-folio-dept-select') || {}).value || 'THERMAL_SPA';
        var amt = ((modalCard.querySelector('#panoptesh-folio-amount-input') || {}).value || '').replace(/,/g, '').trim();
        var desc = ((modalCard.querySelector('#panoptesh-folio-desc-input') || {}).value || '').trim();
        var parsedAmt = parseFloat(amt);
        if (!fId) {
          toast('Folio ID Required', 'Enter a valid Folio ID or Room Number before posting.', 'error');
          return;
        }
        if (isNaN(parsedAmt) || parsedAmt <= 0) {
          toast('Invalid Charge Amount', 'Enter a positive gross amount in TRY (> 0.00).', 'error');
          return;
        }
        if (!desc) {
          toast('Description Required', 'Enter a clear charge description for the fiscal folio ledger.', 'error');
          return;
        }

        postJson('/api/core-pms/folio/charges', {
          reservationId: data.reservationId || '',
          folioId: fId,
          roomNumber: roomNumber,
          windowNumber: parseInt(winNo, 10) || 1,
          trxCode: dept,
          departmentCode: dept,
          grossAmountTry: Number(parsedAmt.toFixed(2)),
          amountTry: parsedAmt.toFixed(2),
          description: desc
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast('Folio Charge Rejected', String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : 'ERROR'))), 'error');
            return;
          }
          toast('Folio Charge Posted', fId + ' (Window #' + winNo + ') recorded ' + amt + ' TRY (' + desc + ').', 'success');
          closeModal();
        });
      }
    });
  }

  // ==========================================================================
  // Wave 56 — Task 1: HTML5 Drag-and-Drop, Stay-Resize (±1d) & Date Horizon Panning
  // ==========================================================================
  var dragState = {
    draggedEl: null,
    reservationId: '',
    sourceUnitId: '',
    guestName: '',
    checkInDate: '',
    checkOutDate: ''
  };

  var tapeHorizonOffsetDays = 0;

  function liveTodayIso(offsetDays) {
    var d = new Date(Date.now() + ((offsetDays || 0) * 86400000));
    return d.toISOString().slice(0, 10);
  }

  function shiftIsoDateDays(isoDateStr, deltaDays) {
    var delta = parseInt(String(deltaDays || 0), 10) || 0;
    var raw = String(isoDateStr || liveTodayIso(0)).trim();
    var parts = raw.split('-');
    var now = new Date();
    var year = parseInt(parts[0] || '', 10) || now.getUTCFullYear();
    var month = (parseInt(parts[1] || '', 10) || (now.getUTCMonth() + 1)) - 1;
    var day = parseInt(parts[2] || '', 10) || now.getUTCDate();
    var utcMs = Date.UTC(year, month, day) + (delta * 86400000);
    var d = new Date(utcMs);
    var yyyy = String(d.getUTCFullYear());
    var mm = String(d.getUTCMonth() + 1);
    if (mm.length < 2) mm = '0' + mm;
    var dd = String(d.getUTCDate());
    if (dd.length < 2) dd = '0' + dd;
    return yyyy + '-' + mm + '-' + dd;
  }

  var addDaysToIsoDate = shiftIsoDateDays;

  function diffIsoDateDays(startIso, endIso) {
    var sParts = String(startIso || '').trim().split('-');
    var eParts = String(endIso || '').trim().split('-');
    if (sParts.length !== 3 || eParts.length !== 3) return 4;
    var now = new Date();
    var sUtc = Date.UTC(
      parseInt(sParts[0] || '', 10) || now.getUTCFullYear(),
      (parseInt(sParts[1] || '', 10) || (now.getUTCMonth() + 1)) - 1,
      parseInt(sParts[2] || '', 10) || now.getUTCDate()
    );
    var eUtc = Date.UTC(
      parseInt(eParts[0] || '', 10) || now.getUTCFullYear(),
      (parseInt(eParts[1] || '', 10) || (now.getUTCMonth() + 1)) - 1,
      parseInt(eParts[2] || '', 10) || now.getUTCDate()
    );
    var diff = parseInt(String((eUtc - sUtc) / 86400000), 10);
    return diff > 0 ? diff : 1;
  }

  function rebuildTapeChartTimelineRowsInDom(dateColumns, rows) {
    var cols = Array.isArray(dateColumns) ? dateColumns : [];
    var rowList = Array.isArray(rows) ? rows : [];
    if (!cols.length || !rowList.length) return 0;

    var updatedRowCount = 0;
    rowList.forEach(function(rowData) {
      if (!rowData) return;
      var unitCode = String(
        rowData.unitCode || rowData.unitNumber || rowData.unitId || ''
      ).replace(/^UNIT-[A-Z0-9]+-/, '');
      if (!unitCode) return;

      var rowEl = document.querySelector(
        'tr[data-unit-row="' + unitCode + '"], tr[data-testid="timeline-row-' + unitCode + '"]'
      );
      if (!rowEl) return;

      var existingCells = [];
      if (typeof rowEl.querySelectorAll === 'function') {
        var queriedTds = rowEl.querySelectorAll('td');
        if (queriedTds && queriedTds.length) {
          existingCells = Array.prototype.slice.call(queriedTds);
        }
      }
      if (!existingCells.length && rowEl.children && rowEl.children.length) {
        existingCells = Array.prototype.slice.call(rowEl.children);
      }

      for (var cIdx = 1; cIdx < existingCells.length; cIdx++) {
        var cellToRemove = existingCells[cIdx];
        if (cellToRemove && cellToRemove.parentNode) {
          cellToRemove.parentNode.removeChild(cellToRemove);
        } else if (cellToRemove && typeof rowEl.removeChild === 'function') {
          rowEl.removeChild(cellToRemove);
        }
      }

      var rawBookings = Array.isArray(rowData.bookings) ? rowData.bookings : [];
      var normalizedBookings = [];
      rawBookings.forEach(function(b) {
        if (!b) return;
        var bStartCol = typeof b.startCol === 'number' ? b.startCol : -1;
        var bSpanCols = typeof b.spanCols === 'number' ? b.spanCols : 0;
        if (bStartCol < 0 || bSpanCols <= 0) {
          var firstColDate = typeof cols[0] === 'string' ? cols[0] : String((cols[0] && cols[0].date) || liveTodayIso(0));
          var lastColObj = cols[cols.length - 1];
          var lastColDate = typeof lastColObj === 'string' ? lastColObj : String((lastColObj && lastColObj.date) || liveTodayIso(8));
          var windowEndExclusive = shiftIsoDateDays(lastColDate, 1);
          var ci = String(b.checkInDate || '');
          var co = String(b.checkOutDate || '');
          if (ci && co && co > firstColDate && ci < windowEndExclusive) {
            var effStart = ci > firstColDate ? ci : firstColDate;
            var effEnd = co < windowEndExclusive ? co : windowEndExclusive;
            bStartCol = ci <= firstColDate ? 0 : diffIsoDateDays(firstColDate, effStart);
            bSpanCols = diffIsoDateDays(effStart, effEnd);
          }
        }
        if (bStartCol >= 0 && bStartCol < cols.length && bSpanCols > 0) {
          normalizedBookings.push({
            resId: String(b.resId || b.reservationId || ''),
            guestName: String(b.guestName || ''),
            checkInDate: String(b.checkInDate || liveTodayIso(0)),
            checkOutDate: String(b.checkOutDate || liveTodayIso(4)),
            startCol: bStartCol,
            spanCols: bSpanCols,
            statusClass: String(b.statusClass || 'status-confirmed'),
            barLabel: String(b.barLabel || ((b.guestName || '') + (b.resId || b.reservationId ? ' · ' + (b.resId || b.reservationId) : ''))),
            metaLabel: String(b.metaLabel || '')
          });
        }
      });

      for (var colIdx = 0; colIdx < cols.length; colIdx++) {
        var colItem = cols[colIdx];
        var colDate = typeof colItem === 'string'
          ? colItem
          : String((colItem && colItem.date) || shiftIsoDateDays(liveTodayIso(0), colIdx));

        var matchingBooking = null;
        for (var bIdx = 0; bIdx < normalizedBookings.length; bIdx++) {
          if (normalizedBookings[bIdx].startCol === colIdx) {
            matchingBooking = normalizedBookings[bIdx];
            break;
          }
        }

        if (matchingBooking) {
          var span = matchingBooking.spanCols;
          if (colIdx + span > cols.length) {
            span = cols.length - colIdx;
          }
          if (span < 1) span = 1;

          var barTd = document.createElement('td');
          barTd.colSpan = span;
          barTd.setAttribute('colspan', String(span));
          barTd.className = 'tape-timeline-cell tape-booked-slot tape-bar-cell tape-drop-cell py-1';
          barTd.setAttribute('data-drop-unit', unitCode);
          barTd.setAttribute('data-drop-date', colDate);
          barTd.setAttribute('data-unit-code', unitCode);
          barTd.setAttribute('data-date', colDate);

          var barDiv = document.createElement('div');
          barDiv.className = 'tape-res-bar ' + matchingBooking.statusClass;
          barDiv.setAttribute('draggable', 'true');
          barDiv.setAttribute('data-draggable-res', 'true');
          barDiv.setAttribute('data-res-id', matchingBooking.resId);
          barDiv.setAttribute('data-reservation-id', matchingBooking.resId);
          barDiv.setAttribute('data-unit-id', unitCode);
          barDiv.setAttribute('data-room-number', unitCode);
          barDiv.setAttribute('data-guest', matchingBooking.guestName);
          barDiv.setAttribute('data-guest-name', matchingBooking.guestName);
          barDiv.setAttribute('data-checkin', matchingBooking.checkInDate);
          barDiv.setAttribute('data-checkout', matchingBooking.checkOutDate);
          barDiv.setAttribute('data-span-days', String(span));
          barDiv.setAttribute('data-span-cols', String(span));
          barDiv.setAttribute('data-testid', 'tape-res-bar-' + unitCode + '-' + matchingBooking.resId);
          barDiv.setAttribute('data-action', 'open-room-modal');

          var minusBtn = document.createElement('button');
          minusBtn.type = 'button';
          minusBtn.className = 'res-resize-handle res-resize-minus px-1 text-[10px] font-mono';
          minusBtn.setAttribute('data-action', 'resize-stay-minus');
          minusBtn.setAttribute('data-res-id', matchingBooking.resId);
          minusBtn.setAttribute('data-unit-id', unitCode);
          minusBtn.setAttribute('data-checkin', matchingBooking.checkInDate);
          minusBtn.setAttribute('data-checkout', matchingBooking.checkOutDate);
          minusBtn.textContent = '-1d';

          var titleSpan = document.createElement('span');
          titleSpan.className = 'res-bar-title';
          titleSpan.textContent = matchingBooking.barLabel;

          var metaSpan = document.createElement('span');
          metaSpan.className = 'res-bar-meta';
          metaSpan.textContent = matchingBooking.metaLabel;

          var plusBtn = document.createElement('button');
          plusBtn.type = 'button';
          plusBtn.className = 'res-resize-handle res-resize-plus px-1 text-[10px] font-mono';
          plusBtn.setAttribute('data-action', 'resize-stay-plus');
          plusBtn.setAttribute('data-res-id', matchingBooking.resId);
          plusBtn.setAttribute('data-unit-id', unitCode);
          plusBtn.setAttribute('data-checkin', matchingBooking.checkInDate);
          plusBtn.setAttribute('data-checkout', matchingBooking.checkOutDate);
          plusBtn.textContent = '+1d';

          barDiv.appendChild(minusBtn);
          barDiv.appendChild(titleSpan);
          barDiv.appendChild(metaSpan);
          barDiv.appendChild(plusBtn);
          barTd.appendChild(barDiv);
          rowEl.appendChild(barTd);

          colIdx = colIdx + span - 1;
        } else {
          var emptyTd = document.createElement('td');
          emptyTd.colSpan = 1;
          emptyTd.setAttribute('colspan', '1');
          emptyTd.className = 'tape-timeline-cell tape-empty-slot tape-drop-cell';
          emptyTd.setAttribute('data-drop-unit', unitCode);
          emptyTd.setAttribute('data-drop-date', colDate);
          emptyTd.setAttribute('data-unit-code', unitCode);
          emptyTd.setAttribute('data-date', colDate);
          emptyTd.setAttribute('data-action', 'open-room-modal');
          emptyTd.setAttribute('data-room-number', unitCode);
          var dotSpan = document.createElement('span');
          dotSpan.className = 'slot-avail-dot';
          dotSpan.textContent = '·';
          emptyTd.appendChild(dotSpan);
          rowEl.appendChild(emptyTd);
        }
      }

      updatedRowCount = updatedRowCount + 1;
    });

    return updatedRowCount;
  }

  function rebalanceTapeChartRowCells(trEl, explicitUnitCode) {
    if (!trEl) return 0;
    var unitCode = String(
      explicitUnitCode ||
      (typeof trEl.getAttribute === 'function' && trEl.getAttribute('data-unit-row')) ||
      ''
    );
    var headerEls = document.querySelectorAll('.tape-timeline-table thead th[data-date], .tape-date-header-cell');
    var headerDates = [];
    if (headerEls && typeof headerEls.forEach === 'function') {
      headerEls.forEach(function(th) {
        var d = (typeof th.getAttribute === 'function' && (th.getAttribute('data-date') || th.getAttribute('data-base-date'))) || '';
        if (d) headerDates.push(d);
      });
    }
    var totalCols = headerDates.length >= 4 ? headerDates.length : 10;

    var childList = [];
    if (trEl.children && trEl.children.length > 0) {
      for (var c = 0; c < trEl.children.length; c++) {
        childList.push(trEl.children[c]);
      }
    } else if (typeof trEl.querySelectorAll === 'function') {
      var qCells = trEl.querySelectorAll('td');
      if (qCells && typeof qCells.forEach === 'function') {
        qCells.forEach(function(td) { childList.push(td); });
      }
    }

    var timelineTds = [];
    for (var i = 0; i < childList.length; i++) {
      var tdEl = childList[i];
      var cls = String(tdEl.className || '');
      if (
        i === 0 &&
        (cls.indexOf('sticky-unit-col') !== -1 || cls.indexOf('tape-room-meta-cell') !== -1)
      ) {
        continue;
      }
      timelineTds.push(tdEl);
    }

    // If this row is a minimal mock row without timeline cells, skip destructive rebalance
    if (timelineTds.length <= 1 && childList.length <= 2) {
      return 0;
    }

    var sumSpan = 0;
    timelineTds.forEach(function(td) {
      var hasBar = false;
      var barNode = null;
      if (td.children && td.children.length > 0) {
        for (var k = 0; k < td.children.length; k++) {
          var ch = td.children[k];
          if (ch && String(ch.className || '').indexOf('tape-res-bar') !== -1) {
            hasBar = true;
            barNode = ch;
            break;
          }
        }
      } else if (typeof td.querySelector === 'function') {
        barNode = td.querySelector('.tape-res-bar');
        hasBar = Boolean(barNode);
      }

      if (!hasBar) {
        td.colSpan = 1;
        if (typeof td.setAttribute === 'function') {
          td.setAttribute('colspan', '1');
        }
        td.className = 'tape-timeline-cell tape-empty-slot tape-drop-cell';
        sumSpan += 1;
      } else {
        var barSpan =
          parseInt(
            String(
              (barNode && typeof barNode.getAttribute === 'function' && (barNode.getAttribute('data-span-cols') || barNode.getAttribute('data-span-days'))) ||
              td.colSpan ||
              (typeof td.getAttribute === 'function' && td.getAttribute('colspan')) ||
              1
            ),
            10
          ) || 1;
        if (barSpan < 1) barSpan = 1;
        if (barSpan > totalCols) barSpan = totalCols;
        td.colSpan = barSpan;
        if (typeof td.setAttribute === 'function') {
          td.setAttribute('colspan', String(barSpan));
        }
        td.className = 'tape-timeline-cell tape-booked-slot tape-bar-cell tape-drop-cell py-1';
        sumSpan += barSpan;
      }
    });

    // Remove excess empty slots when sumSpan > totalCols
    while (sumSpan > totalCols) {
      var removedEmpty = false;
      for (var rIdx = timelineTds.length - 1; rIdx >= 0; rIdx--) {
        var candidateTd = timelineTds[rIdx];
        if (String(candidateTd.className || '').indexOf('tape-empty-slot') !== -1) {
          if (candidateTd.parentNode && typeof candidateTd.parentNode.removeChild === 'function') {
            candidateTd.parentNode.removeChild(candidateTd);
          } else if (typeof candidateTd.remove === 'function') {
            candidateTd.remove();
          }
          timelineTds.splice(rIdx, 1);
          sumSpan -= 1;
          removedEmpty = true;
          break;
        }
      }
      if (!removedEmpty) {
        var lastTd = timelineTds[timelineTds.length - 1];
        if (!lastTd) break;
        var curSpan = lastTd.colSpan || 1;
        var reduceBy = Math.min(curSpan - 1, sumSpan - totalCols);
        if (reduceBy <= 0) break;
        lastTd.colSpan = curSpan - reduceBy;
        if (typeof lastTd.setAttribute === 'function') {
          lastTd.setAttribute('colspan', String(lastTd.colSpan));
        }
        sumSpan -= reduceBy;
      }
    }

    // Append empty slots when sumSpan < totalCols
    while (sumSpan < totalCols) {
      var newEmptyTd = document.createElement('td');
      newEmptyTd.colSpan = 1;
      newEmptyTd.setAttribute('colspan', '1');
      newEmptyTd.className = 'tape-timeline-cell tape-empty-slot tape-drop-cell';
      newEmptyTd.setAttribute('data-drop-unit', unitCode);
      newEmptyTd.setAttribute('data-unit-code', unitCode);
      newEmptyTd.setAttribute('data-action', 'open-room-modal');
      newEmptyTd.setAttribute('data-room-number', unitCode);
      var availDot = document.createElement('span');
      availDot.className = 'slot-avail-dot';
      availDot.textContent = '·';
      newEmptyTd.appendChild(availDot);
      trEl.appendChild(newEmptyTd);
      timelineTds.push(newEmptyTd);
      sumSpan += 1;
    }

    var colCursor = 0;
    timelineTds.forEach(function(td) {
      var cDate = headerDates[colCursor] || shiftIsoDateDays(liveTodayIso(0), colCursor);
      if (typeof td.setAttribute === 'function') {
        td.setAttribute('data-drop-unit', unitCode);
        td.setAttribute('data-unit-code', unitCode);
        td.setAttribute('data-drop-date', cDate);
        td.setAttribute('data-date', cDate);
      }
      colCursor += td.colSpan || 1;
    });

    return sumSpan;
  }

  function formatShortHorizonDate(isoDateStr) {
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var parts = String(isoDateStr || liveTodayIso(0)).split('-');
    var now = new Date();
    var year = parseInt(parts[0] || '', 10) || now.getUTCFullYear();
    var month = (parseInt(parts[1] || '', 10) || (now.getUTCMonth() + 1)) - 1;
    var day = parseInt(parts[2] || '', 10) || now.getUTCDate();
    var d = new Date(Date.UTC(year, month, day));
    var mLabel = months[d.getUTCMonth()] || '';
    var dNum = String(d.getUTCDate());
    if (dNum.length < 2) dNum = '0' + dNum;
    var wLabel = days[d.getUTCDay()] || '';
    return mLabel + ' ' + dNum + ' ' + wLabel;
  }

  function moveTapeChartReservation(opts) {
    var options = opts || {};
    var reservationId = String(options.reservationId || dragState.reservationId || '');
    var sourceUnitId = String(options.sourceUnitId || dragState.sourceUnitId || '');
    var targetUnitId = String(options.targetUnitId || '');
    var origCheckIn = String(options.origCheckInDate || dragState.checkInDate || liveTodayIso(0));
    var origCheckOut = String(options.origCheckOutDate || dragState.checkOutDate || liveTodayIso(4));
    var targetDropDate = String(options.targetDropDate || options.targetDate || options.dropDate || '').trim();
    var checkInDate = String(options.checkInDate || origCheckIn || liveTodayIso(0));
    var checkOutDate = String(options.checkOutDate || origCheckOut || liveTodayIso(4));

    if (/^\\d{4}-\\d{2}-\\d{2}$/.test(targetDropDate) && !options.checkOutDate) {
      var durationNights = diffIsoDateDays(origCheckIn, origCheckOut);
      checkInDate = targetDropDate;
      checkOutDate = addDaysToIsoDate(targetDropDate, durationNights);
    }

    return postJson('/api/core-pms/reservations/' + encodeURIComponent(reservationId) + '/move-room', {
      reservationId: reservationId,
      sourceUnitId: sourceUnitId,
      targetUnitId: targetUnitId,
      checkInDate: checkInDate,
      checkOutDate: checkOutDate,
      recalculateRate: true,
      reason: 'Tape Chart Drag-Drop Move'
    }).then(function(res) {
      var serverData = (res && res.data) || {};
      if (serverData.ok === false || (!res.ok && (serverData.reason || serverData.error))) {
        var blockReason = String(
          serverData.reason ||
          serverData.error ||
          serverData.message ||
          'LOCKED_BY_PARENT / OUT_OF_ORDER conflict on target unit ' + targetUnitId
        );
        toast('Move Blocked by Lock-Off / Room State', blockReason, 'error');
        return { ok: false, reason: blockReason };
      }

      if (Array.isArray(serverData.dateColumns) && Array.isArray(serverData.rows)) {
        rebuildTapeChartTimelineRowsInDom(serverData.dateColumns, serverData.rows);
      }

      var barEl = document.querySelector(
        '.tape-res-bar[data-res-id="' + reservationId + '"], ' +
        '.tape-res-bar[data-reservation-id="' + reservationId + '"], ' +
        '[data-draggable-res="true"][data-res-id="' + reservationId + '"]'
      ) || dragState.draggedEl;

      var targetContainer = null;
      if (checkInDate) {
        targetContainer = document.querySelector(
          '.tape-drop-cell[data-drop-unit="' + targetUnitId + '"][data-drop-date="' + checkInDate + '"]'
        );
      }
      if (!targetContainer) {
        targetContainer = document.querySelector(
          '.tape-drop-cell[data-drop-unit="' + targetUnitId + '"]'
        );
      }
      if (!targetContainer) {
        var targetRow = document.querySelector(
          'tr[data-unit-row="' + targetUnitId + '"], tr[data-testid="timeline-row-' + targetUnitId + '"]'
        );
        if (targetRow) {
          targetContainer =
            targetRow.querySelector('.tape-drop-cell, .tape-bar-cell, .tape-empty-slot') ||
            targetRow.querySelectorAll('td')[1] ||
            targetRow;
        }
      }
      if (!targetContainer) {
        targetContainer = document.querySelector(
          '.unit-card[data-unit="' + targetUnitId + '"], .unit-card[data-room-number="' + targetUnitId + '"]'
        );
      }

      var oldParentTd = barEl ? barEl.parentNode : null;
      var oldRowEl =
        (oldParentTd && oldParentTd.parentNode) ||
        document.querySelector('tr[data-unit-row="' + sourceUnitId + '"], tr[data-testid="timeline-row-' + sourceUnitId + '"]');

      if (barEl && targetContainer && targetContainer !== barEl.parentNode) {
        var movedSpan =
          parseInt(
            String(
              barEl.getAttribute('data-span-cols') ||
              barEl.getAttribute('data-span-days') ||
              (oldParentTd && oldParentTd.colSpan) ||
              diffIsoDateDays(checkInDate, checkOutDate) ||
              4
            ),
            10
          ) || 4;
        targetContainer.appendChild(barEl);
        if (targetContainer.tagName === 'TD') {
          targetContainer.colSpan = movedSpan;
          if (typeof targetContainer.setAttribute === 'function') {
            targetContainer.setAttribute('colspan', String(movedSpan));
          }
        }
      }
      if (barEl) {
        barEl.classList.remove('tape-bar-dragging');
        barEl.setAttribute('data-unit-id', targetUnitId);
        barEl.setAttribute('data-room-number', targetUnitId);
        barEl.setAttribute('data-checkin', checkInDate);
        barEl.setAttribute('data-checkout', checkOutDate);
        var unitBadge = barEl.querySelector('[data-res-unit-badge], .res-unit-badge');
        if (unitBadge) {
          unitBadge.textContent = '#' + targetUnitId;
        }
      }

      var newRowEl =
        (targetContainer && targetContainer.parentNode) ||
        document.querySelector('tr[data-unit-row="' + targetUnitId + '"], tr[data-testid="timeline-row-' + targetUnitId + '"]');
      if (oldRowEl) {
        rebalanceTapeChartRowCells(oldRowEl, sourceUnitId);
      }
      if (newRowEl && newRowEl !== oldRowEl) {
        rebalanceTapeChartRowCells(newRowEl, targetUnitId);
      }

      toast('Room Allocation Updated', 'Reservation ' + reservationId + ' moved to Unit ' + targetUnitId + ' (' + checkInDate + ' to ' + checkOutDate + ')', 'success');
      return {
        ok: true,
        reservationId: reservationId,
        sourceUnitId: sourceUnitId,
        targetUnitId: targetUnitId,
        checkInDate: checkInDate,
        checkOutDate: checkOutDate,
        data: serverData
      };
    });
  }

  function resizeTapeChartStay(reservationId, unitId, deltaDays) {
    var resId = String(reservationId || '');
    var effectiveUnitId = String(unitId || '');
    var delta = parseInt(String(deltaDays || 1), 10);
    if (!delta) delta = 1;

    var barEl = document.querySelector(
      '.tape-res-bar[data-res-id="' + resId + '"], ' +
      '.tape-res-bar[data-reservation-id="' + resId + '"], ' +
      '[data-draggable-res="true"][data-res-id="' + resId + '"]'
    );
    var parentTd = barEl && typeof barEl.closest === 'function' ? barEl.closest('td') : null;

    var currentSpan = 4;
    if (parentTd && parentTd.getAttribute('colspan')) {
      currentSpan = parseInt(String(parentTd.getAttribute('colspan')), 10) || 4;
    } else if (barEl && barEl.getAttribute('data-span-cols')) {
      currentSpan = parseInt(String(barEl.getAttribute('data-span-cols')), 10) || 4;
    } else if (barEl && barEl.getAttribute('colspan')) {
      currentSpan = parseInt(String(barEl.getAttribute('colspan')), 10) || 4;
    } else if (barEl && barEl.colSpan) {
      currentSpan = parseInt(String(barEl.colSpan), 10) || 4;
    }

    var nextSpan = currentSpan + delta;
    if (nextSpan < 1) nextSpan = 1;

    if (parentTd) {
      parentTd.colSpan = nextSpan;
      parentTd.setAttribute('colspan', String(nextSpan));
    }
    if (barEl) {
      barEl.colSpan = nextSpan;
      barEl.setAttribute('colspan', String(nextSpan));
      barEl.setAttribute('data-span-cols', String(nextSpan));
      barEl.setAttribute('data-span-days', String(nextSpan));
      if (!unitId && (barEl.getAttribute('data-unit-id') || barEl.getAttribute('data-room-number'))) {
        effectiveUnitId = barEl.getAttribute('data-unit-id') || barEl.getAttribute('data-room-number') || effectiveUnitId;
      }
    }

    var rowForResize =
      (parentTd && parentTd.parentNode) ||
      document.querySelector('tr[data-unit-row="' + effectiveUnitId + '"], tr[data-testid="timeline-row-' + effectiveUnitId + '"]');
    if (rowForResize) {
      rebalanceTapeChartRowCells(rowForResize, effectiveUnitId);
    }

    var checkInDate = (barEl && (barEl.getAttribute('data-checkin') || barEl.getAttribute('data-check-in'))) || liveTodayIso(0);
    var prevCheckOut = (barEl && (barEl.getAttribute('data-checkout') || barEl.getAttribute('data-check-out'))) || liveTodayIso(4);
    var nextCheckOut = shiftIsoDateDays(prevCheckOut, delta);
    if (barEl) {
      barEl.setAttribute('data-checkout', nextCheckOut);
    }

    return postJson('/api/core-pms/reservations/' + encodeURIComponent(resId) + '/modify', {
      reservationId: resId,
      arrivalDate: checkInDate,
      departureDate: nextCheckOut,
      recalculateRate: true,
      reason: 'Tape Chart Stay Resize (' + (delta > 0 ? '+' : '') + delta + 'd)'
    }).then(function(res) {
      var serverData = (res && res.data) || {};
      if (!res || !res.ok || serverData.ok === false) {
        // Roll back optimistic DOM span & checkout date on server rejection (e.g. 23P01 overlap or CHECKED_OUT)
        if (parentTd) {
          parentTd.colSpan = currentSpan;
          parentTd.setAttribute('colspan', String(currentSpan));
        }
        if (barEl) {
          barEl.colSpan = currentSpan;
          barEl.setAttribute('colspan', String(currentSpan));
          barEl.setAttribute('data-span-cols', String(currentSpan));
          barEl.setAttribute('data-span-days', String(currentSpan));
          barEl.setAttribute('data-checkout', prevCheckOut);
        }
        if (rowForResize) {
          rebalanceTapeChartRowCells(rowForResize, effectiveUnitId);
        }
        var errMsg = String(
          serverData.reason ||
          serverData.message ||
          serverData.error ||
          ('HTTP ' + (res && res.status ? res.status : 'ERROR'))
        );
        toast('Stay Resize Rejected', errMsg, 'error');
        return {
          ok: false,
          reservationId: resId,
          unitId: effectiveUnitId,
          colSpan: currentSpan,
          checkOutDate: prevCheckOut,
          error: errMsg
        };
      }

      var signPrefix = delta > 0 ? '+' : '';
      toast(
        'Stay Duration Adjusted',
        'Reservation ' + resId + ' (Unit ' + effectiveUnitId + ') stay resized by ' + signPrefix + delta + 'd (' + nextSpan + ' nights, checkout ' + nextCheckOut + ').',
        'success'
      );
      return {
        ok: true,
        reservationId: resId,
        unitId: effectiveUnitId,
        colSpan: nextSpan,
        checkOutDate: nextCheckOut,
        data: serverData
      };
    });
  }

  function panTapeChartDates(deltaDays) {
    if (deltaDays === 0 || deltaDays === '0' || deltaDays === 'TODAY' || deltaDays === 'today') {
      tapeHorizonOffsetDays = 0;
    } else {
      var step = parseInt(String(deltaDays || 0), 10) || 0;
      tapeHorizonOffsetDays = tapeHorizonOffsetDays + step;
    }

    var headerCells = document.querySelectorAll('th.tape-date-header-cell');
    if (!headerCells || !headerCells.length) {
      headerCells = document.querySelectorAll('.tape-date-header-cell');
    }
    var liveBaseIso =
      (headerCells && headerCells.length > 0 && headerCells[0].getAttribute('data-base-date')) ||
      new Date().toISOString().slice(0, 10);
    var firstIso = shiftIsoDateDays(liveBaseIso, tapeHorizonOffsetDays);
    var lastIso = shiftIsoDateDays(liveBaseIso, tapeHorizonOffsetDays + (headerCells.length > 0 ? headerCells.length - 1 : 9));

    headerCells.forEach(function(cell, idx) {
      var baseIso = cell.getAttribute('data-base-date');
      if (!baseIso) {
        baseIso = shiftIsoDateDays(liveBaseIso, idx);
        cell.setAttribute('data-base-date', baseIso);
      }
      var shiftedIso = shiftIsoDateDays(baseIso, tapeHorizonOffsetDays);
      var formatted = formatShortHorizonDate(shiftedIso);
      cell.setAttribute('data-date', shiftedIso);
      var labelChild = cell.querySelector('.stay-date-label');
      if (labelChild) {
        labelChild.textContent = formatted;
      } else {
        cell.textContent = formatted;
      }
      if (idx === 0) firstIso = shiftedIso;
      if (idx === headerCells.length - 1) lastIso = shiftedIso;
    });

    var rangeLabel = formatShortHorizonDate(firstIso) + ' – ' + formatShortHorizonDate(lastIso);
    var rangeEl = document.querySelector('[data-testid="tape-horizon-range-label"]');
    if (rangeEl) {
      rangeEl.textContent = rangeLabel;
      rangeEl.setAttribute('data-offset-days', String(tapeHorizonOffsetDays));
    }

    var daysCount = headerCells && headerCells.length > 0 ? headerCells.length : 10;
    var fetchPromise = null;
    if (typeof fetch === 'function') {
      var gridUrl = '/api/core-pms/tape-chart-grid?startDate=' + encodeURIComponent(firstIso) + '&days=' + daysCount;
      fetchPromise = fetch(gridUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      }).then(function(res) {
        if (!res || typeof res.json !== 'function') return {};
        return res.json().catch(function() { return {}; });
      }).then(function(data) {
        if (data && data.ok !== false && Array.isArray(data.dateColumns) && Array.isArray(data.rows)) {
          headerCells.forEach(function(cell, idx) {
            var colInfo = data.dateColumns[idx];
            if (colInfo && colInfo.occPct && typeof cell.querySelector === 'function') {
              var occBadgeEl = cell.querySelector('.stay-occ-badge');
              if (occBadgeEl) {
                occBadgeEl.textContent = String(colInfo.occPct);
              }
            }
          });
          rebuildTapeChartTimelineRowsInDom(data.dateColumns, data.rows);
        }
        return data;
      }).catch(function() {
        return { ok: false };
      });
    }

    toast('Tape Chart Horizon Updated', 'Viewing window: ' + rangeLabel, 'info');
    return {
      offsetDays: tapeHorizonOffsetDays,
      startDate: firstIso,
      endDate: lastIso,
      rangeLabel: rangeLabel,
      gridFetchPromise: fetchPromise
    };
  }

  // ==========================================================================
  // Wave 56 — Task 2: Interactive Guest Profile, Sharer & Routing Editor Modal
  // ==========================================================================
  function openGuestProfileModal(contextData) {
    var data = contextData || {};
    var reservationId = String(data.reservationId || data.resId || '');
    var unitId = String(data.unitId || data.roomNumber || data.unitCode || '');
    var guestName = String(data.guestName || data.guest || '');
    var tcknOrPassport = String(data.tcknOrPassport || data.tckn || '');
    var vipTier = String(data.vipTier || 'STANDARD');
    var sharers = String(data.sharers || '');
    var routingRule = String(data.routingRule || 'WIN1_ROOM_WIN2_EXTRAS');
    var specialTrace = String(data.specialTrace || '');

    var presetVipTiers = ['STANDARD', 'VIP_GOLD', 'TAPU_CO_OWNER', 'DIPLOMATIC'];
    var extraVipOption =
      presetVipTiers.indexOf(vipTier) === -1
        ? '        <option value="' + vipTier + '" selected>' + vipTier + '</option>'
        : '';
    var presetRoutingRules = [
      'WIN1_ROOM_WIN2_EXTRAS',
      'ALL_TO_COMPANY_WIN1',
      'SPLIT_SHARERS_50_50',
      'WIN3_MEDICAL_13L'
    ];
    var extraRoutingOption =
      presetRoutingRules.indexOf(routingRule) === -1
        ? '      <option value="' + routingRule + '" selected>' + routingRule + '</option>'
        : '';

    var bodyHtml = [
      '<form id="panoptesh-guest-profile-form" data-testid="guest-profile-modal-form" onsubmit="return false;">',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Reservation ID</label>',
      '      <input type="text" name="reservationId" id="panoptesh-gp-res-id" data-testid="guest-profile-res-id-input" value="' + reservationId + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Primary Guest Full Name</label>',
      '      <input type="text" name="guestName" id="panoptesh-gp-guest-name" data-testid="guest-profile-name-input" value="' + guestName + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>TCKN / Passport Number (KBS)</label>',
      '      <input type="text" name="tcknOrPassport" id="panoptesh-gp-tckn" data-testid="guest-profile-tckn-input" value="' + tcknOrPassport + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>VIP Tier</label>',
      '      <select name="vipTier" id="panoptesh-gp-vip-tier" data-testid="guest-profile-vip-select">',
      '        <option value="STANDARD"' + (vipTier === 'STANDARD' ? ' selected' : '') + '>STANDARD</option>',
      '        <option value="VIP_GOLD"' + (vipTier === 'VIP_GOLD' ? ' selected' : '') + '>VIP_GOLD</option>',
      '        <option value="TAPU_CO_OWNER"' + (vipTier === 'TAPU_CO_OWNER' ? ' selected' : '') + '>TAPU_CO_OWNER</option>',
      '        <option value="DIPLOMATIC"' + (vipTier === 'DIPLOMATIC' ? ' selected' : '') + '>DIPLOMATIC</option>',
      extraVipOption,
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Accompanying Room Sharers (Comma-separated for Dual KBS)</label>',
      '    <input type="text" name="sharers" id="panoptesh-gp-sharers" data-testid="guest-profile-sharers-input" value="' + sharers + '" />',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Automated Folio Window Routing Rule</label>',
      '    <select name="routingRule" id="panoptesh-gp-routing-rule" data-testid="guest-profile-routing-select">',
      '      <option value="WIN1_ROOM_WIN2_EXTRAS"' + (routingRule === 'WIN1_ROOM_WIN2_EXTRAS' ? ' selected' : '') + '>WIN1_ROOM_WIN2_EXTRAS (Window 1 Room / Window 2 Extras)</option>',
      '      <option value="ALL_TO_COMPANY_WIN1"' + (routingRule === 'ALL_TO_COMPANY_WIN1' ? ' selected' : '') + '>ALL_TO_COMPANY_WIN1 (100% Corporate Master VKN)</option>',
      '      <option value="SPLIT_SHARERS_50_50"' + (routingRule === 'SPLIT_SHARERS_50_50' ? ' selected' : '') + '>SPLIT_SHARERS_50_50 (50/50 Co-Sharer Split)</option>',
      '      <option value="WIN3_MEDICAL_13L"' + (routingRule === 'WIN3_MEDICAL_13L' ? ' selected' : '') + '>WIN3_MEDICAL_13L (Window 3 Medical FTR KDVK 13/l)</option>',
      extraRoutingOption,
      '    </select>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Front Desk &amp; HK Trace Alert</label>',
      '    <input type="text" name="specialTrace" id="panoptesh-gp-special-trace" data-testid="guest-profile-trace-input" value="' + specialTrace + '" />',
      '  </div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'Guest Profile, Accompanying Sharers & Folio Routing Editor',
      subtitle: 'Reservation ' + reservationId + ' · Unit ' + unitId + ' · Dual KBS & Multi-VKN Routing',
      bodyHtml: bodyHtml,
      primaryLabel: 'Save Guest Profile & Routing',
      onConfirm: function(modalCard) {
        var resIdVal = ((modalCard.querySelector('input[name="reservationId"]') || {}).value || reservationId).trim();
        var guestNameVal = ((modalCard.querySelector('input[name="guestName"]') || {}).value || guestName).trim();
        var tcknVal = ((modalCard.querySelector('input[name="tcknOrPassport"]') || {}).value || tcknOrPassport).trim();
        var vipVal = ((modalCard.querySelector('select[name="vipTier"]') || {}).value || vipTier).trim();
        var sharersVal = ((modalCard.querySelector('input[name="sharers"]') || {}).value || sharers).trim();
        var routingVal = ((modalCard.querySelector('select[name="routingRule"]') || {}).value || routingRule).trim();
        var traceVal = ((modalCard.querySelector('input[name="specialTrace"]') || {}).value || specialTrace).trim();

        var sharerList = sharersVal
          ? sharersVal.split(',').map(function(s) { return s.trim(); }).filter(Boolean)
          : [];

        var profileTargetId = String(data.profileId || data.primaryProfileId || resIdVal || 'upsert');
        postJson('/api/core-pms/profiles/' + encodeURIComponent(profileTargetId), {
          profileId: data.profileId || data.primaryProfileId || '',
          reservationId: resIdVal,
          unitId: unitId,
          guestName: guestNameVal,
          tcknOrPassport: tcknVal,
          vipTier: vipVal,
          sharers: sharerList,
          sharersRaw: sharersVal,
          routingRule: routingVal,
          specialTrace: traceVal
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast('Profile Update Rejected', String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : 'ERROR'))), 'error');
            return;
          }
          var guestLabels = document.querySelectorAll(
            '[data-res-guest-label="' + resIdVal + '"], ' +
            '[data-res-guest-label], ' +
            '.tape-res-bar[data-res-id="' + resIdVal + '"] .res-bar-title, ' +
            '.tape-res-bar[data-reservation-id="' + resIdVal + '"] .res-bar-title'
          );
          guestLabels.forEach(function(el) {
            var targetRes = el.getAttribute('data-res-guest-label');
            if (!targetRes || targetRes === resIdVal || targetRes === 'true') {
              el.textContent = '[' + vipVal + '] ' + guestNameVal + ' · ' + resIdVal;
            }
          });

          var bars = document.querySelectorAll(
            '.tape-res-bar[data-res-id="' + resIdVal + '"], .tape-res-bar[data-reservation-id="' + resIdVal + '"]'
          );
          bars.forEach(function(b) {
            b.setAttribute('data-guest', guestNameVal);
            b.setAttribute('data-guest-name', guestNameVal);
            b.setAttribute('data-vip-tier', vipVal);
            b.setAttribute('data-routing-rule', routingVal);
            b.setAttribute('data-sharers', sharersVal);
            b.setAttribute('data-special-trace', traceVal);
          });

          // Persist updated profile attributes on matching Edit Profile trigger button(s)
          var profileTriggers = document.querySelectorAll(
            '[data-action="open-guest-profile-modal"][data-reservation-id="' + resIdVal + '"], ' +
            '[data-testid="pms-03-edit-profile-btn"]'
          );
          if (profileTriggers && typeof profileTriggers.forEach === 'function') {
            profileTriggers.forEach(function(btn) {
              btn.setAttribute('data-guest-name', guestNameVal);
              btn.setAttribute('data-tckn', tcknVal);
              btn.setAttribute('data-vip-tier', vipVal);
              btn.setAttribute('data-sharers', sharersVal);
              btn.setAttribute('data-routing-rule', routingVal);
              btn.setAttribute('data-special-trace', traceVal);
              if (btn.dataset) {
                btn.dataset.guestName = guestNameVal;
                btn.dataset.tckn = tcknVal;
                btn.dataset.vipTier = vipVal;
                btn.dataset.sharers = sharersVal;
                btn.dataset.routingRule = routingVal;
                btn.dataset.specialTrace = traceVal;
              }
            });
          }

          var vipPill = document.querySelector('[data-testid="pms-03-vip-tier-pill"]');
          if (vipPill) vipPill.textContent = 'VIP Tier: ' + vipVal;
          var sharersPill = document.querySelector('[data-testid="pms-03-sharers-pill"]');
          if (sharersPill) sharersPill.textContent = 'Accompanying Sharers (Dual KBS): ' + sharersVal;
          var routingPill = document.querySelector('[data-testid="pms-03-routing-rule-pill"]');
          if (routingPill) routingPill.textContent = 'Folio Routing: ' + routingVal;
          var tracePill = document.querySelector('[data-testid="pms-03-special-trace-pill"]');
          if (tracePill) tracePill.textContent = 'Trace: ' + traceVal + ' · ID: ' + tcknVal;

          toast(
            'Guest Profile & Routing Updated',
            guestNameVal + ' (' + vipVal + ') saved with ' + sharerList.length + ' sharer(s) and routing ' + routingVal + '.',
            'success'
          );
          closeModal();
        });
      }
    });
  }

  function parseKurusFromStr(rawStr) {
    var cleaned = String(rawStr || '0.00').replace(/\\s*[A-Z]{3}$/i, '').replace(/,/g, '').trim();
    var m = cleaned.match(/^(-?)(\\d+)(?:\\.(\\d+))?/);
    if (!m) return 0;
    var sign = m[1] === '-' ? -1 : 1;
    var whole = parseInt(m[2] || '0', 10) || 0;
    var fracStr = String(m[3] || '00').slice(0, 2);
    while (fracStr.length < 2) fracStr = fracStr + '0';
    var frac = parseInt(fracStr, 10) || 0;
    return sign * (whole * 100 + frac);
  }

  function formatKurusToStr(kurus) {
    var n = Math.round(Number(kurus) || 0);
    var sign = n < 0 ? '-' : '';
    var abs = Math.abs(n);
    var whole = Math.floor(abs / 100);
    var frac = String(abs % 100);
    while (frac.length < 2) frac = '0' + frac;
    return sign + String(whole) + '.' + frac;
  }

  function parseRate4FromStr(rawStr) {
    var cleaned = String(rawStr || '0.0000').replace(/,/g, '').trim();
    var m = cleaned.match(/^(\\d+)(?:\\.(\\d+))?/);
    if (!m) return 0;
    var whole = parseInt(m[1] || '0', 10) || 0;
    var fracStr = String(m[2] || '0000').slice(0, 4);
    while (fracStr.length < 4) fracStr = fracStr + '0';
    var frac = parseInt(fracStr, 10) || 0;
    return whole * 10000 + frac;
  }

  // ==========================================================================
  // Wave 56 — Task 3: Interactive Folio Line-Item Split & Window Transfer Modal
  // ==========================================================================
  function openFolioSplitTransferModal(contextData) {
    var data = contextData || {};
    var folioId = String(data.folioId || '');
    var lineId = String(data.lineId || data.itemId || '');
    var description = String(data.description || data.desc || '');
    var operationMode = String(data.operationMode || 'TRANSFER_WINDOW');
    var sourceWindow = String(data.sourceWindow || data.windowId || '1');
    var targetWindow = String(data.targetWindow || (sourceWindow === '1' ? '2' : '1'));
    var splitPercent = String(data.splitPercent || '50');
    var amountTry = String(data.amountTry || data.amount || '');
    var reason = String(data.reason || '');

    var bodyHtml = [
      '<form id="panoptesh-folio-split-form" data-testid="folio-split-modal-form" onsubmit="return false;">',
      '  <input type="hidden" name="folioId" value="' + folioId + '" />',
      '  <input type="hidden" name="lineId" value="' + lineId + '" />',
      '  <div class="panoptesh-modal-field">',
      '    <label>Operation Mode</label>',
      '    <select name="operationMode" id="panoptesh-fs-mode" data-testid="folio-split-mode-select">',
      '      <option value="TRANSFER_WINDOW"' + (operationMode === 'TRANSFER_WINDOW' ? ' selected' : '') + '>TRANSFER_WINDOW — Move Line Item to Another Seller VKN Window (1..4)</option>',
      '      <option value="SPLIT_BY_PERCENT"' + (operationMode === 'SPLIT_BY_PERCENT' ? ' selected' : '') + '>SPLIT_BY_PERCENT — Split Charge by Percentage (10%..90%)</option>',
      '      <option value="SPLIT_BY_EXACT_TRY"' + (operationMode === 'SPLIT_BY_EXACT_TRY' ? ' selected' : '') + '>SPLIT_BY_EXACT_TRY — Split Charge by Exact TRY Amount</option>',
      '    </select>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Source Window (W1–W8)</label>',
      '      <select name="sourceWindow" id="panoptesh-fs-source-win" data-testid="folio-split-source-win">',
      '        <option value="1"' + (sourceWindow === '1' ? ' selected' : '') + '>W1 — Room &amp; Tax</option>',
      '        <option value="2"' + (sourceWindow === '2' ? ' selected' : '') + '>W2 — Guest Extras / F&amp;B</option>',
      '        <option value="3"' + (sourceWindow === '3' ? ' selected' : '') + '>W3 — Thermal Spa / Medical</option>',
      '        <option value="4"' + (sourceWindow === '4' ? ' selected' : '') + '>W4 — Minibar / Laundry</option>',
      '        <option value="5"' + (sourceWindow === '5' ? ' selected' : '') + '>W5 — Agency / B2B Master</option>',
      '        <option value="6"' + (sourceWindow === '6' ? ' selected' : '') + '>W6 — Corporate / Group Master</option>',
      '        <option value="7"' + (sourceWindow === '7' ? ' selected' : '') + '>W7 — Devremülk / Owner Mahsup</option>',
      '        <option value="8"' + (sourceWindow === '8' ? ' selected' : '') + '>W8 — Deposits / Incidental Hold</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Target Window (W1–W8)</label>',
      '      <select name="targetWindow" id="panoptesh-fs-target-win" data-testid="folio-split-target-win">',
      '        <option value="1"' + (targetWindow === '1' ? ' selected' : '') + '>W1 — Room &amp; Tax</option>',
      '        <option value="2"' + (targetWindow === '2' ? ' selected' : '') + '>W2 — Guest Extras / F&amp;B</option>',
      '        <option value="3"' + (targetWindow === '3' ? ' selected' : '') + '>W3 — Thermal Spa / Medical</option>',
      '        <option value="4"' + (targetWindow === '4' ? ' selected' : '') + '>W4 — Minibar / Laundry</option>',
      '        <option value="5"' + (targetWindow === '5' ? ' selected' : '') + '>W5 — Agency / B2B Master</option>',
      '        <option value="6"' + (targetWindow === '6' ? ' selected' : '') + '>W6 — Corporate / Group Master</option>',
      '        <option value="7"' + (targetWindow === '7' ? ' selected' : '') + '>W7 — Devremülk / Owner Mahsup</option>',
      '        <option value="8"' + (targetWindow === '8' ? ' selected' : '') + '>W8 — Deposits / Incidental Hold</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Split Percent (10..90)</label>',
      '      <input type="text" name="splitPercent" id="panoptesh-fs-percent" data-testid="folio-split-percent-input" value="' + splitPercent + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Amount (TRY)</label>',
      '      <input type="text" name="amountTry" id="panoptesh-fs-amount" data-testid="folio-split-amount-input" value="' + amountTry + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Reason / Audit Remark</label>',
      '    <input type="text" name="reason" id="panoptesh-fs-reason" data-testid="folio-split-reason-input" value="' + reason + '" />',
      '  </div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'PMS-05 Folio Line-Item Split & Window-to-Window Transfer',
      subtitle: 'Folio ' + folioId + ' · Line ' + lineId + ' (' + description + ')',
      bodyHtml: bodyHtml,
      primaryLabel: 'Execute Split / Transfer',
      onConfirm: function(modalCard) {
        var modeVal = ((modalCard.querySelector('select[name="operationMode"]') || {}).value || operationMode).trim();
        var srcWinVal = ((modalCard.querySelector('select[name="sourceWindow"]') || {}).value || sourceWindow).trim();
        var tgtWinVal = ((modalCard.querySelector('select[name="targetWindow"]') || {}).value || targetWindow).trim();
        var pctVal = parseInt(String(((modalCard.querySelector('input[name="splitPercent"]') || {}).value || splitPercent)), 10) || 50;
        var amtVal = ((modalCard.querySelector('input[name="amountTry"]') || {}).value || amountTry).trim();
        var reasonVal = ((modalCard.querySelector('input[name="reason"]') || {}).value || reason).trim();

        var effectiveSplitPercent =
          modeVal === 'TRANSFER_WINDOW' ? 100 : pctVal;

        postJson('/api/core-pms/folio/entries/' + encodeURIComponent(lineId) + '/transfer', {
          folioId: folioId,
          lineId: lineId,
          entryId: lineId,
          description: description,
          operationMode: modeVal,
          sourceWindow: parseInt(srcWinVal, 10) || 1,
          sourceWindowNumber: parseInt(srcWinVal, 10) || 1,
          targetWindow: parseInt(tgtWinVal, 10) || 2,
          targetWindowNumber: parseInt(tgtWinVal, 10) || 2,
          splitPercent: effectiveSplitPercent,
          amountTry: amtVal,
          transferredAmountTry: amtVal,
          reason: reasonVal
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            var errCode = (rData && rData.error) || (res && res.error) || 'SPLIT_TRANSFER_FAILED';
            var errMsg = (rData && rData.message) || (res && res.message) || 'Folio split/transfer request was rejected by the server.';
            toast('Folio Split / Transfer Failed', errCode + ': ' + errMsg, 'error');
            return;
          }
          var sourceRow = document.querySelector(
            '#folio-window-table-' + srcWinVal + ' [data-line-id="' + lineId + '"], ' +
            '[data-testid="folio-window-table-' + srcWinVal + '"] [data-line-id="' + lineId + '"], ' +
            '[data-testid="folio-window-' + srcWinVal + '"] [data-line-id="' + lineId + '"]'
          );

          var rawInputKurus = parseKurusFromStr(amtVal);
          var sourceCellEl = null;
          if (sourceRow) {
            if (sourceRow.children && sourceRow.children.length >= 3) {
              sourceCellEl = sourceRow.children[2];
            } else if (typeof sourceRow.querySelectorAll === 'function') {
              var tds = sourceRow.querySelectorAll('td');
              if (tds && tds.length >= 3) sourceCellEl = tds[2];
            }
          }
          var sourceRowKurus = sourceCellEl ? parseKurusFromStr(sourceCellEl.textContent || amtVal) : rawInputKurus;

          var fallbackXferKurus = rawInputKurus;
          var fallbackRemKurus = 0;
          if (modeVal === 'SPLIT_BY_PERCENT') {
            if (sourceRow && sourceRowKurus > 0 && sourceRowKurus === rawInputKurus) {
              fallbackXferKurus = Number((BigInt(sourceRowKurus) * BigInt(Math.trunc(pctVal)) + 50n) / 100n);
              fallbackRemKurus = sourceRowKurus - fallbackXferKurus;
            } else if (sourceRow && sourceRowKurus > rawInputKurus) {
              fallbackXferKurus = rawInputKurus;
              fallbackRemKurus = sourceRowKurus - rawInputKurus;
            } else {
              fallbackXferKurus = Number((BigInt(rawInputKurus) * BigInt(Math.trunc(pctVal)) + 50n) / 100n);
              fallbackRemKurus = rawInputKurus - fallbackXferKurus;
            }
          } else if (modeVal === 'SPLIT_BY_EXACT_TRY') {
            fallbackXferKurus = rawInputKurus;
            fallbackRemKurus = sourceRowKurus > rawInputKurus ? (sourceRowKurus - rawInputKurus) : 0;
          }

          var transferredAmtStr = rData.transferredAmountTry
            ? String(rData.transferredAmountTry)
            : (sourceRow ? formatKurusToStr(fallbackXferKurus) : amtVal);
          var remainingSourceAmtStr = rData.remainingSourceAmountTry
            ? String(rData.remainingSourceAmountTry)
            : formatKurusToStr(fallbackRemKurus);

          var targetTable = document.querySelector(
            '#folio-window-table-' + tgtWinVal + ' tbody, ' +
            '#folio-window-table-' + tgtWinVal + ', ' +
            '[data-testid="folio-window-table-' + tgtWinVal + '"] tbody, ' +
            '[data-testid="folio-window-' + tgtWinVal + '"] table tbody'
          );
          if (targetTable) {
            var newRow = document.createElement('tr');
            newRow.setAttribute('data-line-id', lineId + '-TRANSFER');
            newRow.setAttribute('data-live-mutated', 'true');
            newRow.innerHTML =
              '<td class="py-1 font-mono whitespace-nowrap">' + liveTodayIso(0).slice(5) + ' · ' + lineId + '</td>' +
              '<td class="py-1 pr-1">' + description + ' (' + modeVal + ' from Win #' + srcWinVal + ')</td>' +
              '<td class="py-1 font-mono text-right text-slate-100">' + transferredAmtStr + '</td>';
            targetTable.appendChild(newRow);
          }

          if (sourceRow) {
            if (modeVal === 'TRANSFER_WINDOW' || parseKurusFromStr(remainingSourceAmtStr) <= 0) {
              if (sourceRow.parentNode && typeof sourceRow.parentNode.removeChild === 'function') {
                sourceRow.parentNode.removeChild(sourceRow);
              } else if (typeof sourceRow.remove === 'function') {
                sourceRow.remove();
              }
            } else {
              if (sourceCellEl) {
                sourceCellEl.textContent = remainingSourceAmtStr;
              }
              if (typeof sourceRow.querySelectorAll === 'function') {
                var actionBtns = sourceRow.querySelectorAll('[data-amount-try]');
                if (actionBtns && typeof actionBtns.forEach === 'function') {
                  actionBtns.forEach(function(b) {
                    b.setAttribute('data-amount-try', remainingSourceAmtStr);
                  });
                }
              }
            }
          }

          var srcWinObj = null;
          var tgtWinObj = null;
          if (Array.isArray(rData.windows)) {
            rData.windows.forEach(function(w) {
              if (String(w.windowNumber) === String(srcWinVal)) srcWinObj = w;
              if (String(w.windowNumber) === String(tgtWinVal)) tgtWinObj = w;
            });
          }

          var srcBadge = document.querySelector(
            '[data-window-balance="' + srcWinVal + '"], [data-testid="folio-window-balance-' + srcWinVal + '"], [data-testid="folio-win-' + srcWinVal + '-balance"]'
          );
          if (srcBadge) {
            if (rData.sourceWindowBalanceTry) {
              var sBal = String(rData.sourceWindowBalanceTry);
              srcBadge.textContent = srcBadge.getAttribute('data-testid') === 'folio-win-' + srcWinVal + '-balance'
                ? ('Window #' + srcWinVal + ' · ' + (sBal.indexOf('TRY') !== -1 ? sBal : (sBal + ' TRY')))
                : sBal;
            } else if (srcWinObj && srcWinObj.balanceTry) {
              var swBal = String(srcWinObj.balanceTry);
              srcBadge.textContent = 'Window #' + srcWinVal + ' · ' + (swBal.indexOf('TRY') !== -1 ? swBal : (swBal + ' TRY'));
            }
          }

          var tgtBadge = document.querySelector(
            '[data-window-balance="' + tgtWinVal + '"], [data-testid="folio-window-balance-' + tgtWinVal + '"], [data-testid="folio-win-' + tgtWinVal + '-balance"]'
          );
          if (tgtBadge) {
            var isWinBadgeTestId =
              typeof tgtBadge.getAttribute === 'function' &&
              tgtBadge.getAttribute('data-testid') === 'folio-win-' + tgtWinVal + '-balance';
            if (isWinBadgeTestId && tgtWinObj && tgtWinObj.balanceTry) {
              var twBal = String(tgtWinObj.balanceTry);
              tgtBadge.textContent = 'Window #' + tgtWinVal + ' · ' + (twBal.indexOf('TRY') !== -1 ? twBal : (twBal + ' TRY'));
            } else if (rData.targetBalanceTry) {
              var tBal = String(rData.targetBalanceTry);
              tgtBadge.textContent = isWinBadgeTestId
                ? ('Window #' + tgtWinVal + ' · ' + (tBal.indexOf('TRY') !== -1 ? tBal : (tBal + ' TRY')))
                : tBal;
            } else if (tgtWinObj && tgtWinObj.balanceTry) {
              var twBal2 = String(tgtWinObj.balanceTry);
              tgtBadge.textContent = twBal2.indexOf('TRY') !== -1 ? twBal2 : (twBal2 + ' TRY');
            } else {
              tgtBadge.textContent = transferredAmtStr + ' TRY (Updated)';
            }
          }

          toast(
            'Folio Line Split / Transfer Completed',
            lineId + ' (' + modeVal + ') routed from Window #' + srcWinVal + ' to Window #' + tgtWinVal + ' (' + transferredAmtStr + ' TRY).',
            'success'
          );
          closeModal();
        });
      }
    });
  }

  // ==========================================================================
  // Wave 67 — PMS-05 Cashier Payment/Tender Settlement & Void/Rebate Modals
  // ==========================================================================
  function openFolioPaymentModal(contextData) {
    var data = contextData || {};
    var folioId = String(data.folioId || '');
    var windowNumber = String(data.windowNumber || data.windowId || '1');
    var tenderType = String(data.tenderType || 'CREDIT_CARD_EFT_POS');
    var rawAmt = String(data.amountTry || data.amount || '').replace(/\s*TRY$/i, '').replace(/,/g, '').trim();
    var amountTry = rawAmt || '';
    var fxCurrency = String(data.fxCurrency || 'EUR');
    var fxAmount = String(data.fxAmount || '0.00');
    var tcmbExchangeRate = String(data.tcmbExchangeRate || '');
    var cariAccountCode = String(data.cariAccountCode || data.cardRef || '');

    var bodyHtml = [
      '<form id="panoptesh-folio-payment-form" data-testid="folio-payment-modal-form" onsubmit="return false;">',
      '  <input type="hidden" name="folioId" value="' + folioId + '" />',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Window (W1–W8)</label>',
      '      <select name="windowNumber" id="panoptesh-fp-window" data-testid="folio-payment-window-select">',
      '        <option value="1"' + (windowNumber === '1' ? ' selected' : '') + '>W1 — Guest Personal (Room &amp; Main Stay)</option>',
      '        <option value="2"' + (windowNumber === '2' ? ' selected' : '') + '>W2 — Extras / F&amp;B (Restaurants &amp; Bars)</option>',
      '        <option value="3"' + (windowNumber === '3' ? ' selected' : '') + '>W3 — Spa &amp; Wellness (Thermal Clinic)</option>',
      '        <option value="4"' + (windowNumber === '4' ? ' selected' : '') + '>W4 — Minibar &amp; Retail Outlets</option>',
      '        <option value="5"' + (windowNumber === '5' ? ' selected' : '') + '>W5 — Deposit &amp; Advance Payments</option>',
      '        <option value="6"' + (windowNumber === '6' ? ' selected' : '') + '>W6 — Group Master Folio</option>',
      '        <option value="7"' + (windowNumber === '7' ? ' selected' : '') + '>W7 — Corporate Account</option>',
      '        <option value="8"' + (windowNumber === '8' ? ' selected' : '') + '>W8 — Agency / City Ledger</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Tender Type</label>',
      '      <select name="tenderType" id="panoptesh-fp-tender" data-testid="folio-payment-tender-select">',
      '        <option value="CASH_TRY"' + (tenderType === 'CASH_TRY' ? ' selected' : '') + '>CASH_TRY — Cash Register (TRY)</option>',
      '        <option value="CREDIT_CARD_EFT_POS"' + (tenderType === 'CREDIT_CARD_EFT_POS' ? ' selected' : '') + '>CREDIT_CARD_EFT_POS — Ingenico / Beko EFT-POS</option>',
      '        <option value="FX_CASH"' + (tenderType === 'FX_CASH' ? ' selected' : '') + '>FX_CASH — Foreign Currency Cash (EUR/USD TCMB)</option>',
      '        <option value="FX_CURRENCY_TCMB"' + (tenderType === 'FX_CURRENCY_TCMB' ? ' selected' : '') + '>FX_CURRENCY_TCMB — Foreign Currency (EUR/USD TCMB)</option>',
      '        <option value="CITY_LEDGER_CARI"' + (tenderType === 'CITY_LEDGER_CARI' ? ' selected' : '') + '>CITY_LEDGER_CARI — B2B Agency / Corporate Cari Transfer</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Amount (TRY)</label>',
      '      <input type="text" name="amountTry" id="panoptesh-fp-amount" data-testid="folio-payment-amount-input" value="' + amountTry + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>FX Amount (EUR/USD)</label>',
      '      <input type="text" name="fxAmount" id="panoptesh-fp-fx-amount" data-testid="folio-pay-fx-amount" value="' + fxAmount + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>FX Currency (EUR/USD)</label>',
      '      <select name="fxCurrency" id="panoptesh-fp-fx-currency" data-testid="folio-payment-fx-currency-select">',
      '        <option value="EUR"' + (fxCurrency === 'EUR' ? ' selected' : '') + '>EUR — Euro (TCMB Efektif Alış)</option>',
      '        <option value="USD"' + (fxCurrency === 'USD' ? ' selected' : '') + '>USD — US Dollar (TCMB Efektif Alış)</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>TCMB Rate</label>',
      '      <input type="text" name="tcmbExchangeRate" id="panoptesh-fp-tcmb-rate" data-testid="folio-payment-tcmb-rate-input" value="' + tcmbExchangeRate + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Cari Account / Card Ref</label>',
      '    <input type="text" name="cariAccountCode" id="panoptesh-fp-cari-ref" data-testid="folio-payment-ref-input" value="' + cariAccountCode + '" />',
      '  </div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'PMS-05 Cashier Payment, Tender & Checkout Settlement',
      subtitle: 'Folio ' + folioId + ' · Window #' + windowNumber + ' · Zero-Balance Checkout Gate',
      bodyHtml: bodyHtml,
      primaryLabel: 'Post Payment & Settle Window',
      onMount: function(modalCard) {
        var tenderInput = modalCard.querySelector('select[name="tenderType"]');
        var fxInput = modalCard.querySelector('input[name="fxAmount"]');
        var rateInput = modalCard.querySelector('input[name="tcmbExchangeRate"]');
        var amtInput = modalCard.querySelector('input[name="amountTry"]');
        var recomputeFxTry = function() {
          var tVal = (tenderInput && tenderInput.value) || tenderType;
          var fxK = parseKurusFromStr((fxInput && fxInput.value) || fxAmount);
          var r4 = parseRate4FromStr((rateInput && rateInput.value) || tcmbExchangeRate);
          if ((tVal === 'FX_CASH' || tVal === 'FX_CURRENCY_TCMB') && fxK > 0 && r4 > 0 && amtInput) {
            amtInput.value = formatKurusToStr(Number((BigInt(fxK) * BigInt(r4) + 5000n) / 10000n));
          }
        };
        if (fxInput && typeof fxInput.addEventListener === 'function') {
          fxInput.addEventListener('input', recomputeFxTry);
        }
        if (rateInput && typeof rateInput.addEventListener === 'function') {
          rateInput.addEventListener('input', recomputeFxTry);
        }
        if (tenderInput && typeof tenderInput.addEventListener === 'function') {
          tenderInput.addEventListener('change', recomputeFxTry);
        }
      },
      onConfirm: function(modalCard) {
        var winVal = ((modalCard.querySelector('select[name="windowNumber"]') || {}).value || windowNumber).trim();
        var tenderVal = ((modalCard.querySelector('select[name="tenderType"]') || {}).value || tenderType).trim();
        var amtVal = ((modalCard.querySelector('input[name="amountTry"]') || {}).value || amountTry).replace(/\s*TRY$/i, '').replace(/,/g, '').trim();
        var fxAmtVal = ((modalCard.querySelector('input[name="fxAmount"]') || {}).value || fxAmount).trim();
        var fxCurVal = ((modalCard.querySelector('select[name="fxCurrency"]') || {}).value || fxCurrency).trim();
        var tcmbVal = ((modalCard.querySelector('input[name="tcmbExchangeRate"]') || {}).value || tcmbExchangeRate).trim();
        var refVal = ((modalCard.querySelector('input[name="cariAccountCode"]') || {}).value || cariAccountCode).trim();

        var fxKurus = parseKurusFromStr(fxAmtVal);
        var rateScaled4 = parseRate4FromStr(tcmbVal);
        if ((tenderVal === 'FX_CASH' || tenderVal === 'FX_CURRENCY_TCMB') && fxKurus > 0 && rateScaled4 > 0) {
          amtVal = formatKurusToStr(Number((BigInt(fxKurus) * BigInt(rateScaled4) + 5000n) / 10000n));
        }
        var parsedPayAmt = parseFloat(amtVal);
        if (!folioId || isNaN(parsedPayAmt) || parsedPayAmt <= 0) {
          toast('Invalid Payment', 'A valid Folio ID and positive payment amount (> 0.00 TRY) are required.', 'error');
          return;
        }

        postJson('/api/core-pms/folio/payments', {
          folioId: folioId,
          reservationId: data.reservationId || undefined,
          windowNumber: parseInt(winVal, 10) || 1,
          tenderCode: tenderVal,
          tenderType: tenderVal,
          amountTry: amtVal,
          fxAmount: fxAmtVal,
          fxCurrency: fxCurVal,
          tcmbExchangeRate: tcmbVal,
          referenceNo: refVal,
          cariAccountCode: refVal,
          cardLast4: refVal.slice(-4)
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast(
              'Payment Settlement Rejected',
              String(rData.message || rData.error || ('HTTP ' + ((res && res.status) || 422))),
              'error'
            );
            return;
          }
          var targetTable = document.querySelector(
            '#folio-window-table-' + winVal + ' tbody, ' +
            '#folio-window-table-' + winVal + ', ' +
            '[data-testid="folio-window-table-' + winVal + '"] tbody, ' +
            '[data-testid="folio-window-' + winVal + '"] table tbody'
          );
          if (targetTable) {
            var pmtRow = document.createElement('tr');
            pmtRow.setAttribute('data-line-id', 'PMT-' + tenderVal);
            pmtRow.setAttribute('data-live-mutated', 'true');
            pmtRow.innerHTML =
              '<td class="py-1 font-mono whitespace-nowrap">' + liveTodayIso(0).slice(5) + ' · PMT-' + tenderVal + '</td>' +
              '<td class="py-1 pr-1">Payment Settlement (' + tenderVal + ' · ' + refVal + ')</td>' +
              '<td class="py-1 font-mono text-right text-slate-100">-' + amtVal + '</td>';
            targetTable.appendChild(pmtRow);
          }

          var winBadge = document.querySelector(
            '[data-testid="folio-win-' + winVal + '-balance"], [data-window-balance="' + winVal + '"], [data-testid="folio-window-balance-' + winVal + '"]'
          );
          if (winBadge) {
            var newBalStr = rData.updatedWindowBalanceTry || rData.windowBalanceTry || rData.balanceTry || '0.00 TRY';
            winBadge.textContent = newBalStr.indexOf('Window #') === 0 ? newBalStr : ('Window #' + winVal + ' · ' + (newBalStr.indexOf('TRY') !== -1 ? newBalStr : (newBalStr + ' TRY')));
          }

          toast(
            'Window Payment Settled',
            'Window #' + winVal + ' settled via ' + tenderVal + ' (-' + amtVal + ' TRY).',
            'success'
          );
          closeModal();
        });
      }
    });
  }

  function openFolioVoidRebateModal(contextData) {
    var data = contextData || {};
    var folioId = String(data.folioId || '');
    var windowNumber = String(data.windowNumber || data.windowId || '1');
    var entryId = String(data.entryId || data.lineId || '');
    var operation = String(data.operation || 'VOID_LINE');
    var rawAmt = String(data.rebateAmountTry || data.amountTry || data.amount || '').replace(/\s*TRY$/i, '').replace(/,/g, '').replace(/^-/, '').trim();
    var rebateAmountTry = rawAmt || '';
    var reasonCode = String(data.reasonCode || '');

    var bodyHtml = [
      '<form id="panoptesh-folio-void-form" data-testid="folio-void-modal-form" onsubmit="return false;">',
      '  <input type="hidden" name="folioId" value="' + folioId + '" />',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Window (W1–W8)</label>',
      '      <select name="windowNumber" id="panoptesh-fv-window" data-testid="folio-void-window-select">',
      '        <option value="1"' + (windowNumber === '1' ? ' selected' : '') + '>W1 — Guest Personal (Room &amp; Main Stay)</option>',
      '        <option value="2"' + (windowNumber === '2' ? ' selected' : '') + '>W2 — Extras / F&amp;B (Restaurants &amp; Bars)</option>',
      '        <option value="3"' + (windowNumber === '3' ? ' selected' : '') + '>W3 — Spa &amp; Wellness (Thermal Clinic)</option>',
      '        <option value="4"' + (windowNumber === '4' ? ' selected' : '') + '>W4 — Minibar &amp; Retail Outlets</option>',
      '        <option value="5"' + (windowNumber === '5' ? ' selected' : '') + '>W5 — Deposit &amp; Advance Payments</option>',
      '        <option value="6"' + (windowNumber === '6' ? ' selected' : '') + '>W6 — Group Master Folio</option>',
      '        <option value="7"' + (windowNumber === '7' ? ' selected' : '') + '>W7 — Corporate Account</option>',
      '        <option value="8"' + (windowNumber === '8' ? ' selected' : '') + '>W8 — Agency / City Ledger</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Line Entry ID</label>',
      '      <input type="text" name="entryId" id="panoptesh-fv-entry-id" data-testid="folio-void-entry-id-input" value="' + entryId + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Operation</label>',
      '      <select name="operation" id="panoptesh-fv-operation" data-testid="folio-void-operation-select">',
      '        <option value="VOID_LINE"' + (operation === 'VOID_LINE' ? ' selected' : '') + '>VOID_LINE — Full Line Reversal</option>',
      '        <option value="PARTIAL_REBATE"' + (operation === 'PARTIAL_REBATE' ? ' selected' : '') + '>PARTIAL_REBATE — Commercial Rebate / Allowance</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Rebate Amount (TRY)</label>',
      '      <input type="text" name="rebateAmountTry" id="panoptesh-fv-amount" data-testid="folio-void-amount-input" value="' + rebateAmountTry + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Audit Reason Code (Mandatory)</label>',
      '    <input type="text" name="reasonCode" id="panoptesh-fv-reason" data-testid="folio-void-reason-input" value="' + reasonCode + '" />',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Supervisor Actor ID / Username</label>',
      '      <input type="text" name="supervisorActorId" id="panoptesh-fv-sup-actor" data-testid="folio-void-supervisor-actor-input" placeholder="e.g. FOM-01 or supervisor username" value="' + String(data.supervisorActorId || '') + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Supervisor PIN (Override Authorization)</label>',
      '      <input type="password" name="supervisorPin" id="panoptesh-fv-sup-pin" data-testid="folio-void-supervisor-pin-input" autocomplete="off" placeholder="4-6 digit Manager PIN" value="" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Supervisor RFID Badge UID (Optional Alternative to PIN)</label>',
      '    <input type="text" name="badgeUidHex" id="panoptesh-fv-badge-uid" data-testid="folio-void-badge-uid-input" autocomplete="off" placeholder="Hex Badge UID" value="" />',
      '  </div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'PMS-05 Folio Line Void & Commercial Rebate Authorization',
      subtitle: 'Folio ' + folioId + ' · Entry ' + entryId + ' · Mandatory Audit Trail & Supervisor Override',
      bodyHtml: bodyHtml,
      primaryLabel: 'Authorize Void / Rebate',
      onConfirm: function(modalCard) {
        var winVal = ((modalCard.querySelector('select[name="windowNumber"]') || {}).value || windowNumber).trim();
        var entryVal = ((modalCard.querySelector('input[name="entryId"]') || {}).value || entryId).trim();
        var opVal = ((modalCard.querySelector('select[name="operation"]') || {}).value || operation).trim();
        var amtVal = ((modalCard.querySelector('input[name="rebateAmountTry"]') || {}).value || rebateAmountTry).replace(/\s*TRY$/i, '').replace(/,/g, '').replace(/^-/, '').trim();
        var reasonVal = ((modalCard.querySelector('input[name="reasonCode"]') || {}).value || '').trim();
        var supActorVal = ((modalCard.querySelector('input[name="supervisorActorId"]') || {}).value || '').trim();
        var supPinVal = ((modalCard.querySelector('input[name="supervisorPin"]') || {}).value || '').trim();
        var badgeUidVal = ((modalCard.querySelector('input[name="badgeUidHex"]') || {}).value || '').trim();

        postJson('/api/core-pms/folio/entries/' + encodeURIComponent(entryVal) + '/reverse', {
          folioId: folioId,
          windowNumber: parseInt(winVal, 10) || 1,
          entryId: entryVal,
          operation: opVal,
          rebateAmountTry: amtVal,
          allowanceAmountTry: opVal === 'PARTIAL_REBATE' ? amtVal : undefined,
          reasonCode: reasonVal,
          supervisorActorId: supActorVal || undefined,
          supervisorPin: supPinVal || undefined,
          badgeUidHex: badgeUidVal || undefined
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res.ok || rData.ok === false) {
            toast('Void / Rebate Rejected', String(rData.error || 'AUDIT_REASON_CODE_REQUIRED'), 'error');
            return;
          }
          var targetTable = document.querySelector(
            '#folio-window-table-' + winVal + ' tbody, ' +
            '#folio-window-table-' + winVal + ', ' +
            '[data-testid="folio-window-table-' + winVal + '"] tbody, ' +
            '[data-testid="folio-window-' + winVal + '"] table tbody'
          );
          if (targetTable) {
            var voidRow = document.createElement('tr');
            voidRow.setAttribute('data-line-id', 'VOID-' + entryVal);
            voidRow.setAttribute('data-live-mutated', 'true');
            voidRow.innerHTML =
              '<td class="py-1 font-mono whitespace-nowrap">' + liveTodayIso(0).slice(5) + ' · VOID-' + entryVal + '</td>' +
              '<td class="py-1 pr-1">' + opVal + ' (' + reasonVal + ')</td>' +
              '<td class="py-1 font-mono text-right text-slate-100">-' + amtVal + '</td>';
            targetTable.appendChild(voidRow);
          }

          var winBadge = document.querySelector(
            '[data-testid="folio-win-' + winVal + '-balance"], [data-window-balance="' + winVal + '"], [data-testid="folio-window-balance-' + winVal + '"]'
          );
          if (winBadge && (rData.updatedWindowBalanceTry || rData.balanceTry)) {
            var newBalStr = String(rData.updatedWindowBalanceTry || rData.balanceTry);
            winBadge.textContent = newBalStr.indexOf('Window #') === 0 ? newBalStr : ('Window #' + winVal + ' · ' + (newBalStr.indexOf('TRY') !== -1 ? newBalStr : (newBalStr + ' TRY')));
          }

          toast(
            'Folio Line Void / Rebate Recorded',
            entryVal + ' (' + opVal + ': -' + amtVal + ' TRY) logged with reason ' + reasonVal + '.',
            'success'
          );
          closeModal();
        });
      }
    });
  }

  // ==========================================================================
  // Wave 66 — Task 3: Look-to-Book Availability Quote & Group Rooming Import Modals
  // ==========================================================================
  function openLookToBookModal(contextData) {
    var data = contextData || {};
    var checkInDate = String(data.checkInDate || liveTodayIso(0));
    var checkOutDate = String(data.checkOutDate || liveTodayIso(3));
    var adults = String(data.adults || '2');
    var childAgesMonths = String(data.childAgesMonths || '');
    var roomCategory = String(data.roomCategory || 'ALL');
    var ratePlanCode = String(data.ratePlanCode || 'BAR-DIRECT-TRY');
    var boardBasis = String(data.boardBasis || 'BB');
    var guestName = String(data.guestName || '');
    var nameParts = guestName ? guestName.split(/\\s+/) : [];
    var initFirst = String(data.guestFirstName || nameParts[0] || '');
    var initLast = String(data.guestLastName || nameParts.slice(1).join(' ') || '');

    var quoteState = {
      quoted: false,
      quotePayload: null,
      lastResponse: null
    };

    var bodyHtml = [
      '<form id="panoptesh-look-to-book-form" data-testid="look-to-book-modal-form" onsubmit="return false;">',
      '  <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#38BDF8;margin-bottom:8px;">Step 1 — Stay Dates, Building / Room &amp; Rate Plan</div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Check-In Date *</label>',
      '      <input type="date" name="checkInDate" id="panoptesh-ltb-checkin" data-testid="ltb-checkin-input" value="' + checkInDate + '" required />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Check-Out Date *</label>',
      '      <input type="date" name="checkOutDate" id="panoptesh-ltb-checkout" data-testid="ltb-checkout-input" value="' + checkOutDate + '" required />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Adults *</label>',
      '      <input type="number" min="1" max="10" name="adults" id="panoptesh-ltb-adults" data-testid="ltb-adults-input" value="' + adults + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Child Ages (Months, comma-sep)</label>',
      '      <input type="text" name="childAgesMonths" id="panoptesh-ltb-children" data-testid="ltb-children-input" value="' + childAgesMonths + '" placeholder="e.g. 18, 96" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Building / Room / Flat (Live PostgreSQL)</label>',
      '      <select name="selectedUnitNumber" id="panoptesh-ltb-unit" data-testid="ltb-unit-select">',
      '        <option value="">Auto-assign best available unit...</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Room Category (Live PostgreSQL)</label>',
      '      <select name="roomCategory" id="panoptesh-ltb-category" data-testid="ltb-category-select">',
      '        <option value="ALL">All Available Categories</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Rate Plan (Live PostgreSQL)</label>',
      '      <select name="ratePlanCode" id="panoptesh-ltb-rateplan" data-testid="ltb-rateplan-select">',
      '        <option value="' + ratePlanCode + '">' + ratePlanCode + '</option>',
      '      </select>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Board Basis</label>',
      '      <select name="boardBasis" id="panoptesh-ltb-board" data-testid="ltb-board-select">',
      '        <option value="RO"' + (boardBasis === 'RO' ? ' selected' : '') + '>RO — Room Only</option>',
      '        <option value="BB"' + (boardBasis === 'BB' ? ' selected' : '') + '>BB — Bed &amp; Breakfast</option>',
      '        <option value="HB"' + (boardBasis === 'HB' ? ' selected' : '') + '>HB — Half Board</option>',
      '        <option value="FB"' + (boardBasis === 'FB' ? ' selected' : '') + '>FB — Full Board</option>',
      '        <option value="AI"' + (boardBasis === 'AI' ? ' selected' : '') + '>AI — Thermal All-Inclusive</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div id="panoptesh-ltb-quote-panel" data-testid="ltb-quote-breakdown" style="display:none;margin:12px 0;padding:12px;border-radius:8px;background:var(--surface-2, #F7F5F0);border:1px solid var(--border-subtle, #E6E0D5);"></div>',
      '  <div id="panoptesh-ltb-guest-section" data-testid="ltb-guest-portfolio-section" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid var(--border-hairline, #E6E0D5);">',
      '    <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent-primary, #1E4D45);margin-bottom:8px;">Step 2 — Guest Portfolio &amp; KBS Identity Details</div>',
      '    <div class="panoptesh-modal-grid">',
      '      <div class="panoptesh-modal-field">',
      '        <label>Guest First Name *</label>',
      '        <input type="text" name="guestFirstName" id="panoptesh-ltb-first-name" data-testid="ltb-first-name-input" value="' + initFirst + '" placeholder="First Name" />',
      '      </div>',
      '      <div class="panoptesh-modal-field">',
      '        <label>Guest Last Name *</label>',
      '        <input type="text" name="guestLastName" id="panoptesh-ltb-last-name" data-testid="ltb-last-name-input" value="' + initLast + '" placeholder="Last Name" />',
      '      </div>',
      '    </div>',
      '    <div class="panoptesh-modal-grid">',
      '      <div class="panoptesh-modal-field">',
      '        <label>Citizenship / Country *</label>',
      '        <select name="citizenshipCountry" id="panoptesh-ltb-country" data-testid="ltb-country-select" required>',
      '          <option value="" selected>—</option>',
      '          <option value="TR">TR — Turkey (TCKN 11 digits)</option>',
      '          <option value="DE">DE — Germany (Passport)</option>',
      '          <option value="GB">GB — United Kingdom (Passport)</option>',
      '          <option value="RU">RU — Russia (Passport)</option>',
      '          <option value="NL">NL — Netherlands (Passport)</option>',
      '          <option value="US">US — United States (Passport)</option>',
      '          <option value="AE">AE — UAE (Passport)</option>',
      '        </select>',
      '      </div>',
      '      <div class="panoptesh-modal-field">',
      '        <label>TCKN (11 digits) / Passport No *</label>',
      '        <input type="text" name="tcknOrPassport" id="panoptesh-ltb-tckn" data-testid="ltb-tckn-input" placeholder="11-digit TCKN or Passport No" />',
      '      </div>',
      '    </div>',
      '    <div class="panoptesh-modal-grid">',
      '      <div class="panoptesh-modal-field">',
      '        <label>Phone Number *</label>',
      '        <input type="text" name="guestPhone" id="panoptesh-ltb-phone" data-testid="ltb-phone-input" placeholder="+90 5xx xxx xx xx" />',
      '      </div>',
      '      <div class="panoptesh-modal-field">',
      '        <label>Email Address *</label>',
      '        <input type="email" name="guestEmail" id="panoptesh-ltb-email" data-testid="ltb-email-input" placeholder="guest@example.com" />',
      '      </div>',
      '    </div>',
      '    <div class="panoptesh-modal-grid">',
      '      <div class="panoptesh-modal-field">',
      '        <label>Date of Birth</label>',
      '        <input type="date" name="guestBirthDate" id="panoptesh-ltb-dob" data-testid="ltb-dob-input" />',
      '      </div>',
      '      <div class="panoptesh-modal-field">',
      '        <label>Payment / Guarantee Method *</label>',
      '        <select name="paymentMethod" id="panoptesh-ltb-payment" data-testid="ltb-payment-select">',
      '          <option value="PAY_AT_HOTEL">Pay at Hotel (Front Desk)</option>',
      '          <option value="DEPOSIT_30_CARD">30% Credit Card Pre-Auth</option>',
      '          <option value="BANK_TRANSFER">EFT / Wire Transfer</option>',
      '          <option value="AGENCY_VOUCHER">Tour Operator / OTA Voucher</option>',
      '          <option value="CORPORATE_LRA">Corporate City Ledger (LRA)</option>',
      '        </select>',
      '      </div>',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Special Requests / Allergies / Notes</label>',
      '      <input type="text" name="specialRequests" id="panoptesh-ltb-notes" data-testid="ltb-notes-input" placeholder="High floor, baby crib, gluten-free, late arrival..." />',
      '    </div>',
      '  </div>',
      '  <div id="panoptesh-ltb-error" style="display:none;margin-top:8px;padding:8px 10px;border-radius:6px;background:#3B1219;border:1px solid #991B1B;color:#FCA5A5;font-size:12px;"></div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'PMS-02/03 Look-to-Book — Live Price Quote & Guest Portfolio',
      subtitle: 'Step 1: Live Availability & 8-Step Tax Waterfall Quote → Step 2: Guest Portfolio & Booking',
      bodyHtml: bodyHtml,
      primaryLabel: 'Step 1: Get Live Price Quote',
      onMount: function(modalCard) {
        // Hydrate Buildings / Rooms / Categories from live PostgreSQL
        if (typeof fetch === 'function') {
          fetch('/api/admin/facility/topology', { headers: { Accept: 'application/json' } })
            .then(function(r) { return r.ok ? r.json() : null; })
            .then(function(json) {
              var topo = json && json.topology;
              if (!topo) return;
              var unitSel = modalCard.querySelector('#panoptesh-ltb-unit');
              if (unitSel && Array.isArray(topo.units)) {
                topo.units.forEach(function(u) {
                  var opt = document.createElement('option');
                  opt.value = u.unit_number;
                  opt.textContent = u.block_name + ' · ' + u.unit_number + ' (' + u.category_code + ', Fl ' + u.floor_number + ' — ' + u.fo_occupancy_status + ')';
                  unitSel.appendChild(opt);
                });
              }
              var catSel = modalCard.querySelector('#panoptesh-ltb-category');
              if (catSel && Array.isArray(topo.categories)) {
                topo.categories.forEach(function(c) {
                  var opt = document.createElement('option');
                  opt.value = c.category_code;
                  opt.textContent = c.category_code + ' — ' + c.category_name_tr;
                  catSel.appendChild(opt);
                });
              }
            })
            .catch(function() {});

          fetch('/api/domain/records/rms_rate_plan', { headers: { Accept: 'application/json' } })
            .then(function(r) { return r.ok ? r.json() : null; })
            .then(function(json) {
              var rows = json && json.rows;
              var rpSel = modalCard.querySelector('#panoptesh-ltb-rateplan');
              if (rpSel && Array.isArray(rows) && rows.length > 0) {
                rpSel.innerHTML = '';
                rows.forEach(function(rp) {
                  var opt = document.createElement('option');
                  opt.value = rp.rate_plan_code;
                  opt.textContent = rp.rate_plan_code + ' — ' + rp.rate_plan_name_tr + ' (' + (rp.currency_code || 'TRY') + ')';
                  rpSel.appendChild(opt);
                });
              }
            })
            .catch(function() {});
        }

        // Reset quote if stay parameters change
        ['#panoptesh-ltb-checkin', '#panoptesh-ltb-checkout', '#panoptesh-ltb-adults', '#panoptesh-ltb-children', '#panoptesh-ltb-unit', '#panoptesh-ltb-category', '#panoptesh-ltb-rateplan', '#panoptesh-ltb-board'].forEach(function(sel) {
          var el = modalCard.querySelector(sel);
          if (el) {
            el.addEventListener('change', function() {
              quoteState.quoted = false;
              var btn = modalCard.querySelector('[data-testid="panoptesh-modal-confirm-btn"]');
              if (btn) btn.textContent = 'Step 1: Get Live Price Quote';
            });
          }
        });
      },
      onConfirm: function(modalCard) {
        var errBox = modalCard.querySelector('#panoptesh-ltb-error');
        var showErr = function(msg) {
          if (errBox) {
            errBox.textContent = msg;
            errBox.style.display = 'block';
          }
          toast('Validation Error', msg, 'error');
        };
        if (errBox) errBox.style.display = 'none';

        var ciVal = ((modalCard.querySelector('[name="checkInDate"]') || {}).value || checkInDate).trim();
        var coVal = ((modalCard.querySelector('[name="checkOutDate"]') || {}).value || checkOutDate).trim();
        if (!ciVal || !coVal || coVal <= ciVal) {
          showErr('Check-out date must be strictly after check-in date.');
          return;
        }
        var adultsRaw = ((modalCard.querySelector('[name="adults"]') || {}).value || adults).trim();
        var childRaw = ((modalCard.querySelector('[name="childAgesMonths"]') || {}).value || childAgesMonths).trim();
        var unitVal = ((modalCard.querySelector('[name="selectedUnitNumber"]') || {}).value || '').trim();
        var catVal = ((modalCard.querySelector('[name="roomCategory"]') || {}).value || roomCategory).trim();
        var rpVal = ((modalCard.querySelector('[name="ratePlanCode"]') || {}).value || ratePlanCode).trim();
        var boardVal = ((modalCard.querySelector('[name="boardBasis"]') || {}).value || boardBasis).trim();
        var adultsNum = parseInt(String(adultsRaw), 10) || 2;
        var childMonthsList = childRaw
          ? String(childRaw)
              .split(',')
              .map(function(part) { return parseInt(part.trim(), 10); })
              .filter(function(num) { return !isNaN(num) && num >= 0; })
          : [];

        // STEP 1: Fetch Live Price Quote FIRST via canonical PG /api/core-pms/rms/quote — NEVER blind-book!
        if (!quoteState.quoted) {
          postJson('/api/core-pms/rms/quote', {
            arrivalDate: ciVal,
            departureDate: coVal,
            checkInDate: ciVal,
            checkOutDate: coVal,
            adultCount: adultsNum,
            adults: adultsNum,
            childAgesMonths: childMonthsList,
            selectedUnitNumber: unitVal || undefined,
            categoryCode: catVal,
            roomCategory: catVal,
            ratePlanCode: rpVal,
            boardBasisCode: boardVal,
            boardBasis: boardVal
          }).then(function(res) {
            var rData = (res && res.data) || {};
            if (!res || !res.ok || rData.ok === false) {
              showErr(String(rData.message || rData.error || 'Failed to calculate quote'));
              return;
            }
            quoteState.quoted = true;
            quoteState.lastResponse = rData;
            var q = rData.quote || {};
            var quotePanel = modalCard.querySelector('#panoptesh-ltb-quote-panel');
            if (quotePanel) {
              quotePanel.innerHTML = [
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">',
                '  <span style="font-size:12px;font-weight:700;color:var(--accent-primary, #1E4D45);">LIVE PRICE QUOTE · ' + (rData.nights || 1) + ' NIGHT(S) · ' + boardVal + '</span>',
                '  <span style="font-size:11px;padding:2px 8px;border-radius:99px;background:#EBF5F0;border:1px solid #1E4D45;color:#1E4D45;font-weight:600;">' + (rData.availableUnitCount || 0) + ' Units Available · Rec: #' + (rData.recommendedUnitId || '—') + '</span>',
                '</div>',
                '<div style="display:grid;grid-template-columns:1fr auto;gap:4px 12px;font-size:12px;color:var(--text-secondary, #4A453E);font-family:var(--font-mono, monospace);">',
                '  <span>Nightly Base Rate (' + boardVal + ', ' + adultsNum + 'A):</span><span>' + (q.nightlyBaseRateTry || '—') + ' TRY / night</span>',
                '  <span>Room &amp; Child Base Subtotal:</span><span>' + (q.grossTry || '—') + ' TRY</span>',
                '  <span>Child Supplements:</span><span>' + (q.childSupplementTry || '0.00') + ' TRY</span>',
                '  <span>Net Accommodation Base (Matrah):</span><span>' + (q.netMatrahTry || '—') + ' TRY</span>',
                '  <span>Konaklama Vergisi (2%):</span><span>' + (q.konaklamaTax2PctTry || '—') + ' TRY</span>',
                '  <span>KDV / VAT (10%):</span><span>' + (q.kdv10PctTry || '—') + ' TRY</span>',
                '  <span style="font-weight:700;color:var(--text-primary, #1C1A17);border-top:1px solid var(--border-subtle, #E6E0D5);padding-top:6px;">GRAND TOTAL PAYABLE:</span>',
                '  <span style="font-weight:700;font-size:14px;color:var(--accent-primary, #1E4D45);border-top:1px solid var(--border-subtle, #E6E0D5);padding-top:6px;">' + (q.totalPayableTry || '—') + ' TRY</span>',
                '</div>'
              ].join('');
              quotePanel.style.display = 'block';
            }
            var guestSection = modalCard.querySelector('#panoptesh-ltb-guest-section');
            if (guestSection) {
              guestSection.style.display = 'block';
            }
            var confirmBtn = modalCard.querySelector('[data-testid="panoptesh-modal-confirm-btn"]');
            if (confirmBtn) {
              confirmBtn.textContent = 'Step 2: Confirm & Book Reservation (' + (q.totalPayableTry || '') + ' TRY)';
            }
            toast('Price Quote Ready', 'Total: ' + (q.totalPayableTry || '—') + ' TRY for ' + (rData.nights || 1) + ' night(s). Complete Guest Portfolio below to book.', 'info');
          });
          return;
        }

        // STEP 2: Validate Guest Portfolio Details BEFORE Booking
        var firstVal = ((modalCard.querySelector('[name="guestFirstName"]') || {}).value || '').trim();
        var lastVal = ((modalCard.querySelector('[name="guestLastName"]') || {}).value || '').trim();
        var countryVal = ((modalCard.querySelector('[name="citizenshipCountry"]') || {}).value || 'TR').trim();
        var tcknVal = ((modalCard.querySelector('[name="tcknOrPassport"]') || {}).value || '').trim();
        var phoneVal = ((modalCard.querySelector('[name="guestPhone"]') || {}).value || '').trim();
        var emailVal = ((modalCard.querySelector('[name="guestEmail"]') || {}).value || '').trim();
        var dobVal = ((modalCard.querySelector('[name="guestBirthDate"]') || {}).value || '').trim();
        var payVal = ((modalCard.querySelector('[name="paymentMethod"]') || {}).value || 'PAY_AT_HOTEL').trim();
        var notesVal = ((modalCard.querySelector('[name="specialRequests"]') || {}).value || '').trim();

        if (!firstVal || !lastVal) {
          showErr('Guest First Name and Last Name are required.');
          return;
        }
        if (!tcknVal) {
          showErr('TCKN (11 digits for TR) or Passport Number is required for Guest Portfolio & KBS.');
          return;
        }
        if (countryVal === 'TR' && !/^\\d{11}$/.test(tcknVal)) {
          showErr('Turkish citizens require a valid 11-digit TCKN.');
          return;
        }
        if (!phoneVal || !emailVal) {
          showErr('Guest Phone Number and Email Address are required.');
          return;
        }

        var fullGuestName = firstVal + ' ' + lastVal;
        postJson('/api/core-pms/reservations', {
          arrivalDate: ciVal,
          departureDate: coVal,
          checkInDate: ciVal,
          checkOutDate: coVal,
          adultCount: adultsNum,
          adults: adultsNum,
          childAgesMonths: childMonthsList,
          selectedUnitNumber: unitVal || undefined,
          categoryCode: catVal,
          roomCategory: catVal,
          ratePlanCode: rpVal,
          boardBasisCode: boardVal,
          boardBasis: boardVal,
          guestName: fullGuestName,
          guestFirstName: firstVal,
          guestLastName: lastVal,
          citizenshipCountry: countryVal,
          tcknOrPassport: tcknVal,
          guestPhone: phoneVal,
          guestEmail: emailVal,
          guestBirthDate: dobVal || undefined,
          paymentMethod: payVal,
          specialRequests: notesVal || undefined
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            showErr(String(rData.message || rData.error || ('HTTP ' + ((res && res.status) || 500))));
            return;
          }
          var assignedUnit = rData.assignedUnitNumber || rData.recommendedUnitId || '—';
          var createdResId = rData.reservationId || rData.bookedReservationId || '';
          var totalFormatted = rData.totalGrossTry || (rData.quote && rData.quote.totalPayableTry ? rData.quote.totalPayableTry + ' TRY' : '—');
          toast(
            'Look-to-Book Reservation Confirmed',
            fullGuestName + ' booked in Unit #' + assignedUnit + ' (' + createdResId + ', ' + totalFormatted + ').',
            'success'
          );
          closeModal();
          setTimeout(function() { window.location.reload(); }, 600);
        });
      }
    });
  }

  function parseRoomingRowsInput(rawRowsStr, fallbackRows) {
    var trimmed = String(rawRowsStr || '').trim();
    if (!trimmed) return Array.isArray(fallbackRows) ? fallbackRows : [];
    if (trimmed.charAt(0) === '[') {
      try {
        var parsedJson = JSON.parse(trimmed);
        if (Array.isArray(parsedJson) && parsedJson.length > 0) {
          return parsedJson;
        }
      } catch (_e) {
        // Fall through to CSV/TSV line parser
      }
    }
    var lines = trimmed
      .split(/\\r?\\n|;/)
      .map(function(l) { return l.trim(); })
      .filter(Boolean);
    var resultRows = [];
    lines.forEach(function(line, idx) {
      if (
        idx === 0 &&
        /^guest\\s*_?\\s*name/i.test(line)
      ) {
        return;
      }
      var parts = line.indexOf('\\t') !== -1 ? line.split('\\t') : line.split(',');
      var p0 = String(parts[0] || ('Group Guest #' + (idx + 1))).trim();
      var p1 = String(parts[1] || '').trim();
      var p2 = String(parts[2] || '').trim();
      var p3 = String(parts[3] || '').trim();
      var p4 = String(parts[4] || '').trim();
      var p5 = String(parts[5] || '').trim();
      var isDateAt3 = /^\\d{4}-\\d{2}-\\d{2}$/.test(p3);
      if (isDateAt3) {
        // Format: GuestName,TCKN,UnitId,CheckIn,CheckOut,BoardCode
        resultRows.push({
          guestName: p0,
          tcknOrPassport: p1 || undefined,
          unitNumber: p2 || '',
          unitId: p2 || '',
          checkInDate: p3 || liveTodayIso(5),
          checkOutDate: p4 || liveTodayIso(8),
          boardCode: p5 || 'THERMAL_FB_PLUS',
          rateTry: /^\\d+(?:\\.\\d+)?$/.test(p5) ? p5 : ''
        });
      } else {
        // Format: GuestName,UnitId,CheckIn,CheckOut,RateTry,TCKN
        resultRows.push({
          guestName: p0,
          unitNumber: p1 || '',
          unitId: p1 || '',
          checkInDate: p2 || liveTodayIso(5),
          checkOutDate: p3 || liveTodayIso(8),
          rateTry: p4 || '',
          tcknOrPassport: p5 || undefined
        });
      }
    });
    return resultRows.length > 0 ? resultRows : (Array.isArray(fallbackRows) ? fallbackRows : []);
  }

  function openGroupRoomingImportModal(contextData) {
    var data = contextData || {};
    var groupCode = String(data.groupCode || '');
    var agencyName = String(data.agencyName || '');
    var defaultRows = Array.isArray(data.rows) && data.rows.length > 0
      ? data.rows
      : [];
    var defaultRowsText = typeof data.csvContent === 'string' && data.csvContent.trim()
      ? data.csvContent.trim()
      : (defaultRows.length > 0 ? JSON.stringify(defaultRows) : '');

    var bodyHtml = [
      '<form id="panoptesh-group-rooming-form" data-testid="group-rooming-modal-form" onsubmit="return false;">',
      '  <div class="panoptesh-modal-grid">',
      '    <div class="panoptesh-modal-field">',
      '      <label>Group Block Code</label>',
      '      <input type="text" name="groupCode" id="panoptesh-grp-code" data-testid="group-rooming-code-input" value="' + groupCode + '" />',
      '    </div>',
      '    <div class="panoptesh-modal-field">',
      '      <label>Tour Operator / Agency</label>',
      '      <input type="text" name="agencyName" id="panoptesh-grp-agency" data-testid="group-rooming-agency-input" value="' + agencyName + '" />',
      '    </div>',
      '  </div>',
      '  <div class="panoptesh-modal-field">',
      '    <label>Rooming List Payload (JSON Array or CSV/TSV Lines)</label>',
      '    <input type="text" name="roomingRowsJson" id="panoptesh-grp-rows" data-testid="group-rooming-rows-input" value=\\'' + defaultRowsText + '\\' />',
      '  </div>',
      '</form>'
    ].join('\\n');

    return openModal({
      title: 'PMS-02/03 Group Rooming-List Bulk Importer',
      subtitle: 'Bulk Reservation Creation, Room Blokaj Assignment & KBS Pre-Registration',
      bodyHtml: bodyHtml,
      primaryLabel: 'Import Group Rooming List',
      onConfirm: function(modalCard) {
        var grpCodeVal = ((modalCard.querySelector('[name="groupCode"]') || {}).value || groupCode).trim();
        var agencyVal = ((modalCard.querySelector('[name="agencyName"]') || {}).value || agencyName).trim();
        var rawRowsStr = ((modalCard.querySelector('[name="roomingRowsJson"]') || {}).value || defaultRowsText).trim();

        var parsedRows = parseRoomingRowsInput(rawRowsStr, defaultRows);

        postJson('/api/core-pms/groups/' + encodeURIComponent(grpCodeVal) + '/rooming-list', {
          groupCode: grpCodeVal,
          agencyName: agencyVal,
          guests: parsedRows,
          rows: parsedRows,
          roomingRows: parsedRows,
          csvContent: rawRowsStr
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res.ok || rData.ok === false) {
            toast(
              'Group Rooming Import Conflict',
              String(rData.reason || rData.error || 'GROUP_IMPORT_UNIT_CONFLICT'),
              'error'
            );
            return;
          }
          var importedCount = rData.importedCount || parsedRows.length;
          toast(
            'Group Rooming List Imported',
            grpCodeVal + ' (' + agencyVal + '): ' + importedCount + ' reservations created and assigned.',
            'success'
          );
          closeModal();
        });
      }
    });
  }

  function refreshLiveStateInDom() {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    return fetch('/api/live-state', {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    }).then(function(res) {
      if (!res || typeof res.json !== 'function') return {};
      return res.json().catch(function() { return {}; });
    }).then(function(liveData) {
      var d = (liveData && (liveData.data || liveData.liveState || liveData)) || {};
      var nextRev = d.liveStateRevision || d.revision || (d.synchronizer && d.synchronizer.liveStateRevision);
      var revBadge = document.querySelector('[data-testid="live-revision-badge"]');
      if (revBadge) {
        if (!nextRev) {
          var m = String(revBadge.textContent || '').match(/(\d+)/);
          nextRev = m && m[1] ? (parseInt(m[1], 10) + 1) : 2;
        }
        revBadge.textContent = 'Rev #' + nextRev;
        revBadge.setAttribute('data-live-revision', String(nextRev));
      }
      var tapeRevBadge = document.querySelector('[data-testid="tape-chart-live-revision"]');
      if (tapeRevBadge) {
        if (!nextRev) {
          var tm = String(tapeRevBadge.textContent || '').match(/(\d+)/);
          nextRev = tm && tm[1] ? (parseInt(tm[1], 10) + 1) : 2;
        }
        tapeRevBadge.textContent = 'Live Rev #' + nextRev;
        tapeRevBadge.setAttribute('data-live-revision', String(nextRev));
      }
      var allRevEls = document.querySelectorAll('[data-live-revision]');
      if (allRevEls && typeof allRevEls.forEach === 'function' && nextRev) {
        allRevEls.forEach(function(el) {
          el.setAttribute('data-live-revision', String(nextRev));
        });
      }
      var primaryRevEls = document.querySelectorAll('[data-testid^="primary-live-revision-"], [data-testid="live-workbench-revision-badge"], [data-testid="live-state-revision-badge"]');
      if (primaryRevEls && typeof primaryRevEls.forEach === 'function' && nextRev) {
        primaryRevEls.forEach(function(el) {
          el.textContent = 'Sync #' + nextRev;
          el.setAttribute('data-live-revision', String(nextRev));
        });
      }
      return d;
    }).catch(function() {
      return null;
    });
  }

  function applyClientFilterPill(pillEl) {
    if (!pillEl) return { filterValue: 'ALL', visibleCount: 0 };
    var parentGroup = pillEl.parentNode;
    if (parentGroup && typeof parentGroup.querySelectorAll === 'function') {
      var siblingPills = parentGroup.querySelectorAll('.filter-pill, [data-action="filter-campus-block"], [data-filter-block], [data-filter-status]');
      if (siblingPills && typeof siblingPills.forEach === 'function') {
        siblingPills.forEach(function(sib) {
          if (sib && sib.classList) sib.classList.remove('active');
        });
      }
    }
    if (pillEl.classList) {
      pillEl.classList.add('active');
    }

    var ds = pillEl.dataset || {};
    var rawToken = String(
      ds.block ||
      ds.filterBlock ||
      ds.filterStatus ||
      ds.filter ||
      pillEl.getAttribute('data-block') ||
      pillEl.getAttribute('data-filter-block') ||
      pillEl.getAttribute('data-filter-status') ||
      pillEl.textContent ||
      'ALL'
    ).trim();
    var upperToken = rawToken.toUpperCase();
    var isAll =
      !upperToken ||
      upperToken === 'ALL' ||
      upperToken.indexOf('ALL ') === 0 ||
      upperToken.indexOf('TÜM') === 0;

    var candidateRows = [];
    var unitRows = document.querySelectorAll('tr[data-unit-row], .room-cell.unit-card, .unit-card[data-room-number]');
    if (unitRows && unitRows.length > 0) {
      unitRows.forEach(function(r) { candidateRows.push(r); });
    } else {
      var tableRows = document.querySelectorAll('tbody tr');
      if (tableRows && tableRows.length > 0) {
        tableRows.forEach(function(r) { candidateRows.push(r); });
      }
    }

    var visibleCount = 0;
    candidateRows.forEach(function(el) {
      if (!el) return;
      if (isAll) {
        if (el.style) el.style.display = '';
        el.setAttribute('data-filtered-hidden', 'false');
        visibleCount = visibleCount + 1;
        return;
      }
      var hay = (
        String(el.textContent || '') + ' ' +
        String(el.getAttribute('data-unit-row') || '') + ' ' +
        String(el.getAttribute('data-block') || '') + ' ' +
        String(el.getAttribute('data-fo-status') || '') + ' ' +
        String(el.getAttribute('data-hk-status') || '')
      ).toUpperCase();

      var matched = false;
      if (upperToken === 'A1') {
        matched = hay.indexOf('A1') !== -1 || hay.indexOf('LOCK-OFF') !== -1;
      } else if (upperToken === 'VILLAS') {
        matched = hay.indexOf('VILLA') !== -1 || hay.indexOf('C1') !== -1;
      } else if (upperToken === 'DEVREMULK') {
        matched = hay.indexOf('DEVREMÜLK') !== -1 || hay.indexOf('DEVREMULK') !== -1 || hay.indexOf('TAPU') !== -1 || hay.indexOf('B1') !== -1;
      } else {
        matched = hay.indexOf(upperToken) !== -1;
      }

      if (el.style) {
        el.style.display = matched ? '' : 'none';
      }
      el.setAttribute('data-filtered-hidden', matched ? 'false' : 'true');
      if (matched) visibleCount = visibleCount + 1;
    });

    toast('Filter Applied (' + rawToken + ')', 'Displaying ' + visibleCount + ' matching row(s) in active view.', 'info');
    return { filterValue: rawToken, visibleCount: visibleCount };
  }

  function executeScreenAction(screenCode, payload, actionType) {
    var code = screenCode || detectActiveScreenCode();
    var type = actionType || 'MUTATION';
    return postJson('/api/screen-action', {
      screenCode: code,
      actionType: type,
      payload: payload || {}
    }).then(function(res) {
      if (res && res.ok && !(res.data && res.data.ok === false)) {
        toast(code + ' Action Executed', 'Completed via Edge RPC.', 'success');
        return refreshLiveStateInDom().then(function() {
          return res;
        });
      } else {
        var errMsg =
          (res && res.data && (res.data.message || res.data.error)) ||
          (res && res.error) ||
          ('HTTP ' + ((res && res.status) || 500));
        toast(code + ' Action Failed', String(errMsg), 'error');
      }
      return res;
    });
  }

  // ==========================================================================
  // HTML5 Drag-and-Drop Event Delegation for PMS-01 Tape Chart
  // ==========================================================================
  function clearDragHighlights() {
    var draggingEls = document.querySelectorAll('.tape-bar-dragging');
    draggingEls.forEach(function(el) { el.classList.remove('tape-bar-dragging'); });
    var hoverEls = document.querySelectorAll('.tape-drop-target-hover');
    hoverEls.forEach(function(el) { el.classList.remove('tape-drop-target-hover'); });
  }

  function handleDragStart(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var bar = target.closest('.tape-res-bar[draggable="true"], [data-draggable-res="true"], .tape-res-bar');
    if (!bar) return;

    dragState.draggedEl = bar;
    dragState.reservationId = bar.getAttribute('data-res-id') || bar.getAttribute('data-reservation-id') || '';
    dragState.sourceUnitId = bar.getAttribute('data-unit-id') || bar.getAttribute('data-room-number') || bar.getAttribute('data-unit-code') || '';
    dragState.guestName = bar.getAttribute('data-guest') || bar.getAttribute('data-guest-name') || '';
    dragState.checkInDate = bar.getAttribute('data-checkin') || bar.getAttribute('data-check-in') || liveTodayIso(0);
    dragState.checkOutDate = bar.getAttribute('data-checkout') || bar.getAttribute('data-check-out') || liveTodayIso(4);

    bar.classList.add('tape-bar-dragging');
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      try {
        ev.dataTransfer.setData('text/plain', JSON.stringify({
          reservationId: dragState.reservationId,
          sourceUnitId: dragState.sourceUnitId,
          guestName: dragState.guestName,
          checkInDate: dragState.checkInDate,
          checkOutDate: dragState.checkOutDate
        }));
      } catch (_e) {}
    }
  }

  function handleDragOver(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var dropTarget = target.closest(
      '.tape-drop-cell[data-drop-unit], tr[data-unit-row], .unit-card[data-unit], tr[data-testid^="timeline-row-"], .tape-empty-slot'
    );
    if (!dropTarget) return;
    ev.preventDefault();
    if (ev.dataTransfer) {
      ev.dataTransfer.dropEffect = 'move';
    }
    dropTarget.classList.add('tape-drop-target-hover');
  }

  function handleDragLeave(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var dropTarget = target.closest(
      '.tape-drop-cell[data-drop-unit], tr[data-unit-row], .unit-card[data-unit], tr[data-testid^="timeline-row-"], .tape-empty-slot'
    );
    if (dropTarget) {
      dropTarget.classList.remove('tape-drop-target-hover');
    }
  }

  function handleDrop(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var dropTarget = target.closest(
      '.tape-drop-cell[data-drop-unit], tr[data-unit-row], .unit-card[data-unit], tr[data-testid^="timeline-row-"], .tape-empty-slot'
    );
    if (!dropTarget) return;
    ev.preventDefault();
    clearDragHighlights();

    var parentRow = dropTarget.closest('tr[data-unit-row], tr[data-testid^="timeline-row-"]');
    var targetUnitId =
      dropTarget.getAttribute('data-drop-unit') ||
      dropTarget.getAttribute('data-unit-row') ||
      dropTarget.getAttribute('data-unit') ||
      dropTarget.getAttribute('data-room-number') ||
      (parentRow && (parentRow.getAttribute('data-unit-row') || (parentRow.getAttribute('data-testid') || '').replace(/^timeline-row-/, ''))) ||
      '102';
    var targetDropDate = String(dropTarget.getAttribute('data-drop-date') || '').trim();

    var origCheckIn = dragState.checkInDate || liveTodayIso(0);
    var origCheckOut = dragState.checkOutDate || liveTodayIso(4);
    var payload = {
      reservationId: dragState.reservationId || '',
      sourceUnitId: dragState.sourceUnitId || '',
      targetUnitId: targetUnitId,
      checkInDate: origCheckIn,
      checkOutDate: origCheckOut
    };

    if (ev.dataTransfer && typeof ev.dataTransfer.getData === 'function') {
      try {
        var rawTransfer = ev.dataTransfer.getData('text/plain');
        if (rawTransfer) {
          var parsed = JSON.parse(rawTransfer);
          if (parsed.reservationId) payload.reservationId = parsed.reservationId;
          if (parsed.sourceUnitId) payload.sourceUnitId = parsed.sourceUnitId;
          if (parsed.checkInDate) {
            origCheckIn = parsed.checkInDate;
            payload.checkInDate = parsed.checkInDate;
          }
          if (parsed.checkOutDate) {
            origCheckOut = parsed.checkOutDate;
            payload.checkOutDate = parsed.checkOutDate;
          }
        }
      } catch (_e) {}
    }

    if (/^\\d{4}-\\d{2}-\\d{2}$/.test(targetDropDate)) {
      var durationDays = diffIsoDateDays(origCheckIn, origCheckOut);
      payload.checkInDate = targetDropDate;
      payload.checkOutDate = addDaysToIsoDate(targetDropDate, durationDays);
      payload.targetDropDate = targetDropDate;
    }

    moveTapeChartReservation(payload);
  }

  function getActiveTheme() {
    var cur = document.documentElement.getAttribute('data-theme');
    return cur === 'dusk' || cur === 'obsidian' ? 'dusk' : 'travertine';
  }

  function syncThemeToggleButtons(theme) {
    var active = theme === 'dusk' ? 'dusk' : 'travertine';
    var btns = document.querySelectorAll('.theme-toggle-btn, [data-action="toggle-theme"]');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      if (!btn) continue;
      var isMenuToggle = btn.getAttribute('data-testid') === 'user-menu-theme-toggle' || btn.getAttribute('role') === 'menuitemcheckbox';
      if (isMenuToggle) {
        btn.setAttribute('aria-checked', active === 'dusk' ? 'true' : 'false');
        var iconEl = btn.querySelector('.theme-toggle-icon');
        var labelEl = btn.querySelector('.theme-toggle-label');
        var pillEl = btn.querySelector('[data-theme-pill]');
        if (iconEl) iconEl.textContent = active === 'dusk' ? '☀' : '☾';
        if (labelEl) labelEl.textContent = 'Theme';
        if (pillEl) pillEl.textContent = active === 'dusk' ? 'Dark' : 'Light';
        btn.setAttribute('title', active === 'dusk' ? 'Switch to Light Theme' : 'Switch to Dark Theme');
      } else {
        btn.setAttribute('aria-pressed', active === 'dusk' ? 'true' : 'false');
        if (active === 'dusk') {
          btn.innerHTML = '<span class="theme-toggle-icon" aria-hidden="true">☀</span><span class="theme-toggle-label">Light</span>';
          btn.setAttribute('title', 'Switch to Warm Travertine Daylight');
        } else {
          btn.innerHTML = '<span class="theme-toggle-icon" aria-hidden="true">☾</span><span class="theme-toggle-label">Dark</span>';
          btn.setAttribute('title', 'Switch to Dusk Charcoal Dark');
        }
      }
    }
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', active === 'dusk' ? '#161513' : '#F7F5F0');
    }
  }

  function toggleTheme() {
    var current = getActiveTheme();
    var next = current === 'dusk' ? 'travertine' : 'dusk';
    document.documentElement.setAttribute('data-theme', next);
    try {
      window.localStorage.setItem('panoptes_theme', next);
    } catch (_e) {}
    syncThemeToggleButtons(next);
    return next;
  }

  function getActiveLanguage() {
    var attr = (document.documentElement.getAttribute('data-lang') || document.documentElement.getAttribute('lang') || '').toLowerCase();
    if (attr === 'tr' || attr === 'en') return attr;
    try {
      var stored = (window.localStorage.getItem('panoptesh_lang') || '').toLowerCase();
      if (stored === 'tr' || stored === 'en') return stored;
    } catch (_e) {}
    return 'en';
  }

  function syncLanguageButtons(lang) {
    var normalized = lang === 'tr' ? 'tr' : 'en';
    document.documentElement.setAttribute('lang', normalized);
    document.documentElement.setAttribute('data-lang', normalized);
    var btns = document.querySelectorAll('[data-action="set-language"]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (!b) continue;
      var choice = (b.getAttribute('data-lang-choice') || '').toLowerCase();
      var isSelected = choice === normalized;
      b.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      if (isSelected) {
        b.classList.add('is-active');
      } else {
        b.classList.remove('is-active');
      }
    }
  }

  function setLanguage(lang) {
    var normalized = String(lang || '').toLowerCase() === 'tr' ? 'tr' : 'en';
    document.documentElement.setAttribute('lang', normalized);
    document.documentElement.setAttribute('data-lang', normalized);
    try {
      window.localStorage.setItem('panoptesh_lang', normalized);
    } catch (_e) {}
    try {
      document.cookie = 'panoptesh_lang=' + normalized + '; Path=/; Max-Age=31536000; SameSite=Lax';
    } catch (_e) {}
    syncLanguageButtons(normalized);
    return normalized;
  }

  function getUserMenuElements() {
    var root = document.querySelector('[data-testid="portal-user-menu"]');
    if (!root) return null;
    return {
      root: root,
      trigger: root.querySelector('[data-testid="portal-user-menu-trigger"]'),
      dropdown: root.querySelector('[data-testid="portal-user-menu-dropdown"]'),
      subTrigger: root.querySelector('[data-testid="user-menu-switch-operator-trigger"]'),
      subPanel: root.querySelector('[data-testid="user-menu-switch-operator-panel"]')
    };
  }

  function getFocusableMenuItems(container) {
    if (!container) return [];
    var all = container.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]');
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      var hiddenAncestor = el.closest('[hidden]');
      if (hiddenAncestor && hiddenAncestor !== container) continue;
      out.push(el);
    }
    return out;
  }

  function closeUserSubmenu(restoreFocus) {
    var els = getUserMenuElements();
    if (!els || !els.subPanel || !els.subTrigger) return;
    els.subPanel.setAttribute('hidden', '');
    els.subTrigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      els.subTrigger.focus();
    }
  }

  function openUserSubmenu(focusFirst) {
    var els = getUserMenuElements();
    if (!els || !els.subPanel || !els.subTrigger) return;
    els.subPanel.removeAttribute('hidden');
    els.subTrigger.setAttribute('aria-expanded', 'true');
    if (focusFirst) {
      var subItems = getFocusableMenuItems(els.subPanel);
      if (subItems.length > 0 && subItems[0]) subItems[0].focus();
    }
  }

  function toggleUserSubmenu(focusFirst) {
    var els = getUserMenuElements();
    if (!els || !els.subPanel) return;
    if (els.subPanel.hasAttribute('hidden')) {
      openUserSubmenu(focusFirst);
    } else {
      closeUserSubmenu(false);
    }
  }

  function closeUserMenu(restoreFocus) {
    var els = getUserMenuElements();
    if (!els || !els.dropdown || !els.trigger) return;
    closeUserSubmenu(false);
    els.dropdown.setAttribute('hidden', '');
    els.trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      els.trigger.focus();
    }
  }

  function openUserMenu(focusFirst) {
    var els = getUserMenuElements();
    if (!els || !els.dropdown || !els.trigger) return;
    els.dropdown.removeAttribute('hidden');
    els.trigger.setAttribute('aria-expanded', 'true');
    if (focusFirst) {
      var items = getFocusableMenuItems(els.dropdown);
      if (items.length > 0 && items[0]) items[0].focus();
    }
  }

  function toggleUserMenu(focusFirst) {
    var els = getUserMenuElements();
    if (!els || !els.dropdown) return;
    if (els.dropdown.hasAttribute('hidden')) {
      openUserMenu(focusFirst);
    } else {
      closeUserMenu(false);
    }
  }

  function escapeHtml(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function executeDynamicDomainWorkflow(wfBtn) {
    if (!wfBtn) return;
    var url = wfBtn.getAttribute('data-pg-workflow-url');
    var col = wfBtn.getAttribute('data-pg-workflow-column');
    var val = wfBtn.getAttribute('data-pg-workflow-value');
    var verb = wfBtn.getAttribute('data-pg-workflow-action') || 'UPDATE';
    if (!url || !col) return;
    wfBtn.disabled = true;
    var patchBody = {};
    patchBody[col] = val;
    fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(patchBody)
    })
      .then(function(resp) {
        return resp.json().catch(function() { return {}; }).then(function(data) {
          return { ok: resp.ok, status: resp.status, data: data };
        });
      })
      .then(function(res) {
        if (!res.ok || (res.data && res.data.ok === false)) {
          var errMsg = (res.data && (res.data.message || res.data.error)) || ('HTTP ' + res.status);
          toast('Workflow Transition Failed', String(errMsg), 'error');
          wfBtn.disabled = false;
          return;
        }
        toast('Workflow Updated (' + verb + ')', col + ' → ' + val, 'success');
        window.setTimeout(function() { window.location.reload(); }, 250);
      })
      .catch(function(err) {
        toast('Workflow Transition Error', String(err), 'error');
        wfBtn.disabled = false;
      });
  }

  function openDynamicDomainEditModal(editBtn) {
    if (!editBtn) return;
    var url = editBtn.getAttribute('data-pg-edit-url');
    var tableKey = editBtn.getAttribute('data-pg-edit-table') || '';
    var rowId = editBtn.getAttribute('data-pg-edit-id') || '';
    var titleText = editBtn.getAttribute('data-pg-edit-title') || tableKey;
    var panel = editBtn.closest('[data-pg-domain-panel]');
    var schemaRaw = panel ? panel.getAttribute('data-pg-fields-schema') : '[]';
    var rowRaw = editBtn.getAttribute('data-pg-edit-row') || '{}';
    var fields = [];
    var rowValues = {};
    try { fields = JSON.parse(schemaRaw || '[]'); } catch (_e) { fields = []; }
    try { rowValues = JSON.parse(rowRaw || '{}'); } catch (_e) { rowValues = {}; }
    if (!url || !Array.isArray(fields) || fields.length === 0) {
      toast('Inline Edit Unavailable', 'No editable columns found for ' + tableKey, 'warning');
      return;
    }

    var formHtml = '<form id="panoptesh-pg-inline-edit-form" data-pg-edit-endpoint="' + escapeHtml(url) + '">';
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (!f || !f.column) continue;
      var curVal = rowValues[f.column];
      var curStr = curVal === null || curVal === undefined ? '' : String(curVal);
      formHtml += '<div class="panoptesh-modal-field">';
      formHtml += '<label>' + escapeHtml(f.label || f.column) + (f.required ? ' *' : '') + '</label>';
      if (f.type === 'boolean') {
        var boolVal = (curVal === true || curStr === 'true' || curStr === '1') ? 'true' : 'false';
        formHtml += '<select name="' + escapeHtml(f.column) + '">';
        formHtml += '<option value="false"' + (boolVal === 'false' ? ' selected' : '') + '>No</option>';
        formHtml += '<option value="true"' + (boolVal === 'true' ? ' selected' : '') + '>Yes</option>';
        formHtml += '</select>';
      } else if (f.type === 'select' && Array.isArray(f.options) && f.options.length > 0) {
        formHtml += '<select name="' + escapeHtml(f.column) + '">';
        for (var j = 0; j < f.options.length; j++) {
          var opt = String(f.options[j]);
          formHtml += '<option value="' + escapeHtml(opt) + '"' + (opt === curStr ? ' selected' : '') + '>' + escapeHtml(opt) + '</option>';
        }
        formHtml += '</select>';
      } else {
        var inputType = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : 'text');
        var stepAttr = f.type === 'number' ? ' step="any"' : '';
        var reqAttr = f.required ? ' required' : '';
        formHtml += '<input type="' + inputType + '" name="' + escapeHtml(f.column) + '"' + stepAttr + reqAttr + ' value="' + escapeHtml(curStr) + '" />';
      }
      formHtml += '</div>';
    }
    formHtml += '</form>';

    openModal({
      title: 'Edit Record — ' + titleText,
      subtitle: 'Table: ' + tableKey + ' · ID: ' + rowId,
      bodyHtml: formHtml,
      confirmText: 'Save Changes',
      cancelText: 'Cancel',
      onConfirm: function() {
        var formEl = document.getElementById('panoptesh-pg-inline-edit-form');
        if (!formEl) return;
        var patchPayload = {};
        var fd = new FormData(formEl);
        fd.forEach(function(v, k) {
          patchPayload[k] = v;
        });
        fetch(url, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(patchPayload)
        })
          .then(function(resp) {
            return resp.json().catch(function() { return {}; }).then(function(data) {
              return { ok: resp.ok, status: resp.status, data: data };
            });
          })
          .then(function(res) {
            if (!res.ok || (res.data && res.data.ok === false)) {
              var errMsg = (res.data && (res.data.message || res.data.error)) || ('HTTP ' + res.status);
              toast('Update Failed', String(errMsg), 'error');
              return;
            }
            closeModal();
            toast('Record Updated', titleText + ' saved to PostgreSQL.', 'success');
            window.setTimeout(function() { window.location.reload(); }, 250);
          })
          .catch(function(err) {
            toast('Update Error', String(err), 'error');
          });
      }
    });
  }

  function handleInteractiveClick(ev) {
    var target = ev.target;
    if (!target || typeof target.closest !== 'function') return;

    // 0. User Menu Trigger, Submenu, Language Toggle, Portal Logout & Outside-Click Dismissal
    var userMenuRoot = target.closest('[data-testid="portal-user-menu"]');
    if (!userMenuRoot) {
      var openDropdown = document.querySelector('[data-testid="portal-user-menu-dropdown"]:not([hidden])');
      if (openDropdown) {
        closeUserMenu(false);
      }
    }

    var userMenuTrigger = target.closest('[data-action="toggle-user-menu"], [data-testid="portal-user-menu-trigger"]');
    if (userMenuTrigger) {
      ev.preventDefault();
      toggleUserMenu(false);
      return;
    }

    var userSubmenuTrigger = target.closest('[data-action="toggle-user-submenu"], [data-testid="user-menu-switch-operator-trigger"]');
    if (userSubmenuTrigger) {
      ev.preventDefault();
      toggleUserSubmenu(false);
      return;
    }

    var langBtn = target.closest('[data-action="set-language"]');
    if (langBtn) {
      ev.preventDefault();
      var chosenLang = langBtn.getAttribute('data-lang-choice') || 'en';
      setLanguage(chosenLang);
      return;
    }

    var portalLogoutBtn = target.closest('[data-action="portal-logout"], [data-testid="user-menu-logout-btn"]');
    if (portalLogoutBtn) {
      ev.preventDefault();
      closeUserMenu(false);
      var logoutEndpoint = portalLogoutBtn.getAttribute('data-logout-endpoint') || '/api/auth/logout';
      fetch(logoutEndpoint, { method: 'POST', credentials: 'same-origin' })
        .then(function(res) {
          return res.json().catch(function() { return {}; });
        })
        .then(function(data) {
          window.location.href = (data && typeof data.loginPath === 'string' && data.loginPath) || '/login';
        })
        .catch(function() {
          window.location.href = '/login';
        });
      return;
    }

    // 0A. Persistent Light / Dark Theme Toggle (All 4 Ports & User Menu)
    var themeToggleBtn = target.closest('[data-action="toggle-theme"]');
    if (themeToggleBtn) {
      ev.preventDefault();
      toggleTheme();
      return;
    }

    // 0B. LivePgDomainTable Inline Edit & Workflow Transition Actions (Wave-5 Sprint 06)
    var pgWorkflowBtn = target.closest('button[data-pg-workflow-url]');
    if (pgWorkflowBtn) {
      ev.preventDefault();
      executeDynamicDomainWorkflow(pgWorkflowBtn);
      return;
    }
    var pgEditBtn = target.closest('button[data-pg-edit-url]');
    if (pgEditBtn) {
      ev.preventDefault();
      openDynamicDomainEditModal(pgEditBtn);
      return;
    }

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
      closeUserMenu(false);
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
      var resId = ds.reservationId || '';
      var guestName = ds.guestName || '';
      var unitNumber = ds.unitNumber || '';

      postJson('/api/superapp/mobile-checkin', {
        reservationId: resId,
        guestName: guestName,
        unitNumber: unitNumber,
        tckn: ds.tckn || undefined
      }).then(function(res) {
        var bData = (res && res.data) || {};
        if (!res || !res.ok || bData.ok === false) {
          toast('Digital BLE Key Rejected', (bData && (bData.message || bData.error)) || 'KBS identity verification or USB encoder required.', 'error');
          return;
        }
        var statusPill = document.querySelector('#ble-key-status-pill, [data-testid="ble-key-status-pill"], .status-pill');
        if (statusPill) {
          statusPill.textContent = 'Unlocked — Door Open (39.8°C)';
          statusPill.style.background = '#EBF5F0';
          statusPill.style.color = '#1E4D45';
          statusPill.style.borderColor = '#1E4D45';
        }
        bleBtn.textContent = 'Unlocked — Door Open (39.8°C)';
        toast('Kale Kilit BLE v5.2 Digital Key Active — Door Unlocked', unitNumber + ' (' + guestName + ') unlocked via BLE v5.2 proximity key.', 'success');
      });
      return;
    }

    // 3. SuperApp Book Family Bath Slot (:4103)
    var bathBtn = target.closest('.book-bath-btn, [data-testid^="book-slot-btn-"], [data-action="superapp-book-bath"], [data-action="book-bath-slot"]');
    if (bathBtn) {
      ev.preventDefault();
      var bds = bathBtn.dataset || {};
      var slotLabel = bds.suiteName || bds.bathName || bds.slotTime || bds.facilityName || bathBtn.getAttribute('data-testid') || 'Private Thermal Bath';
      var slotWindowStr = bds.slotWindow || bds.slotTime || '10:00 - 11:30';
      var dateInputEl = document.querySelector('#thermal-bath-booking-date, [data-testid="thermal-bath-booking-date"]');
      var bookingDateVal = (dateInputEl && dateInputEl.value ? String(dateInputEl.value).trim() : '') || bds.bookingDate || '';
      var startTimeMatch = slotWindowStr.match(/(\d{1,2}:\d{2})/);
      var startTimeVal = bds.startTime || (startTimeMatch ? startTimeMatch[1] : '10:00');
      postJson('/api/superapp/book-thermal-bath', {
        bathSuiteId: bds.bathSuiteId || bds.slotId || 'SLOT-BATH-10',
        suiteName: slotLabel,
        slotWindow: slotWindowStr,
        bookingDate: bookingDateVal || undefined,
        startTime: startTimeVal,
        guestName: bds.guestName || 'Guest',
        roomNumber: bds.roomNumber || 'Unassigned',
        priceTry: bds.priceTry || bds.price || '0.00',
        guestsCount: parseInt(bds.guestsCount || '4', 10) || 4
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          if (res && res.status === 409) {
            bathBtn.textContent = 'Slot Already Booked (409 GiST Exclusion)';
            toast('Thermal Slot Conflict (409)', (rData && (rData.message || rData.error)) || 'SLOT_ALREADY_BOOKED_GIST_EXCLUSION', 'error');
          } else {
            toast('Thermal Bath Reservation Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          }
          return;
        }
        bathBtn.textContent = 'Reserved · 25m Turnaround (' + (rData.updatedFolioBalanceTry || '0.00') + ' TRY)';
        bathBtn.style.background = '#1E4D45';
        bathBtn.style.borderColor = '#1E4D45';
        bathBtn.style.color = '#FFFFFF';
        var balanceBadge = document.querySelector('#folio-balance-badge, [data-testid="folio-balance-badge"]');
        if (balanceBadge && rData.updatedFolioBalanceTry) {
          balanceBadge.textContent = 'Balance: ' + rData.updatedFolioBalanceTry + ' TRY';
        }
        var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
        if (totalValueEl && rData.updatedFolioBalanceTry) {
          totalValueEl.textContent = rData.updatedFolioBalanceTry + ' TRY';
        }
        toast('Private Family Bath Reservation Confirmed', slotLabel + ' reserved with 25-min hydro-sanitization turnaround.', 'success');
      });
      return;
    }

    // 2b. SuperApp Lost Phone / Revoke Digital Key (:4103)
    var revokeKeyBtn = target.closest('[data-testid="revoke-digital-key-btn"], [data-action="superapp-revoke-digital-key"]');
    if (revokeKeyBtn) {
      ev.preventDefault();
      var rkds = revokeKeyBtn.dataset || {};
      postJson('/api/superapp/digital-key/revoke', {
        reservationId: rkds.reservationId || '',
        reason: 'LOST_PHONE_GUEST_REPORTED'
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Key Revocation Failed', (rData && (rData.message || rData.error)) || 'Could not revoke digital key.', 'error');
          return;
        }
        var statusPill = document.querySelector('[data-testid="ble-status-pill"], #ble-key-status-pill');
        if (statusPill) {
          statusPill.textContent = 'KEY REVOKED — Front Desk Notified';
        }
        revokeKeyBtn.textContent = 'Key Revoked — Front Desk Notified';
        toast('Digital Key Revoked', 'Revoked ' + (rData.revokedCount || 0) + ' active key(s) and logged a Front Desk reissue ticket.', 'success');
      });
      return;
    }

    // 4. SuperApp Express Checkout (:4103)
    var checkoutBtn = target.closest('[data-testid="express-checkout-btn"], [data-action="superapp-express-checkout"], .btn-express-checkout');
    if (checkoutBtn) {
      ev.preventDefault();
      var cds = checkoutBtn.dataset || {};
      var tokenEl = document.querySelector('#express-checkout-payment-token');
      var methodEl = document.querySelector('#express-checkout-payment-method');
      var ibanEl = document.querySelector('#express-checkout-iban-ref');
      var selectedMethod = (methodEl && methodEl.value) || cds.paymentMethod || 'EFT_IBAN_REF';
      var rawIban = ibanEl && ibanEl.value ? String(ibanEl.value).trim() : '';

      var submitCheckout = function(resolvedToken) {
        return postJson('/api/superapp/express-checkout', {
          reservationId: cds.reservationId || '',
          roomNumber: cds.roomNumber || 'Unassigned',
          guestName: cds.guestName || 'Guest',
          paymentMethod: selectedMethod,
          paymentToken: resolvedToken || cds.paymentToken || (tokenEl && tokenEl.value) || '',
          ibanReference: rawIban || undefined,
          requestEArsivInvoice: true
        }).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast('Express Checkout Failed', (rData && (rData.message || rData.error)) || 'Payment settlement failed.', 'error');
            return;
          }
          if (res.status === 202 || rData.status === 'PENDING_BANK_VERIFICATION') {
            var pendingBal = rData.folioBalanceTry || '0.00';
            var pendingTkt = rData.frontDeskTicketNo || rData.frontDeskTicketId || 'FD-VERIFY';
            checkoutBtn.textContent = 'Pending Bank Verification (' + pendingTkt + ')';
            toast('EFT / IBAN Pending Bank Verification', 'Reference recorded (' + pendingBal + ' TRY). Front Desk notified (' + pendingTkt + '). Stay remains CHECKED_IN until bank confirmation.', 'info');
            return;
          }
          var remBal = (rData.data && rData.data.remainingFolioBalanceTry) || rData.remainingFolioBalanceTry || '0.00';
          var docNo = (rData.data && rData.data.eArchiveDocNo) || rData.eArchiveDocNo || (rData.checkout && rData.checkout.eArchiveDocNo) || 'PENDING_LOGO_GIB_ISSUE';
          var balanceBadge = document.querySelector('#folio-balance-badge, [data-testid="folio-balance-badge"]');
          if (balanceBadge) {
            balanceBadge.textContent = 'Balance: ' + remBal + ' TRY (PAID — e-Arşiv #' + docNo + ')';
            balanceBadge.style.background = '#EBF5F0';
            balanceBadge.style.color = '#1E4D45';
            balanceBadge.style.borderColor = '#1E4D45';
          }
          var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
          if (totalValueEl) {
            totalValueEl.textContent = remBal + ' TRY';
          }
          checkoutBtn.textContent = 'Express Checkout & e-Arşiv Confirmed (' + remBal + ' TRY)';
          toast('Express Checkout Completed — e-Arşiv Invoice Ready', 'Folio balance settled (Balance: ' + remBal + ' TRY — e-Arşiv #' + docNo + ').', 'success');
        });
      };

      if (selectedMethod === 'EFT_IBAN_REF') {
        submitCheckout(rawIban || (tokenEl && tokenEl.value) || '');
      } else {
        submitCheckout('');
      }
      return;
    }

    // 4A. SuperApp Logout & Official PDF Download (:4103)
    var superappLogoutBtn = target.closest('[data-testid="superapp-logout-btn"], [data-action="superapp-logout"]');
    if (superappLogoutBtn) {
      ev.preventDefault();
      var fallbackLoginPath =
        (superappLogoutBtn.dataset && superappLogoutBtn.dataset.loginPath) ||
        (/^\\/(guest|owner|owner-portal|thermal-spa|folio-checkout|rci-exchange|rci|general-assembly|genel-kurul|change-password)(\\/|$)/.test(
          window.location.pathname || '',
        ) && window.location.port !== '4103'
          ? '/guest/login'
          : '/login');
      fetch('/api/superapp/auth/logout', { method: 'POST', credentials: 'same-origin' })
        .then(function(res) {
          return res.json().catch(function() { return {}; });
        })
        .then(function(data) {
          window.location.href = (data && typeof data.loginPath === 'string' && data.loginPath) || fallbackLoginPath;
        })
        .catch(function() {
          window.location.href = fallbackLoginPath;
        });
      return;
    }

    var superappPdfBtn = target.closest('[data-action="superapp-download-pdf"]');
    if (superappPdfBtn) {
      ev.preventDefault();
      var pdsPdf = superappPdfBtn.dataset || {};
      var saPdfType = pdsPdf.pdfType || 'GUEST_FOLIO';
      var saPdfUrl = pdsPdf.href || '/api/superapp/documents/pdf?type=' + encodeURIComponent(saPdfType);
      fetch(saPdfUrl)
        .then(function(res) {
          if (!res.ok) throw new Error('PDF download failed');
          return res.blob();
        })
        .then(function(blob) {
          var objectUrl = URL.createObjectURL(blob);
          var link = document.createElement('a');
          link.href = objectUrl;
          link.download = 'panoptes-superapp-' + saPdfType.toLowerCase() + '.pdf';
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(function() {
            URL.revokeObjectURL(objectUrl);
          }, 1000);
          toast('Official PDF 1.4 Downloaded', 'Generated ' + saPdfType + ' with Turkish glyph support.', 'success');
        })
        .catch(function() {
          toast('PDF Download Failed', 'Could not generate document ' + saPdfType + '.', 'error');
        });
      return;
    }

    // 4B. F1 Help & Shortcuts Drawer Trigger
    var shortcutsBtn = target.closest('[data-action="open-shortcuts-help"]');
    if (shortcutsBtn) {
      ev.preventDefault();
      openShortcutsHelpModal();
      return;
    }

    // 5. SuperApp & Enterprise RCI Deposit (:4103 / :4100)
    var rciBtn = target.closest('[data-action="superapp-rci-deposit"], [data-action="dept-action-deposit-week-into-rci"]');
    if (rciBtn) {
      ev.preventDefault();
      var rds = rciBtn.dataset || {};
      var rciForm = rciBtn.closest('form');
      var rciPayload = {
        deedId: rds.deedId || rds.contractId || '',
        ownerId: rds.ownerId || '',
        unitNumber: rds.unitNumber || rds.unit || '',
        annualPeriodNumber: Number(rds.period || rds.annualPeriodNumber || 10),
        periodDurationDays: Number(rds.days || rds.periodDurationDays || 15)
      };
      if (rciForm) {
        var rciFd = new FormData(rciForm);
        rciFd.forEach(function(val, key) {
          if (val !== undefined && String(val).trim() !== '') {
            rciPayload[key] = val;
          }
        });
      }
      postJson('/api/superapp/rci-deposit', rciPayload).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('RCI Spacebank Deposit Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        rciBtn.textContent = 'Deposited to RCI Spacebank Pool';
        toast('Period Deposited to RCI Spacebank Pool', 'KMK Art. 59 (>=15 days) verified and RCI Spacebank deposit persisted.', 'success');
        refreshLiveStateInDom();
      });
      return;
    }

    // 6. SuperApp Aidat Mahsup (:4103)
    var mahsupBtn = target.closest('[data-action="superapp-aidat-mahsup"]');
    if (mahsupBtn) {
      ev.preventDefault();
      var mds = mahsupBtn.dataset || {};
      var mahsupForm = mahsupBtn.closest('form');
      var mahsupContractInput = (mahsupForm ? mahsupForm.querySelector('select[name="contractId"], [name="contractId"]') : null)
        || document.querySelector('#owner-mahsup-contract, #owner-pay-aidat-contract');
      var resolvedMahsupContractId = (mahsupContractInput && mahsupContractInput.value ? String(mahsupContractInput.value).trim() : '')
        || mds.contractId
        || '';
      var mahsupPayload = {
        statementId: 'MAHSUP-' + Date.now(),
        ownerId: mds.ownerId || '',
        unitCode: mds.unitCode || '',
        grossRentalShareTry: mds.grossTry || '0.00',
        aidatDueTry: mds.aidatTry || '0.00'
      };
      if (resolvedMahsupContractId) {
        mahsupPayload.contractId = resolvedMahsupContractId;
      }
      postJson('/api/superapp/aidat-mahsup', mahsupPayload).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Aidat Mahsup Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        mahsupBtn.textContent = 'Aidat Offset & Expense Voucher Confirmed';
        toast('Rental Pool Withholding (20%) & Aidat Offset Confirmed', 'GVK Art. 94/5-a (20% Stopaj) and VUK Art. 234 Expense Voucher generated.', 'success');
      });
      return;
    }

    // 6b. SuperApp Direct Aidat Payment (:4103 -> PCI Vault Tokenize -> POST /api/superapp/pay-aidat)
    var payAidatBtn = target.closest('[data-action="superapp-pay-aidat"]');
    if (payAidatBtn) {
      ev.preventDefault();
      var pads = payAidatBtn.dataset || {};
      var payAidatForm = payAidatBtn.closest('form');
      var contractInput = payAidatForm
        ? payAidatForm.querySelector('select[name="contractId"], [name="contractId"]')
        : document.querySelector('#owner-pay-aidat-contract');
      var resolvedAidatContractId = (contractInput && contractInput.value ? String(contractInput.value).trim() : '')
        || pads.contractId
        || '';
      var amtInput = payAidatForm ? payAidatForm.querySelector('[name="amountTry"]') : document.querySelector('#owner-pay-aidat-amount');
      var methodInput = payAidatForm ? payAidatForm.querySelector('[name="paymentMethod"]') : document.querySelector('#owner-pay-aidat-method');
      var refInput = payAidatForm ? payAidatForm.querySelector('[name="paymentRef"]') : document.querySelector('#owner-pay-aidat-ref');
      var rawAidatMethod = (methodInput && methodInput.value ? String(methodInput.value).trim() : '') || 'EFT_IBAN';

      var submitAidatPayment = function(resolvedRef, effectiveMethod) {
        var payAidatPayload = {
          ownerId: pads.ownerId || '',
          amountTry: (amtInput && amtInput.value ? String(amtInput.value).trim() : '') || pads.amountTry || '',
          paymentMethod: effectiveMethod,
          paymentRef: resolvedRef || (refInput && refInput.value ? String(refInput.value).trim() : '') || undefined
        };
        if (resolvedAidatContractId) {
          payAidatPayload.contractId = resolvedAidatContractId;
        }
        return postJson('/api/superapp/pay-aidat', payAidatPayload).then(function(res) {
          var rData = (res && res.data) || {};
          if (!res || !res.ok || rData.ok === false) {
            toast('Direct Aidat Payment Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
            return;
          }
          if (res.status === 202 || rData.settled === false || rData.status === 'PENDING_BANK_VERIFICATION') {
            var pendingRef = rData.financeTicketNo || rData.financeTicketId || rData.intentId || rData.paymentIntentId || 'EFT';
            var pendingMsg = 'Pending Bank Verification (Ref: ' + pendingRef + ') — Aidat remains open until Finance reconciles the IBAN transfer.';
            payAidatBtn.textContent = 'Pending Bank Verification (' + pendingRef + ')';
            var pendingStatusEl = document.querySelector('[data-testid="aidat-payment-status"]');
            if (pendingStatusEl) {
              pendingStatusEl.textContent = pendingMsg;
            }
            toast('EFT Aidat Pending Bank Verification', pendingMsg, 'info');
            return;
          }
          var remAidat = rData.remainingAidatBalanceTry || '0.00';
          var remEl = document.querySelector('[data-testid="aidat-remaining-balance"]');
          if (remEl) {
            remEl.textContent = remAidat + ' TRY';
          }
          payAidatBtn.textContent = 'Aidat Paid (Remaining: ' + remAidat + ' TRY)';
          toast('Direct Aidat Payment Settled (FIFO)', 'Allocated delay interest first & posted balanced HOA GL journal (Remaining: ' + remAidat + ' TRY).', 'success');
          refreshLiveStateInDom();
        });
      };

      submitAidatPayment('', rawAidatMethod);
      return;
    }

    // 6c. SuperApp In-Room Dining Order (:4103 -> POST /api/superapp/in-room-order)
    var inroomBtn = target.closest('[data-testid="inroom-order-submit-btn"], [data-action="superapp-inroom-order"]');
    if (inroomBtn) {
      ev.preventDefault();
      var irds = inroomBtn.dataset || {};
      var inroomForm = inroomBtn.closest('form') || document.querySelector('[data-testid="inroom-order-form"]');
      var pluEl = inroomForm ? inroomForm.querySelector('[name="pluId"], #inroom-plu-select') : document.querySelector('#inroom-plu-select');
      var qtyEl = inroomForm ? inroomForm.querySelector('[name="quantity"], #inroom-qty-input') : document.querySelector('#inroom-qty-input');
      var notesEl = inroomForm ? inroomForm.querySelector('[name="notes"], #inroom-allergy-notes') : document.querySelector('#inroom-allergy-notes');
      var pluId = pluEl && pluEl.value ? String(pluEl.value).trim() : '';
      var qtyVal = qtyEl && qtyEl.value ? parseInt(qtyEl.value, 10) : 1;
      if (!pluId) {
        toast('Menu Item Required', 'Please select an active in-room dining item.', 'error');
        return;
      }
      postJson('/api/superapp/in-room-order', {
        reservationId: irds.reservationId || '',
        pluId: pluId,
        quantity: isNaN(qtyVal) || qtyVal < 1 ? 1 : qtyVal,
        notes: notesEl && notesEl.value ? String(notesEl.value).trim() : undefined
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('In-Room Order Rejected', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        var balanceBadge = document.querySelector('#folio-balance-badge, [data-testid="folio-balance-badge"]');
        if (balanceBadge && rData.updatedFolioBalanceTry) {
          balanceBadge.textContent = 'Balance: ' + rData.updatedFolioBalanceTry + ' TRY';
        }
        var totalValueEl = document.querySelector('[data-testid="folio-total-value"]');
        if (totalValueEl && rData.updatedFolioBalanceTry) {
          totalValueEl.textContent = rData.updatedFolioBalanceTry + ' TRY';
        }
        if (notesEl) notesEl.value = '';
        var orderTotalDisplay = rData.totalAmountTry || rData.totalPriceTry || '0.00';
        inroomBtn.textContent = 'Order Dispatched (' + orderTotalDisplay + ' TRY)';
        toast('In-Room Dining Order Sent to Kitchen', 'POS Check & Folio Room Charge (' + orderTotalDisplay + ' TRY) dispatched to KDS.', 'success');
      });
      return;
    }

    // 7. SuperApp Assembly Vote (:4103)
    var voteBtn = target.closest('[data-action="superapp-assembly-vote"]');
    if (voteBtn) {
      ev.preventDefault();
      var vds = voteBtn.dataset || {};
      var voteForm = voteBtn.closest('form');
      var resInput = voteForm ? voteForm.querySelector('[name="resolutionId"]') : null;
      var voteInput = voteForm ? voteForm.querySelector('[name="vote"]') : null;
      var agendaInput = voteForm ? voteForm.querySelector('[name="agendaType"]') : null;
      var proxyInput = voteForm ? voteForm.querySelector('[name="proxyRepresentativeId"]') : null;
      var resolvedVoteChoice = (voteInput && voteInput.value ? String(voteInput.value).trim() : '') || vds.vote || 'KABUL';
      var resolvedProxyId = (proxyInput && proxyInput.value ? String(proxyInput.value).trim() : '') || vds.proxyRepresentativeId || '';
      var votePayload = {
        resolutionId: (resInput && resInput.value ? String(resInput.value).trim() : '') || vds.resolutionId || vds.resolution || 'GA-2026-RES-01',
        voterOwnerId: vds.ownerId || '',
        vote: resolvedVoteChoice,
        arsaPayi: vds.arsaPayi || '1/24',
        agendaType: (agendaInput && agendaInput.value ? String(agendaInput.value).trim() : '') || vds.agendaType || 'STANDARD'
      };
      if (resolvedProxyId) {
        votePayload.proxyRepresentativeId = resolvedProxyId;
      }
      postJson('/api/superapp/assembly-vote', votePayload).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('General Assembly Vote Rejected', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        voteBtn.textContent = 'Vote Recorded (' + resolvedVoteChoice + ')';
        toast('General Assembly Vote Recorded (KMK Art. 31 Verified)', 'Dual-majority (Headcount and Land Share) cryptographic ballot processed.', 'success');
        refreshLiveStateInDom();
      });
      return;
    }

    // 8. Touch POS & KDS Actions (:4101)
    var posModifierPill = target.closest('[data-testid^="pos-modifier-pill-"]');
    if (posModifierPill) {
      ev.preventDefault();
      var isCurrentlySelected = posModifierPill.getAttribute('data-selected') === 'true';
      var nextSelectedState = !isCurrentlySelected;
      posModifierPill.setAttribute('data-selected', nextSelectedState ? 'true' : 'false');
      if (posModifierPill.classList) {
        if (nextSelectedState) {
          posModifierPill.classList.add('active');
        } else {
          posModifierPill.classList.remove('active');
        }
      }
      return;
    }

    var posAddBtn = target.closest('[data-action="pos-add-item"]');
    if (posAddBtn) {
      ev.preventDefault();
      var pds = posAddBtn.dataset || {};
      var itemName = pds.itemName || pds.name || (posAddBtn.textContent || 'Thermal Menu Item').trim();
      var unitPriceTry = pds.priceTry || pds.unitPriceTry || pds.price || '0.00';
      var seatSelectEl = document.querySelector('[data-testid="pos-seat-select"]');
      var seatNumberVal = (seatSelectEl && seatSelectEl.value) ? (parseInt(String(seatSelectEl.value), 10) || 1) : 1;
      var selectedModifierPills = document.querySelectorAll('[data-testid^="pos-modifier-pill-"][data-selected="true"]');
      var activeModifiers = [];
      if (selectedModifierPills && typeof selectedModifierPills.forEach === 'function') {
        selectedModifierPills.forEach(function(pill) {
          var modVal = pill.getAttribute('data-modifier') || (pill.textContent || '').trim();
          if (modVal) activeModifiers.push(modVal);
        });
      }
      postJson('/api/pos/open-check', {
        checkId: posAddBtn.getAttribute('data-check-id') || pds.checkId || '',
        tableCode: posAddBtn.getAttribute('data-table-code') || pds.tableCode || '',
        outletCode: pds.outletCode || 'OUTLET_FNB_BAR_01',
        sellerVkn: pds.sellerVkn || 'VKN_HOTEL_OPCO_01',
        itemCode: pds.itemCode || undefined,
        itemName: itemName,
        unitPriceTry: unitPriceTry,
        kdvPercent: pds.kdvPercent ? (parseInt(String(pds.kdvPercent), 10) || 10) : undefined,
        isAlcoholic: pds.isAlcoholic === 'true' ? true : undefined,
        kdsStationCode: pds.station || undefined,
        seatNumber: seatNumberVal,
        modifiers: activeModifiers
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Add Item Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        var returnedCheck = rData.check || null;
        if (returnedCheck && returnedCheck.totalTryFormatted) {
          var totalEl = document.querySelector('[data-testid="pos-check-total"]');
          if (totalEl) totalEl.textContent = returnedCheck.totalTryFormatted;
        }
        if (returnedCheck && returnedCheck.subtotalTryFormatted) {
          var subEl = document.querySelector('[data-testid="pos-check-subtotal"]');
          if (subEl) subEl.textContent = returnedCheck.subtotalTryFormatted;
        }
        if (returnedCheck && returnedCheck.vatTryFormatted) {
          var vatEl = document.querySelector('[data-testid="pos-check-vat"]');
          if (vatEl) vatEl.textContent = returnedCheck.vatTryFormatted;
        }
        var newCheckId = (returnedCheck && returnedCheck.checkId) ? String(returnedCheck.checkId) : '';
        var activeTableCode = (returnedCheck && returnedCheck.tableCode) || posAddBtn.getAttribute('data-table-code') || pds.tableCode || '';
        var lastItem = (returnedCheck && Array.isArray(returnedCheck.items) && returnedCheck.items.length > 0)
          ? returnedCheck.items[returnedCheck.items.length - 1]
          : null;
        if (newCheckId) {
          var syncSelectors = [
            '[data-action="pos-add-item"]',
            '[data-action="pos-apply-discount"]',
            '[data-action="pos-fire-course"]',
            '[data-action="pos-settle-check"]',
            '[data-action="pos-split-check"]',
            '[data-action="pos-transfer-table"]',
            '[data-action="pos-merge-tables"]',
            '[data-action="pos-void-or-comp-item"]',
            '[data-action="pos-simulate-wristband-tap"]',
            '[data-testid="pos-transfer-table-btn"]',
            '[data-testid="pos-merge-tables-btn"]',
            '[data-testid="pos-manager-void-btn"]',
            '[data-testid="pos-apply-discount-btn"]',
            '[data-testid="nfc-charge-folio-btn"]',
            '[data-testid="pos-print-fiscal-btn"]',
            '[data-testid="simulate-wristband-tap-btn"]',
            '[data-testid="pos-active-check-container"]',
            '[data-pos-pane="check"]'
          ].join(', ');
          document.querySelectorAll(syncSelectors).forEach(function(el) {
            el.setAttribute('data-check-id', newCheckId);
            if (activeTableCode && el.hasAttribute('data-table-code')) {
              el.setAttribute('data-table-code', activeTableCode);
            }
          });
          if (activeTableCode) {
            document.querySelectorAll('[data-table-select]').forEach(function(tile) {
              var tileTbl = tile.getAttribute('data-table-code') || tile.getAttribute('data-table-select') || '';
              if (tileTbl === activeTableCode) {
                tile.setAttribute('data-check-id', newCheckId);
                tile.setAttribute('data-table-status', 'OCCUPIED');
                if (tile.classList) {
                  tile.classList.remove('is-vacant');
                  tile.classList.add('is-occupied', 'is-active');
                }
              }
            });
          }
          var metaEl = document.querySelector('[data-testid="pos-active-check-meta"]');
          if (metaEl && activeTableCode) {
            metaEl.textContent = newCheckId + ' · ' + activeTableCode + ' · Seller VKN: ' + ((returnedCheck && returnedCheck.sellerVkn) || 'VKN_HOTEL_OPCO_01');
          }
          var pdfBtn = document.querySelector('[data-testid="pos-download-adisyon-pdf-btn"]');
          if (pdfBtn) {
            pdfBtn.setAttribute('href', '/api/pos/adisyon-pdf?checkId=' + encodeURIComponent(newCheckId));
          }
        }
        if (lastItem && lastItem.lineId) {
          var returnedLineId = String(lastItem.lineId);
          var returnedQty = Number(lastItem.quantity || 1);
          var returnedGross = String(lastItem.grossTry || lastItem.unitPriceTry || unitPriceTry);
          var returnedKdv = Number(lastItem.kdvPercent || 10);
          var returnedSeat = Number(lastItem.seatNumber || seatNumberVal || 1);
          var returnedName = String(lastItem.name || itemName);
          var returnedCode = String(lastItem.code || pds.itemCode || '');
          var voidTargetInput = document.querySelector('[data-testid="pos-void-target-line-id"]');
          if (voidTargetInput) voidTargetInput.value = returnedLineId;
          var mgrVoidBtn = document.querySelector('[data-testid="pos-manager-void-btn"]');
          if (mgrVoidBtn) {
            mgrVoidBtn.setAttribute('data-line-id', returnedLineId);
            if (newCheckId) mgrVoidBtn.setAttribute('data-check-id', newCheckId);
          }
          var linesListEl = document.querySelector('.check-lines-list');
          if (linesListEl) {
            var emptyPlaceholder = linesListEl.querySelector('[data-pos-empty-placeholder]');
            if (emptyPlaceholder && emptyPlaceholder.parentNode) {
              emptyPlaceholder.parentNode.removeChild(emptyPlaceholder);
            } else if (linesListEl.children.length === 1 && (linesListEl.textContent || '').indexOf('Check is empty') !== -1) {
              linesListEl.innerHTML = '';
            }
            var existingLineRow = linesListEl.querySelector('[data-testid="check-line-' + returnedLineId + '"]');
            if (existingLineRow) {
              var qtyBadge = existingLineRow.querySelector('[data-pos-line-qty]');
              if (qtyBadge) qtyBadge.textContent = returnedQty + '×';
              var priceMeta = existingLineRow.querySelector('.neon-pos-line-meta');
              if (priceMeta) priceMeta.textContent = returnedGross + ' TRY';
              var lineVoidBtn = existingLineRow.querySelector('[data-action="pos-void-or-comp-item"]');
              if (lineVoidBtn) {
                lineVoidBtn.setAttribute('data-line-id', returnedLineId);
                lineVoidBtn.setAttribute('data-amount-try', returnedGross);
                if (newCheckId) lineVoidBtn.setAttribute('data-check-id', newCheckId);
              }
            } else {
              var rowWrapper = document.createElement('div');
              rowWrapper.className = 'neon-pos-line-item';
              rowWrapper.setAttribute('data-testid', 'pos-check-line-' + linesListEl.querySelectorAll('.neon-pos-line-item').length);
              rowWrapper.innerHTML =
                '<div data-testid="check-line-' + returnedLineId + '" style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;">' +
                  '<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">' +
                    '<input type="checkbox" data-testid="pos-split-item-checkbox-' + returnedLineId + '" data-split-line-id="' + returnedLineId + '" title="Select line for BY_ITEM split" />' +
                    '<span data-pos-line-qty class="font-mono" style="flex-shrink:0;font-size:12px;font-weight:600;padding:2px 7px;border-radius:4px;background:var(--accent-primary-bg);color:var(--accent-primary);">' + returnedQty + '×</span>' +
                    '<div style="min-width:0;flex:1;">' +
                      '<div class="neon-pos-line-title">' + returnedName.replace(/</g, '&lt;') + '</div>' +
                      '<div style="font-size:11px;color:var(--text-muted);display:flex;flex-wrap:wrap;align-items:center;gap:4px;">' +
                        '<span>VAT ' + returnedKdv + '%</span>' +
                        '<span data-testid="pos-line-seat-' + returnedLineId + '" class="font-mono">· Seat ' + returnedSeat + '</span>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
                    '<div class="neon-pos-line-meta">' + returnedGross + ' TRY</div>' +
                    '<button type="button" data-testid="pos-void-line-btn-' + returnedLineId + '" data-action="pos-void-or-comp-item" data-check-id="' + newCheckId + '" data-line-id="' + returnedLineId + '" data-item-code="' + returnedCode + '" data-item-name="' + returnedName.replace(/"/g, '&quot;') + '" data-amount-try="' + returnedGross + '" class="neon-row-btn" style="font-size:11px;padding:2px 7px;color:var(--status-danger);">Void</button>' +
                  '</div>' +
                '</div>';
              linesListEl.appendChild(rowWrapper);
            }
          }
        }
        var displayPriceTry = (lastItem && lastItem.unitPriceTry) || unitPriceTry;
        toast('Item Added to Check', itemName + ' (' + displayPriceTry + ' TRY · Seat ' + seatNumberVal + ') added to active table check.', 'success');
      });
      return;
    }

    var posWristbandSimBtn = target.closest('[data-action="pos-simulate-wristband-tap"]');
    if (posWristbandSimBtn) {
      ev.preventDefault();
      var wbInputEl = document.getElementById('pos-nfc-room-input');
      var wbInputVal = (wbInputEl && typeof wbInputEl.value === 'string') ? wbInputEl.value.trim() : '';
      var wbAttr = posWristbandSimBtn.getAttribute('data-wristband-id') || '';
      var wbId = /^(NFC|WB|MF|04)/i.test(wbInputVal) ? wbInputVal : (wbAttr || wbInputVal);
      if (!wbId) {
        toast('Wristband UID Required', 'Enter or tap a MIFARE NFC wristband UID to resolve the guest room.', 'error');
        return;
      }
      postJson('/api/pos/resolve-wristband', {
        wristbandUid: wbId
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast(
            'Wristband Lookup Failed',
            (rData && (rData.message || rData.error)) || ('Wristband ' + wbId + ' is unassigned or checked out (HTTP ' + ((res && res.status) || 404) + ').'),
            'error'
          );
          return;
        }
        var resolvedRoom = String(rData.roomNumber || '');
        var resolvedGuest = String(rData.guestName || 'In-House Guest');
        var resolvedUid = String(rData.wristbandUid || wbId);
        var uidBadge = document.querySelector('[data-testid="nfc-wristband-uid"]');
        if (uidBadge) uidBadge.textContent = resolvedUid;
        if (wbInputEl && resolvedRoom) {
          wbInputEl.value = resolvedRoom;
        }
        var chargeBtn = document.querySelector('[data-testid="nfc-charge-folio-btn"]');
        if (chargeBtn) {
          if (resolvedRoom) chargeBtn.setAttribute('data-room-number', resolvedRoom);
          chargeBtn.setAttribute('data-wristband-id', resolvedUid);
        }
        var guestInfoEl = document.querySelector('[data-testid="nfc-wristband-guest-info"]');
        if (guestInfoEl) {
          guestInfoEl.textContent =
            'Room ' + resolvedRoom + ' · ' + resolvedGuest +
            (rData.vipTier ? ' (' + rData.vipTier + ')' : '') +
            (rData.dailySpendCapTry ? ' · Limit ' + rData.dailySpendCapTry + ' TRY' : '');
        }
        toast(
          'MIFARE Wristband Resolved',
          'Room ' + resolvedRoom + ' (' + resolvedGuest + (rData.pnrCode ? ' · ' + rData.pnrCode : '') + ') bound to Room Folio charge target.',
          'success'
        );
      });
      return;
    }

    var posDiscountBtn = target.closest('[data-action="pos-apply-discount"], [data-testid="pos-apply-discount-btn"]');
    if (posDiscountBtn) {
      ev.preventDefault();
      var dds = posDiscountBtn.dataset || {};
      var discTypeEl = document.querySelector('[data-testid="pos-discount-type-select"]');
      var discValEl = document.querySelector('[data-testid="pos-discount-value-input"]');
      var discReasonEl = document.querySelector('[data-testid="pos-discount-reason-input"]');
      var discPinEl = document.querySelector('[data-testid="pos-manager-pin-input"]');
      var discActorEl = document.querySelector('[data-testid="pos-supervisor-actor-input"]');
      var discTypeVal = (discTypeEl && discTypeEl.value) ? String(discTypeEl.value) : (dds.discountType || 'PERCENT');
      var discAmountVal = (discValEl && discValEl.value) ? String(discValEl.value).trim() : (dds.discountValue || '');
      var discReasonVal = (discReasonEl && discReasonEl.value) ? String(discReasonEl.value).trim() : (dds.reason || 'GUEST_RECOVERY');
      var discPinVal = (discPinEl && discPinEl.value) ? String(discPinEl.value).trim() : '';
      var discActorVal = (discActorEl && discActorEl.value) ? String(discActorEl.value).trim() : '';
      postJson('/api/pos/apply-discount', {
        checkId: posDiscountBtn.getAttribute('data-check-id') || dds.checkId || '',
        lineId: posDiscountBtn.getAttribute('data-line-id') || dds.lineId || undefined,
        discountType: discTypeVal,
        discountValue: discAmountVal,
        reason: discReasonVal,
        managerPin: discPinVal,
        ...(discActorVal ? { supervisorActorId: discActorVal } : {})
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Discount Rejected', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 422)), 'error');
          return;
        }
        var totalEl = document.querySelector('[data-testid="pos-check-total"]');
        if (totalEl && rData.newTotalTry) totalEl.textContent = rData.newTotalTry + ' TRY';
        var subEl = document.querySelector('[data-testid="pos-check-subtotal"]');
        if (subEl && rData.newNetTry) subEl.textContent = rData.newNetTry + ' TRY';
        var vatEl = document.querySelector('[data-testid="pos-check-vat"]');
        if (vatEl && rData.newVatTry) vatEl.textContent = rData.newVatTry + ' TRY';
        toast('Discount Applied', '-' + rData.discountAmountTry + ' TRY (' + discTypeVal + ') applied. New Total: ' + rData.newTotalTry + ' TRY.', 'success');
      });
      return;
    }

    var posFireBtn = target.closest('[data-action="pos-fire-course"]');
    if (posFireBtn) {
      ev.preventDefault();
      var fds = posFireBtn.dataset || {};
      var explicitStation = posFireBtn.getAttribute('data-station') || fds.station || '';
      var firePayload = {
        checkId: posFireBtn.getAttribute('data-check-id') || fds.checkId || '',
        tableCode: posFireBtn.getAttribute('data-table-code') || fds.tableCode || '',
        courseNumber: posFireBtn.getAttribute('data-course-number') || fds.courseNumber || 1,
        itemName: posFireBtn.getAttribute('data-item-name') || fds.itemName || ''
      };
      if (explicitStation) {
        firePayload.station = explicitStation;
      }
      postJson('/api/pos/fire-course', firePayload).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('KDS Fire Course Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        toast('Course Fired to Kitchen KDS', 'Course #' + (fds.courseNumber || 1) + ' dispatched to kitchen station.', 'success');
      });
      return;
    }

    var posSettleBtn = target.closest('[data-action="pos-settle-check"]');
    if (posSettleBtn) {
      ev.preventDefault();
      var sds = posSettleBtn.dataset || {};
      var tenderTypeVal = sds.tenderType || 'ROOM_CHARGE';
      var roomSourceId = sds.roomSource || 'pos-nfc-room-input';
      var nfcRoomInputEl = typeof document !== 'undefined' ? document.getElementById(roomSourceId) : null;
      var inputRoomOrTarget = (nfcRoomInputEl && typeof nfcRoomInputEl.value === 'string') ? nfcRoomInputEl.value.trim() : '';
      var resolvedRoomNumber = inputRoomOrTarget || sds.roomNumber || '';
      var resolvedWristbandId = sds.wristbandId || '';
      if (!resolvedWristbandId && /^(NFC|WB|MF)-/i.test(inputRoomOrTarget)) {
        resolvedWristbandId = inputRoomOrTarget;
      }
      if (tenderTypeVal === 'ROOM_CHARGE' && !resolvedRoomNumber && !resolvedWristbandId) {
        toast('Room Number or Wristband Required', 'Select a checked-in guest room, PNR, or tap an NFC wristband before charging to Room Folio.', 'error');
        return;
      }
      var tipInputEl = typeof document !== 'undefined' ? document.getElementById('pos-tip-amount-input') : null;
      var rawTipVal = (tipInputEl && typeof tipInputEl.value === 'string') ? tipInputEl.value.trim() : '';
      postJson('/api/pos/settle-check', {
        checkId: posSettleBtn.getAttribute('data-check-id') || sds.checkId || '',
        paymentMethod: tenderTypeVal,
        tenderType: tenderTypeVal,
        wristbandId: resolvedWristbandId,
        roomNumber: resolvedRoomNumber,
        folioId: sds.folioId || '',
        ...(rawTipVal ? { tipAmountTry: rawTipVal } : {})
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Check Settlement Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        toast('Check Settled & Posted to Folio', (posSettleBtn.getAttribute('data-check-id') || sds.checkId || '') + ' settled (' + tenderTypeVal + (resolvedRoomNumber ? ' · Room ' + resolvedRoomNumber : '') + ').', 'success');
      });
      return;
    }

    var posTransferItemBtn = target.closest('[data-action="pos-transfer-item"], [data-testid="pos-transfer-item-btn"]');
    if (posTransferItemBtn) {
      ev.preventDefault();
      var xids = posTransferItemBtn.dataset || {};
      var srcCheckId = posTransferItemBtn.getAttribute('data-check-id') || xids.checkId || '';
      var tgtSel = document.querySelector('[data-testid="pos-transfer-item-target-select"]');
      var tgtCheckId = (tgtSel && tgtSel.value) ? String(tgtSel.value).trim() : (posTransferItemBtn.getAttribute('data-target-check-id') || '');
      var selBox = document.querySelector('[data-split-line-id]:checked');
      var moveLineId = (selBox && selBox.getAttribute('data-split-line-id')) || posTransferItemBtn.getAttribute('data-line-id') || xids.lineId || '';
      if (!srcCheckId || !tgtCheckId || !moveLineId) {
        toast('Transfer Item Incomplete', 'Select target check and line before transferring.', 'error');
        return;
      }
      postJson('/api/pos/transfer-item', {
        sourceCheckId: srcCheckId,
        targetCheckId: tgtCheckId,
        lineId: moveLineId
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Item Transfer Rejected', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 422)), 'error');
          return;
        }
        toast('Item Transferred', 'Moved ' + moveLineId + ' from ' + srcCheckId + ' to ' + tgtCheckId + '.', 'success');
      });
      return;
    }

    var posReassignServerBtn = target.closest('[data-action="pos-reassign-server"], [data-testid="pos-reassign-server-btn"]');
    if (posReassignServerBtn) {
      ev.preventDefault();
      var rsds = posReassignServerBtn.dataset || {};
      var rsCheckId = posReassignServerBtn.getAttribute('data-check-id') || rsds.checkId || '';
      var rsInputEl = document.querySelector('[data-testid="pos-reassign-server-input"]');
      var rsActor = (rsInputEl && rsInputEl.value) ? String(rsInputEl.value).trim() : (rsds.waiterActorId || '');
      if (!rsCheckId || !rsActor) {
        toast('Waiter Required', 'Enter server/waiter actor ID to reassign check.', 'error');
        return;
      }
      postJson('/api/pos/reassign-server', {
        checkId: rsCheckId,
        newWaiterActorId: rsActor
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('Server Reassign Rejected', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 422)), 'error');
          return;
        }
        var srvBadge = document.querySelector('[data-testid="pos-check-server-badge"]');
        if (srvBadge) srvBadge.textContent = rData.serverName || rsActor;
        toast('Server Reassigned', rsCheckId + ' now assigned to ' + (rData.serverName || rsActor) + '.', 'success');
      });
      return;
    }

    var kdsStageBtn = target.closest('[data-action="kds-stage-ticket"]');
    if (kdsStageBtn) {
      ev.preventDefault();
      var sKds = kdsStageBtn.dataset || {};
      var nextStageVal = (sKds.nextStatus || sKds.status || 'IN_PREP').toUpperCase();
      var stageTicketId = sKds.ticketId || '';
      postJson('/api/kds/bump-ticket', {
        ticketId: stageTicketId,
        nextStatus: nextStageVal,
        station: sKds.station || undefined
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('KDS Stage Update Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        var cardEl = document.querySelector('[data-testid="kds-ticket-' + stageTicketId + '"]');
        if (cardEl) {
          var statusSpan = cardEl.querySelector('[data-testid="kds-ticket-status-' + stageTicketId + '"]');
          if (statusSpan) {
            statusSpan.textContent =
              nextStageVal === 'IN_PREP' ? 'Status: In Prep' :
              nextStageVal === 'READY' ? 'Status: Ready' :
              nextStageVal === 'SERVED' ? 'Status: Delivered' : ('Status: ' + nextStageVal);
          }
          var pacingSpan = cardEl.querySelector('[data-testid="kds-ticket-pacing-' + stageTicketId + '"]');
          if (pacingSpan) {
            pacingSpan.textContent =
              nextStageVal === 'IN_PREP' ? 'IN PREP' :
              nextStageVal === 'READY' ? 'READY' :
              nextStageVal === 'SERVED' ? 'SERVED' : nextStageVal;
          }
        }
        toast('KDS Stage Updated', stageTicketId + ' transitioned to ' + nextStageVal + '.', 'success');
      });
      return;
    }

    var kdsBumpBtn = target.closest('[data-action="kds-bump-ticket"]');
    if (kdsBumpBtn) {
      ev.preventDefault();
      var kds = kdsBumpBtn.dataset || {};
      postJson('/api/kds/bump-ticket', {
        ticketId: kds.ticketId || '',
        nextStatus: kds.nextStatus || 'SERVED',
        station: kds.station || undefined
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast('KDS Bump Failed', (rData && (rData.message || rData.error)) || ('HTTP ' + ((res && res.status) || 500)), 'error');
          return;
        }
        kdsBumpBtn.textContent = 'BUMPED (SERVED)';
        toast('Kitchen Ticket Bumped', (kds.ticketId || '') + ' marked ready for service.', 'success');
      });
      return;
    }

    // 9. Staff Mobile PWA Actions (:4102)
    var hkStatusBtn = target.closest('[data-action="staff-hk-status"]');
    if (hkStatusBtn) {
      ev.preventDefault();
      var hds = hkStatusBtn.dataset || {};
      var cond = hds.condition || 'CLEAN_UNINSPECTED';
      var roomNo = hds.roomNumber || hds.unitId || '';
      postJson('/api/staff/hk/stage', {
        unitId: hds.unitId || roomNo,
        roomNumber: roomNo,
        newCondition: cond,
        attendantName: hds.attendantName || '',
        effortCredits: '1.5'
      }).then(function(res) {
        if (res && res.ok === false) {
          toast('HK Status Blocked', (res.error || 'ERROR') + ': ' + (res.message || 'Transition rejected.'), 'error');
          return;
        }
        toast('Room Status Updated: ' + cond, roomNo + ' synchronized to PMS Tape Chart as ' + cond + '.', 'success');
      });
      return;
    }

    var hkFailBtn = target.closest('[data-action="staff-hk-fail-inspection"]');
    if (hkFailBtn) {
      ev.preventDefault();
      var fds = hkFailBtn.dataset || {};
      var failRoomNo = fds.unitNumber || fds.roomNumber || fds.unitId || '';
      var reason = typeof window !== 'undefined' && typeof window.prompt === 'function'
        ? window.prompt('Inspection fail reason for Room ' + failRoomNo + ':', 'Bathroom mirror streaks')
        : 'Supervisor inspection failed';
      if (!reason || !reason.trim()) return;
      postJson('/api/staff/hk/fail-inspection', {
        unitId: fds.unitId || failRoomNo,
        roomNumber: failRoomNo,
        failedReason: reason.trim()
      }).then(function(res) {
        if (res && res.ok === false) {
          toast('Inspection Fail Blocked', (res.error || 'ERROR') + ': ' + (res.message || 'Not authorized.'), 'error');
          return;
        }
        toast('Inspection Failed → Re-Clean', 'Room ' + failRoomNo + ' returned to DIRTY: ' + reason.trim(), 'warn');
      });
      return;
    }

    var hkDiscBtn = target.closest('[data-action="staff-hk-flag-discrepancy"]');
    if (hkDiscBtn) {
      ev.preventDefault();
      var dds = hkDiscBtn.dataset || {};
      var discRoomNo = dds.unitNumber || dds.roomNumber || dds.unitId || '';
      var discType = dds.discrepancyType || 'DND';
      postJson('/api/staff/hk/flag-discrepancy', {
        unitId: discRoomNo,
        roomNumber: discRoomNo,
        discrepancyType: discType,
        notes: 'Reported from Staff PWA room card'
      }).then(function(res) {
        if (res && res.ok === false) {
          toast('Discrepancy Error', (res.error || 'ERROR') + ': ' + (res.message || 'Failed to flag discrepancy.'), 'error');
          return;
        }
        toast('Discrepancy Recorded: ' + discType, 'Room ' + discRoomNo + ' flagged as ' + discType + '.', 'warn');
      });
      return;
    }

    var selectMinibarRoomBtn = target.closest('[data-action="staff-select-minibar-room"]');
    if (selectMinibarRoomBtn) {
      ev.preventDefault();
      var sds = selectMinibarRoomBtn.dataset || {};
      var chosenRoom = sds.roomNumber || '';
      var selEl = document.getElementById('minibarRoomSelector');
      if (selEl && chosenRoom) {
        selEl.value = chosenRoom;
      }
      var mbSection = document.querySelector('[data-testid="ops-03-minibar-logger"]');
      if (mbSection && typeof mbSection.scrollIntoView === 'function') {
        mbSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      toast('Minibar Room Selected', 'Minibar charges will now post to Room ' + chosenRoom + '.', 'info');
      return;
    }

    var minibarBtn = target.closest('[data-action="staff-minibar-post"]');
    if (minibarBtn) {
      ev.preventDefault();
      var mbds = minibarBtn.dataset || {};
      var selectorId = mbds.roomSelector || 'minibarRoomSelector';
      var selectorEl = document.getElementById(selectorId);
      var targetRoom = mbds.roomNumber || (selectorEl ? selectorEl.value : '') || '';
      if (!targetRoom) {
        toast('Select Room First', 'Please select a target room before posting a minibar charge.', 'error');
        return;
      }
      postJson('/api/staff/minibar-post', {
        roomNumber: targetRoom,
        itemCode: mbds.itemCode || '',
        itemName: mbds.itemName || '',
        quantity: Number(mbds.qty || '1') || 1,
        amountTryFormatted: mbds.amountTry || '0.00 TRY',
        folioId: mbds.folioId || ''
      }).then(function(res) {
        if (res && res.ok === false) {
          toast('Minibar Post Failed', (res.error || 'ERROR') + ': ' + (res.message || 'Could not post minibar charge.'), 'error');
          return;
        }
        toast('Minibar Charge Posted to Folio', 'Minibar charge recorded on folio for Room ' + targetRoom + '.', 'success');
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
        freeChlorinePpm: plds.chlorine || '0.00',
        phLevel: plds.ph || '0.00',
        tempCelsius: plds.temp || ''
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          var errCode = (rData && rData.error) || (res && res.error) || 'POOL_TELEMETRY_FAILED';
          var errMsg = (rData && rData.message) || (res && res.message) || 'Failed to record thermal pool sensor telemetry.';
          toast('Thermal Pool Telemetry Failed', errCode + ': ' + errMsg, 'error');
          return;
        }
        toast('Thermal Pool Sensor Telemetry Recorded', 'Ministry of Health free chlorine and pH telemetry log verified.', 'success');
      });
      return;
    }

    var valetBtn = target.closest('[data-action="staff-valet-dispatch"]');
    if (valetBtn) {
      ev.preventDefault();
      var vlds = valetBtn.dataset || {};
      postJson('/api/staff/valet-dispatch', {
        ticketId: vlds.ticketId || '',
        plateNumber: vlds.plateNumber || '',
        newStatus: vlds.status || 'DELIVERED'
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          var errCode = (rData && rData.error) || (res && res.error) || 'VALET_DISPATCH_FAILED';
          var errMsg = (rData && rData.message) || (res && res.message) || 'Failed to dispatch valet vehicle retrieval.';
          toast('Valet Dispatch Failed', errCode + ': ' + errMsg, 'error');
          return;
        }
        toast('Valet Vehicle Retrieval Dispatched', 'Retrieval status updated for vehicle ' + (vlds.plateNumber || '') + '.', 'success');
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

    // 10A. Tape Chart Stay Resize (±1d) Trigger
    var resizeStayTrigger = target.closest('[data-action="resize-stay-plus"], [data-action="resize-stay-minus"]');
    if (resizeStayTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var rsds = resizeStayTrigger.dataset || {};
      var parentBar = resizeStayTrigger.closest('.tape-res-bar');
      var resIdForResize =
        rsds.resId ||
        rsds.reservationId ||
        (parentBar && (parentBar.getAttribute('data-res-id') || parentBar.getAttribute('data-reservation-id'))) ||
        '';
      var unitIdForResize =
        rsds.unitId ||
        rsds.roomNumber ||
        (parentBar && (parentBar.getAttribute('data-unit-id') || parentBar.getAttribute('data-room-number'))) ||
        '101';
      var deltaVal = resizeStayTrigger.getAttribute('data-action') === 'resize-stay-minus' ? -1 : 1;
      if (rsds.deltaDays) {
        deltaVal = parseInt(String(rsds.deltaDays), 10) || deltaVal;
      }
      resizeTapeChartStay(resIdForResize, unitIdForResize, deltaVal);
      return;
    }

    // 10B. Tape Chart Date Horizon Panning Trigger
    var panTrigger = target.closest('[data-action="tape-pan-prev"], [data-action="tape-pan-today"], [data-action="tape-pan-next"]');
    if (panTrigger) {
      ev.preventDefault();
      var act = panTrigger.getAttribute('data-action');
      var customDelta = panTrigger.getAttribute('data-delta-days');
      if (act === 'tape-pan-today') {
        panTapeChartDates(0);
      } else if (act === 'tape-pan-prev') {
        panTapeChartDates(customDelta ? (parseInt(String(customDelta), 10) || -7) : -7);
      } else {
        panTapeChartDates(customDelta ? (parseInt(String(customDelta), 10) || 7) : 7);
      }
      return;
    }

    // 10C. Guest Profile, Sharer & Routing Editor Modal Trigger
    var guestProfileTrigger = target.closest('[data-action="open-guest-profile-modal"]');
    if (guestProfileTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var gpds = guestProfileTrigger.dataset || {};
      var barCtx = guestProfileTrigger.closest('.tape-res-bar, tr[data-unit-row], .unit-card');
      openGuestProfileModal({
        reservationId: guestProfileTrigger.getAttribute('data-reservation-id') || gpds.reservationId || gpds.resId || (barCtx && (barCtx.getAttribute('data-res-id') || barCtx.getAttribute('data-reservation-id'))) || '',
        unitId: guestProfileTrigger.getAttribute('data-unit-id') || guestProfileTrigger.getAttribute('data-room-number') || gpds.unitId || gpds.roomNumber || (barCtx && (barCtx.getAttribute('data-unit-id') || barCtx.getAttribute('data-room-number'))) || '',
        guestName: guestProfileTrigger.getAttribute('data-guest-name') || gpds.guestName || gpds.guest || (barCtx && (barCtx.getAttribute('data-guest') || barCtx.getAttribute('data-guest-name'))) || '',
        tcknOrPassport: guestProfileTrigger.getAttribute('data-tckn') || gpds.tcknOrPassport || gpds.tckn || '',
        vipTier: guestProfileTrigger.getAttribute('data-vip-tier') || gpds.vipTier || (barCtx && barCtx.getAttribute('data-vip-tier')) || 'VIP_GOLD',
        sharers: guestProfileTrigger.getAttribute('data-sharers') || gpds.sharers || (barCtx && barCtx.getAttribute('data-sharers')) || '',
        routingRule: guestProfileTrigger.getAttribute('data-routing-rule') || gpds.routingRule || (barCtx && barCtx.getAttribute('data-routing-rule')) || 'WIN1_ROOM_WIN2_EXTRAS',
        specialTrace: guestProfileTrigger.getAttribute('data-special-trace') || gpds.specialTrace || (barCtx && barCtx.getAttribute('data-special-trace')) || 'Hypoallergenic thermal robe + 39.5C private bath pre-fill'
      });
      return;
    }

    // 10C-0. PMS-03 Optical MRZ Passport/TCKK Autofill Scan
    var mrzAutofillBtn = target.closest('[data-action="mrz-autofill-scan"], [data-testid="mrz-autofill-btn"]');
    if (mrzAutofillBtn) {
      ev.preventDefault();
      var mrzForm = mrzAutofillBtn.closest('form') || document;
      var mrzLinesEl = mrzForm.querySelector('[name="mrzLines"], [data-field="mrzLines"]');
      var rawLines = mrzLinesEl && mrzLinesEl.value ? String(mrzLinesEl.value).split(/\\r?\\n/).filter(Boolean) : undefined;
      postJson('/api/usb/mrz-scan', rawLines && rawLines.length > 0 ? { lines: rawLines } : {}).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast(
            'Optical MRZ Scanner Unavailable',
            String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : '503'))),
            'error'
          );
          return;
        }
        var parsed = rData.parsed || rData;
        var setField = function(selectors, val) {
          if (!val) return;
          var el = mrzForm.querySelector(selectors);
          if (el) el.value = String(val);
        };
        setField('[name="guestName"], [name="fullName"]', parsed.fullName || ((parsed.givenNames || '') + ' ' + (parsed.surname || '')).trim());
        setField('[name="tcknOrPassport"], [name="documentNumber"]', parsed.tckn || parsed.documentNumber);
        setField('[name="nationality"]', parsed.nationality);
        setField('[name="birthDate"]', parsed.birthDate);
        toast('ICAO 9303 MRZ Autofill Complete', 'Identity fields populated from optical MRZ scan.', 'success');
      });
      return;
    }

    // 10C-1. PMS-03 Encode Kale Kilit Smart Card & Trigger Queue-Room Ready SMS
    var encodeKaleBtn = target.closest('[data-action="encode-kale-keycard"]');
    if (encodeKaleBtn) {
      ev.preventDefault();
      var ekds = encodeKaleBtn.dataset || {};
      var ekRoom = encodeKaleBtn.getAttribute('data-room-number') || ekds.roomNumber || '204';
      var ekStay = encodeKaleBtn.getAttribute('data-stay-id') || ekds.stayId || 'STAY-' + ekRoom;
      postJson('/api/hardware/kale-encode-and-tap', {
        primaryDoorAddr: ekRoom,
        doorAddr: ekRoom,
        stayId: ekStay,
        skipTap: true
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          encodeKaleBtn.setAttribute('data-encoded', 'false');
          toast(
            'Kale Keycard Encoder Error',
            String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : '503'))),
            'error'
          );
          return;
        }
        encodeKaleBtn.textContent = 'Kale Keycard Encoded (Unit #' + ekRoom + ')';
        encodeKaleBtn.setAttribute('data-encoded', 'true');
        toast(
          'Kale Kilit DESFire EV3 Smart Card Encoded',
          'Keycard encoded for Unit #' + ekRoom + ' (' + (rData.cardUid || 'UID-KALE-ACTIVE') + ').',
          'success'
        );
      });
      return;
    }

    var queueSmsBtn = target.closest('[data-action="trigger-queue-room-sms"]');
    if (queueSmsBtn) {
      ev.preventDefault();
      var qsds = queueSmsBtn.dataset || {};
      var qsRoom = queueSmsBtn.getAttribute('data-room-number') || qsds.roomNumber || '204';
      var qsResId = queueSmsBtn.getAttribute('data-reservation-id') || qsds.reservationId || '';
      postJson('/api/screen-action', {
        screenCode: 'PMS-16',
        actionType: 'MUTATION',
        router: 'queueRoom',
        procedure: 'escalateQueuePriority',
        payload: {
          action: 'TRIGGER_QUEUE_ROOM_SMS',
          roomNumber: qsRoom,
          reservationId: qsResId
        }
      }).then(function(res) {
        var rData = (res && res.data) || {};
        if (!res || !res.ok || rData.ok === false) {
          toast(
            'Queue-Room SMS Failed',
            String(rData.message || rData.error || ('HTTP ' + (res && res.status ? res.status : 'ERROR'))),
            'error'
          );
          return;
        }
        queueSmsBtn.textContent = 'Queue-Room SMS Dispatched (' + qsResId + ')';
        queueSmsBtn.setAttribute('data-sms-sent', 'true');
        toast(
          'Queue-Room Ready SMS Dispatched',
          'Room-ready notification sent for ' + qsResId + ' (Unit #' + qsRoom + ').',
          'success'
        );
      });
      return;
    }

    // 10D. Folio Line-Item Split & Window Transfer Modal Trigger
    var folioSplitTrigger = target.closest('[data-action="open-folio-split-modal"], [data-action="split-transfer-line"]');
    if (folioSplitTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var fsds = folioSplitTrigger.dataset || {};
      var effectiveSrcWin = fsds.sourceWindow || fsds.windowNumber || fsds.windowId || '1';
      openFolioSplitTransferModal({
        folioId: fsds.folioId || '',
        lineId: fsds.entryId || fsds.lineId || fsds.itemId || '',
        entryId: fsds.entryId || fsds.lineId || fsds.itemId || '',
        description: fsds.description || fsds.desc || 'Room Charge',
        operationMode: fsds.operationMode || 'TRANSFER_WINDOW',
        sourceWindow: effectiveSrcWin,
        targetWindow: fsds.targetWindow || (effectiveSrcWin === '2' ? '1' : '2'),
        splitPercent: fsds.splitPercent || '50',
        amountTry: fsds.amountTry || fsds.amount || '0.00',
        reason: fsds.reason || 'Multi-VKN Seller Window Re-Routing / Split'
      });
      return;
    }

    // 10D-1B. Folio Payment / Tender Settlement Modal Trigger
    var folioPaymentTrigger = target.closest(
      '[data-action="open-folio-payment-modal"], [data-testid="pms-05-settle-payment-btn"]'
    );
    if (folioPaymentTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var fpds = folioPaymentTrigger.dataset || {};
      openFolioPaymentModal({
        folioId: fpds.folioId || '',
        windowNumber: fpds.windowNumber || fpds.windowId || '1',
        tenderType: fpds.tenderType || 'CREDIT_CARD_EFT_POS',
        amountTry: fpds.amountTry || fpds.amount || '0.00',
        fxCurrency: fpds.fxCurrency || 'EUR',
        fxAmount: fpds.fxAmount || '0.00',
        tcmbExchangeRate: fpds.tcmbExchangeRate || '',
        cariAccountCode: fpds.cariAccountCode || 'CARI-ETS-KURUMSAL-01 / POS-4821'
      });
      return;
    }

    // 10D-1C. Folio Line Void / Commercial Rebate Modal Trigger
    var folioVoidTrigger = target.closest(
      '[data-action="open-folio-void-modal"], [data-testid="pms-05-void-rebate-btn"]'
    );
    if (folioVoidTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var fvds = folioVoidTrigger.dataset || {};
      openFolioVoidRebateModal({
        folioId: fvds.folioId || '',
        windowNumber: fvds.windowNumber || fvds.windowId || '1',
        entryId: fvds.entryId || fvds.lineId || '',
        operation: fvds.operation || 'VOID_LINE',
        rebateAmountTry: fvds.rebateAmountTry || fvds.amountTry || fvds.amount || '0.00',
        reasonCode: fvds.reasonCode || 'GUEST_TARIFF_ADJUSTMENT_APPROVED'
      });
      return;
    }

    // 10D-1B. Walk-In Express Check-In Modal Trigger
    var walkInTrigger = target.closest(
      '[data-action="open-walk-in-modal"], [data-testid="pms-walk-in-checkin-btn"]'
    );
    if (walkInTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      openWalkInModal({});
      return;
    }

    // 10D-2. Look-to-Book Availability Search & Rate Quote Modal Trigger
    var lookToBookTrigger = target.closest(
      '[data-action="open-look-to-book-modal"], [data-action="look-to-book-quote"], [data-testid="pms-look-to-book-btn"]'
    );
    if (lookToBookTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var ltbds = lookToBookTrigger.dataset || {};
      openLookToBookModal({
        checkInDate: ltbds.checkInDate || liveTodayIso(0),
        checkOutDate: ltbds.checkOutDate || liveTodayIso(4),
        adults: ltbds.adults || '2',
        childAgesMonths: ltbds.childAgesMonths || '84, 150',
        roomCategory: ltbds.roomCategory || 'DELUXE_THERMAL',
        ratePlanCode: ltbds.ratePlanCode || 'THERMAL_FB_PLUS',
        guestName: ltbds.guestName || ''
      });
      return;
    }

    // 10D-3. Group Rooming-List Bulk Import Modal Trigger
    var groupRoomingTrigger = target.closest(
      '[data-action="open-group-rooming-modal"], [data-action="group-rooming-import"], [data-testid="pms-group-rooming-import-btn"]'
    );
    if (groupRoomingTrigger) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      var grpds = groupRoomingTrigger.dataset || {};
      openGroupRoomingImportModal({
        groupCode: grpds.groupCode || 'GRP-TUI-THERMAL-26',
        agencyName: grpds.agencyName || ''
      });
      return;
    }

    // 10D-4. PMS-10 Night Audit Pre-Flight & Closure Action Trigger
    var nightAuditBtn = target.closest(
      '[data-action="night-audit-resolve-discrepancy"], [data-action="night-audit-process-noshow"], [data-action="night-audit-resolve-dueout"], [data-action="night-audit-action"], [data-testid="run-night-audit-btn"]'
    );
    if (nightAuditBtn) {
      ev.preventDefault();
      var nads = nightAuditBtn.dataset || {};
      var naActionAttr = nightAuditBtn.getAttribute('data-action') || '';
      var naActionType = nads.actionType || 'EXECUTE_EOD_ROLLOVER';
      if (naActionAttr === 'night-audit-resolve-discrepancy') {
        naActionType = 'RESOLVE_DISCREPANCY';
      } else if (naActionAttr === 'night-audit-process-noshow') {
        naActionType = 'PROCESS_NO_SHOW';
      } else if (naActionAttr === 'night-audit-resolve-dueout') {
        naActionType = 'RESOLVE_DUE_OUT';
      }
      var naTargetId = nads.targetId || nightAuditBtn.getAttribute('data-target-id') || '';
      var naChoice = nads.resolutionChoice || nightAuditBtn.getAttribute('data-resolution-choice') || '';
      var naRequestPromise;
      if (naActionType === 'RESOLVE_DISCREPANCY' && naTargetId) {
        naRequestPromise = postJson('/api/core-pms/hk/discrepancies/' + encodeURIComponent(naTargetId) + '/resolve', {
          resolutionNotes: naChoice || 'Resolved from PMS-10 Night Audit'
        });
      } else if (naActionType === 'PROCESS_NO_SHOW') {
        naRequestPromise = postJson('/api/core-pms/reservations/no-show-batch', {
          targetId: naTargetId || undefined,
          resolutionChoice: naChoice || undefined
        });
      } else if (naActionType === 'RESOLVE_DUE_OUT' && naTargetId) {
        naRequestPromise = postJson('/api/core-pms/reservations/' + encodeURIComponent(naTargetId) + '/status', {
          status: naChoice === 'EXTEND' ? 'CHECKED_IN' : 'CHECKED_OUT'
        });
      } else if (naActionType === 'PRECHECK' || naActionType === 'PRE_CHECK') {
        naRequestPromise = fetch('/api/core-pms/night-audit/pre-check', {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        }).then(function(r) {
          return r.json().catch(function() { return {}; }).then(function(d) {
            return { ok: r.ok, status: r.status, data: d };
          });
        });
      } else {
        naRequestPromise = postJson('/api/core-pms/night-audit/rollover', {
          forceRollover: naChoice === 'FORCE'
        });
      }
      naRequestPromise.then(function(res) {
        if (!res || !res.ok || (res.data && res.data.ok === false)) {
          var errMsg = (res && res.data && (res.data.message || res.data.reason || res.data.error)) || ('HTTP ' + (res && res.status ? res.status : 'ERROR'));
          toast('Night Audit Pre-Flight Gate', String(errMsg), 'warning');
        } else {
          toast('Night Audit Action Processed', naActionType + (naTargetId ? ' (' + naTargetId + ')' : '') + ' completed.', 'success');
        }
      });
      return;
    }

    // 10E. Row-Specific GİB Outbox Retry / Void Action Handler
    var gibActionBtn = target.closest(
      '[data-action="gib-retry-doc"], [data-action="gib-void-doc"], [data-testid^="gib-retry-btn-"], [data-testid^="gib-void-btn-"]'
    );
    if (gibActionBtn) {
      ev.preventDefault();
      var isVoidAction =
        gibActionBtn.getAttribute('data-action') === 'gib-void-doc' ||
        String(gibActionBtn.getAttribute('data-testid') || '').indexOf('gib-void-btn-') === 0;
      var gibRow = gibActionBtn.closest('tr');
      var rawTestId = String(gibActionBtn.getAttribute('data-testid') || '');
      var gibDocId =
        gibActionBtn.getAttribute('data-doc-id') ||
        gibActionBtn.getAttribute('data-document-id') ||
        rawTestId.replace(/^gib-(retry|void)-btn-/, '') ||
        (gibRow && (gibRow.getAttribute('data-doc-id') || String(gibRow.getAttribute('data-testid') || '').replace(/^gib-row-/, ''))) ||
        null;
      var gibEttn =
        gibActionBtn.getAttribute('data-ettn') ||
        (gibRow && gibRow.getAttribute('data-ettn')) ||
        null;
      var nextStatusText = isVoidAction ? 'VOIDED_CANCELLED' : 'RETRY_DISPATCHED';

      postJson('/api/screen-action', {
        screenCode: 'FIN-01',
        actionType: 'MUTATION',
        router: 'logoAndGibOutbox',
        procedure: 'retryFailedOutboxVoucher',
        payload: {
          folioId: gibDocId,
          documentId: gibDocId,
          ettn: gibEttn,
          operation: isVoidAction ? 'VOID' : 'RETRY',
          status: nextStatusText,
          targetProcedure: 'logoAndGibOutbox.retryFailedOutboxVoucher'
        }
      }).then(function(res) {
        if (!res || !res.ok || (res.data && res.data.ok === false)) {
          var errMsg = (res && res.data && (res.data.message || res.data.error)) || ('HTTP ' + ((res && res.status) || 500));
          toast('GİB Outbox Action Failed', errMsg, 'error');
          return;
        }
        if (gibRow) {
          var statusSpan =
            gibRow.querySelector('[data-gib-status-badge], [data-testid^="gib-status-"], td:nth-child(7) span, .gib-status-badge');
          if (statusSpan) {
            statusSpan.textContent = nextStatusText;
            statusSpan.setAttribute('data-status', nextStatusText);
            statusSpan.style.background = isVoidAction ? '#FDF2F2' : '#EBF5F0';
            statusSpan.style.color = isVoidAction ? '#9B2C2C' : '#1E4D45';
            statusSpan.style.borderColor = isVoidAction ? '#D97777' : '#1E4D45';
          }
        }
        if (isVoidAction) {
          toast('GİB UBL-TR E-Document Voided', 'Document ' + gibDocId + ' (ETTN ' + gibEttn + ') marked ' + nextStatusText + '.', 'warning');
        } else {
          toast('GİB UBL-TR Outbox Retry Dispatched', 'Document ' + gibDocId + ' (ETTN ' + gibEttn + ') dispatched via logoAndGibOutbox.retryFailedOutboxVoucher.', 'success');
        }
      });
      return;
    }

    // 10F. Binary PDF Invoice Download Handler ([data-action="download-pdf-invoice"] or [data-pdf-url])
    var pdfDownloadBtn = target.closest('[data-action="download-pdf-invoice"], [data-pdf-url]');
    if (pdfDownloadBtn) {
      ev.preventDefault();
      var pdfType = pdfDownloadBtn.getAttribute('data-pdf-type') || pdfDownloadBtn.getAttribute('data-type') || 'folio-invoice';
      var pdfId =
        pdfDownloadBtn.getAttribute('data-pdf-id') ||
        pdfDownloadBtn.getAttribute('data-id') ||
        pdfDownloadBtn.getAttribute('data-folio-id') ||
        pdfDownloadBtn.getAttribute('data-doc-id') ||
        'FOLIO-1001';
      var pdfUrl =
        pdfDownloadBtn.getAttribute('data-pdf-url') ||
        ('/documents/pdf-download?type=' + encodeURIComponent(pdfType) + '&id=' + encodeURIComponent(pdfId));

      var tempLink = document.createElement('a');
      tempLink.href = pdfUrl;
      if (pdfUrl.indexOf('/printable-statement') === -1) {
        tempLink.setAttribute('download', pdfType + '-' + pdfId + '.pdf');
      }
      tempLink.setAttribute('target', '_blank');
      tempLink.setAttribute('rel', 'noopener');
      tempLink.setAttribute('data-testid', 'panoptesh-pdf-download-link');
      tempLink.style.display = 'none';
      if (document.body) {
        document.body.appendChild(tempLink);
        tempLink.click();
        setTimeout(function() {
          if (tempLink.parentNode) {
            tempLink.parentNode.removeChild(tempLink);
          }
        }, 150);
      }

      toast('PDF Statutory Invoice Generated', 'Downloading binary PDF document from ' + pdfUrl + '.', 'info');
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
        guestName: rcds.guestName || rcds.guest || '',
        reservationId: rcds.reservationId || rcds.resId || 'RES-' + inferredUnit,
        foStatus: rcds.foStatus || 'VACANT',
        hkCondition: rcds.hkCondition || rcds.hkStatus || 'INSPECTED'
      }, roomCardTrigger);
      return;
    }

    // 11B. Context-Aware Client Filter Pill Handler (.filter-pill, [data-action="filter-campus-block"], [data-filter-block], [data-filter-status])
    var filterPillBtn = target.closest(
      '.filter-pill, [data-action="filter-campus-block"], [data-filter-block], [data-filter-status]'
    );
    if (filterPillBtn) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      applyClientFilterPill(filterPillBtn);
      return;
    }

    // 11C. Registered UI Action Dispatcher (explicit canonical-procedure-map lookup)
    // 12. Fail-Closed Unregistered Action Guard (zero silent generic mutation fallback)
    var REGISTERED_UI_ACTIONS = ${JSON.stringify(UI_ACTION_RPC_REGISTRY)};
    var actionBtn = target.closest('[data-has-onclick="true"], [data-action], button.btn');
    if (actionBtn) {
      if (actionBtn.tagName === 'A' && actionBtn.getAttribute('href')) {
        return;
      }
      if (actionBtn.type === 'submit' && actionBtn.closest('form')) {
        return;
      }
      ev.preventDefault();
      var gds = actionBtn.dataset || {};
      var screenCode = gds.screenCode || detectActiveScreenCode();
      var actionName = (gds.action || '').trim();
      var label = (actionBtn.textContent || actionName || 'Screen Action').trim().slice(0, 60);
      var lookupKey = actionName || label;
      if (lookupKey.indexOf('dept-action-wristband-nfc-room-charge-') === 0) {
        lookupKey = 'dept-action-wristband-nfc-room-charge';
      } else if (/^dept-action-lock-[a-z0-9-]+-puantaj$/i.test(lookupKey)) {
        lookupKey = 'dept-action-lock-monthly-puantaj';
      }
      var registeredTarget = lookupKey && Object.prototype.hasOwnProperty.call(REGISTERED_UI_ACTIONS, lookupKey)
        ? REGISTERED_UI_ACTIONS[lookupKey]
        : (label && Object.prototype.hasOwnProperty.call(REGISTERED_UI_ACTIONS, label)
            ? REGISTERED_UI_ACTIONS[label]
            : null);

      var upperExportFormat = (label || actionName || '').toUpperCase();
      if (upperExportFormat === 'CSV' || upperExportFormat === 'XLSX' || upperExportFormat === 'PDF') {
        var exportExt = upperExportFormat === 'XLSX' ? 'xls' : upperExportFormat.toLowerCase();
        var exportUrl = '/api/documents/report-export?format=' + encodeURIComponent(upperExportFormat) + '&code=' + encodeURIComponent(screenCode || 'RPT-01') + '&screenId=' + encodeURIComponent(screenCode || 'RPT-01');
        var dlLink = document.createElement('a');
        dlLink.href = exportUrl;
        dlLink.setAttribute('download', 'panoptesh-' + String(screenCode || 'rpt-01').toLowerCase() + '.' + exportExt);
        document.body.appendChild(dlLink);
        dlLink.click();
        document.body.removeChild(dlLink);
        actionBtn.setAttribute('data-last-action-status', 'DOWNLOADED_' + upperExportFormat);
        toast('Report Export Downloaded', 'Downloaded ' + upperExportFormat + ' export for ' + (screenCode || 'RPT-01') + '.', 'success');
        return;
      }

      if (label === 'Cycle Mode (Next)') {
        var policyRow = actionBtn.closest('tr');
        if (policyRow) {
          var modes = ['PIN_OVERRIDE', 'DUAL_SIGN_2FA', 'AUTO_ALLOWED'];
          var badgeEl = policyRow.querySelector('span, td:nth-child(3)');
          if (badgeEl) {
            var cur = (badgeEl.textContent || '').trim();
            var curIdx = modes.indexOf(cur);
            var nextMode = modes[(curIdx + 1) % modes.length];
            badgeEl.textContent = nextMode;
          }
        }
      }

      if (actionName === 'toggle-cta-ctd-restriction') {
        var rmsRow = actionBtn.closest('tr');
        if (rmsRow) {
          var restCycle = ['OPEN_SELL', 'CTA_CLOSED', 'CTD_CLOSED'];
          var cells = rmsRow.querySelectorAll('td, span');
          cells.forEach(function(el) {
            var txt = (el.textContent || '').trim();
            var rIdx = restCycle.indexOf(txt);
            if (rIdx >= 0) {
              el.textContent = restCycle[(rIdx + 1) % restCycle.length];
            }
          });
        }
      }

      if (!registeredTarget) {
        actionBtn.setAttribute('data-last-action-status', 'UNREGISTERED_UI_ACTION');
        toast(
          'UNREGISTERED_UI_ACTION',
          'Action "' + (actionName || label) + '" on ' + screenCode + ' is not registered in UI_ACTION_RPC_REGISTRY.',
          'error'
        );
        return;
      }
      if (registeredTarget.blockedStatus) {
        var blockedCode = registeredTarget.blockedCode || 'NOT_IMPLEMENTED';
        actionBtn.setAttribute('data-last-action-status', blockedCode);
        toast(
          blockedCode,
          registeredTarget.blockedReason || ('Action "' + (actionName || label) + '" is blocked (' + registeredTarget.blockedStatus + ').'),
          'error'
        );
        return;
      }

      var harvestedPayload = {
        buttonAction: lookupKey || actionName,
        targetRouter: registeredTarget.router,
        targetProcedure: registeredTarget.procedure,
        testId: actionBtn.getAttribute('data-testid') || undefined
      };
      if (registeredTarget.defaultPayload && typeof registeredTarget.defaultPayload === 'object') {
        var defKeys = Object.keys(registeredTarget.defaultPayload);
        for (var defIdx = 0; defIdx < defKeys.length; defIdx++) {
          harvestedPayload[defKeys[defIdx]] = registeredTarget.defaultPayload[defKeys[defIdx]];
        }
      }
      var dsKeys = Object.keys(gds);
      for (var dIdx = 0; dIdx < dsKeys.length; dIdx++) {
        var dKey = dsKeys[dIdx];
        if (dKey && gds[dKey] !== undefined) {
          harvestedPayload[dKey] = gds[dKey];
        }
      }

      var container = actionBtn.closest('form, .p-3, .p-4, section, .dept-screen-wrapper');
      if (container && typeof container.querySelectorAll === 'function') {
        var controls = container.querySelectorAll('input, select, textarea');
        for (var cIdx = 0; cIdx < controls.length; cIdx++) {
          var ctrl = controls[cIdx];
          if (!ctrl) continue;
          var fieldKey = ctrl.name || ctrl.getAttribute('data-testid') || ctrl.id || ('field_' + cIdx);
          if (ctrl.type === 'checkbox') {
            harvestedPayload[fieldKey] = Boolean(ctrl.checked);
          } else if (ctrl.type === 'radio') {
            if (ctrl.checked) {
              harvestedPayload[fieldKey] = ctrl.value;
            }
          } else if (ctrl.value !== undefined && ctrl.value !== '') {
            harvestedPayload[fieldKey] = ctrl.value;
          }
        }
      }

      postJson('/api/screen-action', {
        screenCode: screenCode,
        actionType: registeredTarget.actionType,
        payload: harvestedPayload
      }).then(function(res) {
        if (res.ok && !(res.data && res.data.ok === false)) {
          actionBtn.setAttribute('data-last-action-status', 'COMMITTED');
          toast(
            screenCode + ' Action Executed',
            label + ' completed via ' + registeredTarget.router + '.' + registeredTarget.procedure + '.',
            'success'
          );
          refreshLiveStateInDom();
        } else {
          var errText =
            (res.data && (res.data.message || res.data.error)) ||
            ('HTTP ' + (res.status || 500));
          actionBtn.setAttribute('data-last-action-status', 'FAILED');
          toast(screenCode + ' Action Failed', label + ' rejected: ' + String(errText), 'error');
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
    var fields = {};
    formData.forEach(function(val, key) {
      fields[key] = val;
    });

    var submitterBtn =
      (ev && ev.submitter && typeof ev.submitter.getAttribute === 'function' ? ev.submitter : null) ||
      form.querySelector('button[type="submit"][data-action], button[data-action]');
    var formButtonAction =
      (submitterBtn && submitterBtn.getAttribute('data-action')) ||
      form.getAttribute('data-action') ||
      '';
    if (formButtonAction && !fields.buttonAction) {
      fields.buttonAction = formButtonAction;
    }

    var explicitAction = form.getAttribute('action');
    var screenCode =
      form.getAttribute('data-screen-code') ||
      (fields.screenCode ? String(fields.screenCode) : '') ||
      detectActiveScreenCode();
    var actionUrl = explicitAction && explicitAction.trim() ? explicitAction.trim() : '/api/screen-action';
    var requestBody =
      actionUrl === '/api/screen-action' || actionUrl.indexOf('/api/screen-action') === 0
        ? {
            screenCode: screenCode,
            actionType: form.getAttribute('data-action-type') || 'MUTATION',
            payload: fields
          }
        : fields;
    postJson(actionUrl, requestBody).then(function(res) {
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
    var userMenuEls = getUserMenuElements();
    if (userMenuEls && userMenuEls.trigger && userMenuEls.dropdown) {
      var isMenuOpen = !userMenuEls.dropdown.hasAttribute('hidden');
      var isSubOpen = Boolean(userMenuEls.subPanel && !userMenuEls.subPanel.hasAttribute('hidden'));
      var activeEl = document.activeElement;

      if (activeEl === userMenuEls.trigger && (ev.key === 'ArrowDown' || ev.key === 'Enter' || ev.key === ' ')) {
        if (ev.key === 'ArrowDown') {
          ev.preventDefault();
          openUserMenu(true);
          return;
        }
        if (!isMenuOpen && (ev.key === 'Enter' || ev.key === ' ')) {
          ev.preventDefault();
          openUserMenu(true);
          return;
        }
      }

      if (isMenuOpen) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          if (isSubOpen && userMenuEls.subPanel && userMenuEls.subPanel.contains(activeEl)) {
            closeUserSubmenu(true);
          } else {
            closeUserMenu(true);
          }
          return;
        }
        if (ev.key === 'Tab') {
          closeUserMenu(false);
        }
        if (userMenuEls.dropdown.contains(activeEl)) {
          if (ev.key === 'ArrowRight' && activeEl === userMenuEls.subTrigger) {
            ev.preventDefault();
            openUserSubmenu(true);
            return;
          }
          if (ev.key === 'ArrowLeft' && isSubOpen && userMenuEls.subPanel && userMenuEls.subPanel.contains(activeEl)) {
            ev.preventDefault();
            closeUserSubmenu(true);
            return;
          }
          if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Home' || ev.key === 'End') {
            var scope = isSubOpen && userMenuEls.subPanel && userMenuEls.subPanel.contains(activeEl)
              ? userMenuEls.subPanel
              : userMenuEls.dropdown;
            var items = getFocusableMenuItems(scope);
            if (items.length > 0) {
              var idx = items.indexOf(activeEl);
              var nextIdx = 0;
              if (ev.key === 'Home') nextIdx = 0;
              else if (ev.key === 'End') nextIdx = items.length - 1;
              else if (ev.key === 'ArrowDown') nextIdx = idx < 0 ? 0 : (idx + 1) % items.length;
              else if (ev.key === 'ArrowUp') nextIdx = idx <= 0 ? items.length - 1 : idx - 1;
              ev.preventDefault();
              if (items[nextIdx]) items[nextIdx].focus();
              return;
            }
          }
        }
      }
    }

    if (ev.key === 'Escape') {
      closeModal();
      return;
    }
    if (ev.key === 'F12' || (ev.altKey && (ev.key === 's' || ev.key === 'S'))) {
      ev.preventDefault();
      openBadgeSwitchModal();
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) {
      return;
    }
    if (ev.key === 'F1') {
      ev.preventDefault();
      openShortcutsHelpModal();
      return;
    }
    var PORTAL_FUNCTION_KEY_MAP = {
      F2: 'PMS-01',
      F3: 'PMS-02-RES',
      F4: 'PMS-03',
      F5: 'PMS-05',
      F6: 'OPS-01',
      F7: 'OPS-05',
      F8: 'PMS-15',
      F9: 'PMS-10',
      F10: 'EXEC-01A',
      F11: 'EXEC-01B'
    };
    if (Object.prototype.hasOwnProperty.call(PORTAL_FUNCTION_KEY_MAP, ev.key)) {
      ev.preventDefault();
      var targetScreen = PORTAL_FUNCTION_KEY_MAP[ev.key];
      window.location.href = '/?screen=' + encodeURIComponent(targetScreen);
    }
  }

  function handleInteractiveChange(ev) {
    var target = ev && ev.target;
    if (!target || typeof target.closest !== 'function') return;
    var filterEl = target.closest('[data-testid="owner-contract-filter-select"], [data-action="superapp-contract-filter"]');
    if (filterEl) {
      try {
        var nextUrl = new URL(window.location.href);
        var val = filterEl.value ? String(filterEl.value).trim() : '';
        if (val) {
          nextUrl.searchParams.set('contractId', val);
        } else {
          nextUrl.searchParams.delete('contractId');
        }
        window.location.assign(nextUrl.toString());
      } catch (_e) {}
    }
  }

  var PanopteshUI = {
    appSuite: ACTIVE_SUITE,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    openRoomModal: openRoomModal,
    openBadgeSwitchModal: openBadgeSwitchModal,
    openShortcutsHelpModal: openShortcutsHelpModal,
    openFolioChargeModal: openFolioChargeModal,
    executeScreenAction: executeScreenAction,
    moveTapeChartReservation: moveTapeChartReservation,
    resizeTapeChartStay: resizeTapeChartStay,
    panTapeChartDates: panTapeChartDates,
    rebuildTapeChartTimelineRowsInDom: rebuildTapeChartTimelineRowsInDom,
    rebalanceTapeChartRowCells: rebalanceTapeChartRowCells,
    parseRoomingRowsInput: parseRoomingRowsInput,
    openGuestProfileModal: openGuestProfileModal,
    openFolioSplitTransferModal: openFolioSplitTransferModal,
    openFolioPaymentModal: openFolioPaymentModal,
    openFolioVoidRebateModal: openFolioVoidRebateModal,
    openLookToBookModal: openLookToBookModal,
    openWalkInModal: openWalkInModal,
    openGroupRoomingImportModal: openGroupRoomingImportModal,
    applyClientFilterPill: applyClientFilterPill,
    refreshLiveStateInDom: refreshLiveStateInDom,
    toggleTheme: toggleTheme,
    setLanguage: setLanguage,
    openUserMenu: openUserMenu,
    closeUserMenu: closeUserMenu,
    openDynamicDomainEditModal: openDynamicDomainEditModal,
    executeDynamicDomainWorkflow: executeDynamicDomainWorkflow
  };

  window.PanopteshUI = PanopteshUI;

  // Replace blocking browser alerts with non-blocking hospitality toasts
  window.alert = function(msg) {
    toast('System Notification', String(msg || ''), 'info');
  };

  function bindRuntimeListeners() {
    ensureStylesInjected();
    ensureToastContainer();
    syncThemeToggleButtons(getActiveTheme());
    syncLanguageButtons(getActiveLanguage());
    document.addEventListener('click', handleInteractiveClick, false);
    document.addEventListener('change', handleInteractiveChange, false);
    document.addEventListener('submit', handleRpcFormSubmit, true);
    document.addEventListener('keydown', handleGlobalKeyDown, false);
    document.addEventListener('dragstart', handleDragStart, false);
    document.addEventListener('dragover', handleDragOver, false);
    document.addEventListener('dragenter', handleDragOver, false);
    document.addEventListener('dragleave', handleDragLeave, false);
    document.addEventListener('dragend', clearDragHighlights, false);
    document.addEventListener('drop', handleDrop, false);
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
