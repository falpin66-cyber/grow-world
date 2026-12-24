import {
  updateWorldLockSettings,
  offerLockAccess,
  acceptLockAccess,
  revokeLockAccess
} from '../../systems/WorldLock.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fieldRow(labelText, control) {
  const row = element('label', 'gw-lock-row');
  row.append(element('span', '', labelText), control);
  return row;
}

function checkbox(label, checked) {
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = !!checked;
  input.setAttribute('aria-label', label);
  return fieldRow(label, input);
}

function numberField(label, value, min, max) {
  const input = document.createElement('input');
  input.type = 'number';
  input.value = String(value);
  input.min = String(min);
  input.max = String(max);
  input.inputMode = 'numeric';
  return fieldRow(label, input);
}

function ensureStyles() {
  if (document.getElementById('gwLockDialogStyles')) return;
  const style = element('style');
  style.id = 'gwLockDialogStyles';
  style.textContent = `
    .gw-lock-backdrop{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:14px;background:#000b}
    .gw-lock-modal{width:min(440px,100%);max-height:86vh;display:flex;flex-direction:column;overflow:hidden;background:#3b2b20;border:3px solid #d2ad72;box-shadow:0 8px 0 #17110e,0 18px 35px #000b;color:#fff0c8;font:600 13px system-ui}
    .gw-lock-head{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:linear-gradient(#795735,#4a3424);border-bottom:2px solid #bd9458;font-weight:900}
    .gw-lock-body{overflow:auto;padding:14px;display:grid;gap:10px}
    .gw-lock-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px;background:#241a14;border:1px solid #8e704d}
    .gw-lock-row input[type=checkbox]{width:20px;height:20px;accent-color:#c89a4c}
    .gw-lock-row input[type=number],.gw-lock-access input{width:105px;padding:7px;background:#120d09;color:#fff;border:1px solid #bd9458;border-radius:3px}
    .gw-lock-access{display:flex;gap:6px}.gw-lock-access input{flex:1;width:auto;min-width:0}
    .gw-lock-btn{border:2px solid #d2ad72;background:#65482d;color:#fff0c8;padding:8px 10px;font-weight:900;border-radius:3px}
    .gw-lock-access-list{display:grid;gap:5px}.gw-lock-access-item{display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:#241a14}
    .gw-lock-foot{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #8e704d}.gw-lock-foot button{flex:1}
    .gw-lock-hint{font-size:11px;opacity:.8;line-height:1.4}
  `;
  document.head.append(style);
}

/**
 * Opens a World Lock settings dialog.
 * onSave receives the updated lock state; persistence remains the caller's job.
 */
export function openWorldLockDialog({ lock, actor, onSave = () => {} }) {
  if (!lock || lock.kind !== 'world') throw new TypeError('World Lock state tidak valid.');
  ensureStyles();

  let draft = structuredClone(lock);
  const backdrop = element('div', 'gw-lock-backdrop');
  backdrop.setAttribute('role', 'presentation');
  const modal = element('section', 'gw-lock-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'World Lock Settings');

  const head = element('header', 'gw-lock-head');
  head.append(element('span', '', '🔒 WORLD LOCK SETTINGS'));
  const close = element('button', 'gw-lock-btn', '✕');
  close.type = 'button';
  head.append(close);

  const body = element('div', 'gw-lock-body');
  const publicField = checkbox('World Public', draft.settings.isPublic);
  const musicField = checkbox('No Music', draft.settings.noMusic);
  const invisibleField = checkbox('Invisible Music', draft.settings.invisibleMusic);
  const levelField = numberField('Minimum Entry Level', draft.settings.entryLevel, 1, 125);
  const tempoField = numberField('World Tempo', draft.settings.tempo, 0, 1000);
  const timerField = numberField('World Timer (seconds)', draft.settings.timerSeconds, 0, 2147483647);
  body.append(publicField, musicField, invisibleField, levelField, tempoField, timerField);

  body.append(element('strong', '', 'PLAYER ACCESS'));
  const accessForm = element('div', 'gw-lock-access');
  const accessInput = document.createElement('input');
  accessInput.placeholder = 'Username pemain';
  accessInput.maxLength = 32;
  accessInput.autocomplete = 'off';
  const grantButton = element('button', 'gw-lock-btn', 'OFFER');
  grantButton.type = 'button';
  accessForm.append(accessInput, grantButton);
  body.append(accessForm);
  const accessList = element('div', 'gw-lock-access-list');
  body.append(accessList);
  const acceptOffer = element('button', 'gw-lock-btn', 'ACCEPT ACCESS OFFER');
  acceptOffer.type = 'button';
  acceptOffer.hidden = !draft.offers.includes(String(actor?.id ?? '').trim());
  body.append(acceptOffer);
  body.append(element('p', 'gw-lock-hint', 'Akses diberikan melalui tawaran. Pemain harus menerima tawaran sebelum dapat membangun di area terkunci.'));

  const foot = element('footer', 'gw-lock-foot');
  const cancel = element('button', 'gw-lock-btn', 'CANCEL');
  const save = element('button', 'gw-lock-btn', 'SAVE SETTINGS');
  cancel.type = save.type = 'button';
  foot.append(cancel, save);
  modal.append(head, body, foot);
  backdrop.append(modal);
  document.body.append(backdrop);

  function closeDialog() {
    backdrop.remove();
  }

  function renderAccess() {
    accessList.replaceChildren();
    for (const id of draft.access) {
      const row = element('div', 'gw-lock-access-item');
      row.append(element('span', '', id));
      const remove = element('button', 'gw-lock-btn', 'REMOVE');
      remove.type = 'button';
      remove.addEventListener('click', () => {
        draft = revokeLockAccess(draft, actor, id);
        renderAccess();
      });
      row.append(remove);
      accessList.append(row);
    }
    if (!draft.access.length) accessList.append(element('p', 'gw-lock-hint', 'Belum ada pemain dengan akses tambahan.'));
    if (draft.offers.length) {
      accessList.append(element('p', 'gw-lock-hint', 'Pending offers: ' + draft.offers.join(', ')));
    }
  }

  acceptOffer.addEventListener('click', () => {
    try {
      draft = acceptLockAccess(draft, actor);
      onSave(draft);
      closeDialog();
    } catch (error) { window.alert(error.message); }
  });

  grantButton.addEventListener('click', () => {
    const target = accessInput.value.trim();
    if (!target) return;
    try {
      draft = offerLockAccess(draft, actor, target);
      accessInput.value = '';
      renderAccess();
    } catch (error) {
      window.alert(error.message);
    }
  });

  save.addEventListener('click', () => {
    try {
      draft = updateWorldLockSettings(draft, actor, {
        isPublic: publicField.querySelector('input').checked,
        noMusic: musicField.querySelector('input').checked,
        invisibleMusic: invisibleField.querySelector('input').checked,
        entryLevel: levelField.querySelector('input').value,
        tempo: tempoField.querySelector('input').value,
        timerSeconds: timerField.querySelector('input').value
      });
      onSave(draft);
      closeDialog();
    } catch (error) {
      window.alert(error.message);
    }
  });

  close.addEventListener('click', closeDialog);
  cancel.addEventListener('click', closeDialog);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeDialog();
  });
  renderAccess();
  return { close: closeDialog, getState: () => structuredClone(draft) };
}
