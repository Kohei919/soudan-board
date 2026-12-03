/* 共有版（Firebase）を使う場合は、下の null を、Firebase の「ウェブアプリの設定」の内容に置き換えます。
   null のままのときは、「このブラウザ内に保存する版」として動きます。
   ※ apiKey は公開されても問題ない値です。データの保護は firestore.rules が行います。

window.SB_FIREBASE_CONFIG = {
  apiKey: "...",
  authDomain: "プロジェクトID.firebaseapp.com",
  projectId: "プロジェクトID",
  appId: "..."
};
*/
window.SB_FIREBASE_CONFIG = null;
