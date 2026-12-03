/* Firebase版バックエンド：config.js に設定があるときだけ有効になります。
   - ログイン：メールアドレス＋パスワード（Firebase Authentication）
   - 共有データ：Firestore（全スタッフでリアルタイム共有）
   - 権限：users/{uid}.role（admin / staff / viewer）。実際の制限は firestore.rules が行います。 */
(function(){
'use strict';
var cfg=window.SB_FIREBASE_CONFIG;
if(!cfg||!cfg.apiKey||!cfg.projectId)return;
window.__sbBackend='firebase';
var V='10.12.2',BASE='https://www.gstatic.com/firebasejs/'+V+'/';
var fb=null,auth=null,fs=null,cur=null,ROLE={admin:'管理者',staff:'スタッフ',viewer:'閲覧のみ'};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function load(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){rej(new Error('読み込めません: '+src));};document.head.appendChild(s);});}
var initP=null;
function init(){
  if(initP)return initP;
  initP=(async function(){
    if(!window.firebase){await load(BASE+'firebase-app-compat.js');await load(BASE+'firebase-auth-compat.js');await load(BASE+'firebase-firestore-compat.js');}
    fb=window.firebase;fb.initializeApp(cfg);auth=fb.auth();fs=fb.firestore();
  })();
  return initP;
}
function errMsg(e){
  var c=(e&&e.code)||'';
  var m={'auth/wrong-password':'メールアドレスまたはパスワードが違います。','auth/user-not-found':'メールアドレスまたはパスワードが違います。','auth/invalid-credential':'メールアドレスまたはパスワードが違います。',
    'auth/invalid-email':'メールアドレスの形式が正しくありません。','auth/email-already-in-use':'このメールアドレスはすでに登録されています。','auth/weak-password':'パスワードは6文字以上にしてください。',
    'auth/too-many-requests':'試行回数が多すぎます。しばらくしてからやり直してください。','auth/network-request-failed':'ネットワークに接続できません。','permission-denied':'権限がありません。'};
  return m[c]||('エラーが発生しました（'+(c||(e&&e.message)||'不明')+'）');
}

/* ---------- db (Firestore wrapper with the same surface the app uses) ---------- */
function clean(d){return JSON.parse(JSON.stringify(d));}
function wrapDoc(ref){return {id:ref.id,
  onSnapshot:function(a,b){return ref.onSnapshot(a,b);},
  set:function(d){return ref.set(clean(d));},
  update:function(d){return ref.set(clean(d),{merge:true});}, /* merge so nested maps (steps/checks) keep other keys */
  delete:function(){return ref.delete();}};}
function wrapQ(q){var api={
  where:function(f,o,v){return wrapQ(q.where(f,o,v));},orderBy:function(f,d){return wrapQ(d?q.orderBy(f,d):q.orderBy(f));},limit:function(n){return wrapQ(q.limit(n));},
  onSnapshot:function(a,b){return q.onSnapshot(a,b);},
  doc:function(id){return wrapDoc(id?q.doc(id):q.doc());}};return api;}
var db={collection:function(n){return wrapQ(fs.collection(n));},doc:function(p){return wrapDoc(fs.doc(p));}};

/* ---------- UI ---------- */
var css=document.createElement('style');
css.textContent='#gate{position:fixed;inset:0;z-index:200;background:var(--bg);display:grid;place-items:center;padding:16px;overflow:auto}'
+'#gate .box,.adm .box{width:min(440px,100%);background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:22px 24px}'
+'#gate h1,.adm h2{font-family:var(--font-head);font-size:21px;margin:0 0 6px}'
+'#gate p,.adm p.s{margin:0 0 14px;color:var(--ink-2);font-size:13px}'
+'.fl{display:block;margin-bottom:12px;font-size:13px;font-weight:500}'
+'.fl input,.fl select{display:block;width:100%;margin-top:4px;padding:9px 11px;border:1px solid var(--line);border-radius:6px;background:var(--surface);font-size:15px}'
+'.fl.inl{display:flex;gap:8px;align-items:center;font-weight:400}.fl.inl input{display:inline;width:auto;margin:0}'
+'.gerr{color:var(--alert-ink);font-size:13px;min-height:20px;margin:0 0 8px}'
+'.glink{background:none;border:0;padding:0;color:var(--accent);cursor:pointer;font-size:13px;text-decoration:underline}'
+'.sbar{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:40;display:flex;gap:6px}'
+'.adm{position:fixed;inset:0;z-index:150;background:var(--scrim);display:grid;place-items:start center;padding:16px;overflow:auto}'
+'.adm .box{width:min(720px,100%)}'
+'.adm table{width:100%;border-collapse:collapse;font-size:13.5px;margin-bottom:12px}'
+'.adm th,.adm td{text-align:left;padding:6px;border-bottom:1px solid var(--line);vertical-align:middle;overflow-wrap:anywhere}'
+'.adm .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.adm .row2{grid-template-columns:1fr}}'
+'.adm .acts{display:flex;gap:8px;flex-wrap:wrap}';
document.head.appendChild(css);

var gateRes=null,gateP=null,busy=false;
function gate(){var g=document.getElementById('gate');if(!g){g=document.createElement('div');g.id='gate';document.body.appendChild(g);}return g;}
function setErr(t){var e=document.getElementById('g-err');if(e)e.textContent=t||'';}
function showLogin(msg){
  var g=gate();
  g.innerHTML='<form class="box" id="gf"><h1>相談支援ボード</h1><p>アール相談支援事業所。メールアドレスとパスワードでログインします。</p>'
    +'<label class="fl">メールアドレス<input id="g-mail" type="email" required autocomplete="username"></label>'
    +'<label class="fl">パスワード<input id="g-pw" type="password" required autocomplete="current-password"></label>'
    +'<label class="fl inl"><input id="g-keep" type="checkbox"> このPCでログインを保つ（共用PCではオフ）</label>'
    +'<p class="gerr" id="g-err" role="alert">'+esc(msg||'')+'</p><button class="btn primary" type="submit" style="width:100%">ログイン</button>'
    +'<p style="margin:14px 0 0"><button type="button" class="glink" id="g-forgot">パスワードを忘れた</button>　<button type="button" class="glink" id="g-first">初めて使う（管理者の初期設定）</button></p></form>';
  document.getElementById('gf').onsubmit=async function(e){e.preventDefault();if(busy)return;busy=true;setErr('');
    try{
      var P=fb.auth.Auth.Persistence;await auth.setPersistence(document.getElementById('g-keep').checked?P.LOCAL:P.SESSION);
      var lr=await auth.signInWithEmailAndPassword(document.getElementById('g-mail').value.trim(),document.getElementById('g-pw').value);
      await enter(lr.user);
    }catch(x){setErr(errMsg(x));}busy=false;};
  document.getElementById('g-forgot').onclick=async function(){var m=document.getElementById('g-mail').value.trim();
    if(!m){setErr('メールアドレスを入力してから押してください。');return;}
    try{await auth.sendPasswordResetEmail(m);setErr('パスワード再設定のメールを送りました。メールを確認してください。');}catch(x){setErr(errMsg(x));}};
  document.getElementById('g-first').onclick=showSetup;
  setTimeout(function(){var f=document.getElementById('g-mail');if(f)f.focus();},50);
}
function showSetup(){
  var g=gate();
  g.innerHTML='<form class="box" id="sf"><h1>初期設定</h1><p>最初の1回だけ、管理者のアカウントを作ります。すでに初期設定が済んでいる場合は、管理者にアカウントの発行を依頼してください。</p>'
    +'<label class="fl">管理者のお名前<input id="s-name" required></label>'
    +'<label class="fl">メールアドレス（ログインID）<input id="s-mail" type="email" required autocomplete="username"></label>'
    +'<label class="fl">パスワード（6文字以上）<input id="s-pw" type="password" required minlength="6" autocomplete="new-password"></label>'
    +'<p class="gerr" id="g-err" role="alert"></p><button class="btn primary" type="submit" style="width:100%">管理者を作成して始める</button>'
    +'<p style="margin:14px 0 0"><button type="button" class="glink" id="s-back">ログイン画面へ戻る</button></p></form>';
  document.getElementById('s-back').onclick=function(){showLogin();};
  document.getElementById('sf').onsubmit=async function(e){e.preventDefault();if(busy)return;busy=true;setErr('');
    var name=document.getElementById('s-name').value.trim(),mail=document.getElementById('s-mail').value.trim(),pw=document.getElementById('s-pw').value,uid=null;
    try{
      await auth.setPersistence(fb.auth.Auth.Persistence.SESSION);
      var cr=await auth.createUserWithEmailAndPassword(mail,pw);uid=cr.user.uid;
      var b=fs.batch();
      b.set(fs.collection('users').doc(uid),{email:mail,name:name,role:'admin',createdAt:new Date().toISOString()});
      b.set(fs.collection('config').doc('bootstrap'),{by:uid,at:new Date().toISOString()});
      await b.commit();
      await enter(cr.user);
    }catch(x){
      setErr(x&&x.code==='permission-denied'?'すでに初期設定が済んでいます。管理者にアカウントの発行を依頼してください。':errMsg(x));
      if(uid){try{await cr.user.delete();}catch(y){try{await auth.signOut();}catch(z){}}}
    }busy=false;};
}
function showNoProfile(u){
  gate().innerHTML='<div class="box"><h1>アカウントが有効ではありません</h1><p>'+esc(u.email||'')+' は、まだ利用が許可されていません。管理者に連絡してください。</p><button class="btn" id="g-out">ログアウト</button></div>';
  document.getElementById('g-out').onclick=function(){auth.signOut();};
}
async function enter(u){
  var snap=await fs.collection('users').doc(u.uid).get();
  if(!snap.exists){showNoProfile(u);return;}
  var p=snap.data();cur={id:u.uid,name:p.name||u.email,role:p.role||'viewer',email:u.email};
  var g=document.getElementById('gate');if(g)g.remove();
  showBar();if(gateRes){gateRes();gateRes=null;}
}
function ensureGate(){
  if(gateP)return gateP;
  gateP=new Promise(function(res){gateRes=res;});
  init().then(function(){
    var first=true;
    auth.onAuthStateChanged(async function(u){
      if(busy)return;               /* ログイン・初期設定の処理中は、その処理に任せる */
      if(u){try{await enter(u);}catch(x){gate().innerHTML='<div class="box"><h1>接続できません</h1><p>'+esc(errMsg(x))+'</p></div>';}}
      else{if(!first)location.reload();showLogin();}
      first=false;
    });
  }).catch(function(x){gate().innerHTML='<div class="box"><h1>接続できません</h1><p>'+esc(x.message||x)+'</p><p>ネットワークと、config.js の設定を確認してください。</p></div>';});
  return gateP;
}
function showBar(){
  var b=document.getElementById('sbar');if(b)b.remove();
  b=document.createElement('div');b.id='sbar';b.className='sbar';
  b.innerHTML=(cur.role==='admin'?'<button class="btn sm" id="b-adm">管理</button>':'')+'<button class="btn sm" id="b-out">ログアウト</button>';
  document.body.appendChild(b);
  document.getElementById('b-out').onclick=function(){auth.signOut();};
  var a=document.getElementById('b-adm');if(a)a.onclick=openAdmin;
}

/* ---------- admin ---------- */
function openAdmin(){
  var m=document.createElement('div');m.className='adm';document.body.appendChild(m);
  m.addEventListener('click',function(e){if(e.target===m){stop();m.remove();}});
  var list=[],msg='',stop=function(){};
  stop=fs.collection('users').onSnapshot(function(s){list=[];s.forEach(function(d){var x=d.data();x.uid=d.id;list.push(x);});draw();},function(e){msg=errMsg(e);draw();});
  function draw(){
    var rows=list.map(function(u,i){
      var me=u.uid===cur.id;
      return '<tr><td>'+esc(u.email)+'</td><td>'+esc(u.name)+'</td><td>'
        +(me?ROLE[u.role]:'<select data-r="role" data-i="'+i+'" aria-label="権限">'+['admin','staff','viewer'].map(function(r){return '<option value="'+r+'"'+(u.role===r?' selected':'')+'>'+ROLE[r]+'</option>';}).join('')+'</select>')
        +'</td><td style="text-align:right;white-space:nowrap"><button class="btn sm" data-r="reset" data-i="'+i+'">再設定メール</button> '
        +(me?'':'<button class="btn sm danger" data-r="del" data-i="'+i+'">無効にする</button>')+'</td></tr>';}).join('');
    m.innerHTML='<div class="box" role="dialog" aria-modal="true"><h2>管理</h2><p class="s">スタッフのアカウントを発行します。ログインIDはメールアドレスです。</p>'
      +'<table><thead><tr><th>メール</th><th>名前</th><th>権限</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>'
      +'<form id="af"><div class="row2"><label class="fl">名前<input id="a-name" required></label><label class="fl">メールアドレス（ログインID）<input id="a-mail" type="email" required autocomplete="off"></label>'
      +'<label class="fl">最初のパスワード（6文字以上）<input id="a-pw" type="text" required minlength="6" autocomplete="off"></label>'
      +'<label class="fl">権限<select id="a-role"><option value="staff">スタッフ</option><option value="viewer">閲覧のみ</option><option value="admin">管理者</option></select></label></div>'
      +'<p class="gerr" id="a-msg" role="status">'+esc(msg)+'</p><button class="btn primary" type="submit">アカウントを発行</button></form>'
      +'<div class="acts" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="a-close">閉じる</button></div></div>';
    document.getElementById('a-close').onclick=function(){stop();m.remove();};
    document.getElementById('af').onsubmit=async function(e){e.preventDefault();
      var mail=document.getElementById('a-mail').value.trim(),pw=document.getElementById('a-pw').value,nm=document.getElementById('a-name').value.trim(),rl=document.getElementById('a-role').value;
      var sec=null;try{
        sec=fb.initializeApp(cfg,'sec'+Date.now());                       /* 管理者のログインを切らないよう、別接続で作成 */
        var cr=await sec.auth().createUserWithEmailAndPassword(mail,pw);
        await fs.collection('users').doc(cr.user.uid).set({email:mail,name:nm,role:rl,createdAt:new Date().toISOString()});
        await sec.auth().signOut();msg='「'+mail+'」を発行しました。メールアドレスと最初のパスワードを、本人にだけ伝えてください。';
      }catch(x){msg=errMsg(x);}
      try{if(sec)await sec.delete();}catch(y){}
      draw();};
    m.querySelectorAll('[data-r]').forEach(function(el){
      var i=+el.getAttribute('data-i'),u=list[i],k=el.getAttribute('data-r');
      if(k==='role')el.onchange=async function(){try{await fs.collection('users').doc(u.uid).set({role:el.value},{merge:true});msg='権限を変更しました。';}catch(x){msg=errMsg(x);}};
      else el.onclick=async function(){
        if(k==='reset'){try{await auth.sendPasswordResetEmail(u.email);msg=u.email+' にパスワード再設定のメールを送りました。';}catch(x){msg=errMsg(x);}draw();}
        else if(k==='del'){if(el.getAttribute('data-arm')!=='1'){el.setAttribute('data-arm','1');el.textContent='もう一度押すと無効';return;}
          try{await fs.collection('users').doc(u.uid).delete();msg='「'+u.email+'」を無効にしました。';}catch(x){msg=errMsg(x);}}};
    });
  }
}

/* ---------- claude.use compatible ---------- */
var userApi={me:async function(){return {id:cur.id,name:cur.name};},id:async function(){return cur.id;},can:async function(){return cur.role==='admin'||cur.role==='staff';}};
window.claude={use:async function(n){if(n!=='db'&&n!=='user')return null;await init();await ensureGate();return n==='db'?db:userApi;}};
})();
