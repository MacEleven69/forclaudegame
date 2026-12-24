/* The Under on the desktop beta: the way in (Home and Missions), the full-screen overlay, and the bridge to the engine.
Loaded by one script tag in index.html, before boot.js, and does nothing until window.DESK exists. app.js is not touched.
The mode itself (under/, about 1 MB) loads only when a player goes in, inside its own same-origin frame. That keeps its
keys, styles and globals apart from the desktop, and leaving throws the whole frame away: loops, timers and sound with it.
Nothing here writes to the save, holds a token or opens a connection: calls go through the engine's own signed-in client. */
(function(){
'use strict';
const DIR='under/',CITY=12;
/* the game's own numbers (index.html): lowest mission level of each region, its vehicle in S.v, and needAt(level) at the
   level the area is balanced around (22, 40, 65, 95). test/page checks these against index.html. */
const AREA={city:{lv:CITY,need:240},coast:{lv:30,v:'boat',need:725},north:{lv:54,v:'plane',need:1297},relay:{lv:82,v:'rocket',need:2240}};
const TWO={axe:1,bat:1,sign:1,saw:1,rifle:1,xbow:1,sawn:1,greatsword:1,sledge:1,pick:1,lance:1,pump:1,cbow:1,harpoon:1,flamer:1,rail:1};
const OFF={binlid:1,cardoor:1,riotshield:1,flare:1,lantern:1,tknives:1};
let D=null,ov=null,fr=null,seq=0,prev='home',first=null,payT=0,was='';
const L=()=>window.LIVE||null,obj=o=>o&&typeof o==='object'?o:{},num=v=>Number.isFinite(+v)?+v:0;
const st=()=>{try{return L().engineState()}catch(e){return null}};
const lvl=()=>{const l=L();return l&&l.state==='live'?Math.floor(num(obj(l.save).lv)):0};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const btn=(x,fn,gold)=>{const b=el('button','dk-btn'+(gold?' gold':''),x);b.type='button';b.onclick=fn;return b};

/* ---------- who goes down: from the save, read only ---------- */
function facts(){
 const S=obj((st()||{}).save),eq=obj(S.eq),W=fr&&fr.contentWindow.DG?fr.contentWindow.DG.WEAPONS:null,known=b=>typeof b==='string'&&(W?Object.prototype.hasOwnProperty.call(W,b):true);
 const owned=[...new Set([eq.w,eq.o].concat(Array.isArray(S.bag)?S.bag:[]).map(i=>obj(i).b).filter(b=>known(b)&&(W?1:TWO[b]||OFF[b])))];
 const main=b=>known(b)&&!OFF[b],w=main(obj(eq.w).b)?eq.w.b:owned.find(main)||'crowbar',o=!TWO[w]&&known(obj(eq.o).b)?eq.o.b:null;
 if(!owned.includes(w))owned.unshift(w);
 let p=0;try{p=num(D.phonePower())}catch(e){}
 const power={},open={};for(const r in AREA){const a=AREA[r];power[r]=Math.round(Math.max(.6,Math.min(1.5,Math.sqrt(p/a.need)))*100)/100;open[r]=num(S.lv)>=a.lv&&(!a.v||!!obj(S.v)[a.v])}
 /* what to do about a locked area */
 const need={city:'Opens at level '+CITY};for(const[r,x]of[['coast','Build the trawler first'],['north','Build the crop duster first'],['relay','Build the relay lifter first']])need[r]=obj(S.v)[AREA[r].v]?'Opens at level '+AREA[r].lv:x;
 return{w,o,owned,power,open,need,collect:!!L().has('underpay'),name:String(S.name||'Survivor').slice(0,24),look:look(S,eq),mute:!!S.mute}}

/* how the survivor looks: skin, hair, hair colour, face, sex, coat colour and the jacket worn over it (drawn by dg_cos_wear.js) */
function look(S,eq){const k=obj(S.look),n=v=>Math.max(0,num(v)|0),w=v=>typeof v==='string'?v.slice(0,12):'';return S.look?{skin:n(k.skin),hair:n(k.hair),coat:n(k.coat),style:w(k.style),face:w(k.face),sex:w(k.sex),body:w(obj(eq.a).b),key:D.meKey?D.meKey():'',art:o=>D.meArt?D.meArt(o):null}:null}

/* ---------- the server, through the engine's own client ---------- */
async function call(name,args){
 if(!/^under_[a-z_]+$/.test(name))throw new Error('not an Under call: '+name);
 const s=st(),w=L()._frame&&L()._frame().contentWindow;
 if(!s||!s.signedIn||!w||!w.claude||!w.claude.use)return{ok:false,why:'signin'};
 const db=await w.claude.use('db');if(!db||typeof db.rpc!=='function')return{ok:false,why:'signin'};
 try{const r=await db.rpc(name,args||{});if(!r||typeof r!=='object')throw new Error('empty answer');if(r.ok)note(r);return r}
 catch(e){const c=String(e&&e.code||''),m=String(e&&e.message||e);
  if(c==='PGRST202'||c==='42883'||/could not find the function/i.test(m))return{ok:false,why:'closed'};
  if(c==='PGRST301'||c==='PGRST303'||c==='42501'||/jwt/i.test(m))return{ok:false,why:'signin'};
  throw e}}
/* what the mode is given. The first under_state was already asked for at the door, so hand that one over. */
/* a mode that has been left may still send what closes its own trip, but nothing else: an under_state from it would end the next trip */
const line=f=>async(name,args)=>{if(fr!==f&&name!=='under_clear'&&name!=='under_end')return new Promise(()=>{});return rpc(name,args)};
async function rpc(name,args){
 if(name==='under_state'&&first){const f=first;first=null;if(Date.now()-f.at<15000)return f.r}
 return call(name,args)}
/* scrap and gear wait on the server until the phone game collects them (its action "underpay"). Resolves once it had time to. */
function pay(){clearTimeout(payT);return new Promise(y=>{payT=setTimeout(()=>{try{if(L().has('underpay'))L().act('underpay')}catch(e){}setTimeout(y,2500)},400)})}
/* something from last time is still on its way out (dg_back.js keeps it here): then under_state must wait, it would close that trip */
const unsent=()=>{try{const q=JSON.parse(localStorage.getItem('ashwake.under.out'));return Array.isArray(q)&&q.length>0}catch(e){return false}};

/* ---------- overlay ---------- */
const late=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
function say(title,text,acts){if(!ov)return;ov.querySelector('.un-card')?.remove();const c=el('div','un-card'),h=el('h2',null,title);h.id='un-t';c.append(h,el('p',null,text));
 if(acts){const a=el('div','un-acts');a.append(...acts);c.append(a)}c.tabIndex=-1;ov.append(c);(c.querySelector('button')||c).focus({preventScroll:true})}
const back=()=>btn('Back to camp',close);
/* the page may still think it is signed in (the server just said it is not): sign out through the engine first, or the reload comes straight
   back here. The engine reloads its own frame once it is signed out, so wait for that before reloading the page. */
let going=0;async function toSignIn(){if(going)return;going=1;SAY.load();
 try{const l=L();if((st()||{}).signedIn&&l.has('signout')){const f=l._frame&&l._frame();const gone=new Promise(y=>{if(f)f.addEventListener('load',y,{once:true});else setTimeout(y,1500)});l.act('signout');await late(gone,8000)}}catch(e){}
 location.reload()}
const SAY={
 signin:()=>say('Sign in to go down','What you light up and find down there is kept on your account, so The Under needs one. Sign in on the front page, then come back here.',[btn('Go to sign in',toSignIn,1),back()]),
 closed:t=>say('The Under is not open yet',t||'The ladder is still bolted shut. Check back soon.',[back()]),
 offline:()=>say('No connection','The Under could not be reached. Nothing was spent.',[btn('Try again',enter,1),back()]),
 load:()=>say('The Under','Finding the ladder…',[back()])};
function open(){
 if(ov||!D||!L()||L().state!=='live')return;
 if(lvl()<CITY){D.toast('The Under opens at level '+CITY+'.');return}
 prev=L()._cur&&L()._cur!=='under'?L()._cur:'home';ov=el('div','un-ov');ov.id='un-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','The Under');
 document.body.append(ov);try{D.tip.hide()}catch(e){}
 D.go('under'); /* an empty view, so the camp and the map stop drawing underneath */
 const r=document.getElementById('dk-root');if(r)r.inert=true;document.documentElement.classList.add('un-on');enter()}
async function enter(){
 const my=++seq,on=()=>ov&&my===seq;drop();SAY.load();
 try{
  /* KILL SWITCH: beta/under/disabled.json {"disabled":true,"message":"..."}. Absent or unreadable = open. */
  const j=await late(fetch(DIR+'disabled.json',{cache:'no-store'}).then(r=>r.ok?r.json():null),5000).catch(()=>null);if(!on())return;
  if(j&&j.disabled)return SAY.closed(typeof j.message==='string'?j.message.slice(0,200):'');
  if(!(st()||{}).signedIn)return SAY.signin();
  let r=null;if(!unsent()){r=await late(call('under_state',{}),15000);if(!on())return;
  if(!r.ok)return r.why==='signin'?SAY.signin():r.why==='closed'?SAY.closed():SAY.offline()}
  first=r&&{at:Date.now(),r};const pd=obj(obj(r&&r.s).pending);if(num(pd.scrap)>0||(pd.gear||[]).length)pay(); /* left over from last time */
  const f=fr=el('iframe','un-fr');f.title='The Under';f.src=DIR+'index.html?b14';
  const up=new Promise((y,n)=>{f.onload=y;f.onerror=n});ov.append(f);await late(up,30000);if(!on())return;
  const w=f.contentWindow,G=w.DG;if(!G||!G.game||!w.UNDER)throw new Error('The Under did not load');
  if(!G.BACK||typeof G.BACK.live!=='function')return drop(),SAY.closed(); /* never the practice version on a real account */
  const pl=facts();was=JSON.stringify(pl);G.BACK.live(line(f),{player:pl,onpay:()=>{const q=pay();return fr===f?q:new Promise(()=>{})},onleave:close,onblock:why=>{if(why==='signin')setTimeout(()=>{if(fr===f){drop();SAY.signin()}},0)}});
  G.game.mount(w.document.getElementById('app'));door(w);
  ov.querySelector('.un-card')?.remove();f.classList.add('on');w.focus();const q=w.document.querySelector('.dg-root');q&&q.focus({preventScroll:true});
  if(pl.mute)mute(w)
 }catch(e){if(on()){try{console.warn('[under]',e)}catch(x){}drop();SAY.offline()}}}
/* Esc in the mode's own menu leaves (it has a Leave button too); anywhere else Esc belongs to the mode */
function door(w){w.addEventListener('keydown',e=>{const q=c=>{const n=w.document.querySelector(c);return!!n&&!n.hidden};
 if(e.code==='Escape'&&!e.repeat&&!e.defaultPrevented&&!w.DG.game.G&&q('.dg-menu')&&!q('.dg-bag')){e.preventDefault();close()}})}
/* sound is off in the save: press the mode's own sound button once its menu is up */
function mute(w,n){if(!ov||!fr||fr.contentWindow!==w)return;const m=w.document.querySelector('.dg-menu [data-d="mute"]');if(m){if(/on$/.test(m.textContent.trim()))m.click()}else if((n|0)<50)setTimeout(()=>mute(w,(n|0)+1),200)}
/* throw the frame away, but let a trip that is still open be closed on the server first */
function drop(){const f=fr;fr=null;first=null;if(!f)return;f.onload=null;f.classList.remove('on');
 let p=null;try{p=f.contentWindow.UNDER.shut()}catch(e){}
 f.style.display='none';late(Promise.resolve(p),6000).catch(()=>{}).then(()=>f.remove())}
/* the overlay goes at once; its frame may need a moment more, out of sight (moving a frame would reload it) */
function later(o){o.removeAttribute('id');const t=setInterval(()=>{if(!o.querySelector('iframe')){clearInterval(t);o.remove()}},100)}
function close(){if(!ov)return;seq++;const o=ov;ov=null;drop();
 o.classList.add('un-gone');later(o);const r=document.getElementById('dk-root');if(r)r.inert=false;document.documentElement.classList.remove('un-on');
 if(L()._cur==='under')D.go(D.views[prev]?prev:'home');window.focus()}
/* the desktop's one-letter shortcuts must not fire behind the overlay (this file loads first, so this listener runs first) */
for(const n of['keydown','keyup'])window.addEventListener(n,e=>{if(!ov)return;e.stopImmediatePropagation();
 if(fr&&fr.classList.contains('on')){if(!ov.contains(e.target))try{fr.contentWindow.focus()}catch(x){}}
 else if(n==='keydown'&&e.key==='Escape'){e.preventDefault();close()}
 else if(n==='keydown'&&e.key==='Tab'){const b=[...ov.querySelectorAll('button')],i=b.indexOf(document.activeElement);if(b.length){e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus()}}},true);

/* ---------- the way in ---------- */
/* words on the entry: what the last answer from the server said. Never asked for on its own (under_state closes an open trip), so it is
   kept in this browser, per account, and a new day only says that there are runs. */
const SEEN='ashwake.under.seen',day=()=>new Date().toDateString(),who=()=>String((st()||{}).uid||'');
let lastV='home';
let near={runs:0,light:0,ring:null};
function note(r){const s=obj(r&&r.s),q=obj(r);for(const[k,f]of[['runs','cans'],['light','light'],['ring','ring']]){const v=s[f]!=null?s[f]:q[f];if(Number.isFinite(v))near[k]=v}
 try{localStorage.setItem(SEEN,JSON.stringify({u:who(),d:day(),...near}))}catch(e){}}
function words(){let m=null;try{m=JSON.parse(localStorage.getItem(SEEN))}catch(e){}
 if(!m||!m.u||m.u!==who())return['Go below','Light up the tunnels'];
 const n=num(m.runs)|0,l=num(m.light)|0,ring=m.ring==null?'':Math.max(0,Math.min(6,m.ring|0))+' of 6 to the next crate';
 const a=m.d!==day()?'New runs':n>0?n+(n===1?' run left':' runs left'):l>0?l+(l===1?' place left':' places left'):'Out of runs';
 return[a,ring||a,ring?a+', '+ring:a]}
function tile(){const b=el('button','dk-shell-tile un-in');b.type='button';b.style.setProperty('--c','#9bb85a');b.innerHTML='<span class="dk-px">'+D.px('th_dungeon','#9bb85a')+'</span>';b.append(el('b',null,'The Under'),el('small',null,words()[0]));b.onclick=e=>{e.stopPropagation();open()};return b}
function row(){const f=document.createDocumentFragment(),h=el('div','world-rgh un-in');h.append(el('b',null,'The Under'),el('small',null,'computer only'));
 const b=el('button','world-row un-in');b.type='button';b.innerHTML='<span class="dk-px world-rg">'+D.px('th_dungeon','#9bb85a')+'</span>';const s=el('span','world-rn');const t=words();b.title=t[2]||t[1];s.append(el('b',null,'The Under'),el('small',null,t[1]));if(t[2]&&t[2]!==t[0])h.lastChild.textContent=t[0];b.append(s);b.onclick=e=>{e.stopPropagation();open()};f.append(h,b);return f}
function place(){if(lvl()<CITY)return;
 for(const t of document.querySelectorAll('.dk-hm-tiles')){if(!t.firstChild)continue;
  if(!t.querySelector('.un-in')){const m=t.querySelector('[data-act="go:world"]');m?m.after(tile()):t.prepend(tile())}
  }
 for(const w of document.querySelectorAll('.world-rows'))if(w.firstChild&&!w.querySelector('.un-in'))w.prepend(row())}
/* both lists rewrite themselves whenever a number in them changes: watch the ones on screen and add the way in before it is painted */
const lists=new MutationObserver(place);
function watch(){lists.disconnect();for(const e of document.querySelectorAll('.dk-hm-tiles,.world-rows'))lists.observe(e,{childList:true});place()}

function start(){D=window.DESK;const c=el('style');c.id='un-css';c.textContent=`
.un-ov{position:fixed;inset:0;z-index:9095;background:#050605;display:flex;align-items:center;justify-content:center;font:500 17px/1.45 var(--ui,sans-serif);color:#e8e2d0}
.un-fr{position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden}.un-fr.on{visibility:visible}
.un-card{position:relative;width:min(500px,90vw);background:#141513;border:2px solid #5a5e54;padding:26px 28px;outline:0}
.un-card h2{margin:0 0 8px;font:700 32px/1.1 var(--logo,sans-serif);color:#f0b43c}.un-card p{margin:0}
.un-acts{display:flex;gap:10px;margin-top:20px}.un-acts .dk-btn{padding:10px 18px;font-size:16px}
.un-ov .dk-btn:focus-visible{outline:2px solid #f0b43c;outline-offset:2px}
.dk-hm-tiles .un-in b{white-space:nowrap;font-size:12.5px;letter-spacing:-.01em}.dk-hm-tiles .un-in .dk-px{display:block;width:40px;height:40px;padding:2px}
.un-gone{display:none}
html.un-on #dk-root{visibility:hidden!important}`;document.head.append(c);
 D.view('under',{title:'The Under',icon:'th_dungeon',mount(){if(!ov)setTimeout(()=>{if(!ov){L()._cur=lastV;open();L()._cur='under';if(!ov)D.go(lastV)}},0)},unmount(){}});D.on('went',n=>{if(n!=='under'&&n!=='__live_refresh')lastV=n});
 D.on('went',watch);D.on('state',()=>{place();if(ov&&fr&&fr.classList.contains('on'))try{const G=fr.contentWindow.DG;if(!G.game.G){const p=facts(),j=JSON.stringify(p);if(j!==was){was=j;G.BACK.setPlayer(p)}}}catch(e){}});watch();
 window.UNDERGATE={open,close,facts,get on(){return!!ov},get frame(){return fr}}}
const iv=setInterval(()=>{if(window.DESK&&window.LIVE&&DESK.views&&DESK.views.home&&DESK.views.under===undefined){clearInterval(iv);start()}},200);
})();
