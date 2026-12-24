import {
  updateTileLockSettings,
  offerLockAccess,
  acceptLockAccess,
  revokeLockAccess
} from '../../systems/WorldLock.js';

function node(tag, className, value) {
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(value!==undefined)el.textContent=value;
  return el;
}

function styles() {
  if(document.getElementById('gwTileLockStyles'))return;
  const style=node('style');style.id='gwTileLockStyles';
  style.textContent=`
    .gw-tile-lock-backdrop{position:fixed;inset:0;z-index:91;display:grid;place-items:center;padding:14px;background:#000b}
    .gw-tile-lock-modal{width:min(430px,100%);max-height:86vh;display:flex;flex-direction:column;overflow:hidden;background:#34302a;border:3px solid #aeb8c2;box-shadow:0 8px 0 #111,0 18px 35px #000b;color:#f1f3f5;font:600 13px system-ui}
    .gw-tile-lock-head{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:linear-gradient(#64717d,#39434c);border-bottom:2px solid #aeb8c2;font-weight:900}
    .gw-tile-lock-body{overflow:auto;padding:14px;display:grid;gap:9px}
    .gw-tile-lock-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px;background:#20262b;border:1px solid #65717a}
    .gw-tile-lock-row input{width:20px;height:20px;accent-color:#9bb4c9}
    .gw-tile-lock-access{display:flex;gap:6px}.gw-tile-lock-access input{flex:1;min-width:0;padding:8px;background:#11171b;color:white;border:1px solid #8494a1}
    .gw-tile-lock-btn{border:2px solid #aeb8c2;background:#45535f;color:white;padding:8px 10px;font-weight:900;border-radius:3px}
    .gw-tile-lock-list{display:grid;gap:5px}.gw-tile-lock-item{display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:#20262b}
    .gw-tile-lock-foot{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #65717a}.gw-tile-lock-foot button{flex:1}
    .gw-tile-lock-hint{font-size:11px;opacity:.8;line-height:1.4}
  `;
  document.head.append(style);
}

function check(label,checked){
  const row=node('label','gw-tile-lock-row',label);
  const input=document.createElement('input');input.type='checkbox';input.checked=!!checked;
  input.setAttribute('aria-label',label);row.append(input);return row;
}

export function openTileLockDialog({lock,actor,onSave=()=>{}}){
  if(!lock||lock.kind!=='tile')throw new TypeError('Tile Lock state tidak valid.');
  styles();
  let draft=structuredClone(lock);
  const backdrop=node('div','gw-tile-lock-backdrop');
  const modal=node('section','gw-tile-lock-modal');
  modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label','Tile Lock Settings');
  const head=node('header','gw-tile-lock-head');
  head.append(node('span','','🔐 TILE LOCK SETTINGS'));
  const close=node('button','gw-tile-lock-btn','✕');close.type='button';head.append(close);
  const body=node('div','gw-tile-lock-body');
  const area=check('Public Area',draft.settings.areaPublic);
  const air=check('Ignore Empty Air',draft.settings.ignoreEmptyAir);
  const airOnly=check('Air Only',draft.settings.airOnly);
  const builder=check('Builder Only',draft.settings.buildingOnly);
  const admins=check('Restrict Admins',draft.settings.restrictAdmins);
  body.append(area,air,airOnly,builder,admins,node('strong','','PLAYER ACCESS'));
  const form=node('div','gw-tile-lock-access');
  const input=document.createElement('input');input.placeholder='Username pemain';input.maxLength=32;input.autocomplete='off';
  const grant=node('button','gw-tile-lock-btn','OFFER');grant.type='button';form.append(input,grant);body.append(form);
  const list=node('div','gw-tile-lock-list');body.append(list);
  const accept=node('button','gw-tile-lock-btn','ACCEPT ACCESS OFFER');accept.type='button';
  accept.hidden=!draft.offers.includes(String(actor?.id??'').trim());body.append(accept);
  body.append(node('p','gw-tile-lock-hint','Public Area mengizinkan pemain lain membangun di area lock. Akses tambahan diberikan melalui tawaran.'));
  const foot=node('footer','gw-tile-lock-foot');
  const cancel=node('button','gw-tile-lock-btn','CANCEL');
  const save=node('button','gw-tile-lock-btn','SAVE SETTINGS');
  cancel.type=save.type='button';foot.append(cancel,save);modal.append(head,body,foot);backdrop.append(modal);document.body.append(backdrop);
  const closeDialog=()=>backdrop.remove();
  function render(){
    list.replaceChildren();
    for(const id of draft.access){
      const row=node('div','gw-tile-lock-item');row.append(node('span','',id));
      const remove=node('button','gw-tile-lock-btn','REMOVE');remove.type='button';
      remove.addEventListener('click',()=>{try{draft=revokeLockAccess(draft,actor,id);render();}catch(e){window.alert(e.message);}});
      row.append(remove);list.append(row);
    }
    if(!draft.access.length)list.append(node('p','gw-tile-lock-hint','Belum ada akses tambahan.'));
    if(draft.offers.length)list.append(node('p','gw-tile-lock-hint','Pending offers: '+draft.offers.join(', ')));
  }
  accept.addEventListener('click',()=>{try{draft=acceptLockAccess(draft,actor);onSave(draft);closeDialog();}catch(e){window.alert(e.message);}});
  grant.addEventListener('click',()=>{try{draft=offerLockAccess(draft,actor,input.value);input.value='';render();}catch(e){window.alert(e.message);}});
  save.addEventListener('click',()=>{try{
    draft=updateTileLockSettings(draft,actor,{
      areaPublic:area.querySelector('input').checked,
      ignoreEmptyAir:air.querySelector('input').checked,
      airOnly:airOnly.querySelector('input').checked,
      buildingOnly:builder.querySelector('input').checked,
      restrictAdmins:admins.querySelector('input').checked
    });
    onSave(draft);closeDialog();
  }catch(e){window.alert(e.message);}});
  close.addEventListener('click',closeDialog);cancel.addEventListener('click',closeDialog);
  backdrop.addEventListener('click',e=>{if(e.target===backdrop)closeDialog();});
  render();return{close:closeDialog,getState:()=>structuredClone(draft)};
}
