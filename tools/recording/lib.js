const {chromium}=require('playwright');
const fs=require('fs');
const html=fs.readFileSync('/home/claude/soudan-board.html','utf8');
const page_html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font-size:14px}</style></head><body>'+html+'</body></html>';

// in-page stub: reactive in-memory db + user
function stubScript(linked){return `
(function(){
  var pad=function(n){return String(n).padStart(2,'0')};
  var iso=function(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
  var day=function(off){var d=new Date();d.setDate(d.getDate()+off);return iso(d)};
  var data={staff:{},clients:{},events:{},config:{}};
  data.staff={
    s1:{name:'田中',color:'#2F6FDE',uid:'u_tanaka',order:1},
    s2:{name:'佐藤',color:'#D9622B',order:2},
    s3:{name:'鈴木',color:'#2E9E6B',order:3}
  };
  ${linked?"data.staff.s2.uid='u_demo';":""}
  data.clients={
    c1:{name:'山田 花子（例）',receivedDate:day(-5),kind:'計画相談',source:'市役所',sourceName:'吹田市 障がい福祉課',phone:'06-0000-0000',city:'吹田市',staffId:'s2',status:'new',memo:'本人の母より電話。面談日を相談する。',steps:{},checks:{in_record:day(-5)},createdAt:day(-5)},
    c2:{name:'井上 太郎（例）',receivedDate:day(-9),kind:'計画相談',source:'委託相談支援センター',city:'摂津市',staffId:'s1',status:'adjusting',memo:'来週の面談を調整中',steps:{},checks:{in_record:day(-9),in_contact:day(-8)}},
    c3:{name:'高橋 健（例）',receivedDate:day(-20),kind:'障がい児相談',source:'本人・家族',city:'吹田市',staffId:'s1',status:'contract',contractDate:day(-6),steps:{planDraft:day(-5),planMailed:day(-4)},checks:{in_record:day(-20),in_contact:day(-19),in_schedule:day(-18),in_interview:day(-15),in_assess:day(-14),in_explain:day(-12),in_contract:day(-6)}},
    c4:{name:'中村 さくら（例）',receivedDate:day(-60),kind:'計画相談',city:'高槻市',staffId:'s2',status:'active',startDate:day(-30),steps:{},checks:{ac_start:day(-30)}},
    c5:{name:'小林 一郎（例）',receivedDate:day(-80),kind:'計画相談',city:'摂津市',staffId:'s3',status:'closed',closedAt:day(-10),closeReason:'他の事業所へ変更',steps:{},checks:{}}
  };
  data.events={
    e1:{date:day(0),start:'10:00',end:'11:00',staffId:'s1',type:'面談',title:'初回面談（井上様）',clientId:'c2',place:'事業所'},
    e2:{date:day(0),start:'14:00',end:'15:30',staffId:'s3',type:'訪問',title:'ご自宅訪問',place:'ご自宅'},
    e3:{date:day(1),start:'09:30',end:'10:30',staffId:'s2',type:'モニタリング',title:'モニタリング（中村様）',clientId:'c4'},
    e4:{date:day(1),start:'13:00',end:'14:00',staffId:'s1',type:'担当者会議',title:'サービス担当者会議'},
    e5:{date:day(2),start:'',end:'',allDay:true,staffId:'s3',type:'休み・不在',title:'休み'},
    e6:{date:day(3),start:'11:00',end:'12:00',staffId:'s2',type:'書類・事務',title:'計画案の作成（高橋様）',clientId:'c3'}
  };
  var cfgDoc=null;
  var ls={};
  function match(d,w){for(var i=0;i<w.length;i++){var f=w[i][0],o=w[i][1],v=w[i][2],x=d[f];
    if(o==='=='&&x!==v)return false;if(o==='>='&&!(x>=v))return false;if(o==='<='&&!(x<=v))return false;if(o==='>'&&!(x>v))return false;if(o==='<'&&!(x<v))return false;}return true;}
  function snap(name,w,lim){var ents=Object.keys(data[name]||{}).filter(function(k){return match(data[name][k],w)}).map(function(k){return [k,data[name][k]]});
    if(lim)ents=ents.slice(0,lim);
    return {docs:ents.map(function(e){return {id:e[0],data:function(){return JSON.parse(JSON.stringify(e[1]))},exists:true}}),size:ents.length,forEach:function(f){this.docs.forEach(f)}};}
  function fire(name){(ls[name]||[]).forEach(function(l){l()});}
  function merge(a,b){Object.keys(b).forEach(function(k){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')merge(a[k],b[k]);else a[k]=b[k];});return a;}
  function docRef(col,id){return {id:id,
    onSnapshot:function(cb){var f=function(){var d=(data[col]||{})[id];cb({id:id,exists:!!d,data:function(){return d?JSON.parse(JSON.stringify(d)):undefined}})};(ls[col]=ls[col]||[]).push(f);setTimeout(f,0);return function(){}},
    set:function(d){(data[col]=data[col]||{})[id]=JSON.parse(JSON.stringify(d));fire(col);return Promise.resolve()},
    update:function(d){var cur=(data[col]=data[col]||{})[id]=(data[col][id]||{});merge(cur,JSON.parse(JSON.stringify(d)));fire(col);return Promise.resolve()},
    delete:function(){delete (data[col]||{})[id];fire(col);return Promise.resolve()}}}
  function colRef(name,w,lim){var api={where:function(f,o,v){return colRef(name,w.concat([[f,o,v]]),lim)},orderBy:function(){return api},limit:function(n){return colRef(name,w,n)},
    onSnapshot:function(cb){var f=function(){cb(snap(name,w,lim))};(ls[name]=ls[name]||[]).push(f);setTimeout(f,0);return function(){}},
    doc:function(id){return docRef(name,id||('n'+Math.random().toString(36).slice(2,8)))}};return api}
  var db={collection:function(n){return colRef(n,[],0)},doc:function(p){var a=p.split('/');return docRef(a[0],a[1])}};
  window.claude={use:async function(n){if(n==='db')return db;if(n==='user')return {me:async function(){return {id:'u_demo',name:'佐藤'}},can:async function(){return true}};return null}};
  window.__data=data;
})();`}

// overlay helpers (recording only)
const overlayScript=`
(function(){
  var c=document.createElement('div');c.id='rcur';
  c.style.cssText='position:fixed;left:40px;top:40px;width:22px;height:22px;border-radius:50%;background:rgba(255,196,0,.9);border:2px solid #fff;box-shadow:0 0 0 2px rgba(0,0,0,.35);z-index:99999;pointer-events:none;transition:left .7s ease,top .7s ease,transform .15s;transform:translate(-50%,-50%)';
  var b=document.createElement('div');b.id='rcap';
  b.style.cssText='position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:86%;background:rgba(15,20,32,.92);color:#fff;font:600 19px/1.5 "Noto Sans CJK JP",sans-serif;padding:10px 22px;border-radius:10px;z-index:99998;text-align:center;display:none';
  document.addEventListener('DOMContentLoaded',function(){document.body.appendChild(c);document.body.appendChild(b);});
  window.__cap=function(t){b.textContent=t;b.style.display=t?'block':'none';};
})();`;

async function open(opts){
  opts=opts||{};
  const browser=await chromium.launch();
  const ctx=await browser.newContext({viewport:{width:1100,height:700},deviceScaleFactor:1,locale:'ja-JP',timezoneId:'Asia/Tokyo',
    recordVideo:opts.video?{dir:opts.video,size:{width:1100,height:700}}:undefined});
  const page=await ctx.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/fonts|Failed to load resource/.test(m.text()))errors.push('console: '+m.text());});
  await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http')&&!u.startsWith('http://app.local'))return r.abort();return r.continue();});
  await page.addInitScript(stubScript(!!opts.linked));
  if(opts.overlay)await page.addInitScript(overlayScript);
  if(opts.tourDone)await page.addInitScript("try{localStorage.setItem('sb-tour-done','1')}catch(e){}");
  await page.route('http://app.local/',r=>r.fulfill({status:200,contentType:'text/html',body:page_html}));
  await page.goto('http://app.local/#'+(opts.hash||'schedule'));
  await page.waitForTimeout(900);
  const h={browser,ctx,page,errors,
    cap:async t=>{await page.evaluate(t=>window.__cap&&window.__cap(t),t)},
    wait:ms=>page.waitForTimeout(ms),
    move:async sel=>{const el=page.locator(sel).first();await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();
      await page.evaluate(([x,y])=>{var c=document.getElementById('rcur');if(c){c.style.left=x+'px';c.style.top=y+'px';}},[b.x+Math.min(b.width/2,60),b.y+b.height/2]);await page.waitForTimeout(800);},
    click:async sel=>{await h.move(sel);await page.evaluate(()=>{var c=document.getElementById('rcur');if(c){c.style.transform='translate(-50%,-50%) scale(.6)';setTimeout(()=>c.style.transform='translate(-50%,-50%)',160);}});await page.waitForTimeout(180);await page.locator(sel).first().click();await page.waitForTimeout(500);},
    type:async(sel,t)=>{await h.move(sel);await page.locator(sel).first().click();await page.locator(sel).first().fill('');await page.locator(sel).first().pressSequentially(t,{delay:90});await page.waitForTimeout(300);},
    close:async()=>{await ctx.close();await browser.close();}};
  return h;
}
module.exports={open};
