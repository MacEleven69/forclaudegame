try{if(top!==self)top.location.replace(self.location.href)}catch(e){document.documentElement.style.display='none'}
/* the address stays ashwake.xyz: everything here is loaded from <base href> */
try{if(/^\/beta\/(index\.html)?$/.test(location.pathname)&&/^https?:$/.test(location.protocol))history.replaceState(null,'','/'+location.hash)}catch(e){}
(function(){
 function maint(msg){var d=document.createElement('div');d.id='bt-maint';var i=document.createElement('div');
  i.textContent=msg||'The desktop version is down for maintenance.';var br=document.createElement('br');var a=document.createElement('a');
  a.href='../?v=now';a.textContent='Play the phone version';a.style.cssText='display:inline-block;margin-top:20px;font:700 16px sans-serif;color:#f0b43c';
  i.append(br,a);d.append(i);document.body.append(d)}
 function start(){var s=document.createElement('script');s.src='app.js?b13';s.onerror=function(){maint('The desktop version did not load.')};s.onload=function(){if(document.readyState!=='loading')document.dispatchEvent(new Event('DOMContentLoaded'))};document.body.append(s)}
 /* KILL SWITCH: beta/disabled.json {"disabled":true,"message":"..."} is checked before any game code runs. Absent/404 or unreadable = run. */
 fetch('disabled.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(j){
  if(j&&j.disabled){maint(typeof j.message==='string'?j.message.slice(0,200):null)}else start()});
})();