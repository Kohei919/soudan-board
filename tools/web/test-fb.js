const {chromium}=require('playwright');
const MOCK=`(function(){
 var store={},fsl=[],cbsMain=[],accounts={},mainUser=null;
 try{var sv=JSON.parse(localStorage.getItem('__mock')||'null');if(sv){store=sv.store;accounts=sv.accounts;}}catch(e){}
 function save(){try{localStorage.setItem('__mock',JSON.stringify({store:store,accounts:accounts}))}catch(e){}}
 function clone(x){return x===undefined?undefined:JSON.parse(JSON.stringify(x));}
 function col(n){return store[n]=store[n]||{};}
 function merge(a,b){Object.keys(b).forEach(function(k){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')merge(a[k],b[k]);else a[k]=b[k];});return a;}
 function fire(c){save();fsl.filter(function(l){return l.c===c}).forEach(function(l){l.f()});}
 function perm(){var e=new Error('perm');e.code='permission-denied';return e;}
 function mkSnap(ents){return {docs:ents.map(function(e){return {id:e[0],exists:true,data:function(){return clone(e[1])}}}),size:ents.length,forEach:function(f){this.docs.forEach(f)}};}
 function ok(d,w){for(var i=0;i<w.length;i++){var x=d[w[i][0]],o=w[i][1],v=w[i][2];if(o==='=='&&x!==v)return false;if(o==='>='&&!(x>=v))return false;if(o==='<='&&!(x<=v))return false;}return true;}
 function docRef(c,id){return {id:id,
  get:async function(){var d=col(c)[id];return {exists:!!d,id:id,data:function(){return clone(d)}}},
  set:async function(d,o){if(c==='config'&&id==='bootstrap'&&col(c)[id])throw perm();window.__undef=window.__undef||JSON.stringify(d)===undefined;
    if(d&&Object.values(d).some(function(v){return v===undefined}))throw new Error('undefined field');
    col(c)[id]=(o&&o.merge)?merge(col(c)[id]||{},clone(d)):clone(d);fire(c);},
  delete:async function(){delete col(c)[id];fire(c);},
  onSnapshot:function(cb,eb){var f=function(){var d=col(c)[id];cb({id:id,exists:!!d,data:function(){return d?clone(d):undefined}})};var l={c:c,f:f};fsl.push(l);setTimeout(f,0);return function(){fsl=fsl.filter(function(x){return x!==l})}}};}
 function query(c,w,lim){var q={where:function(f,o,v){return query(c,w.concat([[f,o,v]]),lim)},orderBy:function(){return q},limit:function(n){return query(c,w,n)},
  doc:function(id){return docRef(c,id||('a'+Math.random().toString(36).slice(2,8)))},
  onSnapshot:function(cb,eb){var f=function(){var e=Object.keys(col(c)).filter(function(k){return ok(col(c)[k],w)}).map(function(k){return [k,col(c)[k]]});cb(mkSnap(lim?e.slice(0,lim):e))};var l={c:c,f:f};fsl.push(l);setTimeout(f,0);return function(){fsl=fsl.filter(function(x){return x!==l})}}};return q;}
 var fsObj={collection:function(n){return query(n,[],0)},doc:function(p){var a=p.split('/');return docRef(a[0],a[1])},
  batch:function(){var ops=[];return {set:function(r,d){ops.push([r,d])},commit:async function(){
    var pre=!!col('config').bootstrap;for(var i=0;i<ops.length;i++){}
    for(var j=0;j<ops.length;j++){var r=ops[j][0];}
    if(pre&&ops.some(function(o){return o[0]===undefined}))throw perm();
    if(pre)throw perm();
    for(var k=0;k<ops.length;k++){await ops[k][0].set(ops[k][1]);}}}}};
 function mkAuth(main){var a={currentUser:null,setPersistence:async function(){},
   onAuthStateChanged:function(cb){cbsMain.push(cb);setTimeout(function(){cb(mainUser)},0)},
   signInWithEmailAndPassword:async function(e,p){var ac=accounts[e];if(!ac||ac.pw!==p){var x=new Error('x');x.code='auth/invalid-credential';throw x;}var u={uid:ac.uid,email:e,delete:async function(){delete accounts[e];save();}};if(main){mainUser=u;cbsMain.forEach(function(f){f(u)});}return {user:u}},
   createUserWithEmailAndPassword:async function(e,p){if(accounts[e]){var x=new Error('x');x.code='auth/email-already-in-use';throw x;}if(p.length<6){var y=new Error('y');y.code='auth/weak-password';throw y;}
     var uid='uid'+Object.keys(accounts).length+Math.random().toString(36).slice(2,5);accounts[e]={uid:uid,pw:p};save();var u={uid:uid,email:e,delete:async function(){delete accounts[e];save();}};if(main){mainUser=u;cbsMain.forEach(function(f){f(u)});}return {user:u}},
   signOut:async function(){if(main){mainUser=null;cbsMain.forEach(function(f){f(null)});}},
   sendPasswordResetEmail:async function(e){window.__reset=e;}};return a;}
 var mainAuth=mkAuth(true);
 var firebase={initializeApp:function(c,name){return name?{auth:function(){return mkAuth(false)},delete:async function(){}}:{}},auth:function(){return mainAuth},firestore:function(){return fsObj}};
 firebase.auth.Auth={Persistence:{LOCAL:'local',SESSION:'session'}};
 window.firebase=firebase;window.__store=store;window.__accounts=accounts;
})();`;
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1100,height:800}});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts|Failed to load/.test(m.text()))errs.push(m.text());});
  await p.addInitScript(MOCK);
  await p.route(/fonts\.(googleapis|gstatic)|gstatic\.com\/firebasejs/,r=>r.fulfill({status:200,contentType:'text/javascript',body:''}));
  await p.route('**/config.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.SB_FIREBASE_CONFIG={apiKey:"k",projectId:"demo",appId:"a",authDomain:"d"};'}));
  await p.goto('http://localhost:8766/');await p.waitForTimeout(700);
  console.log('1 login screen:',await p.locator('#gate h1').textContent());
  await p.click('#g-first');await p.fill('#s-name','松本');await p.fill('#s-mail','admin@ex.jp');await p.fill('#s-pw','secret1');await p.click('#sf button[type=submit]');await p.waitForTimeout(1200);
  console.log('2 entered, gate gone:',await p.locator('#gate').count()===0,'bootstrap doc:',await p.evaluate(()=>!!window.__store.config.bootstrap),'profile role:',await p.evaluate(()=>Object.values(window.__store.users)[0].role));
  await p.click('#tour-skip');
  await p.click('[data-a=claim-new]');await p.waitForTimeout(300);
  console.log('3 who:',await p.locator('#who').textContent());
  // client + checklist merge
  await p.click('.tabs a[data-t=intake]');await p.click('[data-a=cl-new]');await p.fill('#c-name','テスト 太郎');await p.click('button[type=submit]');await p.waitForTimeout(300);
  await p.click('.row:has-text("テスト") details.c-check summary');
  const btns=p.locator('.row:has-text("テスト") [data-a=step-today]');await btns.first().click();await p.waitForTimeout(200);
  await p.locator('.row:has-text("テスト") [data-a=step-today]').first().click();await p.waitForTimeout(200);
  console.log('4 checks keys kept (merge):',await p.evaluate(()=>Object.keys(Object.values(window.__store.clients)[0].checks).length));
  // admin: issue accounts
  await p.click('#b-adm');
  const issue=async(n,m,pw,r)=>{await p.fill('#a-name',n);await p.fill('#a-mail',m);await p.fill('#a-pw',pw);await p.selectOption('#a-role',r);await p.click('#af button[type=submit]');await p.waitForTimeout(400);};
  await issue('佐藤','sato@ex.jp','pass123','staff');await issue('閲覧','view@ex.jp','pass456','viewer');
  console.log('5 users listed:',await p.locator('.adm tbody tr').count(),'| admin still logged in:',await p.locator('#b-adm').count());
  await p.click('.adm .btn[data-r=reset][data-i="1"]');await p.waitForTimeout(200);console.log('   reset mail sent to:',await p.evaluate(()=>window.__reset));
  await p.click('#a-close');
  await p.click('#b-out');await p.waitForTimeout(900);
  // wrong then right
  await p.fill('#g-mail','sato@ex.jp');await p.fill('#g-pw','bad');await p.click('#gf button[type=submit]');await p.waitForTimeout(300);
  console.log('6 wrong pw:',await p.locator('#g-err').textContent());
  await p.fill('#g-pw','pass123');await p.click('#gf button[type=submit]');await p.waitForTimeout(1000);
  console.log('   staff in; banner(viewer-only) count:',await p.locator('.note.warn').count(),'admin btn:',await p.locator('#b-adm').count(),'who:',await p.locator('#who').textContent());
  await p.click('#b-out');await p.waitForTimeout(900);
  await p.fill('#g-mail','view@ex.jp');await p.fill('#g-pw','pass456');await p.click('#gf button[type=submit]');await p.waitForTimeout(1000);
  console.log('7 viewer banner:',await p.locator('.note.warn').count());
  await p.click('#b-out');await p.waitForTimeout(900);
  // second bootstrap blocked
  await p.click('#g-first');await p.fill('#s-name','x');await p.fill('#s-mail','evil@ex.jp');await p.fill('#s-pw','secret9');await p.click('#sf button[type=submit]');await p.waitForTimeout(700);
  console.log('8 second setup:',await p.locator('#g-err').textContent(),'| evil account removed:',await p.evaluate(()=>!window.__accounts['evil@ex.jp']));
  console.log('errors',JSON.stringify(errs));
  await b.close();
})();
