/* ==== GeoFront 3D World Update (stage 1+2): 3D-мир, маскот, анимации, управление, кастомизация, аксессуары, эмоции, графика ==== */
(function(){
'use strict';
var GF3D=window.GF3D={active:false,version:'3D-1.0'};
var $=function(id){return document.getElementById(id)};
var LS={get:function(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
var S=3;            // 1 мировая единица карты = 3 единицы 3D
var THREE=null;
var isTouch=(function(){try{return matchMedia('(pointer:coarse)').matches||('ontouchstart' in window)}catch(e){return false}})();
function clamp(v,a,b){return v<a?a:v>b?b:v}
function lerp(a,b,t){return a+(b-a)*t}
function damp(a,b,k,dt){return a+(b-a)*(1-Math.exp(-k*dt))}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function toast(t,kind){try{var box=$('toasts');if(!box)return;var e=document.createElement('div');e.className='toast glass'+(kind?' '+kind:'');e.textContent=t;box.appendChild(e);setTimeout(function(){e.classList.add('out');setTimeout(function(){e.remove()},300)},2600)}catch(e){}}
function GF(){return window.GeoFront}

/* ---------- стили ---------- */
var css=document.createElement('style');
css.textContent=[
'#gf3d-root{position:absolute;inset:0;z-index:13;display:none;touch-action:none;background:#bfe3ff}',
'#gf3d-root canvas.gl{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none}',
'#app.gf3d #gf3d-root{display:block}',
'#app.gf3d #map{visibility:hidden}',
'#app.gf3d .panel,#app.gf3d #right,#app.gf3d .zoomctl,#app.gf3d #statusbar,#app.gf3d #ministats,#app.gf3d #quickbar,#app.gf3d #bottomnav,#app.gf3d #polybar,#app.gf3d #timeline,#app.gf3d #bio-btn,#app.gf3d #loupe,#app.gf3d #toptabs,#app.gf3d #units-btn,#app.gf3d #btn-save-top,#app.gf3d #ws-bar,#app.gf3d #gf-mapmodes{display:none!important}',
'#gf3d-fade{position:absolute;inset:0;z-index:70;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 45%,#2b4a7a,#0b1220 75%);transition:opacity .35s ease;display:grid;place-items:center}',
'#gf3d-fade.on{opacity:1;pointer-events:auto}',
'#gf3d-fade .ld{color:#eaf1ff;font:700 15px var(--font);letter-spacing:.02em;text-align:center}',
'#gf3d-fade .ld small{display:block;margin-top:8px;color:#9fb3d6;font-weight:600;font-size:12px}',
'#gf3d-fade .bar3{width:220px;height:5px;border-radius:5px;background:rgba(255,255,255,.12);margin:14px auto 0;overflow:hidden}#gf3d-fade .bar3 b{display:block;height:100%;width:0;background:#8ab4ff;border-radius:5px;transition:width .2s}',
'.gf3d-mode-btn{gap:7px}.gf3d-mode-btn .m3{display:inline-grid;place-items:center;min-width:26px;height:20px;padding:0 5px;border-radius:7px;background:var(--accent);color:var(--accent-ink);font-weight:800;font-size:11px;letter-spacing:.03em}',
'#gf3d-hud{position:absolute;inset:0;pointer-events:none;z-index:2;font-family:var(--font)}',
'#gf3d-hud .hud-card{position:absolute;pointer-events:auto;border-radius:16px;padding:9px 13px;color:var(--ink)}',
'#gf3d-loc{left:14px;top:calc(76px + var(--safe-t));max-width:min(60vw,360px)}',
'#gf3d-loc b{display:block;font-size:13.5px;font-weight:800;line-height:1.2}#gf3d-loc small{display:block;color:var(--dim);font-size:11.5px;font-weight:600;margin-top:2px}',
'#gf3d-loc .ctl{display:inline-flex;align-items:center;gap:6px;margin-top:5px;font-size:11.5px;font-weight:700}#gf3d-loc .ctl i{width:9px;height:9px;border-radius:50%;display:inline-block}',
'#gf3d-tools{right:14px;top:calc(76px + var(--safe-t));display:flex;gap:6px;padding:6px!important}',
'#gf3d-tools button{width:42px;height:42px;border-radius:12px;border:1px solid var(--line);background:var(--glass2);color:var(--ink);font-size:18px;display:grid;place-items:center}',
'#gf3d-tools button:hover{background:var(--glass3)}',
'#gf3d-help{left:50%;transform:translateX(-50%);bottom:calc(14px + var(--safe-b));font-size:12px;color:var(--dim);font-weight:600;white-space:nowrap;display:flex;gap:12px;align-items:center}',
'#gf3d-help kbd{font:700 11px var(--font);border:1px solid var(--line);border-bottom-width:2px;border-radius:6px;padding:1px 6px;color:var(--ink);background:var(--glass2);margin-right:3px}',
'#gf3d-fps{position:absolute;left:14px;bottom:calc(14px + var(--safe-b));font:700 11px ui-monospace,monospace;color:var(--dim);pointer-events:none}',
'.gf3d-touch #gf3d-help{display:none}',
'#gf3d-joy{position:absolute;left:0;bottom:0;width:46%;height:58%;pointer-events:auto;touch-action:none;display:none}',
'.gf3d-touch #gf3d-joy{display:block}',
'#gf3d-joy .base{position:absolute;width:132px;height:132px;margin:-66px 0 0 -66px;border-radius:50%;background:rgba(255,255,255,.14);border:2px solid rgba(255,255,255,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 6px 24px rgba(0,0,0,.25);left:90px;bottom:auto;top:auto;transition:opacity .2s;opacity:.55}',
'#gf3d-joy .knob{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 4px 14px rgba(0,0,0,.3)}',
'#gf3d-btns{position:absolute;right:14px;bottom:calc(18px + var(--safe-b));display:none;pointer-events:auto;width:190px;height:190px}',
'.gf3d-touch #gf3d-btns{display:block}',
'#gf3d-btns button{position:absolute;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(15,21,33,.55);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#fff;font:800 12px var(--font);display:grid;place-items:center;touch-action:none;box-shadow:0 6px 20px rgba(0,0,0,.3)}',
'#gf3d-btns button.on{background:rgba(138,180,255,.85);color:#0a101c}',
'#gf3d-btns .jump{width:84px;height:84px;right:0;bottom:0;font-size:13px}',
'#gf3d-btns .run{width:62px;height:62px;right:96px;bottom:4px}',
'#gf3d-btns .emo{width:58px;height:58px;right:12px;bottom:98px;font-size:22px}',
'#gf3d-wheel{position:absolute;inset:0;z-index:5;display:none;place-items:center;pointer-events:auto;background:radial-gradient(circle at 50% 50%,rgba(5,9,18,.35),rgba(5,9,18,.15))}',
'#gf3d-wheel.on{display:grid;animation:fin .15s}',
'#gf3d-wheel .ring{position:relative;width:min(84vw,360px);height:min(84vw,360px);border-radius:50%}',
'#gf3d-wheel .ring::before{content:"";position:absolute;inset:0;border-radius:50%;background:var(--glass);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid var(--line);box-shadow:var(--shadow)}',
'#gf3d-wheel .it{position:absolute;width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:50%;border:1px solid var(--line);background:var(--glass2);color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:700 10.5px var(--font);transition:transform .12s,background .12s}',
'#gf3d-wheel .it span{font-size:26px;line-height:1}',
'#gf3d-wheel .it.hov,#gf3d-wheel .it:hover{background:var(--accent);color:var(--accent-ink);transform:scale(1.1)}',
'#gf3d-wheel .it.lock{opacity:.6}#gf3d-wheel .it small{font-size:9.5px;color:#ffd166;font-weight:800}',
'#gf3d-wheel .mid{position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;border:1px solid var(--line);background:var(--glass3);color:var(--ink);font:800 12px var(--font)}',
'.gf3d-modal{width:min(980px,100%);max-height:min(92vh,760px)}',
'.gf3d-cust{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;min-height:0}',
'.gf3d-prev{position:relative;min-height:340px;border-radius:20px;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,#3a5fa0,#141c2e 75%);touch-action:none}',
'.gf3d-prev canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab}',
'.gf3d-prev .hint{position:absolute;left:0;right:0;bottom:10px;text-align:center;color:rgba(230,238,255,.7);font-size:11.5px;font-weight:600;pointer-events:none}',
'.gf3d-side{overflow:auto;padding-right:4px;max-height:min(70vh,600px)}',
'.gf3d-side h4{margin:14px 0 8px;font-size:12px;font-weight:800;color:var(--dim)}',
'.gf3d-sw{display:grid;grid-template-columns:repeat(7,1fr);gap:7px}',
'.gf3d-sw button{aspect-ratio:1;border-radius:12px;border:2px solid var(--line);box-shadow:inset 0 -6px 10px rgba(0,0,0,.18);min-height:36px}',
'.gf3d-sw button.on{border-color:var(--ink);transform:scale(1.06)}',
'.gf3d-sw .rainbow{background:conic-gradient(#ff4d4d,#ffb84d,#ffee4d,#5ce65c,#4dd2ff,#6b6bff,#d24dff,#ff4d4d)}',
'.gf3d-sw .rainbow.lock{filter:grayscale(.85) brightness(.6);position:relative}',
'.gf3d-sw .rainbow.lock::after{content:"🔒";position:absolute;inset:0;display:grid;place-items:center;font-size:14px}',
'.gf3d-pick{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12.5px;font-weight:700;color:var(--dim)}',
'.gf3d-pick input[type=color]{width:52px;height:38px;border:1px solid var(--line);border-radius:10px;background:var(--glass2);padding:2px;cursor:pointer}',
'.gf3d-acc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}',
'.gf3d-acc button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:9px 4px;border-radius:13px;border:1.5px solid var(--line);background:var(--glass2);font:700 11.5px var(--font);color:var(--ink);min-height:62px}',
'.gf3d-acc button span{font-size:22px;line-height:1}',
'.gf3d-acc button.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,transparent)}',
'.gf3d-note{font-size:11.5px;color:var(--faint);margin-top:8px;line-height:1.45}',
'.gf3d-gfx .set-row select{border:1px solid var(--line);background:var(--glass2);border-radius:10px;padding:8px 10px;color:var(--ink);font:600 13px var(--font)}',
'.gf3d-gfx .set-row select option{color:#111}',
'.gf3d-presets{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:6px}',
'.gf3d-presets button{padding:11px 4px;border-radius:12px;border:1.5px solid var(--line);background:var(--glass2);font:800 13px var(--font);color:var(--ink)}',
'.gf3d-presets button.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 18%,transparent)}',
'@media (max-width:820px){.gf3d-cust{grid-template-columns:1fr}.gf3d-prev{min-height:260px}.gf3d-side{max-height:none}#gf3d-loc{top:calc(66px + var(--safe-t));left:10px}#gf3d-tools{top:calc(66px + var(--safe-t));right:10px}}',
'#gfm-char{margin-top:0}',
'.gf3d-acc button{position:relative}.gf3d-acc button.lock{opacity:.7}.gf3d-acc .gp-price{font-style:normal;font-size:10.5px;color:#ffd166;font-weight:800}',
'.gp-box{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:14px;background:var(--glass2);border:1px solid var(--line)}.gp-bal{display:flex;align-items:baseline;gap:4px}.gp-bal b{font-size:26px;font-weight:800;color:#ffd166}.gp-bal span{font-weight:800;color:var(--dim)}.gp-sub{font-size:11.5px;color:var(--dim);line-height:1.4}',
'.gp-q{display:grid;gap:5px;margin-top:8px}.gp-qi{display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:6px 8px;border-radius:10px;background:var(--glass2)}.gp-qi em{font-style:normal;color:var(--dim);white-space:nowrap;font-weight:700}.gp-qi.done{opacity:.6}',
'#topbar .gf3d-top{display:flex;gap:6px;margin-right:auto;margin-left:6px}#topbar .gf3d-top .btn{padding:8px 10px}',
'@media (max-width:1180px){#topbar .gf3d-top .lbl2{display:none}}',
'@media (max-width:820px){#topbar .brand-text{display:none}#topbar .gf3d-top{margin-left:20px;flex:none}#topbar #gf3d-cust-btn{display:none}#topbar .gf3d-top .btn{padding:6px 8px;min-height:40px}}'
].join('\n');
document.head.appendChild(css);

/* ---------- профиль игрока (внешность) ---------- */
var COLORS=[['Оранжевый','#ff8a2a'],['Красный','#e8443f'],['Синий','#2f6fe4'],['Голубой','#5ec8f2'],['Зелёный','#47c46a'],['Жёлтый','#ffd23f'],['Фиолетовый','#9b5de5'],['Розовый','#ff7eb6'],['Белый','#f4f5f7'],['Чёрный','#2a2b33'],['Серый','#9aa0aa'],['Бирюзовый','#20c4b0']];
var ACC={
  glasses:[['sun','Солнцезащитные','🕶️'],['round','Круглые','👓'],['rect','Прямоугольные','🤓'],['color','Разноцветные','🌈']],
  hat:[['cap_red','Бейсболка','🧢'],['cap_blue','Бейсболка синяя','🧢'],['cap_black','Бейсболка чёрная','🧢'],['panama','Панама','👒'],['beanie','Шапка','🎿'],['crown','Корона','👑']],
  extra:[['phones','Наушники','🎧'],['backpack','Рюкзак','🎒']]
};
var DEF_LOOK={color:'#ff8a2a',rainbow:false,glasses:null,hat:null,extras:[],nick:''};
var look=Object.assign({},DEF_LOOK,LS.get('gf3d_look',{}));
if(!Array.isArray(look.extras))look.extras=[];
var ident={owner:false,id:null,user:null,db:null,ready:false};

function nickDefault(){try{var n=localStorage.getItem('gf_nick')||localStorage.getItem('nick');if(n)return String(JSON.parse(n)||n).slice(0,20)}catch(e){try{return String(localStorage.getItem('gf_nick')||'').slice(0,20)}catch(_){}}return 'Игрок'}
if(!look.nick)look.nick=nickDefault();

/* Личность игрока: на сайте (Netlify) — аккаунт GeoFront и сервер /api (роль ADMIN выдаёт сервер по OWNER_EMAIL);
   в артефакте Claude — проверка владельца платформой. Локально — только этот браузер. */
function session(){try{return JSON.parse(localStorage.getItem('gf_session')||'{}')||{}}catch(e){return {}}}
function apiBase(){try{var c=(localStorage.getItem('gf_server')||'').trim();if(c){c=c.replace(/\/+$/,'');if(!/^https?:\/\//.test(c))c='https://'+c;return /\/api$/.test(c)?c:c+'/api'}}catch(e){}
  return /^https?:$/.test(location.protocol)&&!/claudeusercontent|claude\.ai/.test(location.hostname)?location.origin+'/api':null}
function api(action,data){var base=apiBase(),S=session();if(!base||!S.token||S.mode!=='online')return Promise.reject(new Error('offline'));
  var body=Object.assign({action:action,token:S.token},data||{});
  return fetch(base,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error||('HTTP '+r.status));return j})})}
var identTok=null;
function maybeReident(){var t=session().token||null;if(t!==identTok)initIdentity()}
setInterval(maybeReident,3000);
function initIdentity(){
  var S=session();identTok=S.token||null;ident.owner=false;if(S.nick&&(!look.nick||look.nick==='Игрок'))look.nick=String(S.nick).slice(0,20);
  ident.kind='local';
  return api('profile').then(function(r){
    ident.kind='server';ident.owner=r.role==='ADMIN';ident.id=r.uid||null;if(r.nick)look.nick=String(r.nick).slice(0,20);setGP(r);api('gp').then(setGP).catch(function(){});
    if(r.look&&typeof r.look==='object'&&r.look.color){look=Object.assign({},DEF_LOOK,r.look,{nick:look.nick});if(!Array.isArray(look.extras))look.extras=[];LS.set('gf3d_look',look)}
  }).catch(function(){
    if(!window.claude||typeof window.claude.use!=='function')return;
    return Promise.resolve(window.claude.use('user')).then(function(u){ident.user=u||null;if(!u)return;
      return Promise.resolve(typeof u.isOwner==='function'?u.isOwner():false).then(function(o){ident.owner=!!o;ident.kind='claude'}).then(function(){return typeof u.id==='function'?Promise.resolve(u.id()).then(function(id){ident.id=id||null}):null})})
    .then(function(){return Promise.resolve(window.claude.use('db')).then(function(db){ident.db=db||null})}).catch(function(){})
    .then(function(){if(ident.owner&&ident.db&&ident.id){try{ident.db.doc('config/owner').set({id:ident.id,at:Date.now()}).catch(function(){})}catch(e){}}return loadLookRemote()});
  }).then(function(){ident.ready=true;enforceLook();refreshNametag();if(Cust.open)Cust.render()});
}
function lookRef(){if(!ident.db||!ident.id)return null;try{return ident.db.collection('data/users/'+ident.id).doc('gf3dlook')}catch(e){return null}}
function snapData(s){if(!s)return null;if(typeof s.data==='function')return s.data();if(s.data&&typeof s.data==='object')return s.data;if(s.exists===false)return null;return s}
function loadLookRemote(){var r=lookRef();if(!r)return Promise.resolve();return Promise.resolve(r.get()).then(function(s){var d=snapData(s);if(d&&typeof d==='object'&&d.color){look=Object.assign({},DEF_LOOK,d);if(!Array.isArray(look.extras))look.extras=[];LS.set('gf3d_look',look)}}).catch(function(){})}
var saveT=0;
function saveLook(){enforceLook();LS.set('gf3d_look',look);if(typeof MP!=='undefined')MP.lookDirty=true;clearTimeout(saveT);saveT=setTimeout(function(){
  var payload=JSON.parse(JSON.stringify(look));
  if(ident.kind==='server'){api('profile_set',{look:payload}).then(function(r){if(r&&r.look){ident.owner=r.role==='ADMIN';MP.lookDirty=true}}).catch(function(e){toast('Внешность не сохранилась на сервере: '+e.message,'warn')});return}
  var r=lookRef();if(r){try{Promise.resolve(r.set(payload)).catch(function(){})}catch(e){}}},600)}
function enforceLook(){
  if(look.rainbow&&!ident.owner)look.rainbow=false;          // Rainbow — только владелец GeoFront
  if(!/^#[0-9a-f]{6}$/i.test(look.color||''))look.color=DEF_LOOK.color;
  var ok=function(cat,v){return ACC[cat].some(function(a){return a[0]===v})};
  if(look.glasses&&(!ok('glasses',look.glasses)||!owned(look.glasses)))look.glasses=null;
  if(look.hat&&(!ok('hat',look.hat)||!owned(look.hat)))look.hat=null;
  look.extras=(look.extras||[]).filter(function(v){return ok('extra',v)&&owned(v)});
  look.nick=String(look.nick||'Игрок').replace(/[\u0000-\u001f]/g,'').slice(0,20)||'Игрок';
}
enforceLook();


/* ---------- GeoPoints (всё начисляется и проверяется сервером) ---------- */
var GP={gp:0,owned:[],shop:{crown:300,color:120,backpack:100,phones:80,cap_black:60,robot:120,flip:150,celebrate:80,confetti:100,bow:60,disco:200},quests:[],ach:[]};
function setGP(r){if(!r||r.gp==null)return;GP.gp=r.gp;GP.owned=r.owned||[];if(r.shop)GP.shop=r.shop;GP.quests=r.quests||GP.quests;GP.ach=r.ach||GP.ach;if(Cust.open)Cust.render();if(Wheel.open)Wheel.render()}
function owned(id){if(!GP)return !({crown:1,color:1,backpack:1,phones:1,cap_black:1})[id];return ident.owner||!(id in GP.shop)||GP.owned.indexOf(id)>=0}
function buy(id,cb){if(ident.kind!=='server'){toast('GeoPoints копятся в онлайн-аккаунте — войди по почте и паролю','warn');return}
  if(GP.gp<GP.shop[id]){toast('Нужно '+GP.shop[id]+' GP, у тебя '+GP.gp+'. Играй онлайн и выполняй задания!','warn');return}
  api('gp_buy',{item:id}).then(function(r){setGP(r);toast('Открыто! −'+GP.shop[id]+' GP');cb&&cb()}).catch(function(e){toast(e.message,'warn')})}
setInterval(function(){if(ident.kind==='server'&&document.visibilityState==='visible')api('gp').then(setGP).catch(function(){})},60000);
/* ---------- настройки графики ---------- */
var PRESETS={
  low:   {shadows:0,   draw:2400, water:0,aa:0,decor:.3, scale:.7, fps:30, radius:1,tex:512, seg:28,gseg:110},
  medium:{shadows:1024,draw:4200, water:1,aa:0,decor:.55,scale:.85,fps:60, radius:1,tex:1024,seg:44,gseg:180},
  high:  {shadows:2048,draw:7000, water:2,aa:1,decor:.8, scale:1,  fps:60, radius:2,tex:1024,seg:60,gseg:250},
  ultra: {shadows:4096,draw:11000,water:2,aa:1,decor:1,  scale:1.25,fps:0,radius:2,tex:2048,seg:84,gseg:340}
};
var gfx=LS.get('gf3d_gfx',null);
if(!gfx||!gfx.preset){gfx=Object.assign({preset:isTouch?'low':'medium'},PRESETS[isTouch?'low':'medium'])}
function setPreset(p){gfx=Object.assign({preset:p},PRESETS[p]);LS.set('gf3d_gfx',gfx)}

/* ---------- данные карты ---------- */
var MAP=null; // {bx0,by0,bx1,by1,RW,RH,h,wb,forest,base,shade}
function readJSON(id){var el=$(id);if(!el)return null;try{return JSON.parse(el.textContent)}catch(e){return null}}
function boxBlur(src,w,h,r){var tmp=new Float32Array(w*h),out=new Float32Array(w*h),x,y,i,acc,d=2*r+1;
  for(y=0;y<h;y++){acc=0;var row=y*w;for(x=-r;x<=r;x++)acc+=src[row+clamp(x,0,w-1)];for(x=0;x<w;x++){tmp[row+x]=acc/d;acc+=src[row+Math.min(x+r+1,w-1)]-src[row+Math.max(x-r,0)]}}
  for(x=0;x<w;x++){acc=0;for(y=-r;y<=r;y++)acc+=tmp[clamp(y,0,h-1)*w+x];for(y=0;y<h;y++){out[y*w+x]=acc/d;acc+=tmp[Math.min(y+r+1,h-1)*w+x]-tmp[Math.max(y-r,0)*w+x]}}
  return out}
function buildMap(){
  return new Promise(function(res,rej){
    var ex=readJSON('data-extra');if(!ex||!ex.relief)return rej(new Error('нет данных рельефа'));
    var R=ex.relief,xt=window.__xt;if(!xt)return rej(new Error('нет проекции карты'));
    var a=xt(R.bbox[0],R.bbox[3]),b=xt(R.bbox[2],R.bbox[1]);
    var img=new Image();
    img.onload=function(){try{
      var RW=1100,RH=Math.round(1100*R.h/R.w);
      var c=document.createElement('canvas');c.width=RW;c.height=RH;var x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,RW,RH);
      var d=x.getImageData(0,0,RW,RH).data,N=RW*RH;
      var water=new Float32Array(N),land=new Float32Array(N),lum=new Float32Array(N),lum2=new Float32Array(N),tint=new Float32Array(N),green=new Float32Array(N);
      for(var i=0;i<N;i++){var r=d[i*4],g=d[i*4+1],bb=d[i*4+2];var w=(bb>r+20&&bb>g+6&&bb>195)?1:0;water[i]=w;land[i]=1-w;var L=(r+g+bb)/3;lum[i]=L*(1-w);lum2[i]=L*L*(1-w);tint[i]=clamp((r-g+30)/30,0,1);green[i]=clamp((g-r-24)/16,0,1)*(1-w)}
      var A=boxBlur(lum,RW,RH,3),B=boxBlur(lum2,RW,RH,3),C=boxBlur(land,RW,RH,3);
      var e=new Float32Array(N);
      for(i=0;i<N;i++){if(!land[i]){e[i]=0;continue}var cc=Math.max(C[i],1e-3),m=A[i]/cc,v=B[i]/cc-m*m,sd=Math.sqrt(Math.max(0,v));e[i]=clamp(.45*tint[i]+.9*clamp((sd-5)/20,0,1),0,1)}
      e=boxBlur(e,RW,RH,2);
      var wb=boxBlur(water,RW,RH,3);
      var forest=boxBlur(green,RW,RH,2);
      var h=new Float32Array(N),HMAX=62;
      for(i=0;i<N;i++){var landH=Math.pow(e[i],1.55)*HMAX+1.1;h[i]=lerp(landH,-6,clamp(wb[i]*1.15,0,1))}
      // базовая раскраска (мягкий мультяшный стиль) + тени рельефа
      var base=document.createElement('canvas');base.width=RW;base.height=RH;var bx=base.getContext('2d');var bd=bx.createImageData(RW,RH);
      var shade=document.createElement('canvas');shade.width=RW;shade.height=RH;var sx=shade.getContext('2d');var sdd=sx.createImageData(RW,RH);
      var stops=[[0,[133,212,104]],[.2,[150,214,98]],[.42,[186,212,106]],[.62,[206,192,140]],[.8,[178,166,152]],[.92,[238,238,242]],[1,[255,255,255]]];
      for(i=0;i<N;i++){
        var ev=e[i],col;for(var s=1;s<stops.length;s++){if(ev<=stops[s][0]){var t=(ev-stops[s-1][0])/(stops[s][0]-stops[s-1][0]);col=[lerp(stops[s-1][1][0],stops[s][1][0],t),lerp(stops[s-1][1][1],stops[s][1][1],t),lerp(stops[s-1][1][2],stops[s][1][2],t)];break}}
        if(!col)col=[255,255,255];
        var fo=forest[i];col=[lerp(col[0],98,fo*.45),lerp(col[1],178,fo*.45),lerp(col[2],92,fo*.45)];
        var wv=clamp(wb[i]*1.6,0,1);col=[lerp(col[0],238,wv),lerp(col[1],222,wv),lerp(col[2],170,wv)];
        bd.data[i*4]=col[0];bd.data[i*4+1]=col[1];bd.data[i*4+2]=col[2];bd.data[i*4+3]=255;
        // hillshade из высот
        var xx=i%RW,yy=(i/RW)|0;var hl=h[yy*RW+Math.max(xx-1,0)],hr=h[yy*RW+Math.min(xx+1,RW-1)],hu=h[Math.max(yy-1,0)*RW+xx],hd=h[Math.min(yy+1,RH-1)*RW+xx];
        var sh=clamp(1-((hr-hl)*.9+(hd-hu)*.9)*.11,0.55,1.25);var sv=clamp(sh*200,0,255);
        sdd.data[i*4]=sv;sdd.data[i*4+1]=sv;sdd.data[i*4+2]=sv;sdd.data[i*4+3]=255;
      }
      bx.putImageData(bd,0,0);sx.putImageData(sdd,0,0);
      MAP={bx0:a[0],by0:a[1],bx1:b[0],by1:b[1],RW:RW,RH:RH,h:h,wb:wb,e:e,forest:forest,base:base,shade:shade};
      res(MAP);
    }catch(err){rej(err)}};
    img.onerror=function(){rej(new Error('рельеф не загрузился'))};
    img.src='data:image/jpeg;base64,'+R.jpeg;
  });
}
function sampleGrid(arr,wx,wy,def){var M=MAP;var fx=(wx-M.bx0)/(M.bx1-M.bx0)*(M.RW-1),fy=(wy-M.by0)/(M.by1-M.by0)*(M.RH-1);
  if(fx<0||fy<0||fx>M.RW-1||fy>M.RH-1)return def;var x0=fx|0,y0=fy|0,x1=Math.min(x0+1,M.RW-1),y1=Math.min(y0+1,M.RH-1),tx=fx-x0,ty=fy-y0;
  var a=arr[y0*M.RW+x0],b=arr[y0*M.RW+x1],c=arr[y1*M.RW+x0],d=arr[y1*M.RW+x1];return (a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty}
function hash2(x,y){var n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
function vnoise(x,y){var xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;var u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return lerp(lerp(hash2(xi,yi),hash2(xi+1,yi),u),lerp(hash2(xi,yi+1),hash2(xi+1,yi+1),u),v)}
function fbm(x,y){return vnoise(x,y)*.6+vnoise(x*2.1+5.3,y*2.1+1.7)*.3+vnoise(x*4.3+9.1,y*4.3+3.3)*.1}
function heightW(wx,wy){if(!MAP)return 0;var base=sampleGrid(MAP.h,wx,wy,-6);var wb=sampleGrid(MAP.wb,wx,wy,1);
  var hills=(fbm(wx/38,wy/38)-.45)*(2.6+sampleGrid(MAP.e,wx,wy,0)*7)*(1-clamp(wb*1.6,0,1));return base+hills}
function ground(x,z){return heightW(x/S,z/S)}
function isWaterAt(x,z){return ground(x,z)<0}

/* ---------- территории (Path2D из состояния 2D-игры) ---------- */
var NAMES={"ua":"Украина","ru":"Россия","gr":"Серая зона","dn":"ДНР","ln":"ЛНР","by":"Беларусь","md":"Молдова","tr":"Приднестровье","ge":"Грузия","ab":"Абхазия","os":"Южная Осетия","rou":"Румыния","bgr":"Болгария","mkd":"Северная Македония","srb":"Сербия","hun":"Венгрия","svk":"Словакия","pol":"Польша","ltu":"Литва","est":"Эстония","lva":"Латвия","alb":"Албания","mne":"Черногория","bih":"Босния и Герцеговина","hrv":"Хорватия","cze":"Чехия","aze":"Азербайджан","arm":"Армения","uzb":"Узбекистан","kaz":"Казахстан","deu":"Германия","nor":"Норвегия","swe":"Швеция","fin":"Финляндия","dnk":"Дания","tur":"Турция","grc":"Греция","aut":"Австрия","ita":"Италия","che":"Швейцария","irn":"Иран","svn":"Словения","tkm":"Туркмения","ich":"Ичкерия","ne":"Нейтральная"};
var SIDECOL={ua:'#3d8bff',ru:'#ff5a4f',gr:'#b9c0cc',dn:'#4b62e8',ln:'#53c1ff',by:'#4fb35f',md:'#f0d43f',tr:'#d64a42',ge:'#e0cfa6',ab:'#2a8a4c',os:'#d1aa18',rou:'#e2b04f',bgr:'#77bb77',mkd:'#d97b63',srb:'#a37acb',hun:'#cf8550',svk:'#7aa3d6',pol:'#e46479',ltu:'#5fbaa3',est:'#7aa3e0',lva:'#bd6487',alb:'#d15858',mne:'#8e8ed0',bih:'#a3ba6e',hrv:'#da8fa4',cze:'#6e8fd0',aze:'#62b0c5',arm:'#e39a4e',uzb:'#84bb84',kaz:'#62b0db',deu:'#a3a3ae',nor:'#7a9abb',swe:'#dbd063',fin:'#84b0d0',dnk:'#d06e6e',tur:'#db8470',grc:'#6ea4db',aut:'#db7979',ita:'#79bb84',che:'#e57979',irn:'#79b079',svn:'#79bbb0',tkm:'#d0a463',ich:'#3fa34d'};
var Terr={ver:-1,paths:{},country:null,region:null,rivers:null};
function mpPath(mp){var p=new Path2D();for(var a=0;a<mp.length;a++){var poly=mp[a];for(var r=0;r<poly.length;r++){var ring=poly[r];if(!ring||!ring.length)continue;p.moveTo(ring[0][0],ring[0][1]);for(var k=1;k<ring.length;k++)p.lineTo(ring[k][0],ring[k][1]);p.closePath()}}return p}
function refreshTerr(){var g=GF();if(!g||!g.store)return false;var K=g.store,v=K.version;
  if(Terr.ver===v)return false;Terr.ver=v;Terr.paths={};
  for(var side in K.state){var mp=K.state[side];if(Array.isArray(mp)&&mp.length)Terr.paths[side]=mpPath(mp)}
  if(!Terr.country&&g.geo){var cp=new Path2D();(g.geo.countries||[]).forEach(function(c){if(c.mp)cp.addPath(mpPath(c.mp))});Terr.country=cp;
    var rp=new Path2D();(g.geo.regions||[]).forEach(function(c){if(c.mp)rp.addPath(mpPath(c.mp))});Terr.region=rp;
    var gj=readJSON('data-geo');var rv=new Path2D();if(gj&&gj.rivers)gj.rivers.forEach(function(l){l.forEach(function(q,i){var w=window.__xt(q[0],q[1]);i?rv.lineTo(w[0],w[1]):rv.moveTo(w[0],w[1])})});Terr.rivers=rv}
  return true}
function grassDetail(ctx,x0,y0,x1,y1,sx){ // мягкие пятна травы для ближнего плана
  var n=Math.round(2600*(ctx.canvas.width/1024)*(ctx.canvas.width/1024));var w=x1-x0,h=y1-y0,px=1/sx;ctx.save();
  for(var i=0;i<n;i++){var u=hash2(x0+i*.37,y0-i*.11),v=hash2(y0+i*.73,x0+i*.29);var x=x0+u*w,y=y0+v*h;var big=fbm(x/25,y/25);
    ctx.globalAlpha=.10+hash2(i,u)*.12;ctx.fillStyle=big>.5?(i%3?'#d9f5a0':'#fff3b0'):(i%3?'#5aa84a':'#3f8f45');var r=px*(2+hash2(v,i)*7);ctx.beginPath();ctx.ellipse(x,y,r*1.4,r,0,0,6.283);ctx.fill()}
  ctx.restore()}
function drawWorldTex(ctx,x0,y0,x1,y1,size,hq){ // рисует участок карты [x0..x1]×[y0..y1] (мировые коорд.) в canvas size×size'
  var M=MAP,W=ctx.canvas.width,H=ctx.canvas.height,sx=W/(x1-x0),sy=H/(y1-y0);
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#e9dcaa';ctx.fillRect(0,0,W,H);
  ctx.setTransform(sx,0,0,sy,-x0*sx,-y0*sy);
  ctx.imageSmoothingEnabled=true;try{ctx.imageSmoothingQuality='high'}catch(e){}
  ctx.drawImage(M.base,M.bx0,M.by0,M.bx1-M.bx0,M.by1-M.by0);
  var px=1/sx;
  // территории
  if(hq)grassDetail(ctx,x0,y0,x1,y1,sx);
  ctx.globalAlpha=.4;
  for(var side in Terr.paths){if(side==='ne')continue;ctx.fillStyle=SIDECOL[side]||'#cccccc';ctx.fill(Terr.paths[side],'evenodd')}
  ctx.globalAlpha=1;
  if(TERRMODE==='flags'){var st=GF().store.state;for(side in Terr.paths){if(side==='ne'||side==='gr')continue;flagFillPath(ctx,side,Terr.paths[side],st[side],.78)}}
  if(hq){ctx.save();ctx.lineJoin='round';for(side in Terr.paths){if(side==='ne'||side==='gr')continue;ctx.strokeStyle=SIDECOL[side]||'#ccc';ctx.globalAlpha=.22;ctx.lineWidth=px*26;ctx.stroke(Terr.paths[side]);ctx.globalAlpha=.3;ctx.lineWidth=px*11;ctx.stroke(Terr.paths[side])}ctx.restore()}
  // тени рельефа поверх
  ctx.globalCompositeOperation='multiply';ctx.globalAlpha=hq?.25:.55;ctx.drawImage(M.shade,M.bx0,M.by0,M.bx1-M.bx0,M.by1-M.by0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.lineJoin='round';ctx.lineCap='round';
  if(Terr.rivers){ctx.strokeStyle='rgba(70,170,230,.85)';ctx.lineWidth=Math.max(px*2.2,.5);ctx.stroke(Terr.rivers)}
  if(hq&&Terr.region){ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=px*1.4;ctx.setLineDash([px*6,px*5]);ctx.stroke(Terr.region);ctx.setLineDash([])}
  if(Terr.country){ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=px*(hq?2.4:1.6);ctx.stroke(Terr.country)}
  for(side in Terr.paths){if(side==='ne'||side==='gr')continue;ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=px*(hq?5:2.6);ctx.stroke(Terr.paths[side]);ctx.strokeStyle=SIDECOL[side]||'#ccc';ctx.lineWidth=px*(hq?2.2:1.2);ctx.stroke(Terr.paths[side])}
  ctx.setTransform(1,0,0,1,0,0);
}


/* ---------- Флаги государств: режим «National Flags» (2D и 3D) ---------- */
var TERRMODE=(function(){try{return localStorage.getItem('gf_terrmode')==='flags'?'flags':'colors'}catch(e){return 'colors'}})();
var FLAGS={
  ua:{h:['#0057b7','#ffd700']},ru:{h:['#ffffff','#0039a6','#d52b1e']},os:{h:['#ffffff','#c8102e','#fdd835']},
  tr:{h:['#cc0000','#1d7a2a','#cc0000'],r:[.3,.4,.3]},bgr:{h:['#ffffff','#00966e','#d62612']},srb:{h:['#c6363c','#0c4076','#ffffff']},
  hun:{h:['#ce2939','#ffffff','#477050']},svk:{h:['#ffffff','#0b4ea2','#ee1c25']},pol:{h:['#ffffff','#dc143c']},
  ltu:{h:['#fdb913','#006a44','#c1272d']},est:{h:['#0072ce','#000000','#ffffff']},lva:{h:['#9e3039','#ffffff','#9e3039'],r:[.4,.2,.4]},
  hrv:{h:['#ff0000','#ffffff','#171796']},aze:{h:['#0092bc','#e4002b','#00af66'],fn:'crescent'},arm:{h:['#d90012','#0033a0','#f2a800']},
  uzb:{h:['#0099b5','#ce1126','#ffffff','#ce1126','#1eb53a'],r:[.32,.02,.32,.02,.32]},deu:{h:['#000000','#dd0000','#ffce00']},
  aut:{h:['#ed2939','#ffffff','#ed2939']},irn:{h:['#239f40','#ffffff','#da0000']},svn:{h:['#ffffff','#0000ff','#ff0000']},
  dn:{h:['#111111','#0d4bb8','#c8102e']},ln:{h:['#53c1ff','#1f3fd1','#d52b1e']},
  ich:{h:['#2f7d32','#ffffff','#c62828','#ffffff','#2f7d32'],r:[.62,.08,.12,.08,.1]},
  md:{v:['#0046ae','#ffd200','#cc092f'],fn:'mdemb'},rou:{v:['#002b7f','#fcd116','#ce1126']},ita:{v:['#009246','#ffffff','#ce2b37']},
  nor:{nordic:['#ba0c2f','#ffffff','#00205b']},swe:{nordic:['#006aa7','#fecc02']},fin:{nordic:['#ffffff','#002f6c']},dnk:{nordic:['#c8102e','#ffffff']},
  by:{fn:'by'},ge:{fn:'ge'},ab:{fn:'ab'},mkd:{fn:'mkd'},alb:{fn:'alb'},mne:{fn:'mne'},bih:{fn:'bih'},cze:{fn:'cze'},kaz:{fn:'kaz'},
  tur:{fn:'tur'},grc:{fn:'grc'},che:{fn:'che'},tkm:{fn:'tkm'}
};
function crescent(x,cx,cy,r,col,bg){x.fillStyle=col;x.beginPath();x.arc(cx,cy,r,0,6.283);x.fill();x.fillStyle=bg;x.beginPath();x.arc(cx+r*.28,cy,r*.8,0,6.283);x.fill()}
function star(x,cx,cy,r,col,n){n=n||5;x.fillStyle=col;x.beginPath();for(var i=0;i<n*2;i++){var a=-Math.PI/2+i*Math.PI/n,rr=i%2?r*.42:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.fill()}
function drawFlag(x,code,X,Y,W,H){var f=FLAGS[code];if(!f)return false;x.save();
  if(f.h){var r=f.r||f.h.map(function(){return 1/f.h.length}),yy=Y;f.h.forEach(function(c,i){x.fillStyle=c;x.fillRect(X,yy,W,H*r[i]+(i<f.h.length-1?H*.004:0));yy+=H*r[i]})}
  if(f.v){var ww=W/f.v.length;f.v.forEach(function(c,i){x.fillStyle=c;x.fillRect(X+ww*i,Y,ww+W*.003,H)})}
  if(f.nordic){var c=f.nordic;x.fillStyle=c[0];x.fillRect(X,Y,W,H);var t=H*(c[2]?.25:.2),cx=X+W*.36;x.fillStyle=c[1];x.fillRect(cx-t/2,Y,t,H);x.fillRect(X,Y+H/2-t/2,W,t);if(c[2]){var t2=t*.5;x.fillStyle=c[2];x.fillRect(cx-t2/2,Y,t2,H);x.fillRect(X,Y+H/2-t2/2,W,t2)}}
  var u=Math.min(W,H);
  switch(f.fn){
    case 'crescent':crescent(x,X+W*.47,Y+H/2,H*.12,'#fff','#e4002b');star(x,X+W*.55,Y+H/2,H*.06,'#fff',8);break;
    case 'mdemb':x.fillStyle='#b07e30';x.beginPath();x.ellipse(X+W/2,Y+H/2,W*.07,H*.17,0,0,6.283);x.fill();break;
    case 'by':x.fillStyle='#c8313e';x.fillRect(X,Y,W,H*.667);x.fillStyle='#4aa357';x.fillRect(X,Y+H*.667,W,H*.333);x.fillStyle='#fff';x.fillRect(X,Y,W*.11,H);x.fillStyle='#c8313e';for(var k=0;k<10;k++){x.beginPath();x.moveTo(X+W*.055,Y+H*(k+.1)/10);x.lineTo(X+W*.095,Y+H*(k+.5)/10);x.lineTo(X+W*.055,Y+H*(k+.9)/10);x.lineTo(X+W*.015,Y+H*(k+.5)/10);x.fill()}break;
    case 'ge':x.fillStyle='#fff';x.fillRect(X,Y,W,H);x.fillStyle='#ff0000';x.fillRect(X+W/2-H*.1,Y,H*.2,H);x.fillRect(X,Y+H*.4,W,H*.2);[[.25,.2],[.75,.2],[.25,.8],[.75,.8]].forEach(function(p){var cx=X+W*p[0],cy=Y+H*p[1],s=H*.07;x.fillRect(cx-s/4,cy-s,s/2,s*2);x.fillRect(cx-s,cy-s/4,s*2,s/2)});break;
    case 'ab':for(var i=0;i<7;i++){x.fillStyle=i%2?'#fff':'#0a7a3a';x.fillRect(X,Y+H*i/7,W,H/7+.5)}x.fillStyle='#c8102e';x.fillRect(X,Y,W*.42,H*3/7);x.fillStyle='#fff';x.beginPath();x.arc(X+W*.21,Y+H*.22,H*.08,0,6.283);x.fill();break;
    case 'mkd':x.fillStyle='#d20000';x.fillRect(X,Y,W,H);x.fillStyle='#ffe600';for(var i=0;i<8;i++){var a=i*Math.PI/4;x.beginPath();x.moveTo(X+W/2,Y+H/2);x.lineTo(X+W/2+Math.cos(a-.12)*W,Y+H/2+Math.sin(a-.12)*W);x.lineTo(X+W/2+Math.cos(a+.12)*W,Y+H/2+Math.sin(a+.12)*W);x.fill()}x.beginPath();x.arc(X+W/2,Y+H/2,H*.17,0,6.283);x.fill();break;
    case 'alb':x.fillStyle='#e41e20';x.fillRect(X,Y,W,H);x.fillStyle='#000';x.beginPath();x.ellipse(X+W/2,Y+H/2,W*.12,H*.3,0,0,6.283);x.fill();x.beginPath();x.ellipse(X+W*.4,Y+H*.35,W*.1,H*.08,-.6,0,6.283);x.ellipse(X+W*.6,Y+H*.35,W*.1,H*.08,.6,0,6.283);x.fill();break;
    case 'mne':x.fillStyle='#c40308';x.fillRect(X,Y,W,H);x.strokeStyle='#d4af37';x.lineWidth=u*.06;x.strokeRect(X+u*.03,Y+u*.03,W-u*.06,H-u*.06);x.fillStyle='#d4af37';x.beginPath();x.ellipse(X+W/2,Y+H/2,W*.13,H*.27,0,0,6.283);x.fill();break;
    case 'bih':x.fillStyle='#002395';x.fillRect(X,Y,W,H);x.fillStyle='#fecb00';x.beginPath();x.moveTo(X+W*.27,Y);x.lineTo(X+W*.73,Y);x.lineTo(X+W*.73,Y+H);x.fill();for(var i=0;i<8;i++)star(x,X+W*(.2+i*.07),Y+H*(.06+i*.125),H*.04,'#fff');break;
    case 'cze':x.fillStyle='#fff';x.fillRect(X,Y,W,H/2);x.fillStyle='#d7141a';x.fillRect(X,Y+H/2,W,H/2);x.fillStyle='#11457e';x.beginPath();x.moveTo(X,Y);x.lineTo(X+W*.5,Y+H/2);x.lineTo(X,Y+H);x.fill();break;
    case 'kaz':x.fillStyle='#00afca';x.fillRect(X,Y,W,H);x.fillStyle='#fec50c';x.beginPath();x.arc(X+W/2,Y+H*.44,H*.17,0,6.283);x.fill();x.fillRect(X+W*.05,Y,W*.035,H);break;
    case 'tur':x.fillStyle='#e30a17';x.fillRect(X,Y,W,H);crescent(x,X+W*.38,Y+H/2,H*.25,'#fff','#e30a17');star(x,X+W*.53,Y+H/2,H*.12,'#fff');break;
    case 'grc':for(var i=0;i<9;i++){x.fillStyle=i%2?'#fff':'#0d5eaf';x.fillRect(X,Y+H*i/9,W,H/9+.5)}x.fillStyle='#0d5eaf';x.fillRect(X,Y,H*5/9,H*5/9);x.fillStyle='#fff';x.fillRect(X+H*2/9,Y,H/9,H*5/9);x.fillRect(X,Y+H*2/9,H*5/9,H/9);break;
    case 'che':x.fillStyle='#da291c';x.fillRect(X,Y,W,H);x.fillStyle='#fff';var s=H*.6;x.fillRect(X+W/2-s*.1,Y+H/2-s*.32,s*.2,s*.64);x.fillRect(X+W/2-s*.32,Y+H/2-s*.1,s*.64,s*.2);break;
    case 'tkm':x.fillStyle='#00843d';x.fillRect(X,Y,W,H);x.fillStyle='#d22630';x.fillRect(X+W*.12,Y,W*.17,H);crescent(x,X+W*.45,Y+H*.24,H*.11,'#fff','#00843d');break;
  }
  x.restore();return true}
function flagFillPath(ctx,code,path,mp,alpha){ // заливка территории флагом с обрезкой по границе
  if(!FLAGS[code]||!mp||!mp.length)return;var b=[1e9,1e9,-1e9,-1e9];for(var a=0;a<mp.length;a++){var ring=mp[a][0];if(!ring)continue;for(var i=0;i<ring.length;i++){var p=ring[i];if(p[0]<b[0])b[0]=p[0];if(p[1]<b[1])b[1]=p[1];if(p[0]>b[2])b[2]=p[0];if(p[1]>b[3])b[3]=p[1]}}
  var w=b[2]-b[0],h=b[3]-b[1];if(w<=0||h<=0)return;var fw=w,fh=w/1.5;if(fh<h){fh=h;fw=h*1.5}
  ctx.save();ctx.clip(path,'evenodd');ctx.globalAlpha=alpha==null?.92:alpha;drawFlag(ctx,code,b[0]+(w-fw)/2,b[1]+(h-fh)/2,fw,fh);ctx.restore()}
var flagPathCache=new WeakMap();
function drawPeers2D(ctx,px){ // игроки комнаты, гуляющие в 3D, видны и на 2D-карте
  if(typeof MP==='undefined'||!MP.peers.size||GF3D.active)return;var tm=performance.now();
  MP.peers.forEach(function(p){var d=p.info,sn=p.snaps[p.snaps.length-1];if(!sn||d.mode!=='3d')return;var x=sn.x/S,y=sn.y/S,r=7*px;
    ctx.save();ctx.fillStyle=d.look&&d.look.color||'#ff8a2a';ctx.strokeStyle='#fff';ctx.lineWidth=2*px;ctx.beginPath();ctx.arc(x,y,r,0,6.283);ctx.fill();ctx.stroke();
    ctx.font='800 '+(12*px)+'px Manrope,system-ui,sans-serif';ctx.textAlign='center';ctx.lineWidth=3*px;ctx.strokeStyle='rgba(0,0,0,.7)';var t=(d.role==='ADMIN'?'ADMIN · ':'')+(d.nick||'')+' · 3D';ctx.strokeText(t,x,y-r-5*px);ctx.fillStyle=d.role==='ADMIN'?'#c27bff':'#fff';ctx.fillText(t,x,y-r-5*px);ctx.restore()});
  if(!drawPeers2D.t||tm-drawPeers2D.t>500){drawPeers2D.t=tm;setTimeout(function(){try{GF().renderer.invalidate()}catch(e){}},500)}}
window.__gfFlags=function(ctx,L,px){try{drawPeers2D(ctx,px)}catch(e){}if(TERRMODE!=='flags'||!L)return;for(var side in L){if(side==='gr'||side==='ne')continue;var mp=L[side];if(!Array.isArray(mp)||!mp.length||!FLAGS[side])continue;var p=flagPathCache.get(mp);if(!p){p=mpPath(mp);flagPathCache.set(mp,p)}flagFillPath(ctx,side,p,mp,.9)}};
function setTerrMode(m){TERRMODE=m==='flags'?'flags':'colors';try{localStorage.setItem('gf_terrmode',TERRMODE)}catch(e){}
  document.querySelectorAll('[data-terrmode]').forEach(function(b){b.classList.toggle('on',b.dataset.terrmode===TERRMODE)});
  try{GF().renderer.invalidate()}catch(e){}if(window.GF3D&&W3&&W3.built){Terr.ver=-1;refreshTerr();W3.tiles.forEach(function(t){t.ver=-2});redrawGlobalTex()}}
GF3D.setTerritoryMode=setTerrMode;GF3D.drawFlag=drawFlag;
function addTerrModeUI(){var mm=$('gf-mapmodes');if(!mm||mm.querySelector('[data-terrmode]'))return false;
  var lbl=document.createElement('div');lbl.className='mm-lbl';lbl.innerHTML='Залив-<br>ка';var g=document.createElement('div');g.className='mm-grp';
  g.innerHTML='<button data-terrmode="colors" title="Political Colors — стандартные цвета государств"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="8" height="14" rx="1.5" fill="currentColor" opacity=".55"/><rect x="13" y="5" width="8" height="14" rx="1.5"/></svg>Цвета</button><button data-terrmode="flags" title="National Flags — территории заполнены флагами"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 21V4M5 4h12l-2 4 2 4H5"/></svg>Флаги</button>';
  mm.appendChild(lbl);mm.appendChild(g);g.addEventListener('click',function(e){var b=e.target.closest('[data-terrmode]');if(b)setTerrMode(b.dataset.terrmode)});setTerrMode(TERRMODE);return true}
setTimeout(function waitMM(n){n=n||0;if(!addTerrModeUI()&&n<100)setTimeout(function(){waitMM(n+1)},200)},50);

/* ---------- 3D-движок ---------- */
var W3={renderer:null,scene:null,camera:null,clock:null,raf:0,root:null,canvas:null,built:false,
  tiles:new Map(),queue:[],global:null,water:null,sun:null,hemi:null,sky:null,cities:null,labels:[],treeGeo:null,
  player:null,cam:{yaw:0,pitch:.3,dist:9,ty:0},keys:{},lastFrame:0,fpsAcc:0,fpsN:0,fpsShow:0,dirtyTex:false,lastLoc:0};
var TILE=200; // мировых единиц на тайл

function loadThree(){
  if(window.THREE){THREE=window.THREE;return Promise.resolve()}
  function add(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.async=true;s.onload=function(){window.THREE?res():rej(new Error('three'))};s.onerror=function(){rej(new Error('three'))};document.head.appendChild(s)})}
  return add('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js').catch(function(){return add('https://unpkg.com/three@0.160.0/build/three.min.js')}).catch(function(){return add('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js')}).then(function(){THREE=window.THREE});
}

function makeRenderer(){
  var old=W3.renderer;
  var r=new THREE.WebGLRenderer({antialias:!!gfx.aa,powerPreference:'high-performance',alpha:false});
  if('outputColorSpace' in r)r.outputColorSpace=THREE.SRGBColorSpace;else r.outputEncoding=THREE.sRGBEncoding;
  r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
  r.shadowMap.enabled=gfx.shadows>0;r.shadowMap.type=gfx.shadows>=2048?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
  r.domElement.className='gl';r.domElement.tabIndex=0;
  if(old){old.domElement.replaceWith(r.domElement);old.dispose()}else W3.root.insertBefore(r.domElement,W3.root.firstChild);
  W3.renderer=r;W3.canvas=r.domElement;bindCanvasInput(r.domElement);resize();
}
function resize(){if(!W3.renderer)return;var w=W3.root.clientWidth||innerWidth,h=W3.root.clientHeight||innerHeight;
  var pr=Math.min(window.devicePixelRatio||1,2)*gfx.scale;pr=clamp(pr,.5,2.5);W3.renderer.setPixelRatio(pr);W3.renderer.setSize(w,h,false);
  if(W3.camera){W3.camera.aspect=w/Math.max(h,1);W3.camera.updateProjectionMatrix()}}

function buildScene(){
  var sc=W3.scene=new THREE.Scene();
  var horizon=new THREE.Color('#cfe8ff');sc.background=horizon.clone();
  sc.fog=new THREE.Fog(horizon,gfx.draw*.35,gfx.draw);
  W3.camera=new THREE.PerspectiveCamera(55,1,.1,gfx.draw*1.05);
  // небо
  var skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color('#4f9dff')},bot:{value:horizon}},
    vertexShader:'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top;uniform vec3 bot;varying vec3 vp;void main(){float h=clamp(vp.y*1.6,0.,1.);gl_FragColor=vec4(mix(bot,top,pow(h,.75)),1.);}'});
  W3.sky=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),skyMat);W3.sky.renderOrder=-1;sc.add(W3.sky);
  // облака (простые пухлые)
  W3.clouds=new THREE.Group();var cm=new THREE.MeshLambertMaterial({color:'#ffffff',emissive:'#9fb7d6',emissiveIntensity:.35,fog:false});var cg=new THREE.SphereGeometry(1,12,8);
  for(var i=0;i<22;i++){var c=new THREE.Group();var n=3+((i*7)%3);for(var k=0;k<n;k++){var m=new THREE.Mesh(cg,cm);var s=26+hash2(i,k)*24;m.scale.set(s*1.4,s*.7,s);m.position.set((k-n/2)*s*1.3,hash2(k,i)*8,hash2(i*3,k)*10);c.add(m)}
    var ang=i/22*Math.PI*2,rad=gfx.draw*.75;c.position.set(Math.cos(ang)*rad,gfx.draw*.13+hash2(i,9)*gfx.draw*.06,Math.sin(ang)*rad);c.userData.ang=ang;W3.clouds.add(c)}
  sc.add(W3.clouds);
  // свет
  W3.hemi=new THREE.HemisphereLight('#d9ecff','#6f8f55',1.25);sc.add(W3.hemi);
  var sun=W3.sun=new THREE.DirectionalLight('#fff3dc',2.4);sun.position.set(60,110,40);sun.castShadow=gfx.shadows>0;
  if(gfx.shadows){sun.shadow.mapSize.set(gfx.shadows,gfx.shadows);var sc2=sun.shadow.camera;sc2.left=-45;sc2.right=45;sc2.top=45;sc2.bottom=-45;sc2.near=1;sc2.far=320;sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;if('radius' in sun.shadow)sun.shadow.radius=3}
  sc.add(sun);sc.add(sun.target);
  buildGlobalTerrain();buildWater();buildCities();buildTreeAssets();
}
function disposeObj(o){o.traverse(function(n){if(n.geometry&&!n.geometry.userData.shared)n.geometry.dispose();if(n.material){var ms=Array.isArray(n.material)?n.material:[n.material];ms.forEach(function(m){if(m.map&&!m.map.userData.shared)m.map.dispose();if(!m.userData.shared)m.dispose()})}})}

function terrainGeometry(x0,y0,size,seg,yoff){ // мировые коорд. угла, размер, сегменты
  var g=new THREE.PlaneGeometry(size*S,size*S,seg,seg);g.rotateX(-Math.PI/2);
  var pos=g.attributes.position,nor=new Float32Array(pos.count*3),cx=(x0+size/2)*S,cz=(y0+size/2)*S,e=size*S/seg*.5;
  for(var i=0;i<pos.count;i++){var x=pos.getX(i)+cx,z=pos.getZ(i)+cz;var hgt=ground(x,z);pos.setXYZ(i,x,hgt+(yoff||0),z);
    var hx=ground(x+e,z)-ground(x-e,z),hz=ground(x,z+e)-ground(x,z-e);var nx=-hx,ny=2*e,nz=-hz,l=Math.hypot(nx,ny,nz);nor[i*3]=nx/l;nor[i*3+1]=ny/l;nor[i*3+2]=nz/l}
  g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.computeBoundingSphere();g.computeBoundingBox();return g}
function texFromCanvas(c){var t=new THREE.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=THREE.SRGBColorSpace;else t.encoding=THREE.sRGBEncoding;t.anisotropy=Math.min(W3.renderer.capabilities.getMaxAnisotropy(),gfx.preset==='low'?2:8);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t}
function terrainMat(tex){return gfx.preset==='low'||gfx.preset==='medium'?new THREE.MeshLambertMaterial({map:tex}):new THREE.MeshStandardMaterial({map:tex,roughness:.95,metalness:0})}
function buildGlobalTerrain(){
  if(W3.global){W3.scene.remove(W3.global);disposeObj(W3.global)}
  var M=MAP,w=M.bx1-M.bx0,h=M.by1-M.by0,size=Math.max(w,h);
  var cw=gfx.preset==='ultra'?4096:gfx.preset==='low'?1536:2048,chh=Math.round(cw*h/w);
  var c=document.createElement('canvas');c.width=cw;c.height=chh;refreshTerr();drawWorldTex(c.getContext('2d'),M.bx0,M.by0,M.bx1,M.by1,cw,false);
  var segX=gfx.gseg,segY=Math.round(gfx.gseg*h/w);
  var g=new THREE.PlaneGeometry(w*S,h*S,segX,segY);g.rotateX(-Math.PI/2);var pos=g.attributes.position,cx=(M.bx0+w/2)*S,cz=(M.by0+h/2)*S;
  for(var i=0;i<pos.count;i++){var x=pos.getX(i)+cx,z=pos.getZ(i)+cz;pos.setXYZ(i,x,ground(x,z)-2.5,z)}
  g.computeVertexNormals();
  var tex=texFromCanvas(c);var mat=terrainMat(tex);mat.polygonOffset=true;mat.polygonOffsetFactor=2;mat.polygonOffsetUnits=6;
  // дальний рельеф не рисуется там, где уже загружены детальные тайлы (без «прорастания» грубой сетки)
  W3.holeRect=W3.holeRect||new THREE.Vector4(1,1,0,0);var hr=W3.holeRect;
  mat.onBeforeCompile=function(sh){sh.uniforms.uHole={value:hr};
    sh.vertexShader='varying vec3 vGW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader='varying vec3 vGW;\nuniform vec4 uHole;\n'+sh.fragmentShader.replace('void main() {','void main() {\nif(vGW.x>uHole.x&&vGW.x<uHole.z&&vGW.z>uHole.y&&vGW.z<uHole.w)discard;')};
  var mesh=new THREE.Mesh(g,mat);mesh.receiveShadow=false;mesh.userData.canvas=c;W3.global=mesh;W3.scene.add(mesh);
}
function redrawGlobalTex(){if(!W3.global)return;var M=MAP,c=W3.global.userData.canvas;drawWorldTex(c.getContext('2d'),M.bx0,M.by0,M.bx1,M.by1,c.width,false);W3.global.material.map.needsUpdate=true}
function waterNormalTex(){var n=256,c=document.createElement('canvas');c.width=c.height=n;var x=c.getContext('2d'),d=x.createImageData(n,n);
  for(var j=0;j<n;j++)for(var i=0;i<n;i++){var f=function(a,b){return Math.sin(a*Math.PI*2/n*3+Math.sin(b*Math.PI*2/n*2)*1.5)+Math.sin(b*Math.PI*2/n*5+a*.03)*.6+Math.sin((a+b)*Math.PI*2/n*4)*.4};
    var dx=f(i+1,j)-f(i-1,j),dy=f(i,j+1)-f(i,j-1);var nx=-dx*.35,ny=-dy*.35,nz=1,l=Math.hypot(nx,ny,nz);var k=(j*n+i)*4;d.data[k]=(nx/l*.5+.5)*255;d.data[k+1]=(ny/l*.5+.5)*255;d.data[k+2]=(nz/l*.5+.5)*255;d.data[k+3]=255}
  x.putImageData(d,0,0);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function buildWater(){
  if(W3.water){W3.scene.remove(W3.water);disposeObj(W3.water)}
  var M=MAP,w=(M.bx1-M.bx0)*S*1.6,h=(M.by1-M.by0)*S*1.6;var g=new THREE.PlaneGeometry(w,h,1,1);g.rotateX(-Math.PI/2);
  var mat;
  if(gfx.water>0){var nt=waterNormalTex();nt.repeat.set(w/60,h/60);mat=new THREE.MeshPhongMaterial({color:'#2fb4e8',specular:'#ffffff',shininess:gfx.water>1?90:40,normalMap:nt,normalScale:new THREE.Vector2(.55,.55),transparent:true,opacity:gfx.water>1?.82:.9});W3.waterTex=nt}
  else{mat=new THREE.MeshLambertMaterial({color:'#3cb8e6',transparent:true,opacity:.92});W3.waterTex=null}
  var m=new THREE.Mesh(g,mat);m.position.set((M.bx0+M.bx1)/2*S,0,(M.by0+M.by1)/2*S);m.renderOrder=1;W3.water=m;W3.scene.add(m);
}
/* города: минималистичные пастельные кварталы */
function buildCities(){
  if(W3.cities){W3.scene.remove(W3.cities);disposeObj(W3.cities)}
  W3.labels.forEach(function(l){W3.scene.remove(l.sp);l.sp.material.map.dispose();l.sp.material.dispose()});W3.labels=[];
  var g=GF();var cities=(g&&g.geo&&g.geo.cities)||[];W3.cityList=cities;
  var grp=new THREE.Group();var box=new THREE.BoxGeometry(1,1,1);box.translate(0,.5,0);
  var pal=['#ffd6a5','#fdffb6','#caffbf','#9bf6ff','#a0c4ff','#bdb2ff','#ffc6ff','#fffdf5','#ffe5d9','#d8f3dc'];
  var list=[];
  cities.forEach(function(c,ci){var tier=c.tier||5,cap=!!c.cap;var n=[0,46,30,20,13,8][tier]||8;if(cap)n=Math.round(n*1.3);
    var R=([0,26,19,14,10,7][tier]||7)*S*(cap?1.25:1);var cx=c.wx*S,cz=c.wy*S;if(ground(cx,cz)<.4)return;
    for(var k=0;k<n;k++){var a=hash2(ci,k)*Math.PI*2,rr=Math.sqrt(hash2(k,ci+.5))*R;var x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr;var gy=ground(x,z);if(gy<.35)continue;
      var cen=1-rr/R;var hh=(5+hash2(ci+k,3)*10+cen*cen*([0,34,24,16,11,8][tier]||8))*(cap?1.2:1);var ww=5+hash2(k,ci*2)*7;list.push([x,gy-.6,z,ww,hh+.6,5+hash2(ci*3,k)*7,hash2(k*2,ci)*Math.PI,pal[(ci+k)%pal.length]])}
    // подпись
    if(tier<=4||cap){var sp=textSprite(c.ru||c.id,cap?44:36,cap?'#fff7d6':'#ffffff');sp.position.set(cx,ground(cx,cz)+(cap?34:24),cz);var sc=cap?1.25:1;sp.scale.set(sp.userData.aspect*16*sc,16*sc,1);sp.userData.base=sp.scale.clone();W3.scene.add(sp);W3.labels.push({sp:sp,x:cx,z:cz,tier:tier,cap:cap})}
  });
  var mat=new THREE.MeshStandardMaterial({roughness:.75,metalness:0});
  var im=new THREE.InstancedMesh(box,mat,Math.max(1,list.length));var m4=new THREE.Matrix4(),q=new THREE.Quaternion(),col=new THREE.Color(),up=new THREE.Vector3(0,1,0);
  list.forEach(function(b,i){q.setFromAxisAngle(up,b[6]);m4.compose(new THREE.Vector3(b[0],b[1],b[2]),q,new THREE.Vector3(b[3],b[4],b[5]));im.setMatrixAt(i,m4);col.set(b[7]);im.setColorAt(i,col)});
  im.count=list.length;im.castShadow=gfx.shadows>=2048;im.receiveShadow=gfx.shadows>0;if(im.instanceColor)im.instanceColor.needsUpdate=true;grp.add(im);
  // крыши-«шапочки»
  var roof=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.6}),Math.max(1,list.length));
  list.forEach(function(b,i){q.setFromAxisAngle(up,b[6]);m4.compose(new THREE.Vector3(b[0],b[1]+b[4],b[2]),q,new THREE.Vector3(b[3]*1.06,.7,b[5]*1.06));roof.setMatrixAt(i,m4)});roof.count=list.length;grp.add(roof);
  W3.cities=grp;W3.scene.add(grp);
}
function textSprite(text,px,color,opts){opts=opts||{};var f='800 '+px+'px Manrope,Segoe UI,system-ui,sans-serif';var c=document.createElement('canvas'),x=c.getContext('2d');x.font=f;var w=Math.ceil(x.measureText(text).width)+px;c.width=w;c.height=Math.ceil(px*1.6);
  x.font=f;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=px*.22;x.strokeStyle='rgba(10,20,40,.72)';x.strokeText(text,w/2,c.height/2);x.fillStyle=color;x.fillText(text,w/2,c.height/2);
  var t=new THREE.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=THREE.SRGBColorSpace;var m=new THREE.SpriteMaterial({map:t,depthWrite:false,fog:true,transparent:true});var sp=new THREE.Sprite(m);sp.userData.aspect=c.width/c.height;sp.renderOrder=5;return sp}

/* деревья, камни (InstancedMesh по тайлам) */
function buildTreeAssets(){
  if(W3.treeGeo)return;
  var crown=new THREE.SphereGeometry(1,10,8);crown.userData.shared=true;
  var pine=new THREE.ConeGeometry(1,2.6,8);pine.translate(0,1.3,0);pine.userData.shared=true;
  var trunk=new THREE.CylinderGeometry(.16,.24,1,6);trunk.translate(0,.5,0);trunk.userData.shared=true;
  var rock=new THREE.DodecahedronGeometry(1,0);rock.userData.shared=true;
  var mc=new THREE.MeshStandardMaterial({roughness:.8,metalness:0});mc.userData.shared=true;
  var mt=new THREE.MeshStandardMaterial({color:'#8a5a3b',roughness:.9});mt.userData.shared=true;
  var mr=new THREE.MeshStandardMaterial({color:'#b9b4ad',roughness:.95,flatShading:true});mr.userData.shared=true;
  W3.treeGeo={crown:crown,pine:pine,trunk:trunk,rock:rock,mc:mc,mt:mt,mr:mr};
}
function nearCity(x,z){var L=W3.cityList||[];for(var i=0;i<L.length;i++){var c=L[i];var R=([0,30,22,16,12,8][c.tier||5]||8)*S;var dx=x-c.wx*S,dz=z-c.wy*S;if(dx*dx+dz*dz<R*R)return true}return false}
function buildTileDecor(ix,iy){
  var T=W3.treeGeo,x0=ix*TILE,y0=iy*TILE,n=Math.round(TILE*TILE*.009*gfx.decor);var round=[],pines=[],rocks=[];
  for(var k=0;k<n;k++){var wx=x0+hash2(ix*91+k,iy*57)*TILE,wy=y0+hash2(iy*33+k,ix*71+k*.3)*TILE;var x=wx*S,z=wy*S;var h=ground(x,z);if(h<.9)continue;
    var e=sampleGrid(MAP.e,wx,wy,0),fo=sampleGrid(MAP.forest,wx,wy,0);var p=.28+fo*.7-e*.5;var r=hash2(k*3.1,ix+iy);
    if(e>.42&&r<.18){rocks.push([x,h,z,1.2+hash2(k,9)*2.8]);continue}
    if(e>.78||r>p)continue;if(nearCity(x,z))continue;
    var s=1.8+hash2(k,ix)*2.4;(fo>.35||wy<-1400?(hash2(k,iy)<.65):hash2(k,iy)<.25)?pines.push([x,h,z,s]):round.push([x,h,z,s])}
  var grp=new THREE.Group(),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),col=new THREE.Color(),cast=gfx.shadows>=2048;
  function inst(geo,mat,arr,fn,color){if(!arr.length)return;var im=new THREE.InstancedMesh(geo,mat,arr.length);arr.forEach(function(a,i){fn(a,i);im.setMatrixAt(i,m4);if(color){col.setHSL(color[0]+hash2(i,a[3])*.05,color[1],color[2]+hash2(a[3],i)*.12);im.setColorAt(i,col)}});
    if(im.instanceColor)im.instanceColor.needsUpdate=true;im.castShadow=cast;im.receiveShadow=gfx.shadows>0;im.computeBoundingSphere&&im.computeBoundingSphere();grp.add(im)}
  inst(T.trunk,T.mt,round.concat(pines),function(a){m4.compose(new THREE.Vector3(a[0],a[1]-.2,a[2]),q.identity(),new THREE.Vector3(a[3]*.7,a[3]*.75,a[3]*.7))});
  inst(T.crown,T.mc,round,function(a){m4.compose(new THREE.Vector3(a[0],a[1]+a[3]*1.25,a[2]),q.identity(),new THREE.Vector3(a[3]*.95,a[3]*.85,a[3]*.95))},[.28,.55,.38]);
  inst(T.pine,T.mc,pines,function(a){m4.compose(new THREE.Vector3(a[0],a[1]+a[3]*.45,a[2]),q.identity(),new THREE.Vector3(a[3]*.62,a[3]*.75,a[3]*.62))},[.36,.5,.28]);
  inst(T.rock,T.mr,rocks,function(a,i){q.setFromEuler(new THREE.Euler(hash2(i,1)*3,hash2(i,2)*3,0));m4.compose(new THREE.Vector3(a[0],a[1]+a[3]*.25,a[2]),q,new THREE.Vector3(a[3],a[3]*.7,a[3]*.9))});
  return grp}

/* тайлы ближнего рельефа (LOD + загрузка по частям) */
function tileKey(ix,iy){return ix+','+iy}
function buildTile(ix,iy){
  var x0=ix*TILE,y0=iy*TILE;var g=terrainGeometry(x0,y0,TILE,gfx.seg,0);
  var c=document.createElement('canvas');c.width=c.height=gfx.tex;drawWorldTex(c.getContext('2d'),x0,y0,x0+TILE,y0+TILE,gfx.tex,true);
  var tex=texFromCanvas(c);tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;var mat=terrainMat(tex);
  var mesh=new THREE.Mesh(g,mat);mesh.receiveShadow=gfx.shadows>0;mesh.userData.canvas=c;
  var grp=new THREE.Group();grp.add(mesh);var dec=buildTileDecor(ix,iy);grp.add(dec);
  W3.scene.add(grp);return {grp:grp,mesh:mesh,ix:ix,iy:iy,ver:Terr.ver}}
function updateTiles(force){
  var p=W3.player;if(!p)return;var wx=p.pos.x/S,wy=p.pos.z/S,ix=Math.floor(wx/TILE),iy=Math.floor(wy/TILE),R=gfx.radius;
  var want={};
  if(force)W3.holeRect&&W3.holeRect.set(1,1,0,0);
  for(var dy=-R;dy<=R;dy++)for(var dx=-R;dx<=R;dx++){var k=tileKey(ix+dx,iy+dy);want[k]=[ix+dx,iy+dy,dx*dx+dy*dy]}
  W3.tiles.forEach(function(t,k){var ddx=t.ix-ix,ddy=t.iy-iy;if(Math.abs(ddx)>R+1||Math.abs(ddy)>R+1){W3.scene.remove(t.grp);disposeObj(t.grp);W3.tiles.delete(k)}});
  var todo=[];for(var k in want)if(!W3.tiles.has(k))todo.push(want[k]);todo.sort(function(a,b){return a[2]-b[2]});
  if(!todo.length&&W3.holeRect){var m=.5;W3.holeRect.set(((ix-R)*TILE)*S+m,((iy-R)*TILE)*S+m,((ix+R+1)*TILE)*S-m,((iy+R+1)*TILE)*S-m)}
  var budget=force?99:(gfx.preset==='ultra'||gfx.preset==='high'?2:1);
  for(var i=0;i<todo.length&&budget>0;i++,budget--){var t=todo[i];W3.tiles.set(tileKey(t[0],t[1]),buildTile(t[0],t[1]))}
  // перерисовка текстур после изменения территорий (ближние — первыми)
  if(!todo.length){var best=null,bd=1e9;W3.tiles.forEach(function(t){if(t.ver!==Terr.ver){var d=(t.ix-ix)*(t.ix-ix)+(t.iy-iy)*(t.iy-iy);if(d<bd){bd=d;best=t}}});
    if(best){var c=best.mesh.userData.canvas;drawWorldTex(c.getContext('2d'),best.ix*TILE,best.iy*TILE,best.ix*TILE+TILE,best.iy*TILE+TILE,c.width,true);best.mesh.material.map.needsUpdate=true;best.ver=Terr.ver}}
}
function clearTiles(){W3.tiles.forEach(function(t){W3.scene.remove(t.grp);disposeObj(t.grp)});W3.tiles.clear()}

/* ---------- персонаж-маскот ---------- */
function stdMat(c,o){return new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.42,metalness:0},o||{}))}
function makeCharacter(lk){
  var ch={root:new THREE.Group(),j:{},mats:{},acc:{},mouth:{},t:0,blink:2+Math.random()*3,look:null};
  var skin=ch.mats.skin=stdMat(lk.color);var dark=ch.mats.dark=stdMat('#1d1b24',{roughness:.3});var white=stdMat('#ffffff',{roughness:.2});
  var sph=new THREE.SphereGeometry(1,28,20);
  var j=ch.j;
  j.scaler=new THREE.Group();ch.root.add(j.scaler);
  j.hips=new THREE.Group();j.hips.position.y=.62;j.scaler.add(j.hips);
  function part(par,sx,sy,sz,x,y,z,mat){var m=new THREE.Mesh(sph,mat||skin);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=true;par.add(m);return m}
  // ноги
  j.legL=new THREE.Group();j.legL.position.set(.17,0,0);j.hips.add(j.legL);part(j.legL,.15,.3,.17,0,-.29,.01);
  j.legR=new THREE.Group();j.legR.position.set(-.17,0,0);j.hips.add(j.legR);part(j.legR,.15,.3,.17,0,-.29,.01);
  // туловище
  j.body=new THREE.Group();j.hips.add(j.body);part(j.body,.37,.42,.31,0,.38,0);
  // руки
  j.armL=new THREE.Group();j.armL.position.set(.39,.62,0);j.body.add(j.armL);var aL=part(j.armL,.115,.28,.115,.03,-.24,0);aL.rotation.z=.12;
  j.armR=new THREE.Group();j.armR.position.set(-.39,.62,0);j.body.add(j.armR);var aR=part(j.armR,.115,.28,.115,-.03,-.24,0);aR.rotation.z=-.12;
  j.handR=new THREE.Object3D();j.handR.position.set(-.06,-.5,0);j.armR.add(j.handR);
  // голова
  j.head=new THREE.Group();j.head.position.set(0,.98,0);j.body.add(j.head);part(j.head,.35,.34,.33,0,.12,0);
  var face=j.face=new THREE.Group();face.position.set(0,.12,0);j.head.add(face);
  function eye(x){var g=new THREE.Group();var e=new THREE.Mesh(sph,dark);e.scale.set(.052,.072,.03);g.add(e);var hl=new THREE.Mesh(sph,white);hl.scale.set(.016,.018,.01);hl.position.set(.014,.024,.025);g.add(hl);g.position.set(x,.05,.315);g.rotation.y=x*.9;face.add(g);return g}
  j.eyeL=eye(.12);j.eyeR=eye(-.12);
  var smile=new THREE.Mesh(new THREE.TorusGeometry(.105,.019,8,24,Math.PI),dark);smile.rotation.z=Math.PI;smile.position.set(0,-.045,.312);smile.rotation.x=-.25;face.add(smile);ch.mouth.smile=smile;
  var open=new THREE.Mesh(sph,stdMat('#7a2032',{roughness:.5}));open.scale.set(.1,.07,.04);open.position.set(0,-.1,.3);open.visible=false;face.add(open);ch.mouth.open=open;
  var oh=new THREE.Mesh(new THREE.TorusGeometry(.045,.018,8,18),dark);oh.position.set(0,-.1,.317);oh.visible=false;face.add(oh);ch.mouth.oh=oh;
  var cheekM=stdMat('#ff7a8a',{transparent:true,opacity:.55,roughness:.6});[.2,-.2].forEach(function(x){var c=new THREE.Mesh(sph,cheekM);c.scale.set(.05,.03,.012);c.position.set(x,-.04,.285);c.rotation.y=x*1.4;face.add(c)});
  ch.root.userData.char=ch;
  ch.pose={hipsY:0,bodyX:0,bodyZ:0,bodyY:0,headX:0,headY:0,headZ:0,aLx:0,aLz:0,aRx:0,aRz:0,lLx:0,lRx:0,sy:1,sx:1,spinX:0};
  ch.cur=Object.assign({},ch.pose);
  applyLook(ch,lk);
  return ch;
}
/* аксессуары */
function buildAccessory(id){
  var g=new THREE.Group(),sph=new THREE.SphereGeometry(1,20,14);
  var black=stdMat('#18171d',{roughness:.3}),gold=stdMat('#ffcc33',{roughness:.22,metalness:.85});
  function temples(mat){[.29,-.29].forEach(function(x){var t=new THREE.Mesh(new THREE.BoxGeometry(.018,.018,.22),mat);t.position.set(x,.06,.21);g.add(t)})}
  if(id==='sun'){var lens=stdMat('#101018',{roughness:.05,metalness:.4});[.12,-.12].forEach(function(x){var l=new THREE.Mesh(new THREE.CylinderGeometry(.095,.085,.03,24),lens);l.rotation.x=Math.PI/2;l.scale.set(1.15,1,.9);l.position.set(x,.06,.345);g.add(l)});var br=new THREE.Mesh(new THREE.BoxGeometry(.08,.02,.02),black);br.position.set(0,.09,.35);g.add(br);temples(black)}
  else if(id==='round'||id==='color'){var cols=id==='color'?['#ff3fa4','#26d0ff']:['#3a2a1a','#3a2a1a'];var glass=stdMat('#cfefff',{transparent:true,opacity:.25,roughness:.05});
    [.12,-.12].forEach(function(x,i){var r=new THREE.Mesh(new THREE.TorusGeometry(.082,id==='color'?.022:.012,8,28),stdMat(cols[i],{roughness:.3,metalness:id==='color'?0:.6}));r.position.set(x,.06,.345);g.add(r);var gl=new THREE.Mesh(new THREE.CircleGeometry(.08,24),glass);gl.position.set(x,.06,.343);g.add(gl)});
    var br2=new THREE.Mesh(new THREE.BoxGeometry(.08,.016,.016),stdMat(id==='color'?'#ffe14d':'#3a2a1a'));br2.position.set(0,.08,.35);g.add(br2);temples(stdMat(id==='color'?'#7a5cff':'#3a2a1a'))}
  else if(id==='rect'){var fr=black,gl2=stdMat('#bfe6ff',{transparent:true,opacity:.3,roughness:.05});[.125,-.125].forEach(function(x){var f=new THREE.Mesh(new THREE.BoxGeometry(.19,.13,.025),fr);f.position.set(x,.06,.338);g.add(f);var l=new THREE.Mesh(new THREE.BoxGeometry(.155,.095,.03),gl2);l.position.set(x,.06,.342);g.add(l)});var br3=new THREE.Mesh(new THREE.BoxGeometry(.07,.02,.02),fr);br3.position.set(0,.08,.345);g.add(br3);temples(fr)}
  else if(id.indexOf('cap_')===0){var cc={cap_red:'#e63b3b',cap_blue:'#2f6fe4',cap_black:'#26262e'}[id];var m=stdMat(cc,{roughness:.55});
    var dome=new THREE.Mesh(new THREE.SphereGeometry(.365,26,14,0,Math.PI*2,0,Math.PI/2),m);dome.scale.set(1,.85,1);dome.position.y=.2;g.add(dome);
    var brim=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.025,24,1,false,-Math.PI/2,Math.PI),m);brim.scale.set(1.15,1,1.35);brim.position.set(0,.21,.27);brim.rotation.x=.08;g.add(brim);
    var btn=new THREE.Mesh(sph,m);btn.scale.set(.035,.02,.035);btn.position.y=.51;g.add(btn);
    var logo=new THREE.Mesh(new THREE.CircleGeometry(.07,20),stdMat('#ffffff'));logo.position.set(0,.36,.3);logo.rotation.x=-.5;g.add(logo)}
  else if(id==='panama'){var pm=stdMat('#e8d6a8',{roughness:.85});var crown=new THREE.Mesh(new THREE.CylinderGeometry(.27,.35,.24,28,1,true),pm);crown.position.y=.33;g.add(crown);var top=new THREE.Mesh(new THREE.CircleGeometry(.27,28),pm);top.rotation.x=-Math.PI/2;top.position.y=.45;g.add(top);
    var brim2=new THREE.Mesh(new THREE.ConeGeometry(.6,.1,32,1,true),pm);brim2.position.y=.2;brim2.rotation.x=Math.PI;g.add(brim2);var band=new THREE.Mesh(new THREE.CylinderGeometry(.34,.355,.05,28,1,true),stdMat('#3f6f4f'));band.position.y=.24;g.add(band);pm.side=THREE.DoubleSide}
  else if(id==='beanie'){var bm=stdMat('#ff5b6e',{roughness:.9});var d2=new THREE.Mesh(new THREE.SphereGeometry(.37,26,14,0,Math.PI*2,0,Math.PI/2),bm);d2.scale.set(1,1.05,1);d2.position.y=.16;g.add(d2);
    var cuff=new THREE.Mesh(new THREE.CylinderGeometry(.375,.375,.11,28,1,true),stdMat('#ffffff',{roughness:.9}));cuff.position.y=.19;g.add(cuff);var pom=new THREE.Mesh(sph,stdMat('#ffffff',{roughness:1}));pom.scale.setScalar(.09);pom.position.y=.57;g.add(pom)}
  else if(id==='crown'){var cr=new THREE.Mesh(new THREE.CylinderGeometry(.24,.22,.13,24,1,true),gold);cr.position.y=.47;g.add(cr);gold.side=THREE.DoubleSide;
    for(var i=0;i<6;i++){var a=i/6*Math.PI*2;var sp=new THREE.Mesh(new THREE.ConeGeometry(.045,.13,8),gold);sp.position.set(Math.sin(a)*.23,.59,Math.cos(a)*.23);g.add(sp);var gem=new THREE.Mesh(sph,stdMat(['#ff2d55','#2dd4ff','#7cff4d'][i%3],{roughness:.1,metalness:.2}));gem.scale.setScalar(.026);gem.position.set(Math.sin(a)*.245,.47,Math.cos(a)*.245);g.add(gem)}}
  else if(id==='phones'){var pm2=stdMat('#2b2d38',{roughness:.35}),pad=stdMat('#ff9f1c',{roughness:.5});var band2=new THREE.Mesh(new THREE.TorusGeometry(.37,.028,8,30,Math.PI),pm2);band2.position.y=.13;g.add(band2);
    [.37,-.37].forEach(function(x){var cup=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.07,20),pm2);cup.rotation.z=Math.PI/2;cup.position.set(x,.11,0);g.add(cup);var p=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.075,20),pad);p.rotation.z=Math.PI/2;p.position.set(x*1.07,.11,0);g.add(p)})}
  else if(id==='backpack'){var bpm=stdMat('#ffb703',{roughness:.7}),bpd=stdMat('#fb8500',{roughness:.7});var bag=new THREE.Mesh(sph,bpm);bag.scale.set(.27,.31,.13);bag.position.set(0,.42,-.33);g.add(bag);
    var pk=new THREE.Mesh(sph,bpd);pk.scale.set(.18,.13,.06);pk.position.set(0,.3,-.44);g.add(pk);
    [.17,-.17].forEach(function(x){var s=new THREE.Mesh(new THREE.TorusGeometry(.2,.022,6,16,Math.PI),bpd);s.rotation.y=Math.PI/2;s.position.set(x,.45,-.05);s.scale.set(1,1.3,1.4);g.add(s)})}
  g.traverse(function(n){if(n.isMesh)n.castShadow=true});
  return g}
function applyLook(ch,lk){
  ch.look=JSON.parse(JSON.stringify(lk));
  ch.mats.skin.color.set(lk.color);ch.rainbow=!!lk.rainbow;
  ['glasses','hat','phones','backpack'].forEach(function(k){if(ch.acc[k]){ch.acc[k].parent.remove(ch.acc[k]);disposeObj(ch.acc[k]);ch.acc[k]=null}});
  if(lk.glasses){ch.acc.glasses=buildAccessory(lk.glasses);ch.j.face.add(ch.acc.glasses)}
  if(lk.hat){ch.acc.hat=buildAccessory(lk.hat);ch.j.head.add(ch.acc.hat)}
  if(lk.extras.indexOf('phones')>=0){ch.acc.phones=buildAccessory('phones');ch.j.head.add(ch.acc.phones)}
  if(lk.extras.indexOf('backpack')>=0){ch.acc.backpack=buildAccessory('backpack');ch.j.body.add(ch.acc.backpack)}
}
/* анимации: целевые позы + плавное сглаживание */
var EMOTES=[
  {id:'wave',n:'Привет',i:'👋',d:2.2},{id:'like',n:'Лайк',i:'👍',d:1.8},{id:'heart',n:'Сердечко',i:'❤️',d:2.2},{id:'clap',n:'Хлопки',i:'👏',d:2.2},
  {id:'laugh',n:'Смех',i:'😂',d:2.2},{id:'dance',n:'Танец',i:'💃',d:6},{id:'surprise',n:'Удивление',i:'😮',d:1.5},{id:'punch',n:'Бум!',i:'💥',d:1.1},
  {id:'robot',n:'Робот',i:'🤖',d:5,x:1},{id:'flip',n:'Сальто',i:'🤸',d:1.2,x:1},{id:'celebrate',n:'Ура!',i:'🎉',d:2.6,x:1},{id:'confetti',n:'Конфетти',i:'🎊',d:2,x:1},{id:'bow',n:'Поклон',i:'🙇',d:1.9,x:1},{id:'disco',n:'Диско',i:'🕺',d:6,x:1}
];
var EMO={};EMOTES.forEach(function(e){EMO[e.id]=e});
function poseFor(ch,st,dt){
  var P=ch.pose,t=ch.t,k;for(k in P)P[k]=0;P.sy=1;P.sx=1;
  var sp=st.speed||0,ph=ch.phase=(ch.phase||0)+dt*(sp>0.2?(st.run?11.5:8.2):0);
  // ожидание: дыхание, лёгкое покачивание
  P.sy=1+Math.sin(t*1.9)*.018;P.headX=Math.sin(t*.9)*.04;P.headY=Math.sin(t*.43)*.12;P.aLz=.12+Math.sin(t*1.9)*.03;P.aRz=-.12-Math.sin(t*1.9)*.03;
  if(sp>.2&&!st.air&&!st.swim){var a=st.run?.95:.62,s=Math.sin(ph);
    P.lLx=s*a;P.lRx=-s*a;P.aLx=-s*a*.85;P.aRx=s*a*.85;P.aLz=st.run?.35:.16;P.aRz=st.run?-.35:-.16;
    P.hipsY=Math.abs(Math.cos(ph))*(st.run?.1:.055);P.bodyX=st.run?.26:.07;P.bodyY=s*(st.run?.16:.1);P.headX=st.run?-.18:-.05;P.headY=-P.bodyY*.6}
  if(st.air){var up=st.vy>0;P.aLz=up?2.3:1.5;P.aRz=up?-2.3:-1.5;P.lLx=-.55;P.lRx=.35;P.sy=up?1.09:.98;P.sx=up?.94:1.02;P.bodyX=up?-.1:.1;P.headX=up?-.15:.08}
  if(st.swim){var sw=Math.sin(t*5);P.bodyX=.55;P.aLx=-1.6+sw*.9;P.aRx=-1.6-sw*.9;P.aLz=.5;P.aRz=-.5;P.lLx=sw*.5;P.lRx=-sw*.5;P.headX=-.45}
  if(st.land>0){var l=st.land/.2;P.sy=1-.17*l;P.sx=1+.12*l;P.hipsY=-.1*l}
  P.bodyZ+=clamp(-(st.turn||0)*.08,-.22,.22);
  // эмоции
  var em=ch.emote;
  if(em){var et=ch.et,e=em.id,u=et/em.d;ch.face=null;
    if(e==='wave'){P.aRz=-2.65+Math.sin(et*11)*.38;P.aRx=-.15;P.headZ=.12;P.headY=-.2;ch.face='open'}
    else if(e==='like'){P.aRx=-1.45;P.aRz=-.25;P.headZ=.1}
    else if(e==='heart'){P.aLz=2.55;P.aRz=-2.55;P.aLx=-.45;P.aRx=-.45;P.headX=-.12;P.bodyY=Math.sin(et*3)*.08}
    else if(e==='clap'){var cl=Math.abs(Math.sin(et*9));P.aLx=-1.3;P.aRx=-1.3;P.aLz=-.1+cl*.55;P.aRz=.1-cl*.55;ch.face='open'}
    else if(e==='laugh'){P.bodyZ+=Math.sin(et*20)*.07;P.headX=-.32+Math.sin(et*20)*.05;P.aLx=-.6;P.aRx=-.6;P.aLz=-.3;P.aRz=.3;P.sy=1+Math.sin(et*20)*.03;ch.face='open'}
    else if(e==='dance'){var b=et*7;P.hipsY=Math.abs(Math.sin(b))*.09;P.bodyZ+=Math.sin(b)*.18;P.bodyY=Math.sin(b*.5)*.35;P.aLz=1.4+Math.sin(b)*1.1;P.aRz=-1.4+Math.sin(b)*1.1;P.lLx=Math.max(0,Math.sin(b))*.5;P.lRx=Math.max(0,-Math.sin(b))*.5;P.headZ=Math.sin(b)*.15;ch.face='open'}
    else if(e==='surprise'){var s2=Math.min(1,et*6);P.aLz=1.5*s2;P.aRz=-1.5*s2;P.sy=1+.08*Math.sin(Math.min(et*8,Math.PI));P.headX=-.2;ch.face='oh'}
    else if(e==='punch'){var pu=et<.18?et/.18:et<.5?1:Math.max(0,1-(et-.5)/.3);P.aRx=-1.6*pu;P.aRz=-.1;P.bodyY=-.4*pu;P.aLx=-.9;P.aLz=.5;ch.face='open'}
    else if(e==='robot'){var q=Math.floor(et*3),r1=[[-1.57,0],[0,-1.57],[-1.57,-1.57],[0,0]][q%4];P.aRx=r1[0];P.aLx=r1[1];P.aLz=.1;P.aRz=-.1;P.headY=[.5,0,-.5,0][q%4];P.bodyY=[0,.3,0,-.3][q%4];P.hipsY=(q%2)*.03}
    else if(e==='flip'){P.spinX=u<.9?-Math.PI*2*Math.min(1,u/.85):0;P.lLx=-1.2*Math.sin(u*Math.PI);P.lRx=-1.2*Math.sin(u*Math.PI);P.aLz=1.2;P.aRz=-1.2;P.sy=.92}
    else if(e==='celebrate'){var c2=Math.sin(et*10);P.aLz=2.5+c2*.25;P.aRz=-2.5+c2*.25;P.hipsY=Math.max(0,c2)*.12;P.headX=-.25;ch.face='open'}
    else if(e==='confetti'){P.aLz=2.1;P.aRz=-2.1;P.aLx=-.5;P.aRx=-.5;P.headX=-.2;ch.face='open'}
    else if(e==='bow'){var bw=Math.sin(Math.min(1,u*1.3)*Math.PI);P.bodyX=.95*bw;P.headX=.3*bw;P.aLx=.5*bw;P.aRx=-1.1*bw;P.aRz=.4*bw}
    else if(e==='disco'){var dd=et*6;P.bodyY=dd*1.0%(Math.PI*2)-Math.PI;var up2=Math.sin(dd)>0;P.aRz=up2?-2.9:-.6;P.aRx=up2?0:-.8;P.aLz=up2?.4:.9;P.hipsY=Math.abs(Math.sin(dd))*.08;P.lLx=up2?.3:0;ch.face='open'}
  }else ch.face=null;
}
function animateChar(ch,st,dt){
  ch.t+=dt;if(ch.emote){ch.et+=dt;if(ch.et>=ch.emote.d){ch.emote=null}}
  poseFor(ch,st,dt);var P=ch.pose,C=ch.cur,j=ch.j;
  for(var k in P){if(k==='spinX'){C[k]=P[k]===0?damp(C[k]%(Math.PI*2),0,14,dt):P[k];continue}C[k]=damp(C[k],P[k],k==='sy'||k==='sx'?18:13,dt)}
  j.hips.position.y=.62+C.hipsY;j.body.rotation.set(C.bodyX,C.bodyY,C.bodyZ);j.head.rotation.set(C.headX,C.headY,C.headZ);
  j.armL.rotation.set(C.aLx,0,C.aLz);j.armR.rotation.set(C.aRx,0,C.aRz);j.legL.rotation.x=C.lLx;j.legR.rotation.x=C.lRx;
  j.scaler.scale.set(C.sx,C.sy,C.sx);j.hips.rotation.x=C.spinX;
  // моргание
  ch.blink-=dt;var bl=1;if(ch.blink<0){bl=Math.abs(ch.blink)<.12?.15:1;if(ch.blink<-.12)ch.blink=2.5+Math.random()*3.5}
  j.eyeL.scale.y=j.eyeR.scale.y=(ch.face==='oh'?1.25:bl);
  ch.mouth.smile.visible=!ch.face;ch.mouth.open.visible=ch.face==='open';ch.mouth.oh.visible=ch.face==='oh';
  if(ch.rainbow){ch.mats.skin.color.setHSL((ch.t*.12)%1,.85,.58)}
}
function playEmote(ch,id){var e=EMO[id];if(!e)return;ch.emote=e;ch.et=0;spawnEmoteFx(ch,id)}

/* частицы эмоций */
var FX=[];var emojiTexCache={};
function emojiTex(s){if(emojiTexCache[s])return emojiTexCache[s];var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d');x.font='96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(s,64,70);var t=new THREE.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=THREE.SRGBColorSpace;emojiTexCache[s]=t;return t}
function spawnSprite(sym,pos,vel,life,size){var m=new THREE.SpriteMaterial({map:emojiTex(sym),transparent:true,depthWrite:false});var s=new THREE.Sprite(m);s.position.copy(pos);s.scale.setScalar(size||.6);s.renderOrder=6;W3.scene.add(s);FX.push({o:s,v:vel,life:life,t:0,size:size||.6,g:0})}
function spawnConfetti(pos,n){var cols=['#ff4d6d','#ffd23f','#3ddc97','#4dabf7','#b197fc','#ff922b'];var geo=new THREE.PlaneGeometry(.12,.07);for(var i=0;i<n;i++){var m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:cols[i%cols.length],side:THREE.DoubleSide}));m.position.copy(pos);W3.scene.add(m);
  var a=Math.random()*Math.PI*2,u=4+Math.random()*5;FX.push({o:m,v:new THREE.Vector3(Math.cos(a)*u*.5,u,Math.sin(a)*u*.5),life:2+Math.random(),t:0,g:-9,spin:new THREE.Vector3(Math.random()*9,Math.random()*9,Math.random()*9),conf:true})}}
function spawnEmoteFx(ch,id){if(!W3.scene)return;var p=ch.root.position.clone();p.y+=2.3;var V=THREE.Vector3;
  var m={like:'👍',heart:'❤️',clap:'👏',laugh:'😂',surprise:'❗',punch:'💥',celebrate:'🎉',wave:'👋',dance:'🎵',disco:'✨',robot:'⚙️',bow:'✨',flip:'💫'}[id];
  if(id==='heart'){for(var i=0;i<6;i++)spawnSprite('❤️',p.clone().add(new V((Math.random()-.5)*.8,Math.random()*.4,(Math.random()-.5)*.8)),new V((Math.random()-.5)*.5,1+Math.random()*.8,(Math.random()-.5)*.5),1.8,.45)}
  else if(id==='punch'){var hp=new V();setTimeout(function(){ch.j.handR.getWorldPosition(hp);spawnSprite('💥',hp,new V(0,.4,0),.7,.9)},170)}
  else if(m)spawnSprite(m,p,new V(0,.9,0),1.6,.7);
  if(id==='confetti'||id==='celebrate')spawnConfetti(p.clone().add(new V(0,.2,0)),id==='confetti'?90:45);
  if(id==='flip'&&W3.player&&ch===W3.player.ch&&!W3.player.air){W3.player.vy=10;W3.player.air=true}
}
function updateFx(dt){for(var i=FX.length-1;i>=0;i--){var f=FX[i];f.t+=dt;f.v.y+=(f.g||0)*dt;f.o.position.addScaledVector(f.v,dt);if(f.conf){f.o.rotation.x+=f.spin.x*dt;f.o.rotation.y+=f.spin.y*dt;f.v.multiplyScalar(.985);if(f.o.position.y<ground(f.o.position.x,f.o.position.z)+.03){f.v.set(0,0,0);f.g=0}}
  else{var k=f.t/f.life;f.o.material.opacity=k<.75?1:1-(k-.75)/.25;f.o.scale.setScalar(f.size*(k<.15?k/.15:1))}
  if(f.t>=f.life){W3.scene.remove(f.o);if(f.o.material){f.o.material.dispose()}FX.splice(i,1)}}}

/* бейдж над головой: флаг стороны + роль + ник */
function nametagTexture(nick,admin,side){
  var c=document.createElement('canvas');c.width=512;c.height=200;var x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle';
  var hasFlag=!!(side&&window.__flagDraw&&side!=='ne');
  if(hasFlag){try{x.save();x.fillStyle='rgba(8,12,20,.55)';x.fillRect(256-31,6,62,40);window.__flagDraw(x,side,256-28,9,56,34);x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=2;x.strokeRect(256-28,9,56,34);x.restore()}catch(e){}}
  x.font='900 34px Manrope,Segoe UI,system-ui,sans-serif';x.lineJoin='round';
  var ry=hasFlag?76:58;x.lineWidth=7;x.strokeStyle='rgba(0,0,0,.55)';x.strokeText(admin?'ADMIN':'PLAYER',256,ry);x.fillStyle=admin?'#ff3b3b':'#dfe3ea';x.fillText(admin?'ADMIN':'PLAYER',256,ry);
  x.font='800 50px Manrope,Segoe UI,system-ui,sans-serif';var ny=ry+56;
  if(admin){x.shadowColor='#b45cff';x.shadowBlur=22;x.fillStyle='#c27bff';x.fillText(nick,256,ny);x.shadowBlur=10;x.fillText(nick,256,ny);x.shadowBlur=0;x.lineWidth=2;x.strokeStyle='rgba(60,10,90,.6)';x.strokeText(nick,256,ny)}
  else{x.shadowColor='rgba(0,0,0,.75)';x.shadowBlur=8;x.shadowOffsetY=3;x.fillStyle='#ffffff';x.fillText(nick,256,ny)}
  var t=new THREE.CanvasTexture(c);if('colorSpace' in t)t.colorSpace=THREE.SRGBColorSpace;return t}
var lastTagKey='';
function refreshNametag(){var p=W3.player;if(!p||!THREE)return;var g=GF();var side=g&&g.view?g.view.side:null;var key=look.nick+'|'+ident.owner+'|'+side;if(key===lastTagKey&&p.tag)return;lastTagKey=key;
  var tex=nametagTexture(look.nick,ident.owner,side);if(!p.tag){p.tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));p.tag.renderOrder=10;p.tag.scale.set(2.6,1.02,1);W3.scene.add(p.tag)}else{p.tag.material.map.dispose();p.tag.material.map=tex;p.tag.material.needsUpdate=true}}

/* ---------- игрок, физика, камера ---------- */
function spawnPoint(){var g=GF(),cx=0,cy=0;if(g&&g.cam){cx=g.cam.cx;cy=g.cam.cy}
  var x=cx*S,z=cy*S;if(ground(x,z)>.5)return [x,z];
  for(var r=10;r<1500;r+=10){for(var a=0;a<Math.PI*2;a+=Math.PI/12){var xx=(cx+Math.cos(a)*r)*S,zz=(cy+Math.sin(a)*r)*S;if(ground(xx,zz)>.8)return [xx,zz]}}return [x,z]}
function makePlayer(){var ch=makeCharacter(look);W3.scene.add(ch.root);var sp=spawnPoint();
  var p={ch:ch,pos:new THREE.Vector3(sp[0],ground(sp[0],sp[1]),sp[1]),vy:0,air:false,heading:Math.PI,speed:0,land:0,turn:0,swim:false,run:false};
  ch.root.position.copy(p.pos);ch.root.traverse(function(n){if(n.isMesh)n.castShadow=gfx.shadows>0});W3.player=p;W3.cam.yaw=p.heading+Math.PI;refreshNametag();return p}
function inputVec(){var k=W3.keys,x=0,y=0;if(k.KeyW)y+=1;if(k.KeyS)y-=1;if(k.KeyA)x-=1;if(k.KeyD)x+=1;if(Joy.active){x=Joy.x;y=Joy.y}var l=Math.hypot(x,y);if(l>1){x/=l;y/=l}return [x,y,Math.min(1,l)]}
function stepPlayer(dt){
  var p=W3.player,k=W3.keys,iv=inputVec();var run=!!(k.ShiftLeft||k.ShiftRight||Touch.run);p.run=run;
  var yaw=W3.cam.yaw;var fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  var mx=fx*iv[1]+rx*iv[0],mz=fz*iv[1]+rz*iv[0],ml=Math.hypot(mx,mz);
  var gy=ground(p.pos.x,p.pos.z);p.swim=gy<-.35;
  var target=ml>.01?(p.swim?5.5:run?17:7.5)*iv[2]:0;
  if(ml>.01){mx/=ml;mz/=ml;if(p.ch.emote&&p.ch.emote.id!=='flip')p.ch.emote=null;
    var want=Math.atan2(mx,mz),d=((want-p.heading+Math.PI*3)%(Math.PI*2))-Math.PI;var tr=d*Math.min(1,dt*12);p.turn=damp(p.turn,tr/Math.max(dt,1e-3),10,dt);p.heading+=tr}else p.turn=damp(p.turn,0,8,dt);
  p.speed=damp(p.speed,target,ml>.01?8:10,dt);
  var dirx=Math.sin(p.heading),dirz=Math.cos(p.heading);
  var nx=p.pos.x+dirx*p.speed*dt,nz=p.pos.z+dirz*p.speed*dt;
  var M=MAP;nx=clamp(nx,M.bx0*S+5,M.bx1*S-5);nz=clamp(nz,M.by0*S+5,M.by1*S-5);
  var ng=ground(nx,nz);var slope=(ng-gy)/Math.max(.001,Math.hypot(nx-p.pos.x,nz-p.pos.z));
  if(!p.air&&slope>1.6&&!p.swim){nx=p.pos.x;nz=p.pos.z;ng=gy}
  p.pos.x=nx;p.pos.z=nz;
  var floor=p.swim?Math.max(ng,-.85)+Math.sin(p.ch.t*2.2)*.06:ng;
  if((k.Space||Touch.jump)&&!p.air&&!p.swim&&!p.jumpHeld){p.vy=10.5;p.air=true;p.jumpHeld=true}
  if(!(k.Space||Touch.jump))p.jumpHeld=false;
  if(p.air){p.vy-=28*dt;p.pos.y+=p.vy*dt;if(p.pos.y<=floor){p.pos.y=floor;if(p.vy<-6)p.land=.2;p.vy=0;p.air=false}}
  else{if(p.pos.y-floor>.6&&!p.swim){p.air=true;p.vy=0}else p.pos.y=damp(p.pos.y,floor,p.swim?6:30,dt)}
  p.land=Math.max(0,p.land-dt);
  var ch=p.ch;ch.root.position.copy(p.pos);ch.root.rotation.y=p.heading;
  animateChar(ch,{speed:p.speed,run:run&&p.speed>9,air:p.air,vy:p.vy,swim:p.swim,land:p.land,turn:p.turn},dt);
  if(p.tag){p.tag.position.set(p.pos.x,p.pos.y+2.75,p.pos.z)}
}
function stepCamera(dt){
  var p=W3.player,c=W3.cam,cam=W3.camera;c.ty=damp(c.ty||p.pos.y,p.pos.y,8,dt);
  var tx=p.pos.x,ty=c.ty+1.5,tz=p.pos.z;var d=c.dist;
  var cx=tx+Math.sin(c.yaw)*Math.cos(c.pitch)*d,cz=tz+Math.cos(c.yaw)*Math.cos(c.pitch)*d,cy=ty+Math.sin(c.pitch)*d;
  var gmin=Math.max(ground(cx,cz),0)+.7;if(cy<gmin)cy=gmin;
  cam.position.set(cx,cy,cz);cam.lookAt(tx,ty,tz);
  // солнце и тени следуют за игроком
  var s=W3.sun;s.position.set(tx+70,ty+120,tz+45);s.target.position.set(tx,ty,tz);s.target.updateMatrixWorld();
  W3.sky.position.copy(cam.position);W3.sky.scale.setScalar(gfx.draw*.98);
  W3.clouds.position.set(cam.position.x,0,cam.position.z);W3.clouds.rotation.y+=dt*.004;
}
function updateLabels(){var p=W3.player;if(!p)return;var lim=gfx.draw*.62;W3.labels.forEach(function(l){var dx=l.x-p.pos.x,dz=l.z-p.pos.z,d=Math.sqrt(dx*dx+dz*dz);var show=d<(l.cap?lim*1.3:l.tier<=2?lim:lim*.55)&&d>40;l.sp.visible=show;if(show){var s=Math.max(.35,d/560)*(l.cap?1.1:1);l.sp.scale.set(l.sp.userData.base.x*s,l.sp.userData.base.y*s,1)}})}

/* где я: область/страна/контроль */
function pip(pt,ring){var x=pt[0],y=pt[1],ins=false;for(var i=0,j=ring.length-1;i<ring.length;j=i++){var xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins}
function inMP(pt,mp){for(var a=0;a<mp.length;a++){var poly=mp[a];if(!poly[0])continue;if(pip(pt,poly[0])){var hole=false;for(var r=1;r<poly.length;r++)if(pip(pt,poly[r])){hole=true;break}if(!hole)return true}}return false}
function inBB(pt,bb){return !bb||(pt[0]>=bb[0]&&pt[0]<=bb[2]&&pt[1]>=bb[1]&&pt[1]<=bb[3])}
function updateLoc(){var p=W3.player,g=GF();if(!p||!g)return;var pt=[p.pos.x/S,p.pos.z/S];var reg=null,cn=null,side=null;
  try{(g.geo.regions||[]).some(function(r){if(inBB(pt,r.bb)&&inMP(pt,r.mp)){reg=r;return true}});(g.geo.countries||[]).some(function(c){if(inBB(pt,c.bb)&&inMP(pt,c.mp)){cn=c;return true}});
    var st=g.store.state;for(var s in st){if(s==='ne')continue;if(Array.isArray(st[s])&&st[s].length&&inMP(pt,st[s])){side=s;break}}}catch(e){}
  var el=$('gf3d-loc');if(!el)return;var water=ground(p.pos.x,p.pos.z)<-.35;
  var t1=water?'Вода':(reg?(reg.ru||reg.id):(cn?cn.ru:'Территория'));var t2=water?'Плаваем 🏊':(cn?cn.ru:'');
  el.innerHTML='<b>'+esc(t1)+'</b>'+(t2?'<small>'+esc(t2)+'</small>':'')+(side&&!water?'<span class="ctl"><i style="background:'+(SIDECOL[side]||'#ccc')+'"></i>Контроль: '+esc(NAMES[side]||side)+'</span>':'')}


/* ---------- онлайн в 3D: другие игроки комнаты (интерполяция, эмоции, роли с сервера) ---------- */
var MP={peers:new Map(),es:0,lastEm:null,sendAt:0,inflight:false,lastFull:0,lookDirty:true,
  emote:function(id){this.lastEm=id;this.es++;this.sendAt=0},
  tick:function(now){var R=window.GFRoom;
    if(!R||!R.active||ident.kind!=='server'){if(this.peers.size)this.clear();return}
    var in3d=GF3D.active&&!!W3.player;var iv=in3d?(W3.player.speed>.5||W3.player.air?350:900):2000;
    if(this.inflight||now-this.sendAt<iv)return;this.sendAt=now;this.inflight=true;
    var g=GF(),side=g&&g.view?g.view.side:'',st;
    if(in3d){var p=W3.player;st={mode:'3d',x:p.pos.x/S,y:p.pos.z/S,z:p.pos.y,h:p.heading,sp:p.speed,an:p.air?'air':p.swim?'swim':p.run?'run':'',em:this.lastEm,es:this.es,side:side}}
    else st={mode:'2d',x:g.cam.cx,y:g.cam.cy,z:0,h:0,sp:0,em:this.lastEm,es:this.es,side:side};
    var full=this.lookDirty||now-this.lastFull>8000;if(full){this.lastFull=now;this.lookDirty=false}
    var self=this;api('pos3d',{code:R.code,s:st,full:full?1:0}).then(function(r){self.inflight=false;self.apply(r.players||[])}).catch(function(){self.inflight=false});
  },
  apply:function(list){var now=performance.now(),seen={},self=this;
    list.forEach(function(d){seen[d.uid]=1;var p=self.peers.get(d.uid);if(!p){p={uid:d.uid,snaps:[],info:{},es:d.es,ch:null,tag:null,tagKey:''};self.peers.set(d.uid,p)}
      p.snaps.push({t:now,x:d.x*S,y:d.y*S,z:d.z,h:d.h,sp:d.sp,an:d.an,mode:d.mode});if(p.snaps.length>12)p.snaps.shift();
      var prevEs=p.es;p.info=d;p.seen=now;
      if(d.es!==prevEs){p.es=d.es;if(d.em&&p.ch)playEmote(p.ch,d.em)}});
    this.peers.forEach(function(p,uid){if(!seen[uid]&&now-(p.seen||0)>6000)self.remove(uid)})},
  remove:function(uid){var p=this.peers.get(uid);if(!p)return;if(p.ch&&W3.scene){W3.scene.remove(p.ch.root);disposeObj(p.ch.root)}if(p.tag&&W3.scene){W3.scene.remove(p.tag);p.tag.material.map.dispose();p.tag.material.dispose()}this.peers.delete(uid)},
  clear:function(){var self=this;Array.from(this.peers.keys()).forEach(function(u){self.remove(u)})},
  render:function(dt){if(!W3.scene)return;var now=performance.now(),rt=now-650;
    this.peers.forEach(function(p){var d=p.info;if(!p.snaps.length)return;
      var lk=d.look&&d.look.color?Object.assign({},DEF_LOOK,d.look,{rainbow:d.role==='ADMIN'&&!!(d.look&&d.look.rainbow)}):Object.assign({},DEF_LOOK,{color:'#9aa0aa'});
      if(!p.ch){p.ch=makeCharacter(lk);p.ch.root.traverse(function(n){if(n.isMesh)n.castShadow=gfx.shadows>0});W3.scene.add(p.ch.root);p.lookKey=JSON.stringify(lk)}
      else{var k=JSON.stringify(lk);if(k!==p.lookKey){applyLook(p.ch,lk);p.lookKey=k}}
      // интерполяция между снимками
      var a=p.snaps[0],b=p.snaps[p.snaps.length-1];for(var i=0;i<p.snaps.length-1;i++){if(p.snaps[i].t<=rt&&p.snaps[i+1].t>=rt){a=p.snaps[i];b=p.snaps[i+1];break}}
      var u=b.t>a.t?clamp((rt-a.t)/(b.t-a.t),0,1):1;if(rt>b.t)u=1;
      var x=lerp(a.x,b.x,u),z=lerp(a.y,b.y,u);var dh=((b.h-a.h+Math.PI*3)%(Math.PI*2))-Math.PI;var hd=a.h+dh*u;
      var gy=ground(x,z),air=b.an==='air',swim=b.an==='swim'||gy<-.35;var y=b.mode==='3d'&&air?lerp(a.z,b.z,u):(swim?Math.max(gy,-.85):gy);
      var r=p.ch.root;if(!p.placed){r.position.set(x,y,z);p.placed=true}else{r.position.x=damp(r.position.x,x,12,dt);r.position.z=damp(r.position.z,z,12,dt);r.position.y=damp(r.position.y,y,14,dt)}
      r.rotation.y=b.mode==='3d'?hd:r.rotation.y;
      var spd=b.mode==='3d'?lerp(a.sp||0,b.sp||0,u):0;if(p.ch.emote&&spd>.5)p.ch.emote=null;
      animateChar(p.ch,{speed:spd,run:b.an==='run'&&spd>9,air:air,vy:air?(b.z-a.z):0,swim:swim,land:0,turn:0},dt);
      var key=(d.nick||'')+'|'+d.role+'|'+d.side+'|'+d.mode;if(key!==p.tagKey){p.tagKey=key;var tex=nametagTexture((d.nick||'Игрок')+(d.mode==='2d'?' · 2D':''),d.role==='ADMIN',d.side);
        if(!p.tag){p.tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));p.tag.renderOrder=10;p.tag.scale.set(2.6,1.02,1);W3.scene.add(p.tag)}else{p.tag.material.map.dispose();p.tag.material.map=tex}}
      p.tag.position.set(r.position.x,r.position.y+2.75,r.position.z);
      var dist=W3.player?Math.hypot(r.position.x-W3.player.pos.x,r.position.z-W3.player.pos.z):0;p.tag.visible=dist<gfx.draw*.5;
    })}
};
GF3D.mp=MP;
setInterval(function(){MP.tick(performance.now())},120);
/* ---------- главный цикл ---------- */
function frame(now){
  W3.raf=requestAnimationFrame(frame);if(!GF3D.active)return;
  var minDt=gfx.fps?1000/gfx.fps-1.5:0;if(now-W3.lastFrame<minDt)return;
  var dt=Math.min(.05,(now-(W3.lastFrame||now))/1000);W3.lastFrame=now;
  if(W3.dirtyTex&&now-W3.dirtyAt>250){W3.dirtyTex=false;if(refreshTerr()){redrawGlobalTex()}}
  stepPlayer(dt);stepCamera(dt);MP.render(dt);updateFx(dt);updateTiles(false);
  if(W3.waterTex){W3.waterTex.offset.x=(now*.000012)%1;W3.waterTex.offset.y=(now*.000008)%1}
  if(now-W3.lastLoc>600){W3.lastLoc=now;updateLoc();updateLabels();refreshNametag()}
  W3.renderer.render(W3.scene,W3.camera);
  W3.fpsAcc+=dt;W3.fpsN++;if(W3.fpsAcc>.5){var f=Math.round(W3.fpsN/W3.fpsAcc);W3.fpsAcc=0;W3.fpsN=0;var e=$('gf3d-fps');if(e)e.textContent=f+' FPS · '+gfx.preset.toUpperCase()}
}

/* ---------- ввод: клавиатура, мышь, тач ---------- */
var Joy={active:false,x:0,y:0,id:null,ox:0,oy:0};var Touch={run:false,jump:false};var drag={id:null,x:0,y:0},pinch=null,camPtrs=new Map();
function typingTarget(e){var t=e.target;return !!t&&(['INPUT','TEXTAREA','SELECT'].indexOf(t.tagName)>=0||t.isContentEditable)}
window.addEventListener('keydown',function(e){if(!GF3D.active)return;if(typingTarget(e))return;
  if(e.code==='Escape'){if(Wheel.open){Wheel.hide();e.stopImmediatePropagation();return}return}
  if(document.querySelector('#modal-root .scrim'))return;
  var game=['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','KeyE','KeyC','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','KeyF','KeyV','KeyB','KeyH','KeyP','KeyR','KeyL','Equal','Minus','Digit0'];
  if(game.indexOf(e.code)>=0||e.key==='/'){e.stopImmediatePropagation();e.preventDefault()}
  if(e.code==='KeyE'&&!e.repeat){Wheel.open?Wheel.hide():Wheel.show(true);return}
  if(Wheel.open&&/^Digit[1-8]$/.test(e.code)){Wheel.pick(+e.code.slice(5)-1);return}
  if(e.code==='KeyC'&&!e.repeat){Cust.show();return}
  W3.keys[e.code]=true},true);
window.addEventListener('keyup',function(e){if(!GF3D.active)return;if(e.code==='KeyE'&&Wheel.open&&Wheel.holdMode&&Wheel.hov!=null&&performance.now()-Wheel.at>250){Wheel.pick(Wheel.hov)}W3.keys[e.code]=false},true);
window.addEventListener('blur',function(){W3.keys={};Touch.run=false;Touch.jump=false});
function bindCanvasInput(cv){
  cv.addEventListener('contextmenu',function(e){e.preventDefault()});
  cv.addEventListener('pointerdown',function(e){cv.focus({preventScroll:true});camPtrs.set(e.pointerId,{x:e.clientX,y:e.clientY});try{cv.setPointerCapture(e.pointerId)}catch(_){}
    if(camPtrs.size===2){var a=Array.from(camPtrs.values());pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),dist:W3.cam.dist}}});
  cv.addEventListener('pointermove',function(e){var pp=camPtrs.get(e.pointerId);if(!pp)return;var dx=e.clientX-pp.x,dy=e.clientY-pp.y;pp.x=e.clientX;pp.y=e.clientY;
    if(camPtrs.size>=2&&pinch){var a=Array.from(camPtrs.values());var d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);W3.cam.dist=clamp(pinch.dist*pinch.d/Math.max(d,1),3,45);return}
    var sens=e.pointerType==='touch'?.0065:.0048;W3.cam.yaw-=dx*sens;W3.cam.pitch=clamp(W3.cam.pitch+dy*sens,-.15,1.35)});
  var up=function(e){camPtrs.delete(e.pointerId);if(camPtrs.size<2)pinch=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',function(e){e.preventDefault();W3.cam.dist=clamp(W3.cam.dist*Math.pow(1.0015,e.deltaY),3,45)},{passive:false});
}
function bindTouchUI(){
  var jz=$('gf3d-joy'),base=jz.querySelector('.base'),knob=jz.querySelector('.knob');
  function place(x,y){var r=jz.getBoundingClientRect();base.style.left=(x-r.left)+'px';base.style.top=(y-r.top)+'px'}
  function rest(){var r=jz.getBoundingClientRect();base.style.left='96px';base.style.top=(r.height-110)+'px';knob.style.transform='';base.style.opacity='.55'}
  jz.addEventListener('pointerdown',function(e){if(Joy.id!=null)return;Joy.id=e.pointerId;Joy.active=true;Joy.ox=e.clientX;Joy.oy=e.clientY;place(e.clientX,e.clientY);base.style.opacity='1';try{jz.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
  jz.addEventListener('pointermove',function(e){if(e.pointerId!==Joy.id)return;var dx=e.clientX-Joy.ox,dy=e.clientY-Joy.oy,l=Math.hypot(dx,dy),m=56;if(l>m){dx*=m/l;dy*=m/l}knob.style.transform='translate('+dx+'px,'+dy+'px)';Joy.x=dx/m;Joy.y=-dy/m;Touch.autoRun=l>m*1.6});
  var end=function(e){if(e.pointerId!==Joy.id)return;Joy.id=null;Joy.active=false;Joy.x=Joy.y=0;rest()};jz.addEventListener('pointerup',end);jz.addEventListener('pointercancel',end);
  setTimeout(rest,50);window.addEventListener('resize',function(){if(Joy.id==null)rest()});
  // свайпы камеры в остальной области делает сам canvas (мультитач поддержан)
  var bj=document.querySelector('#gf3d-btns .jump'),br=document.querySelector('#gf3d-btns .run'),be=document.querySelector('#gf3d-btns .emo');
  bj.addEventListener('pointerdown',function(e){Touch.jump=true;bj.classList.add('on');e.preventDefault()});var ju=function(){Touch.jump=false;bj.classList.remove('on')};bj.addEventListener('pointerup',ju);bj.addEventListener('pointercancel',ju);bj.addEventListener('pointerleave',ju);
  br.addEventListener('pointerdown',function(e){Touch.run=!Touch.run;br.classList.toggle('on',Touch.run);e.preventDefault()});
  be.addEventListener('click',function(){Wheel.open?Wheel.hide():Wheel.show(false)});
}

/* ---------- колесо эмоций ---------- */
var Wheel={open:false,page:0,hov:null,holdMode:false,at:0,el:null,
  show:function(hold){if(!W3.player)return;this.open=true;this.holdMode=hold;this.at=performance.now();this.hov=null;this.render();this.el.classList.add('on')},
  hide:function(){this.open=false;this.el.classList.remove('on')},
  items:function(){return EMOTES.filter(function(e){return Wheel.page?e.x:!e.x})},
  render:function(){var it=this.items(),n=it.length,html='<div class="ring">';it.forEach(function(e,i){var a=-Math.PI/2+i/n*Math.PI*2,r=38;var lk=!owned(e.id);html+='<button class="it'+(lk?' lock':'')+'" data-i="'+i+'" style="left:'+(50+Math.cos(a)*r)+'%;top:'+(50+Math.sin(a)*r)+'%"><span>'+e.i+'</span>'+esc(e.n)+(lk?'<small>🔒 '+GP.shop[e.id]+' GP</small>':'')+'</button>'});
    html+='<button class="mid">'+(this.page?'← Базовые':'Ещё ⟳')+'</button></div>';this.el.innerHTML=html;var self=this;
    this.el.querySelectorAll('.it').forEach(function(b){b.addEventListener('pointerenter',function(){self.hov=+b.dataset.i;self.el.querySelectorAll('.it').forEach(function(x){x.classList.toggle('hov',x===b)})});b.addEventListener('click',function(ev){ev.stopPropagation();self.pick(+b.dataset.i)})});
    this.el.querySelector('.mid').addEventListener('click',function(ev){ev.stopPropagation();self.page=self.page?0:1;self.hov=null;self.render()})},
  pick:function(i){var e=this.items()[i];if(e&&!owned(e.id)){buy(e.id,function(){Wheel.render()});return}this.hide();if(e&&W3.player){playEmote(W3.player.ch,e.id);MP.emote(e.id)}}
};

/* ---------- кастомизация персонажа ---------- */
var Cust={open:false,r:null,scene:null,cam:null,ch:null,raf:0,yaw:.5,dist:4.2,
  show:function(){if(this.open)return;var self=this;this.open=true;maybeReident();
    var root=$('modal-root');var scrim=document.createElement('div');scrim.className='scrim';scrim.id='gf3d-cust-scrim';
    scrim.innerHTML='<div class="modal glass gf3d-modal" role="dialog" aria-label="Character Customization"><header><h2>Character Customization</h2><button class="btn ghost" data-x aria-label="Закрыть">✕</button></header><div class="body"><div class="gf3d-cust"><div class="gf3d-prev"><canvas></canvas><div class="hint">Крути мышью или пальцем · колёсико / щипок — приблизить</div></div><div class="gf3d-side"></div></div></div><footer><button class="btn" data-reset>Сбросить</button><button class="btn primary" data-x>Готово</button></footer></div>';
    root.appendChild(scrim);this.scrim=scrim;
    scrim.addEventListener('click',function(e){if(e.target===scrim||e.target.closest('[data-x]'))self.hide();if(e.target.closest('[data-reset]')){var n=look.nick;look=Object.assign({},DEF_LOOK,{nick:n,extras:[]});self.changed()}});
    this.render();
    loadThree().then(function(){if(!self.open)return;self.initPreview(scrim.querySelector('.gf3d-prev canvas'))}).catch(function(){scrim.querySelector('.gf3d-prev .hint').textContent='3D-предпросмотр недоступен (нет WebGL/Three.js)'});
  },
  hide:function(){this.open=false;cancelAnimationFrame(this.raf);if(this.r){this.r.dispose();this.r=null}if(this.scrim)this.scrim.remove();this.scrim=null},
  changed:function(){saveLook();this.render();if(this.ch)applyLook(this.ch,look);if(W3.player)applyLook(W3.player.ch,look),W3.player.ch.root.traverse(function(n){if(n.isMesh)n.castShadow=gfx.shadows>0});refreshNametag()},
  render:function(){if(!this.scrim)return;var self=this,side=this.scrim.querySelector('.gf3d-side'),keep=side.scrollTop;
    var h='<div class="field"><label for="gf3d-nick">Никнейм</label><input id="gf3d-nick" type="text" maxlength="20" value="'+esc(look.nick)+'"></div>';
    h+='<h4>Цвет персонажа</h4><div class="gf3d-sw">';COLORS.forEach(function(c){h+='<button title="'+c[0]+'" data-c="'+c[1]+'" class="'+(!look.rainbow&&look.color.toLowerCase()===c[1]?'on':'')+'" style="background:'+c[1]+'"></button>'});
    h+='<button title="'+(ident.owner?'Rainbow — эксклюзив владельца':'Rainbow — доступен только владельцу GeoFront')+'" data-rainbow class="rainbow'+(look.rainbow?' on':'')+(ident.owner?'':' lock')+'"></button></div>';
    h+='<label class="gf3d-pick">Свой цвет <input type="color" id="gf3d-color" value="'+esc(look.color)+'"><span>'+esc(look.color.toUpperCase())+'</span></label>';
    if(!ident.owner)h+='<div class="gf3d-note">Радужный цвет Rainbow — эксклюзив владельца GeoFront. Его нельзя купить, получить или включить обычному игроку: доступ проверяет сервер, а не браузер.</div>';
    [['glasses','Очки'],['hat','Головные уборы'],['extra','Дополнительно']].forEach(function(cat){h+='<h4>'+cat[1]+'</h4><div class="gf3d-acc">';ACC[cat[0]].forEach(function(a){var on=cat[0]==='extra'?look.extras.indexOf(a[0])>=0:look[cat[0]]===a[0];var lk=!owned(a[0]);h+='<button data-cat="'+cat[0]+'" data-a="'+a[0]+'" class="'+(on?'on':'')+(lk?' lock':'')+'"><span>'+a[2]+'</span>'+esc(a[1])+(lk?'<em class="gp-price">🔒 '+GP.shop[a[0]]+' GP</em>':'')+'</button>'});h+='</div>'});
    h+='<h4>GeoPoints</h4><div class="gp-box"><div class="gp-bal"><b>'+(ident.kind==='server'?GP.gp:'—')+'</b><span>GP</span></div><div class="gp-sub">'+(ident.kind==='server'?'1 GP за минуту в онлайне, задания каждый день, достижения. Тратятся на аксессуары и эмоции — без платных кейсов.':'GeoPoints копятся в онлайн-аккаунте: войди по почте и паролю.')+'</div></div>';
    if(ident.kind==='server'){h+='<div class="gp-q">'+GP.quests.map(function(q){return '<div class="gp-qi'+(q.done?' done':'')+'"><span>'+(q.done?'✅':'⬜')+' '+esc(q.n)+'</span><em>'+(q.goal>1?(q.id==='online10'?Math.floor(q.p/60)+'/'+(q.goal/60)+' мин':q.p+'/'+q.goal)+' · ':'')+'+'+q.gp+' GP</em></div>'}).join('')+GP.ach.map(function(a){return '<div class="gp-qi ach'+(a.done?' done':'')+'"><span>'+(a.done?'🏆':'🔸')+' '+esc(a.n)+'</span><em>+'+a.gp+' GP</em></div>'}).join('')+'</div>'}
    h+='<div class="gf3d-note">Очки и головной убор — по одному, дополнительные аксессуары комбинируются. Внешность сохраняется '+(ident.kind==='server'?'в твоём аккаунте GeoFront':ident.kind==='claude'?'в твоём аккаунте':'в этом браузере — войди по почте, чтобы она хранилась в аккаунте')+'.</div>';
    side.innerHTML=h;side.scrollTop=keep;
    side.querySelector('#gf3d-nick').addEventListener('change',function(){look.nick=this.value;self.changed()});
    side.querySelectorAll('[data-c]').forEach(function(b){b.addEventListener('click',function(){look.color=b.dataset.c;look.rainbow=false;self.changed()})});
    side.querySelector('[data-rainbow]').addEventListener('click',function(){if(!ident.owner){toast('Rainbow доступен только владельцу GeoFront','warn');return}look.rainbow=!look.rainbow;self.changed()});
    side.querySelector('#gf3d-color').addEventListener('input',function(){look.color=this.value;look.rainbow=false;saveLook();if(self.ch)self.ch.mats.skin.color.set(look.color),self.ch.rainbow=false;if(W3.player){W3.player.ch.mats.skin.color.set(look.color);W3.player.ch.rainbow=false}this.nextElementSibling.textContent=this.value.toUpperCase()});
    side.querySelector('#gf3d-color').addEventListener('change',function(){self.changed()});
    side.querySelectorAll('[data-a]').forEach(function(b){b.addEventListener('click',function(){var cat=b.dataset.cat,a=b.dataset.a;if(!owned(a)){buy(a,function(){self.render()});return}if(cat==='extra'){var i=look.extras.indexOf(a);i>=0?look.extras.splice(i,1):look.extras.push(a)}else look[cat]=look[cat]===a?null:a;self.changed()})});
  },
  initPreview:function(cv){var self=this;var r=this.r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});if('outputColorSpace' in r)r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.shadowMap.enabled=true;
    var sc=this.scene=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(35,1,.1,50);
    sc.add(new THREE.HemisphereLight('#e6f0ff','#405070',1.4));var d=new THREE.DirectionalLight('#fff4e0',2.6);d.position.set(3,5,4);d.castShadow=true;d.shadow.mapSize.set(1024,1024);sc.add(d);var rim=new THREE.DirectionalLight('#9fc4ff',1.2);rim.position.set(-4,3,-4);sc.add(rim);
    var fl=new THREE.Mesh(new THREE.CircleGeometry(1.4,40),new THREE.MeshStandardMaterial({color:'#2a3b5e',roughness:.9}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;sc.add(fl);
    this.ch=makeCharacter(look);sc.add(this.ch.root);
    var ptrs=new Map(),pz=null;
    cv.addEventListener('pointerdown',function(e){ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});try{cv.setPointerCapture(e.pointerId)}catch(_){}if(ptrs.size===2){var a=Array.from(ptrs.values());pz={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),z:self.dist}}});
    cv.addEventListener('pointermove',function(e){var p=ptrs.get(e.pointerId);if(!p)return;var dx=e.clientX-p.x;p.x=e.clientX;p.y=e.clientY;if(ptrs.size>=2&&pz){var a=Array.from(ptrs.values());self.dist=clamp(pz.z*pz.d/Math.max(1,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)),2.2,7);return}self.yaw-=dx*.01;self.spin=0});
    var up=function(e){ptrs.delete(e.pointerId);if(ptrs.size<2)pz=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
    cv.addEventListener('wheel',function(e){e.preventDefault();self.dist=clamp(self.dist*Math.pow(1.0012,e.deltaY),2.2,7)},{passive:false});
    var last=performance.now(),idleT=0;
    function loop(now){if(!self.open)return;self.raf=requestAnimationFrame(loop);var dt=Math.min(.05,(now-last)/1000);last=now;
      var w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==Math.round(w*Math.min(devicePixelRatio,2))){r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(w,h,false);self.cam.aspect=w/Math.max(1,h);self.cam.updateProjectionMatrix()}
      idleT+=dt;if(idleT>6){idleT=0;playEmote(self.ch,['wave','dance','heart','celebrate','like'][Math.floor(Math.random()*5)])}
      animateChar(self.ch,{speed:0},dt);updatePreviewFx(dt);
      self.cam.position.set(Math.sin(self.yaw)*self.dist,1.25+self.dist*.12,Math.cos(self.yaw)*self.dist);self.cam.lookAt(0,1.05,0);r.render(sc,self.cam)}
    this.raf=requestAnimationFrame(loop);
  }
};
function updatePreviewFx(){/* эмоции в превью без частиц сцены */}

/* ---------- настройки графики (модал) ---------- */
function gfxModal(){
  var root=$('modal-root');var s=document.createElement('div');s.className='scrim';
  var row=function(id,label,hint,opts){return '<div class="set-row"><div><b>'+label+'</b><small>'+hint+'</small></div><select data-k="'+id+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(String(gfx[id])===String(o[0])?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div>'};
  s.innerHTML='<div class="modal glass gf3d-gfx" role="dialog" aria-label="Графика"><header><h2>Графика 3D</h2><button class="btn ghost" data-x>✕</button></header><div class="body">'+
    '<div class="gf3d-presets">'+['low','medium','high','ultra'].map(function(p){return '<button data-p="'+p+'" class="'+(gfx.preset===p?'on':'')+'">'+p[0].toUpperCase()+p.slice(1)+'</button>'}).join('')+'</div>'+
    row('shadows','Качество теней','Мягкие тени от персонажей, деревьев и домов',[[0,'Выкл'],[1024,'Низкое'],[2048,'Высокое'],[4096,'Ультра']])+
    row('draw','Дальность прорисовки','Туман скрывает дальние объекты',[[2400,'Близко'],[4200,'Средняя'],[7000,'Далеко'],[11000,'Очень далеко']])+
    row('water','Качество воды','Блики и рябь на воде',[[0,'Простая'],[1,'Средняя'],[2,'Красивая']])+
    row('aa','Сглаживание','Убирает «лесенки» на краях',[[0,'Выкл'],[1,'Вкл (MSAA)']])+
    row('decor','Декоративные объекты','Плотность деревьев и камней',[[.3,'Мало'],[.55,'Средне'],[.8,'Много'],[1,'Максимум']])+
    row('scale','Разрешение рендеринга','Ниже — быстрее на слабых телефонах',[[.6,'60%'],[.7,'70%'],[.85,'85%'],[1,'100%'],[1.25,'125%']])+
    row('fps','Ограничение FPS','Экономит батарею',[[30,'30'],[60,'60'],[120,'120'],[0,'Без лимита']])+
    '<p class="gf3d-note">Цель — стабильные 30 FPS на слабых телефонах и 60 FPS на мощных устройствах. Ближний рельеф грузится по частям (LOD-тайлы), деревья и дома — инстансами, невидимое отсекается камерой.</p></div><footer><button class="btn primary" data-x>Готово</button></footer></div>';
  root.appendChild(s);
  s.addEventListener('click',function(e){if(e.target===s||e.target.closest('[data-x]'))s.remove();var p=e.target.closest('[data-p]');if(p){var oldAA=gfx.aa;setPreset(p.dataset.p);s.remove();applyGfx(oldAA);gfxModal()}});
  s.querySelectorAll('select').forEach(function(sel){sel.addEventListener('change',function(){var oldAA=gfx.aa;var k=sel.dataset.k;gfx[k]=+sel.value;gfx.preset='custom';
    if(k==='decor'||k==='shadows'){/* rebuild */}LS.set('gf3d_gfx',gfx);applyGfx(oldAA);s.querySelectorAll('[data-p]').forEach(function(b){b.classList.remove('on')})})});
}
function applyGfx(oldAA){if(!W3.built)return;
  if(gfx.preset==='custom'){/* оставляем радиус/текстуры текущими */if(!gfx.radius)gfx.radius=1;if(!gfx.tex)gfx.tex=1024;if(!gfx.seg)gfx.seg=44;if(!gfx.gseg)gfx.gseg=180}
  if(oldAA!==gfx.aa)makeRenderer();
  var r=W3.renderer;r.shadowMap.enabled=gfx.shadows>0;r.shadowMap.type=gfx.shadows>=2048?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
  var sun=W3.sun;sun.castShadow=gfx.shadows>0;if(gfx.shadows){if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}sun.shadow.mapSize.set(gfx.shadows,gfx.shadows);var c=sun.shadow.camera;c.left=-45;c.right=45;c.top=45;c.bottom=-45;c.near=1;c.far=320;c.updateProjectionMatrix()}
  W3.scene.fog.near=gfx.draw*.35;W3.scene.fog.far=gfx.draw;W3.camera.far=gfx.draw*1.05;W3.camera.updateProjectionMatrix();
  W3.clouds.children.forEach(function(c){var rad=gfx.draw*.75;c.position.set(Math.cos(c.userData.ang)*rad,gfx.draw*.13,Math.sin(c.userData.ang)*rad)});
  buildWater();clearTiles();buildCities();buildGlobalTerrain();
  if(W3.player)W3.player.ch.root.traverse(function(n){if(n.isMesh)n.castShadow=gfx.shadows>0});
  resize();
  // материалы под новый уровень теней требуют перекомпиляции
  W3.scene.traverse(function(o){if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){m.needsUpdate=true})}});
}

/* ---------- UI: кнопки, HUD, переключение 2D/3D ---------- */
function buildUI(){
  var app=$('app');if(!app||$('gf3d-root'))return;
  var root=document.createElement('div');root.id='gf3d-root';
  root.innerHTML='<div id="gf3d-hud">'+
    '<div id="gf3d-loc" class="hud-card glass"><b>3D-мир GeoFront</b><small>Загрузка…</small></div>'+
    '<div id="gf3d-tools" class="hud-card glass"><button data-act="emote" title="Эмоции (E)">😊</button><button data-act="cust" title="Персонаж (C)">👕</button><button data-act="gfx" title="Графика">⚙️</button></div>'+
    '<div id="gf3d-help" class="hud-card glass"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>ходьба</span><span><kbd>Shift</kbd>бег</span><span><kbd>Space</kbd>прыжок</span><span><kbd>E</kbd>эмоции</span><span>мышь — камера · колёсико — дистанция</span></div>'+
    '<div id="gf3d-fps"></div>'+
    '<div id="gf3d-joy"><div class="base"><div class="knob"></div></div></div>'+
    '<div id="gf3d-btns"><button class="emo" aria-label="Эмоции">😊</button><button class="run" aria-label="Бег">БЕГ</button><button class="jump" aria-label="Прыжок">ПРЫЖОК</button></div>'+
    '</div><div id="gf3d-wheel"></div>';
  var map=$('map');map.parentNode.insertBefore(root,map.nextSibling);W3.root=root;
  if(isTouch)root.classList.add('gf3d-touch');
  Wheel.el=$('gf3d-wheel');Wheel.el.addEventListener('click',function(e){if(e.target===Wheel.el)Wheel.hide()});
  Wheel.el.addEventListener('pointermove',function(e){if(!Wheel.open)return;var r=Wheel.el.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);if(Math.hypot(dx,dy)<50)return;var n=Wheel.items().length;var a=(Math.atan2(dy,dx)+Math.PI/2+Math.PI*2+Math.PI/n)%(Math.PI*2);var i=Math.floor(a/(Math.PI*2)*n)%n;Wheel.hov=i;Wheel.el.querySelectorAll('.it').forEach(function(x){x.classList.toggle('hov',+x.dataset.i===i)})});
  root.querySelector('#gf3d-tools').addEventListener('click',function(e){var b=e.target.closest('[data-act]');if(!b)return;var a=b.dataset.act;if(a==='emote')Wheel.open?Wheel.hide():Wheel.show(false);if(a==='cust')Cust.show();if(a==='gfx')gfxModal()});
  bindTouchUI();
  var fade=document.createElement('div');fade.id='gf3d-fade';fade.innerHTML='<div class="ld"><span>Переключение…</span><small></small><div class="bar3"><b></b></div></div>';app.appendChild(fade);
  // кнопка 2D/3D и «Персонаж» в верхней панели
  var brand=document.querySelector('#topbar .brand');
  if(brand){var wrap=document.createElement('div');wrap.className='gf3d-top';var b=document.createElement('button');b.id='gf3d-toggle';b.className='btn gf3d-mode-btn';b.title='Переключить 2D / 3D (без перезахода)';b.innerHTML='<span class="m3">3D</span><span class="lbl2">Мир</span>';b.addEventListener('click',toggle);wrap.appendChild(b);
    var c=document.createElement('button');c.id='gf3d-cust-btn';c.className='btn ghost';c.title='Character Customization';c.innerHTML='<span>👕</span>';c.addEventListener('click',function(){Cust.show()});wrap.appendChild(c);brand.parentNode.insertBefore(wrap,brand.nextSibling)}
  var hm=$('main-menu');if(hm){var resume=$('mm-resume');
    var b3=document.createElement('button');b3.className='hx-mbtn hx-gold';b3.id='mm-3d';b3.innerHTML='<b>3D-мир</b><small>открытый мир, персонаж, эмоции</small>';
    b3.addEventListener('click',function(ev){ev.stopPropagation();var r=$('mm-resume');var go=(r&&!r.hidden)?r:hm.querySelector('[data-go="single"]');if(go)go.click();setTimeout(function(){if(!GF3D.active)toggle()},300)});
    var bc=document.createElement('button');bc.className='hx-mbtn';bc.id='mm-char';bc.innerHTML='<b>Персонаж</b><small>цвет, очки, шапки, аксессуары</small>';bc.addEventListener('click',function(ev){ev.stopPropagation();Cust.show()});
    var single=hm.querySelector('[data-go="single"]');if(single){single.after(b3)}else hm.prepend(b3);var st=hm.querySelector('[data-go="settings"]');if(st)st.before(bc);else hm.appendChild(bc)}
  var card=document.querySelector('#gf-menu .gfm-card');if(card){var m=document.createElement('button');m.id='gfm-char';m.className='gfm-btn';m.textContent='ПЕРСОНАЖ';m.addEventListener('click',function(){Cust.show()});card.appendChild(m);
    var m3=document.createElement('button');m3.className='gfm-btn';m3.textContent='ИГРАТЬ В 3D';m3.addEventListener('click',function(){var pl=$('gfm-play');if(pl)pl.click();setTimeout(function(){if(!GF3D.active)toggle()},350)});card.insertBefore(m3,card.querySelector('#gfm-settings'))}
  window.addEventListener('resize',resize);
}
function setFade(on,text,sub,prog){var f=$('gf3d-fade');if(!f)return;f.classList.toggle('on',!!on);if(text!=null)f.querySelector('.ld span').textContent=text;if(sub!=null)f.querySelector('.ld small').textContent=sub;var bar=f.querySelector('.bar3');bar.style.display=prog==null?'none':'block';if(prog!=null)bar.firstChild.style.width=Math.round(prog*100)+'%'}
function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
var busy=false,lastExit=null;
function toggle(){if(busy)return;GF3D.active?exit3D():enter3D()}
function enter3D(){
  maybeReident();
  var g=GF();if(!g||!g.store){toast('Карта ещё загружается…','warn');return}
  busy=true;setFade(true,'Строим 3D-мир…',W3.built?'':'Загружаем Three.js и рельеф',W3.built?null:.1);
  var first=!W3.built;
  wait(380).then(function(){return first?loadThree().then(function(){setFade(true,null,'Рельеф и вода',.35);return wait(30)}).then(buildMap):null})
  .then(function(){if(first){setFade(true,null,'Территории, города, деревья',.6);return wait(30).then(function(){makeRenderer();refreshTerr();buildScene();W3.built=true;
      g.store.on&&g.store.on('change',function(){W3.dirtyTex=true;W3.dirtyAt=performance.now()});}) }})
  .then(function(){
    // быстрое перемещение: если 2D-карту сдвинули — появляемся в центре
    if(!W3.player)makePlayer();else if(lastExit&&g.cam&&Math.hypot(g.cam.cx-lastExit[0],g.cam.cy-lastExit[1])>25){var sp=spawnPoint();W3.player.pos.set(sp[0],ground(sp[0],sp[1]),sp[1]);W3.player.vy=0}
    refreshTerr();W3.dirtyTex=true;W3.dirtyAt=0;
    document.getElementById('app').classList.add('gf3d');GF3D.active=true;resize();updateTiles(true);
    var t=$('gf3d-toggle');if(t)t.querySelector('.m3').textContent='2D';
    if(!W3.raf)W3.raf=requestAnimationFrame(frame);W3.lastFrame=0;
    setFade(true,null,'Готово',1);return wait(120)})
  .then(function(){setFade(false);busy=false;try{W3.canvas.focus({preventScroll:true})}catch(e){}if(first)toast('Добро пожаловать в 3D! WASD — ходить, Shift — бег, E — эмоции')})
  .catch(function(err){console.error(err);busy=false;setFade(false);document.getElementById('app').classList.remove('gf3d');GF3D.active=false;toast('3D не запустился: '+(err&&err.message||err)+'. Нужен WebGL.','err')});
}
function exit3D(){
  busy=true;setFade(true,'Возврат в 2D…','',null);
  wait(330).then(function(){var g=GF();GF3D.active=false;Wheel.hide();W3.keys={};document.getElementById('app').classList.remove('gf3d');
    var t=$('gf3d-toggle');if(t)t.querySelector('.m3').textContent='3D';
    if(g&&g.cam&&W3.player){var wx=W3.player.pos.x/S,wy=W3.player.pos.z/S;var s=Math.max(g.cam.s,Math.pow(2,7.2)*256/65536);var sm=g.cam.smooth;g.cam.smooth=false;g.cam.flyTo(wx,wy,s);g.cam.smooth=sm;lastExit=[g.cam.cx,g.cam.cy];try{g.renderer.invalidate()}catch(e){}}
    try{window.dispatchEvent(new Event('resize'))}catch(e){}
    return wait(60)}).then(function(){setFade(false);busy=false});
}
GF3D.toggle=toggle;GF3D.customize=function(){Cust.show()};GF3D.graphics=gfxModal;GF3D.emote=function(id){if(W3.player){playEmote(W3.player.ch,id);MP.emote(id)}};GF3D.state=function(){return{active:GF3D.active,owner:ident.owner,look:look,gfx:gfx,player:W3.player?{x:W3.player.pos.x/S,y:W3.player.pos.z/S}:null}};

function boot(){buildUI();initIdentity();}
var tries=0;(function wait4(){if(window.GeoFront&&window.__xt&&$('map')){boot()}else if(tries++<200){setTimeout(wait4,100)}})();
})();
