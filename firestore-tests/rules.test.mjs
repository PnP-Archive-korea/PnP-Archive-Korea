// Firestore 보안 규칙 테스트 (저장소 루트의 firestore.rules를 검사)
// 실행: cd firestore-tests && npm install && npm test   (Java 11+ 필요. 실제 프로젝트 데이터는 건드리지 않고 에뮬레이터에서만 돕니다)
// 규칙을 고칠 때마다 여기 시나리오를 먼저 통과시킨 뒤 콘솔에 게시하세요.
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
firebase.firestore.setLogLevel("silent");

const ts = () => firebase.firestore.FieldValue.serverTimestamp();
const inc = (n) => firebase.firestore.FieldValue.increment(n);
const env = await initializeTestEnvironment({
  projectId: "demo-pnp",
  firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 },
});
const G = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: "google.com" } }).firestore();
const ANON = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: "anonymous" } }).firestore();
const NOBODY = () => env.unauthenticatedContext().firestore();
const PID = { alice: "alicealicealice1", bob: "bobbobbobbobbob2", admin: "adminadminadmin3" };
const old = firebase.firestore.Timestamp.fromMillis(Date.now() - 3600e3);

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ✓", name); }
  catch (e) { fail++; console.log("  ✗", name, "—", e.message.split("\n")[0]); }
}
async function seed(extra) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await db.doc("users/alice").set({ nickname: "앨리스", publicId: PID.alice, createdAt: old, lastPostAt: null, ageOk: true });
    await db.doc("users/bob").set({ nickname: "밥", publicId: PID.bob, createdAt: old, lastPostAt: null, ageOk: true });
    await db.doc("users/oldie").set({ nickname: "옛사람", createdAt: old, lastPostAt: null, ageOk: true }); // publicId 없는 예전 계정
    await db.doc("users/admin").set({ nickname: "약증", publicId: PID.admin, createdAt: old, lastPostAt: null, ageOk: true });
    await db.doc("admins/admin").set({});
    await db.doc("comments/c-bob").set({ slug: "g1", publicId: PID.bob, nickname: "밥", text: "안녕", createdAt: old });
    await db.doc("comments/c-legacy").set({ slug: "g1", uid: "oldie", nickname: "옛사람", text: "예전 댓글", createdAt: old });
    await db.doc("comments/c-nopid").set({ slug: "g1", nickname: "?", text: "식별자 없음", createdAt: old });
    await db.doc("games/g1").set({ likes: 3 });
    if (extra) await extra(db);
  });
}
function postComment(db, uid, data) {
  const b = db.batch();
  b.set(db.collection("comments").doc(), { slug: "g1", nickname: data.nickname, text: "좋은 게임", createdAt: ts(), ...data });
  b.update(db.doc(`users/${uid}`), { lastPostAt: ts() });
  return b.commit();
}

console.log("\n[읽기]");
await seed();
await t("비로그인: 댓글 목록 읽기 허용", () => assertSucceeds(NOBODY().collection("comments").get()));
await t("비로그인: users 읽기 거부", () => assertFails(NOBODY().doc("users/alice").get()));
await t("일반 사용자: users 목록 조회 거부", () => assertFails(G("alice").collection("users").where("publicId", "==", PID.bob).get()));
await t("운영자: publicId로 users 조회 허용", () => assertSucceeds(G("admin").collection("users").where("publicId", "==", PID.bob).get()));
await t("일반 사용자: bans 읽기 거부(본인 것도)", () => assertFails(G("alice").doc("bans/alice").get()));

console.log("\n[가입·publicId]");
await seed();
const signup = (db, uid, extra) => { const b = db.batch(); b.set(db.doc(`users/${uid}`), { nickname: "새사람", createdAt: ts(), lastPostAt: null, ageOk: true, ...extra }); b.set(db.doc("nicknames/새사람"), { uid }); return b.commit(); };
await t("가입: publicId 포함 허용", () => assertSucceeds(signup(G("neo"), "neo", { publicId: "neoneoneoneoneo1" })));
await seed();
await t("가입: publicId 없이(예전 화면) 허용", () => assertSucceeds(signup(G("neo"), "neo")));
await seed();
await t("가입: publicId 형식 오류 거부", () => assertFails(signup(G("neo"), "neo", { publicId: "NOT-valid" })));
await t("가입: 익명 로그인 토큰 거부", () => assertFails(signup(ANON("neo"), "neo", { publicId: "neoneoneoneoneo1" })));
await t("가입: 예약어 닉네임 거부", () => { const db = G("neo"); const b = db.batch(); b.set(db.doc("users/neo"), { nickname: "운영자", createdAt: ts(), lastPostAt: null, ageOk: true }); b.set(db.doc("nicknames/운영자"), { uid: "neo" }); return assertFails(b.commit()); });
await t("백필: publicId 없는 계정에 한 번 추가 허용", () => assertSucceeds(G("oldie").doc("users/oldie").update({ publicId: "oldieoldieoldie1" })));
await t("백필: 이미 있는 publicId 변경 거부", () => assertFails(G("alice").doc("users/alice").update({ publicId: "zzzzzzzzzzzzzzz9" })));
await seed();
await t("백필: 형식 오류 거부", () => assertFails(G("oldie").doc("users/oldie").update({ publicId: "short" })));
await t("백필: publicId와 다른 필드 동시 변경 거부", () => assertFails(G("oldie").doc("users/oldie").update({ publicId: "oldieoldieoldie1", nickname: "바꿈" })));
await t("남의 users 문서에 publicId 추가 거부", () => assertFails(G("alice").doc("users/oldie").update({ publicId: "oldieoldieoldie1" })));
await t("[§6-7] 본인 users에 banned:false 쓰기 거부", () => assertFails(G("alice").doc("users/alice").update({ banned: false })));
await t("[§6-8] 본인 닉네임 변경 거부", () => assertFails(G("alice").doc("users/alice").update({ nickname: "앨리스2" })));

console.log("\n[댓글 작성]");
await seed();
await t("[§6-1] 비로그인 작성 거부", () => assertFails(NOBODY().collection("comments").add({ slug: "g1", publicId: PID.alice, nickname: "앨리스", text: "x", createdAt: ts() })));
await t("정상 작성 허용(publicId + lastPostAt 같은 batch)", () => assertSucceeds(postComment(G("alice"), "alice", { publicId: PID.alice, nickname: "앨리스" })));
await seed();
await t("[§6-2] uid 필드를 넣으면 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.alice, uid: "alice", nickname: "앨리스" })));
await t("[§6-2] 남의 publicId로 작성 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.bob, nickname: "앨리스" })));
await t("publicId 없이 작성 거부", () => assertFails(postComment(G("alice"), "alice", { nickname: "앨리스" })));
await t("publicId 없는 예전 계정은 작성 거부(백필 먼저)", () => assertFails(postComment(G("oldie"), "oldie", { publicId: "oldieoldieoldie1", nickname: "옛사람" })));
await t("작성 시 likes 필드 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.alice, nickname: "앨리스", likes: 99 })));
await t("작성 시 likes에 문자열(XSS 시도) 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.alice, nickname: "앨리스", likes: "<img src=x onerror=alert(1)>" })));
await t("lastPostAt 갱신 없이 작성 거부(도배 제한 우회)", () => assertFails(G("alice").collection("comments").add({ slug: "g1", publicId: PID.alice, nickname: "앨리스", text: "x", createdAt: ts() })));
await t("[§6-12] 익명 로그인 토큰으로 작성 거부", () => assertFails(postComment(ANON("alice"), "alice", { publicId: PID.alice, nickname: "앨리스" })));
await seed((db) => db.doc("bans/alice").set({ publicId: PID.alice, at: old, by: "admin" }));
await t("[§6-3] 차단(bans) 사용자 작성 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.alice, nickname: "앨리스" })));
await seed((db) => db.doc("users/alice").update({ banned: true }));
await t("[§6-3] 예전 방식 차단(banned:true) 사용자도 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.alice, nickname: "앨리스" })));
await seed((db) => db.doc("users/alice").update({ lastPostAt: firebase.firestore.Timestamp.fromMillis(Date.now() - 5000) }));
await t("[§6-4] 30초 안에 두 번째 댓글 거부", () => assertFails(postComment(G("alice"), "alice", { publicId: PID.alice, nickname: "앨리스" })));

console.log("\n[댓글 수정·삭제·좋아요]");
await seed();
await t("[§6-9] 남의 댓글 본문 수정 거부", () => assertFails(G("alice").doc("comments/c-bob").update({ text: "바꿈" })));
await t("좋아요 기록 없이 likes +1 거부", () => assertFails(G("alice").doc("comments/c-bob").update({ likes: 1 })));
await t("댓글 좋아요 정상(+1 기록과 같은 batch) 허용", () => { const db = G("alice"); const b = db.batch(); b.set(db.doc("comments/c-bob/likes/alice"), { at: ts() }); b.update(db.doc("comments/c-bob"), { likes: inc(1) }); return assertSucceeds(b.commit()); });
await t("[§6-10] 일반 사용자가 남의 댓글 삭제 거부", () => assertFails(G("alice").doc("comments/c-bob").delete()));
await t("publicId 없는 계정이 publicId 없는 댓글 삭제 거부", () => assertFails(G("oldie").doc("comments/c-nopid").delete()));
await t("본인 댓글(publicId) 삭제 허용", () => assertSucceeds(G("bob").doc("comments/c-bob").delete()));
await t("예전 댓글(uid) 본인 삭제 허용", () => assertSucceeds(G("oldie").doc("comments/c-legacy").delete()));
await seed();
await t("운영자: 남의 댓글 삭제 허용", () => assertSucceeds(G("admin").doc("comments/c-bob").delete()));

console.log("\n[게임 좋아요]");
await seed();
await t("[§6-5] games.likes를 +5로 설정 거부", () => assertFails(G("alice").doc("games/g1").update({ likes: 8 })));
await t("[§6-6] 좋아요 기록 없이 likes +1 거부", () => assertFails(G("alice").doc("games/g1").update({ likes: 4 })));
await t("게임 좋아요 정상(+1 기록과 같은 batch) 허용", () => { const db = G("alice"); const b = db.batch(); b.set(db.doc("games/g1/likes/alice"), { at: ts() }); b.set(db.doc("games/g1"), { likes: inc(1) }, { merge: true }); return assertSucceeds(b.commit()); });
await t("games.likes에 문자열 쓰기 거부", () => assertFails(G("bob").doc("games/g1").update({ likes: "<b>" })));

console.log("\n[차단 bans·운영자]");
await seed();
const ban = (db, uid, pid, by) => db.doc(`bans/${uid}`).set({ publicId: pid, at: ts(), by });
await t("일반 사용자: bans 만들기 거부", () => assertFails(ban(G("alice"), "bob", PID.bob, "alice")));
await t("운영자: publicId가 맞는 차단 기록 만들기 허용", () => assertSucceeds(ban(G("admin"), "bob", PID.bob, "admin")));
await t("운영자: 차단된 사용자 목록 조회 허용", () => assertSucceeds(G("admin").collection("bans").get()));
await t("차단된 본인이 bans 지우기 거부(탈퇴해도 기록은 남음)", () => assertFails(G("bob").doc("bans/bob").delete()));
await t("운영자: 차단 해제(삭제) 허용", () => assertSucceeds(G("admin").doc("bans/bob").delete()));
await t("운영자: publicId가 다른 계정을 가리키면 거부", () => assertFails(ban(G("admin"), "bob", PID.alice, "admin")));
await t("운영자: by를 남으로 적으면 거부", () => assertFails(ban(G("admin"), "bob", PID.bob, "alice")));
await t("[§6-11] admins/{me} 만들기 거부", () => assertFails(G("alice").doc("admins/alice").set({})));
await t("운영자: 예전 banned 해제 허용", async () => { await env.withSecurityRulesDisabled((c) => c.firestore().doc("users/bob").update({ banned: true })); return assertSucceeds(G("admin").doc("users/bob").update({ banned: false })); });

console.log("\n[탈퇴 순서: 좋아요·댓글 → 계정]");
await seed();
await t("탈퇴: 내 댓글 삭제 → users·nicknames 삭제 허용", async () => {
  await env.withSecurityRulesDisabled((c) => c.firestore().doc("nicknames/밥").set({ uid: "bob" }));
  const db = G("bob");
  await assertSucceeds(db.doc("comments/c-bob").delete());
  const b = db.batch(); b.delete(db.doc("users/bob")); b.delete(db.doc("nicknames/밥")); b.delete(db.doc("favorites/bob")); b.delete(db.doc("myLikes/bob"));
  return assertSucceeds(b.commit());
});

console.log(`\n${pass} 통과 / ${fail} 실패`);
await env.cleanup();
process.exit(fail ? 1 : 0);
