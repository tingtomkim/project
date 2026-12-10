/** 게임 놀이터(tingtomkim.github.io/project) 공용 Firebase 연결.
 *  모든 게임이 같은 프로젝트를 쓰고, 데이터는 lobby/{게임}·rooms/{게임} 아래에 나뉜다.
 *  이 값들은 웹에 공개되는 값이다. 데이터 보호는 firebase/database.rules.json(보안 규칙)이 맡는다.
 *  친구 모드에 들어갈 때 처음 연결한다(혼자 하기만 하는 사람은 Firebase 에 접속하지 않는다). */
import { type FirebaseApp, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { type Database, getDatabase, onValue, ref } from 'firebase/database';

const CONFIG = {
  apiKey: 'AIzaSyACz_8N1idg-FsWjDucpekboFNeBJcVZAA',
  authDomain: 'tingtomkim-games.firebaseapp.com',
  databaseURL: 'https://tingtomkim-games-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'tingtomkim-games',
  storageBucket: 'tingtomkim-games.firebasestorage.app',
  messagingSenderId: '213479917687',
  appId: '1:213479917687:web:dbdb13928c6e802494de72',
};
let app: FirebaseApp | null = null, database: Database | null = null, offset = 0;
const init = () => app ??= initializeApp(CONFIG);
export function db(): Database {
  if (!database) {
    database = getDatabase(init());
    // 서버 시계 (기기 시계가 틀려도 방 목록 시간이 맞도록)
    onValue(ref(database, '.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; });
  }
  return database;
}
export const serverNow = () => Date.now() + offset;

let uid: Promise<string> | null = null;
/** 익명 로그인: 같은 브라우저에서는 늘 같은 유저 id */
export function signIn(): Promise<string> {
  return uid ??= new Promise<string>((ok, no) => {
    const auth = getAuth(init());
    const un = onAuthStateChanged(auth, u => { if (u) { un(); ok(u.uid); } }, e => { un(); uid = null; no(e); });
    if (!auth.currentUser) signInAnonymously(auth).catch(e => { un(); uid = null; no(e); });
  });
}
