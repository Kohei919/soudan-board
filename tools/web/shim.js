/* GitHub Pages版：claude.ai の db / user の代わりに、このブラウザ内に保存する互換レイヤー。
   - データ：localStorage（このPC・このブラウザのみ）。バックアップは「管理」→ 書き出し。
   - ログイン：管理者が発行したID＋PIN。※PINはこの端末内の本人確認用で、強固な認証ではありません。 */
(function(){
'use strict';
if(window.__sbBackend)return; /* Firebase版が有効なときは使わない */
var DK='sb-data-v1',UK='sb-users-v1',SK='sb-session-v1';
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}}
var data=lsGet(DK,{staff:{},clients:{},events:{},config:{}});
['staff','clients','events','config'].forEach(function(c){data[c]=data[c]||{};});
var users=lsGet(UK,[]);
function persist(){if(!lsSet(DK,data))alert('保存できませんでした。ブラウザの保存領域がいっぱいか、保存が許可されていません。');}

/* ---------- db ---------- */
var ls={};
function match(d,w){for(var i=0;i<w.length;i++){var f=w[i][0],o=w[i][1],v=w[i][2],x=d[f];
  if(o==='=='&&x!==v)return false;if(o==='>='&&!(x>=v))return false;if(o==='<='&&!(x<=v))return false;if(o==='>'&&!(x>v))return false;if(o==='<'&&!(x<v))return false;}return true;}
function snap(name,w,lim){
  var ents=Object.keys(data[name]||{}).filter(function(k){return match(data[name][k],w);}).map(function(k){return [k,data[name][k]];});
  if(lim)ents=ents.slice(0,lim);
  return {docs:ents.map(function(e){return {id:e[0],exists:true,data:function(){return JSON.parse(JSON.stringify(e[1]));}};}),size:ents.length,
    forEach:function(f){this.docs.forEach(f);}};
}
function fire(name){(ls[name]||[]).forEach(function(l){l();});}
function merge(a,b){Object.keys(b).forEach(function(k){
  if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')merge(a[k],b[k]);else a[k]=b[k];});return a;}
function docRef(col,id){return {id:id,
  onSnapshot:function(cb){var f=function(){var d=(data[col]||{})[id];cb({id:id,exists:!!d,data:function(){return d?JSON.parse(JSON.stringify(d)):undefined;}});};
    (ls[col]=ls[col]||[]).push(f);setTimeout(f,0);return function(){ls[col]=ls[col].filter(function(x){return x!==f;});};},
  set:function(d){(data[col]=data[col]||{})[id]=JSON.parse(JSON.stringify(d));persist();fire(col);return Promise.resolve();},
  update:function(d){var cur=(data[col]=data[col]||{})[id]=(data[col][id]||{});merge(cur,JSON.parse(JSON.stringify(d)));persist();fire(col);return Promise.resolve();},
  delete:function(){delete (data[col]||{})[id];persist();fire(col);return Promise.resolve();}};}
function colRef(name,w,lim){var api={
  where:function(f,o,v){return colRef(name,w.concat([[f,o,v]]),lim);},orderBy:function(){return api;},limit:function(n){return colRef(name,w,n);},
  onSnapshot:function(cb){var f=function(){cb(snap(name,w,lim));};(ls[name]=ls[name]||[]).push(f);setTimeout(f,0);
    return function(){ls[name]=ls[name].filter(function(x){return x!==f;});};},
  doc:function(id){return docRef(name,id||('n'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)));}};return api;}
var db={collection:function(n){return colRef(n,[],0);},doc:function(p){var a=p.split('/');return docRef(a[0],a[1]);}};

/* ---------- auth ---------- */
function toHex(buf){return Array.prototype.map.call(new Uint8Array(buf),function(b){return ('0'+b.toString(16)).slice(-2);}).join('');}
async function hashPin(pin,salt){
  var s=salt+':'+pin;
  if(window.crypto&&crypto.subtle){try{return toHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));}catch(e){}}
  var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return 'x'+h;
}
function rnd(){return Math.random().toString(36).slice(2,10);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
var ROLE={admin:'管理者',staff:'スタッフ',viewer:'閲覧のみ'};
var cur=null; /* logged-in user */

var css=document.createElement('style');
css.textContent='#gate{position:fixed;inset:0;z-index:200;background:var(--bg);display:grid;place-items:center;padding:16px;overflow:auto}'
+'#gate .box,.adm .box{width:min(420px,100%);background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px 24px}'
+'#gate h1,.adm h2{font-family:var(--font-head);font-size:21px;margin:0 0 6px}'
+'#gate p,.adm p.s{margin:0 0 14px;color:var(--ink-2);font-size:13px}'
+'.fl{display:block;margin-bottom:12px;font-size:13px;font-weight:500}'
+'.fl input,.fl select{display:block;width:100%;margin-top:4px;padding:9px 11px;border:1px solid var(--line);border-radius:6px;background:var(--surface);font-size:15px}'
+'.gerr{color:var(--alert-ink);font-size:13px;min-height:20px;margin:0 0 8px}'
+'.sbar{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:40;display:flex;gap:6px}'
+'.adm{position:fixed;inset:0;z-index:150;background:var(--scrim);display:grid;place-items:start center;padding:16px;overflow:auto}'
+'.adm .box{width:min(640px,100%)}'
+'.adm table{width:100%;border-collapse:collapse;font-size:13.5px;margin-bottom:12px}'
+'.adm th,.adm td{text-align:left;padding:6px 6px;border-bottom:1px solid var(--line);vertical-align:middle}'
+'.adm .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.adm .row2{grid-template-columns:1fr}}'
+'.adm hr{border:0;border-top:1px solid var(--line);margin:16px 0}'
+'.adm .acts{display:flex;gap:8px;flex-wrap:wrap}';
document.head.appendChild(css);

var gateResolve=null,gatePromise=null;
function ensureGate(){
  if(gatePromise)return gatePromise;
  gatePromise=new Promise(function(res){gateResolve=res;});
  var sid=null;try{sid=sessionStorage.getItem(SK);}catch(e){}
  var u=sid&&users.filter(function(x){return x.id===sid;})[0];
  if(u){cur=u;showBar();gateResolve();}else showGate();
  return gatePromise;
}
function showGate(){
  var g=document.getElementById('gate');if(!g){g=document.createElement('div');g.id='gate';document.body.appendChild(g);}
  if(!users.length){
    g.innerHTML='<form class="box" id="gf"><h1>初期設定</h1><p>最初に、管理者のIDとPINを作ります。スタッフのIDは、そのあと「管理」から発行します。</p>'
      +'<label class="fl">管理者のお名前<input id="g-name" required autocomplete="off" placeholder="例：松本"></label>'
      +'<label class="fl">ログインID（半角英数字）<input id="g-id" required autocomplete="username" pattern="[A-Za-z0-9_.\\-]{2,20}" placeholder="例：admin"></label>'
      +'<label class="fl">PIN（4桁以上）<input id="g-pin" type="password" required minlength="4" autocomplete="new-password"></label>'
      +'<p class="gerr" id="g-err" role="alert"></p><button class="btn primary" type="submit" style="width:100%">管理者を作成して始める</button></form>';
    document.getElementById('gf').onsubmit=async function(e){e.preventDefault();
      var id=document.getElementById('g-id').value.trim(),pin=document.getElementById('g-pin').value,nm=document.getElementById('g-name').value.trim();
      var salt=rnd();users.push({id:id,name:nm,role:'admin',salt:salt,hash:await hashPin(pin,salt)});lsSet(UK,users);login(users[0]);};
  }else{
    g.innerHTML='<form class="box" id="gf"><h1>相談支援ボード</h1><p>アール相談支援事業所。ログインIDとPINを入力してください。</p>'
      +'<label class="fl">ログインID<input id="g-id" required autocomplete="username"></label>'
      +'<label class="fl">PIN<input id="g-pin" type="password" required autocomplete="current-password"></label>'
      +'<p class="gerr" id="g-err" role="alert"></p><button class="btn primary" type="submit" style="width:100%">ログイン</button>'
      +'<p style="margin:14px 0 0">IDやPINを忘れたときは、管理者に再発行を依頼してください。</p></form>';
    document.getElementById('gf').onsubmit=async function(e){e.preventDefault();
      var id=document.getElementById('g-id').value.trim(),pin=document.getElementById('g-pin').value;
      var u=users.filter(function(x){return x.id===id;})[0];
      if(!u||(await hashPin(pin,u.salt))!==u.hash){document.getElementById('g-err').textContent='IDまたはPINが違います。';return;}
      login(u);};
  }
  setTimeout(function(){var f=document.getElementById('g-id')||document.getElementById('g-name');if(f)f.focus();},50);
}
function login(u){cur=u;try{sessionStorage.setItem(SK,u.id);}catch(e){}
  var g=document.getElementById('gate');if(g)g.remove();showBar();if(gateResolve)gateResolve();}
function logout(){try{sessionStorage.removeItem(SK);}catch(e){}location.reload();}
function showBar(){
  var b=document.getElementById('sbar');if(b)b.remove();
  b=document.createElement('div');b.id='sbar';b.className='sbar';
  b.innerHTML=(cur.role==='admin'?'<button class="btn sm" id="b-adm">管理</button>':'')+'<button class="btn sm" id="b-out">ログアウト</button>';
  document.body.appendChild(b);
  document.getElementById('b-out').onclick=logout;
  var a=document.getElementById('b-adm');if(a)a.onclick=openAdmin;
}

/* ---------- admin ---------- */
function openAdmin(){
  var m=document.createElement('div');m.className='adm';m.id='adm';document.body.appendChild(m);
  m.addEventListener('click',function(e){if(e.target===m)m.remove();});
  draw();
  function draw(){
    var rows=users.map(function(u,i){return '<tr><td>'+esc(u.id)+'</td><td>'+esc(u.name)+'</td><td>'+ROLE[u.role]+'</td><td style="text-align:right;white-space:nowrap">'
      +'<button class="btn sm" data-r="pin" data-i="'+i+'">PIN再発行</button> '
      +(u.id===cur.id?'':'<button class="btn sm danger" data-r="del" data-i="'+i+'">削除</button>')+'</td></tr>';}).join('');
    m.innerHTML='<div class="box" role="dialog" aria-modal="true"><h2>管理</h2><p class="s">ログインIDの発行と、データのバックアップを行います。</p>'
      +'<h3 style="font-size:15px;margin:0 0 6px">ログインID一覧</h3><table><thead><tr><th>ID</th><th>名前</th><th>権限</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>'
      +'<form id="af"><div class="row2"><label class="fl">名前<input id="a-name" required></label><label class="fl">ログインID（半角英数字）<input id="a-id" required pattern="[A-Za-z0-9_.\\-]{2,20}"></label>'
      +'<label class="fl">PIN（4桁以上）<input id="a-pin" type="text" required minlength="4" autocomplete="off"></label>'
      +'<label class="fl">権限<select id="a-role"><option value="staff">スタッフ</option><option value="viewer">閲覧のみ</option><option value="admin">管理者</option></select></label></div>'
      +'<p class="gerr" id="a-err" role="alert"></p><button class="btn primary" type="submit">IDを発行</button></form>'
      +'<hr><h3 style="font-size:15px;margin:0 0 6px">バックアップ</h3><p class="s">データはこのブラウザの中に保存されています。定期的に書き出して、安全な場所に保管してください。書き出したファイルには利用者の個人情報が含まれます。</p>'
      +'<div class="acts"><button class="btn" id="a-exp">データを書き出す</button><label class="btn" style="cursor:pointer">データを読み込む<input type="file" id="a-imp" accept="application/json" hidden></label></div>'
      +'<p class="gerr" id="a-msg" role="status" style="margin-top:8px"></p><div class="acts" style="justify-content:flex-end"><button class="btn" id="a-close">閉じる</button></div></div>';
    document.getElementById('a-close').onclick=function(){m.remove();};
    document.getElementById('af').onsubmit=async function(e){e.preventDefault();
      var id=document.getElementById('a-id').value.trim(),err=document.getElementById('a-err');
      if(users.some(function(u){return u.id===id;})){err.textContent='そのIDはすでに使われています。';return;}
      var salt=rnd(),pin=document.getElementById('a-pin').value;
      users.push({id:id,name:document.getElementById('a-name').value.trim(),role:document.getElementById('a-role').value,salt:salt,hash:await hashPin(pin,salt)});
      lsSet(UK,users);draw();document.getElementById('a-msg').textContent='「'+id+'」を発行しました。ID・PINを、本人にだけ伝えてください。';};
    m.querySelectorAll('[data-r]').forEach(function(b){b.onclick=async function(){
      var i=+b.getAttribute('data-i'),u=users[i];
      if(b.getAttribute('data-r')==='del'){
        if(b.getAttribute('data-arm')!=='1'){b.setAttribute('data-arm','1');b.textContent='もう一度押すと削除';return;}
        users.splice(i,1);lsSet(UK,users);draw();
      }else{
        var np=String(Math.floor(1000+Math.random()*9000));u.salt=rnd();u.hash=await hashPin(np,u.salt);lsSet(UK,users);draw();
        document.getElementById('a-msg').textContent='「'+u.id+'」の新しいPINは '+np+' です。本人にだけ伝えてください。';
      }};});
    document.getElementById('a-exp').onclick=function(){
      var blob=new Blob([JSON.stringify({app:'soudan-board',exportedAt:new Date().toISOString(),data:data,users:users.map(function(u){return {id:u.id,name:u.name,role:u.role,salt:u.salt,hash:u.hash};})},null,1)],{type:'application/json'});
      var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='soudan-board-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();
      document.getElementById('a-msg').textContent='書き出しました。ダウンロードしたファイルを安全な場所に保管してください。';};
    document.getElementById('a-imp').onchange=function(e){
      var f=e.target.files[0];if(!f)return;var r=new FileReader();
      r.onload=function(){try{var j=JSON.parse(r.result);if(j.app!=='soudan-board'||!j.data)throw 0;
        data=j.data;['staff','clients','events','config'].forEach(function(c){data[c]=data[c]||{};});persist();
        if(j.users&&j.users.length){users=j.users;lsSet(UK,users);}
        document.getElementById('a-msg').textContent='読み込みました。画面を更新します。';setTimeout(function(){location.reload();},800);
      }catch(x){document.getElementById('a-msg').textContent='このファイルは読み込めません。';}};r.readAsText(f);};
  }
}

/* ---------- claude.use compatible ---------- */
var userApi={
  me:async function(){return {id:cur.id,name:cur.name};},
  id:async function(){return cur.id;},
  can:async function(){return cur.role!=='viewer';}
};
window.claude={use:async function(n){
  if(n!=='db'&&n!=='user')return null;
  await ensureGate();
  return n==='db'?db:userApi;
}};
})();
