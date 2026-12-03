const {open}=require('./lib.js');
const fs=require('fs');
const OUT='/home/claude/rec/raw';
fs.mkdirSync(OUT,{recursive:true});
const only=process.argv[2];

const chapters={
  async c1(){ // ログインとガイド
    const h=await open({video:OUT+'/c1',overlay:true,linked:false});
    const p=h.page;
    await h.wait(2500);                       // tour step 1
    for(let i=0;i<7;i++){await h.wait(3200);await p.locator('#tour-nx').click();}
    await h.wait(3000);                       // last step
    await p.locator('#tour-nx').click();      // 完了
    await h.wait(800);
    await h.cap('① 最初に、ご自分の名前を選びます（1回だけ）');
    await h.wait(2500);
    await h.click('#claim [data-a=staff-claim]:has-text("佐藤")');
    await h.cap('② 右上に「ログイン中：佐藤」と表示されます');
    await h.wait(3000);
    await h.click('.tabs a[data-t=staff]');
    await h.cap('③ スタッフ画面で、全員のログイン連携の状態が分かります');
    await h.wait(3500);
    await h.cap('');
    await h.close();return h.errors;
  },
  async c2(){ // スケジュール
    const h=await open({video:OUT+'/c2',overlay:true,linked:true,tourDone:true});
    const p=h.page;
    await h.cap('① スケジュール：スタッフごとの1週間の予定が見られます');
    await h.wait(3500);
    await h.cap('② 「日」を押すと、1日の表示に切り替わります');
    await h.click('[data-a=view-mode][data-id=day]');
    await h.wait(3000);
    await h.click('[data-a=view-mode][data-id=week]');
    await h.cap('③ スタッフの名前で絞り込めます');
    await h.click('[data-a=filter-staff][data-id=s1]');
    await h.wait(2000);
    await h.click('[data-a=filter-staff][data-id=all]');
    await h.cap('④ 「＋ 予定を追加」から、面談や訪問を登録します');
    await h.click('button.btn.primary[data-a=ev-new]');
    await h.wait(800);
    await h.type('#f-title','初回面談（山田様）');
    await h.cap('件名・日付・担当・時間を入れます');
    await h.type('#f-start','14:00');
    await h.type('#f-end','15:00');
    await h.move('#f-client');
    await p.selectOption('#f-client',{label:'山田 花子（例）'});
    await h.cap('利用者さんを選ぶと、その方の予定として残ります');
    await h.wait(2000);
    await h.click('button[type=submit]');
    await h.cap('⑤ 保存すると、みんなの画面に反映されます');
    await h.wait(3500);
    await h.cap('');
    await h.close();return h.errors;
  },
  async c3(){ // 新規受付→契約手続き
    const h=await open({video:OUT+'/c3',overlay:true,linked:true,tourDone:true,hash:'intake'});
    const p=h.page;
    await h.cap('① 新規受付：「未対応」は薄い赤で目立ち、経過日数が出ます');
    await h.wait(4000);
    await h.cap('② 「＋ 新規受付を登録」で、依頼を受けたらすぐ記録します');
    await h.click('[data-a=cl-new]');
    await h.type('#c-name','渡辺 美咲（例）');
    await h.move('#c-src');await p.selectOption('#c-src',{label:'市役所'});
    await h.type('#c-city','吹田市');
    await h.type('#c-memo','窓口で相談あり。来週中に連絡する。');
    await h.wait(1200);
    await h.click('button[type=submit]');
    await h.wait(1500);
    await h.cap('③ 「チェックリスト」を開き、できたことの日付を入れます');
    await h.click('.row:has-text("渡辺") details.c-check summary');
    await h.wait(1200);
    await h.click('.row:has-text("渡辺") [data-a=step-today]');
    await h.cap('「今日」を押すと、今日の日付が入ります');
    await h.wait(3000);
    await p.goto('http://app.local/#contract');await h.wait(900);
    await h.cap('④ 契約手続き：6つの手続きの進み具合を日付で記録します');
    await h.wait(4000);
    await h.cap('吹田市は、計画案の段階で受給者証が事業所に届きます');
    await h.click('[data-a=step-today][data-step=certChecked]');
    await h.wait(2500);
    await h.cap('⑤ 全部そろうと「利用開始にする」が出ます');
    for(const k of ['mainPlan','mainMailed','mainConfirmed']){await h.click('[data-a=step-today][data-step='+k+']');}
    await h.wait(2000);
    await h.click('[data-a=go-active]');
    await h.cap('利用開始にすると、「利用開始・終了」画面へ移ります');
    await h.wait(3500);
    await h.cap('');
    await h.close();return h.errors;
  },
  async c4(){ // 利用開始・終了 と 手順の編集
    const h=await open({video:OUT+'/c4',overlay:true,linked:true,tourDone:true,hash:'done'});
    const p=h.page;
    await h.cap('① 利用開始・終了：進行中の方と、終了・辞退の方が分かれて並びます');
    await h.wait(4500);
    await h.cap('② 各利用者さんのチェックリストで、利用開始後・終了時の対応を確認します');
    await h.click('details.c-check summary');
    await h.wait(3500);
    await p.goto('http://app.local/#flow');await h.wait(900);
    await h.cap('③ 流れ・手順：受付から終了までの全体の流れを確認できます');
    await h.wait(4000);
    await h.cap('④ 「手順を編集」で、やることの追加・変更・並べ替えができます');
    await h.click('[data-a=flow-edit]');
    await h.type('#flow-new-active','ご家族への経過報告');
    await h.click('[data-a=flow-add][data-stage=active]');
    await h.wait(2500);
    await h.cap('追加した項目は、全員のチェックリストに反映されます');
    await h.wait(2500);
    await h.click('[data-a=flow-edit]');
    await h.cap('');
    await h.wait(1200);
    await h.close();return h.errors;
  }
};
(async()=>{
  for(const k of Object.keys(chapters)){
    if(only&&only!==k)continue;
    try{const e=await chapters[k]();console.log(k,'done errors:',JSON.stringify(e));}
    catch(err){console.log(k,'FAILED',err.message.split('\n')[0]);}
  }
})();
