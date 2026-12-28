/* PnP 아카이브 KOREA — 구글 로그인 · 즐겨찾기 · 댓글 (2026-12-02)
 *
 * 메인(index.html), 게임 상세 페이지(game/<slug>/), 관리 화면(admin.html)이 함께 쓰는 모듈입니다.
 * <script type="module" src="/assets/community.js"></script> 로 불러옵니다.
 *
 * ▣ 처음 설정: 아래 FIREBASE_CONFIG에 Firebase 콘솔의 웹 앱 설정값을 붙여 넣으세요.
 *   값이 비어 있으면 로그인·하트·댓글이 화면에 아예 나타나지 않습니다(지금 올려도 사이트에 영향 없음).
 *   이 값들은 공개돼도 되는 식별자입니다. 실제 보호는 Firestore 보안 규칙(firestore.rules)이 합니다.
 *
 * ▣ 페이지에 붙이는 표시(HTML 속성)
 *   [data-acct]              상단 메뉴의 로그인/내 계정 버튼 자리
 *   [data-fav="<slug>"]      즐겨찾기(하트) 버튼
 *   [data-views="<slug>"]    조회수(이 요소가 있는 페이지에 들어오면 하루 한 번 +1, 숫자 표시)
 *   [data-comments="<slug>"] 댓글 영역
 *   [data-pc-login]          누르면 구글 로그인
 *   [data-community]         기능이 켜졌을 때만 보이는 요소(처음엔 hidden)
 *
 * ▣ 다른 스크립트에 알리는 이벤트(window): "pnp:auth", "pnp:favs"  — detail = PnPCommunity.state()
 */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB9Hw0OHQL151P7rZuS0tTNN-xiiky-sxU",
  authDomain: "pnp-archive-korea.firebaseapp.com",
  projectId: "pnp-archive-korea",
  appId: "1:447917654674:web:0bd2246f8e6181668bdc4b",
};

const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const COMMENT_MAX = 1000;
const COMMENT_GAP_SEC = 30;

// 로컬 테스트: localhost에서 ?emu=1 이면 Firebase 에뮬레이터에 연결
const IS_LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const USE_EMU = IS_LOCAL && (() => {
  try { if (new URLSearchParams(location.search).has("emu")) localStorage.setItem("pnp-emu", "1"); return localStorage.getItem("pnp-emu") === "1"; }
  catch (e) { return false; }
})();
// 디자인 확인 페이지(design-preview)만 가짜 백엔드를 넣습니다. 실제 사이트에서는 항상 undefined.
const PREVIEW_FB = window.__PNP_PREVIEW_FB__;
const ENABLED = !!FIREBASE_CONFIG.apiKey || USE_EMU || !!PREVIEW_FB;

/* ---------------- 문구 (KO / EN) ---------------- */
const TXT = {
  ko: {
    login: "로그인", loginGoogle: "구글로 로그인", logout: "로그아웃", myFavs: "내 즐겨찾기", withdraw: "회원 탈퇴",
    fav: "즐겨찾기", faved: "즐겨찾기됨", favAdd: "즐겨찾기에 추가", favRemove: "즐겨찾기에서 빼기",
    favAdded: "즐겨찾기에 담았어요", favRemoved: "즐겨찾기에서 뺐어요",
    like: "좋아요", likeOn: "좋아요 취소", likeOff: "좋아요", likeFail: "좋아요를 반영하지 못했어요. 잠시 후 다시 시도해 주세요.",
    cmTitle: "댓글", cmPost: "등록", cmPosting: "등록 중…",
    cmLogin: "로그인하면 댓글을 남길 수 있어요.", cmEmpty: "아직 댓글이 없어요. 첫 댓글을 남겨 보세요!",
    cmDelete: "삭제", cmDeleteQ: "이 댓글을 삭제할까요?", cmDeleted: "댓글을 삭제했어요",
    cmRule: "욕설·비방·광고·개인정보가 담긴 댓글은 운영자가 삭제할 수 있어요.", cmRuleLink: "개인정보처리방침",
    cmTooFast: (s) => `댓글은 ${COMMENT_GAP_SEC}초에 한 번 쓸 수 있어요. ${s}초 뒤에 다시 시도해 주세요.`,
    cmFail: "댓글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.", cmLoadFail: "댓글을 불러오지 못했어요.",
    me: "나", justNow: "방금", minAgo: (n) => `${n}분 전`, hourAgo: (n) => `${n}시간 전`, dayAgo: (n) => `${n}일 전`,
    signupTitle: "닉네임을 정해 주세요", signupLead: "댓글에는 구글 이름 대신 이 닉네임만 보여요.",
    nickLabel: "닉네임", nickHint: "한글·영문·숫자·밑줄(_) 2~12자 · 한 번 정하면 바꿀 수 없어요", age: "만 14세 이상입니다.",
    notice: "‘시작하기’를 누르면 회원 서비스 제공을 위해 개인정보 처리방침에 따라 정보가 처리돼요.", noticeLink: "처리방침 보기",
    save: "시작하기", cancel: "취소", close: "닫기",
    nickTaken: "이미 쓰고 있는 닉네임이에요.", nickBad: "한글·영문·숫자·밑줄(_)로 2~12자를 입력해 주세요.",
    nickReserved: "운영자로 오해할 수 있는 닉네임은 쓸 수 없어요.", needAge: "만 14세 이상만 가입할 수 있어요.",
saveFail: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
    welcome: (n) => `${n}님, 환영해요!`,
    withdrawTitle: "회원 탈퇴", withdrawLead: "탈퇴하면 아래 정보가 바로 지워지고 되돌릴 수 없어요.",
    withdrawGone: "지워지는 것: 닉네임, 즐겨찾기, 누른 좋아요(좋아요 수에서도 빠져요), 내가 쓴 댓글, 로그인 계정",
    withdrawKept: "남는 것: 운영 원칙을 어겨 차단된 적이 있다면 차단 기록만 차단일로부터 1년 동안 보관돼요.",
    withdrawWord: "탈퇴", withdrawType: (w) => `계속하려면 아래 칸에 ‘${w}’를 입력해 주세요.`, withdrawTypeLabel: "확인 문구 입력",
    withdrawMismatch: (w) => `‘${w}’를 정확히 입력해 주세요.`,
    withdrawGo: "탈퇴하기", withdrawDone: "탈퇴했어요. 그동안 이용해 주셔서 고마워요.", withdrawFail: "탈퇴를 마치지 못했어요. 다시 시도해 주세요.",
    popupBlocked: "로그인 창이 차단됐어요. 브라우저에서 팝업을 허용해 주세요.", loginFail: "로그인하지 못했어요. 다시 시도해 주세요.",
    iaTitle: (a) => `${a} 안에서는 구글 로그인이 막혀 있어요`,
    iaLead: "구글이 보안을 위해 앱 속 브라우저에서의 로그인을 허용하지 않아요. 브라우저로 옮겨서 로그인해 주세요.",
    iaOpen: "브라우저에서 열기", iaOpenNote: "지금 보던 페이지가 브라우저에서 그대로 열려요. 거기서 ‘구글로 로그인’을 한 번만 더 눌러 주세요.",
    iaManual: (a) => `${a}에서는 자동으로 옮길 수 없어요. 아래 순서대로 열어 주세요.`,
    iaStepInsta: "오른쪽 위 ⋯(더보기)를 눌러요.", iaStepMenu: "화면의 ⋯(더보기) 또는 공유 메뉴를 눌러요.",
    iaStepPick: "‘외부 브라우저에서 열기’ 또는 ‘Safari로 열기’를 골라요.",
    iaStepLogin: "열린 브라우저에서 ‘구글로 로그인’을 눌러요.",
    iaAlt: "안 열리면 ⋯(더보기) 메뉴의 ‘다른 브라우저로 열기’를 쓰거나, 링크를 복사해 Safari·Chrome 주소창에 붙여 넣어 주세요.",
    iaCopy: "링크 복사", iaCopied: "링크를 복사했어요. Safari나 Chrome 주소창에 붙여 넣어 주세요.", iaCopyFail: "복사하지 못했어요. 주소창의 링크를 길게 눌러 복사해 주세요.",
    arrTitle: "이어서 로그인할까요?", arrLead: "앱에서 브라우저로 옮겨 왔어요. 아래 버튼을 누르면 구글 로그인 창이 열려요.", later: "나중에",
    views: "조회",
    settings: "설정", setTitle: "설정", setLead: "계정 정보와 사이트 표시 방식을 바꿀 수 있어요.",
    grpProfile: "프로필", grpSite: "사이트",
    fNick: "닉네임", fNickNote: "닉네임은 가입 후 바꿀 수 없어요.",
    fEmail: "이메일", fEmailNote: "구글 계정의 이메일이에요. 다른 사람에게는 보이지 않아요.",
    fLogin: "로그인 방식", fLoginVal: "Google 계정으로 로그인", fLoginNote: "비밀번호는 사이트가 받거나 저장하지 않아요.",
    fWithdrawNote: "되돌릴 수 없어요.",
    profileWait: "로그인 상태를 확인하고 있어요…", profileLogin: "로그인하면 프로필을 확인할 수 있어요.",
    profileOff: "지금은 회원 기능을 쓸 수 없어요.",
    fTheme: "테마", themeLight: "라이트", themeDark: "다크", themeSystem: "시스템 설정",
    themeNote: "‘시스템 설정’은 기기의 밝기 설정을 따라요.",
    fLang: "언어", siteNote: "사이트 설정은 이 브라우저에만 저장돼요.",
    iaApps: { kakao: "카카오톡", insta: "인스타그램", fb: "페이스북", naver: "네이버 앱", line: "라인", daum: "다음 앱", everytime: "에브리타임", band: "밴드", app: "이 앱" },
  },
  en: {
    login: "Log in", loginGoogle: "Continue with Google", logout: "Log out", myFavs: "My favorites", withdraw: "Delete account",
    fav: "Favorite", faved: "Favorited", favAdd: "Add to favorites", favRemove: "Remove from favorites",
    favAdded: "Added to favorites", favRemoved: "Removed from favorites",
    like: "Like", likeOn: "Unlike", likeOff: "Like", likeFail: "Couldn’t save your like. Please try again.",
    cmTitle: "Comments", cmPost: "Post", cmPosting: "Posting…",
    cmLogin: "Log in to leave a comment.", cmEmpty: "No comments yet. Be the first!",
    cmDelete: "Delete", cmDeleteQ: "Delete this comment?", cmDeleted: "Comment deleted",
    cmRule: "Comments with abuse, spam or personal information may be removed.", cmRuleLink: "Privacy policy",
    cmTooFast: (s) => `You can post once every ${COMMENT_GAP_SEC} seconds. Try again in ${s}s.`,
    cmFail: "Couldn’t post your comment. Please try again.", cmLoadFail: "Couldn’t load comments.",
    me: "you", justNow: "just now", minAgo: (n) => `${n}m ago`, hourAgo: (n) => `${n}h ago`, dayAgo: (n) => `${n}d ago`,
    signupTitle: "Choose a nickname", signupLead: "Only this nickname is shown on your comments — never your Google name.",
    nickLabel: "Nickname", nickHint: "2–12 letters, numbers or _ · can’t be changed later", age: "I am 14 or older.",
    notice: "By continuing, your information is processed under our privacy policy to provide member features.", noticeLink: "Read policy",
    save: "Get started", cancel: "Cancel", close: "Close",
    nickTaken: "That nickname is taken.", nickBad: "Use 2–12 letters, numbers or _.",
    nickReserved: "Nicknames that look like staff aren’t allowed.", needAge: "You must be 14 or older.",
saveFail: "Couldn’t save. Please try again.",
    welcome: (n) => `Welcome, ${n}!`,
    withdrawTitle: "Delete account", withdrawLead: "Deleting your account removes the following right away. This can’t be undone.",
    withdrawGone: "Deleted: your nickname, favorites, likes (also removed from the counts), your comments and your login account",
    withdrawKept: "Kept: if you were ever blocked for breaking the rules, only the block record is kept for 1 year from the block date.",
    withdrawWord: "DELETE", withdrawType: (w) => `To continue, type “${w}” below.`, withdrawTypeLabel: "Confirmation text",
    withdrawMismatch: (w) => `Please type “${w}” exactly.`,
    withdrawGo: "Delete", withdrawDone: "Your account was deleted. Thanks for being here.", withdrawFail: "Couldn’t finish deleting. Please try again.",
    popupBlocked: "The login window was blocked. Please allow pop-ups.", loginFail: "Couldn’t log in. Please try again.",
    iaTitle: (a) => `Google login is blocked inside ${a}`,
    iaLead: "For security, Google doesn’t allow logging in from in-app browsers. Please continue in your browser.",
    iaOpen: "Open in browser", iaOpenNote: "This page opens in your browser as is. Just tap “Continue with Google” once more there.",
    iaManual: (a) => `${a} can’t hand you over automatically. Please follow these steps.`,
    iaStepInsta: "Tap ⋯ (More) at the top right.", iaStepMenu: "Tap the ⋯ (More) or share menu.",
    iaStepPick: "Choose “Open in external browser” or “Open in Safari”.",
    iaStepLogin: "In the browser, tap “Continue with Google”.",
    iaAlt: "If nothing opens, use “Open in another browser” from the ⋯ menu, or copy the link and paste it into Safari or Chrome.",
    iaCopy: "Copy link", iaCopied: "Link copied. Paste it into Safari or Chrome.", iaCopyFail: "Couldn’t copy. Long-press the link in the address bar to copy it.",
    arrTitle: "Continue logging in?", arrLead: "You’ve moved from the app to your browser. Tap below to open the Google login window.", later: "Later",
    views: "Views",
    settings: "Settings", setTitle: "Settings", setLead: "Manage your account and how the site looks.",
    grpProfile: "Profile", grpSite: "Site",
    fNick: "Nickname", fNickNote: "Nicknames can’t be changed after sign-up.",
    fEmail: "Email", fEmailNote: "Your Google account email. Never shown to others.",
    fLogin: "Sign-in method", fLoginVal: "Signed in with Google", fLoginNote: "This site never receives or stores a password.",
    fWithdrawNote: "This can’t be undone.",
    profileWait: "Checking your login…", profileLogin: "Log in to see your profile.",
    profileOff: "Member features are unavailable right now.",
    fTheme: "Theme", themeLight: "Light", themeDark: "Dark", themeSystem: "System",
    themeNote: "“System” follows your device’s appearance setting.",
    fLang: "Language", siteNote: "Site settings are saved in this browser only.",
    iaApps: { kakao: "KakaoTalk", insta: "Instagram", fb: "Facebook", naver: "the NAVER app", line: "LINE", daum: "the Daum app", everytime: "Everytime", band: "BAND", app: "this app" },
  },
};
const lang = () => (document.documentElement.lang === "en" ? "en" : "ko");
const t = (k, ...a) => { const v = TXT[lang()][k]; return typeof v === "function" ? v(...a) : v; };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const NICK_RE = /^[가-힣a-zA-Z0-9_]{2,12}$/;
const RESERVED_RE = /(운영자|관리자|admin|pnp아카이브|pnparchive)/i;

const ICON = {
  user: '<svg class="pc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
  heart: '<svg class="pc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
  google: '<svg class="pc-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"/></svg>',
  thumb: '<svg class="pc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>',
  gear: '<svg class="pc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
  eye: '<svg class="pc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/></svg>',
  chat: '<svg class="pc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>',
};

/* ---------------- 스타일 (사이트 토큰을 그대로 사용) ---------------- */
const CSS = `
.pc-ic{width:1em;height:1em;flex:none;display:inline-block;vertical-align:-.125em}
.pc-acct-wrap{position:relative;display:inline-flex}
.pc-acct{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 15px 0 13px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:14px;font-weight:700;white-space:nowrap;cursor:pointer;transition:border-color .2s,transform .15s}
.pc-acct:hover{border-color:var(--brand-hi,var(--brand-mid))}
.pc-acct:active{transform:scale(.98)}
.pc-acct .pc-ic{font-size:16px}
.pc-av{width:24px;height:24px;border-radius:50%;background:var(--brand);color:var(--on-brand);display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex:none}
.pc-acct.is-in{padding-left:6px}
.pc-acct .pc-nick{max-width:110px;overflow:hidden;text-overflow:ellipsis}
@media (max-width:1180px){.pc-acct{padding:0 12px 0 11px;font-size:13.5px}.pc-acct.is-in{padding-left:6px}}
@media (max-width:640px){.pc-acct{width:40px;padding:0;justify-content:center}.pc-acct.is-in{padding:0}.pc-acct .pc-lbl,.pc-acct .pc-nick{display:none}}
@media (max-width:480px){.pc-acct{width:36px;height:36px}}
.pc-menu{position:absolute;right:0;top:calc(100% + 8px);min-width:200px;background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 40px -16px rgb(0 0 0 / .35);padding:6px;z-index:60}
.pc-menu .pc-who{padding:10px 12px 8px;font-size:13px;color:var(--muted);border-bottom:1px solid var(--line);margin-bottom:4px;word-break:break-all}
.pc-menu .pc-who b{display:block;color:var(--ink);font-size:15px}
.pc-menu a,.pc-menu button{display:flex;width:100%;align-items:center;gap:8px;padding:10px 12px;border:0;border-radius:10px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;text-decoration:none;cursor:pointer}
.pc-menu a:hover,.pc-menu button:hover{background:var(--surface-2)}
.pc-fav{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 16px 0 14px;border-radius:999px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:14px;font-weight:700;cursor:pointer;transition:border-color .2s,background .2s,color .2s,transform .15s}
.pc-fav .pc-ic{font-size:17px;transition:transform .25s cubic-bezier(.16,1,.3,1)}
.pc-fav:hover{border-color:#D9534F}
.pc-fav:active{transform:scale(.97)}
.pc-fav[aria-pressed="true"]{border-color:#D9534F;color:#B83A36;background:color-mix(in srgb,#D9534F 9%,var(--surface))}
.pc-fav[aria-pressed="true"] .pc-ic{fill:currentColor;transform:scale(1.08)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .pc-fav[aria-pressed="true"]{color:#F08B87}}
:root[data-theme="dark"] .pc-fav[aria-pressed="true"]{color:#F08B87}
.pc-like{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 16px 0 14px;border-radius:999px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:14px;font-weight:700;cursor:pointer;transition:border-color .2s,background .2s,color .2s,transform .15s}
.pc-like .pc-ic{font-size:17px;transition:transform .25s cubic-bezier(.16,1,.3,1)}
.pc-like .pc-cnt-n{font-family:Outfit,"Noto Sans KR",sans-serif;font-weight:600}
.pc-like:hover{border-color:var(--brand-mid)}
.pc-like:active{transform:scale(.97)}
.pc-like[aria-pressed="true"]{border-color:var(--brand-mid);color:var(--brand);background:color-mix(in srgb,var(--brand-mid) 10%,var(--surface))}
.pc-like[aria-pressed="true"] .pc-ic{fill:color-mix(in srgb,currentColor 22%,transparent);transform:rotate(-10deg) scale(1.08)}
.pc-clike{display:inline-flex;align-items:center;gap:5px;margin-left:auto;border:0;background:none;color:var(--muted);font:inherit;font-size:13px;cursor:pointer;padding:3px 8px;border-radius:999px;transition:color .2s,background .2s}
.pc-clike .pc-ic{font-size:14px}
.pc-clike:hover{color:var(--ink);background:var(--surface-2)}
.pc-clike[aria-pressed="true"]{color:var(--brand-mid);font-weight:700}
.pc-clike[aria-pressed="true"] .pc-ic{fill:color-mix(in srgb,currentColor 22%,transparent)}
.pc-clike b{font:600 12.5px Outfit,"Noto Sans KR",sans-serif;color:inherit}
.pc-cm{margin-top:48px}
.pc-cm h2{display:flex;align-items:center;gap:8px;font-size:21px;font-weight:900;letter-spacing:-.03em;margin-bottom:16px}
.pc-cm h2 .pc-n{font-family:Outfit,"Noto Sans KR",sans-serif;font-weight:600;color:var(--muted);font-size:18px}
.pc-form{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px}
.pc-form textarea{display:block;width:100%;min-height:92px;resize:vertical;border:0;background:transparent;color:var(--ink);font:inherit;font-size:15px;line-height:1.65;outline:none}
.pc-form textarea::placeholder{color:var(--muted)}
.pc-form:focus-within{border-color:var(--brand-mid);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand-mid) 18%,transparent)}
.pc-form-foot{display:flex;align-items:center;justify-content:flex-end;gap:12px;margin-top:8px}
.pc-form-foot .pc-as{margin-right:auto;font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px}
.pc-cnt{font:500 12.5px Outfit,sans-serif;color:var(--muted)}
.pc-cnt.over{color:#B83A36}
.pc-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 20px;border-radius:999px;border:1px solid var(--brand);background:var(--brand);color:var(--on-brand);font:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap;transition:background .2s,transform .15s}
.pc-btn:hover{background:var(--brand-mid)}
.pc-btn:active{transform:scale(.98)}
.pc-btn:disabled{opacity:.5;cursor:default;transform:none}
.pc-btn.ghost{background:var(--surface);color:var(--ink);border-color:var(--line)}
.pc-btn.ghost:hover{border-color:var(--brand-mid);background:var(--surface)}
.pc-btn.danger{background:#B83A36;border-color:#B83A36;color:#fff}
.pc-login-box{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;background:var(--surface);border:1px dashed var(--line-strong,var(--line));border-radius:16px;padding:16px 18px;font-size:15px;color:var(--muted)}
.pc-list{list-style:none;margin:20px 0 0;padding:0;display:flex;flex-direction:column;gap:10px}
.pc-item{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px 18px}
.pc-item.mine{border-color:color-mix(in srgb,var(--brand-mid) 35%,var(--line))}
.pc-meta{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);margin-bottom:4px}
.pc-meta b{color:var(--ink);font-size:14px}
.pc-meta .pc-me{font-size:11.5px;font-weight:700;color:var(--brand-mid);border:1px solid currentColor;border-radius:999px;padding:0 7px;line-height:18px}
.pc-meta .pc-del{border:0;background:none;color:var(--muted);font:inherit;font-size:13px;cursor:pointer;padding:2px 4px;border-radius:6px}
.pc-meta .pc-del:hover{color:#B83A36;text-decoration:underline}
.pc-text{font-size:15px;line-height:1.7;white-space:pre-wrap;word-break:break-word}
.pc-empty{margin-top:16px;padding:22px;text-align:center;color:var(--muted);font-size:14.5px;border:1px dashed var(--line);border-radius:16px}
.pc-rule{margin-top:12px;font-size:12.5px;color:var(--muted)}
.pc-rule a{color:inherit}
.pc-dlg{margin:auto;border:0;padding:0;border-radius:22px;background:var(--surface);color:var(--ink);width:min(420px,calc(100vw - 32px));box-shadow:0 30px 70px -20px rgb(0 0 0 / .5)}
.pc-dlg::backdrop{background:rgb(10 14 6 / .5)}
.pc-dlg form{padding:26px 24px 22px}
.pc-dlg h3{font-size:20px;font-weight:900;letter-spacing:-.03em;margin:0 0 6px}
.pc-dlg .pc-lead{font-size:14px;color:var(--muted);margin:0 0 18px;line-height:1.6}
.pc-dlg label.pc-f{display:block;font-size:13px;font-weight:700;margin-bottom:6px}
.pc-dlg input[type=text]{width:100%;height:46px;border-radius:12px;border:1px solid var(--line-strong,var(--line));background:var(--bg);color:var(--ink);padding:0 14px;font:inherit;font-size:16px}
.pc-dlg input[type=text]:focus{outline:none;border-color:var(--brand-mid);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand-mid) 20%,transparent)}
.pc-dlg .pc-hint{font-size:12.5px;color:var(--muted);margin:6px 0 14px}
.pc-dlg .pc-chk{display:flex;align-items:center;gap:9px;font-size:14px;margin:8px 0;cursor:pointer}
.pc-dlg .pc-chk input{width:18px;height:18px;accent-color:var(--brand);flex:none}
.pc-dlg .pc-chk a{color:var(--muted);font-size:13px;margin-left:2px}
.pc-dlg .pc-err{min-height:20px;font-size:13px;color:#B83A36;margin:10px 0 0}
.pc-dlg .pc-acts{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.pc-dlg .pc-note{font-size:12.5px;line-height:1.6;color:var(--muted);margin:12px 0 0}
.pc-dlg .pc-note a{color:inherit}
.pc-ia-ic{width:48px;height:48px;border-radius:14px;background:var(--gold,#F9B365);color:var(--brand-deep,#1B2410);display:flex;align-items:center;justify-content:center;margin-bottom:14px}
.pc-ia-ic svg{width:24px;height:24px}
.pc-ia-note{font-size:13.5px;color:var(--ink-soft,var(--ink));background:var(--surface-2,var(--bg));border-radius:12px;padding:10px 12px;margin:-6px 0 14px;line-height:1.55}
.pc-ia-steps{margin:-4px 0 14px;padding:0;list-style:none;counter-reset:ia;display:grid;gap:8px}
.pc-ia-steps li{counter-increment:ia;display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.5}
.pc-ia-steps li::before{content:counter(ia);flex:none;width:22px;height:22px;border-radius:50%;background:var(--brand);color:var(--on-brand,#fff);font:700 12px/22px Outfit,sans-serif;text-align:center;margin-top:1px}
.pc-ia-alt{font-size:12.5px;color:var(--muted);line-height:1.55;margin:0}
.pc-dlg .pc-ia-acts{flex-wrap:wrap}
.pc-dlg .pc-ia-acts .pc-btn.main{flex:1 1 100%;height:46px;font-size:15px}
.pc-views{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 4px;font-size:14px;font-weight:600;color:var(--muted)}
.pc-views .pc-ic{font-size:17px}
.pc-views .pc-cnt-n{font-family:Outfit,"Noto Sans KR",sans-serif;font-weight:600;color:var(--ink-soft,var(--ink))}
@media (max-width:640px){
  .pc-dlg.pc-sheet{margin:auto 0 0;width:100%;max-width:100%;border-radius:22px 22px 0 0;max-height:92vh}
  .pc-dlg.pc-sheet form{padding:24px 20px calc(18px + env(safe-area-inset-bottom))}
  .pc-dlg.pc-sheet[open]{animation:pcUp .28s cubic-bezier(.16,1,.3,1)}
}
@keyframes pcUp{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.pc-dlg.pc-sheet[open]{animation:none}}
/* 설정 화면 */
.pc-settings{display:grid;gap:28px;max-width:720px;padding-bottom:72px}
.pc-set-grp{min-width:0}
.pc-set-h{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 8px 4px}
.pc-set-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:4px 20px}
.pc-set-dl{margin:0}
.pc-set-row{display:grid;grid-template-columns:150px minmax(0,1fr);gap:6px 16px;padding:16px 0;border:0;border-bottom:1px solid var(--line);margin:0;min-width:0}
.pc-set-row:last-child{border-bottom:0}
.pc-set-k{font-size:14px;font-weight:700;color:var(--ink);padding:0;float:none}
/* fieldset의 legend는 그리드 칸에 들어가지 않으므로 float로 왼쪽 칸을 만듦 */
.pc-set-fs{display:block}
.pc-set-fs>legend.pc-set-k{float:left;width:150px;padding-top:7px}
.pc-set-fs>.pc-set-v{margin-left:166px}
.pc-set-v{margin:0;min-width:0;display:flex;flex-direction:column;gap:6px}
.pc-set-val{display:inline-flex;align-items:center;gap:8px;font-size:15px;color:var(--ink);overflow-wrap:anywhere}
.pc-set-v small,.pc-set-danger small{font-size:12.5px;color:var(--muted);line-height:1.5}
.pc-set-msg{padding:18px 0;color:var(--ink-soft,var(--muted));display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.pc-set-msg p{margin:0}
.pc-seg{display:flex;flex-wrap:wrap;gap:6px}
.pc-seg label{position:relative;cursor:pointer}
.pc-seg input{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.pc-seg span{display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line-strong,var(--line));background:var(--surface);color:var(--ink);font-size:14px;font-weight:500}
.pc-seg input:checked+span{background:var(--brand);border-color:var(--brand);color:var(--on-brand,#fff);font-weight:700}
.pc-seg input:focus-visible+span{outline:2px solid var(--brand,var(--brand-mid));outline-offset:2px}
.pc-set-danger{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:6px;padding:18px 0 16px;border-top:1px dashed var(--line-strong,var(--line))}
.pc-set-wd{border:0;background:none;padding:6px 0;font:inherit;font-size:13.5px;color:var(--muted);text-decoration:underline;text-underline-offset:3px;cursor:pointer;border-radius:6px}
.pc-set-wd:hover,.pc-set-wd:focus-visible{color:#B83A36}
.pc-wd-list{margin:0 0 14px;padding-left:18px;font-size:13.5px;color:var(--ink-soft,var(--muted));line-height:1.6;display:grid;gap:4px}
@media (max-width:560px){.pc-set-card{padding:2px 16px}.pc-set-row{grid-template-columns:minmax(0,1fr)}.pc-set-fs>legend.pc-set-k{width:100%;padding:0 0 8px}.pc-set-fs>.pc-set-v{margin-left:0;clear:both}}
.pc-toast{position:fixed;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;z-index:80;background:var(--ink);color:var(--bg);padding:11px 18px;border-radius:999px;font-size:14px;font-weight:500;max-width:calc(100vw - 32px);text-align:center;box-shadow:0 12px 30px -10px rgb(0 0 0 / .4);transition:opacity .25s,transform .25s;pointer-events:none}
.pc-toast.on{opacity:1;transform:translate(-50%,0)}
`;

/* ---------------- 상태 ---------------- */
let fb = null;            // { app, auth, db, A: auth 모듈, F: firestore-lite 모듈 }
let user = null;          // Firebase 사용자
let profile = null;       // users/{uid} 문서 (없으면 null = 가입 전)
let authReady = false;
let favs = [];            // 즐겨찾기 slug 목록(추가한 순서)
let favsReady = false;
let isAdmin = false;
const commentCache = new Map(); // slug → 댓글 배열
const gameLikes = new Map();    // slug → 좋아요 수
const viewCounts = new Map();   // slug → 조회수(views/{slug}.n)
let myLikes = { games: [], comments: [] }; // 내가 누른 좋아요(myLikes/{uid}, 본인만 읽음)
let myLikesReady = false;

// 지난번에 로그인 상태였는지(첫 화면에서 '로그인' 버튼을 바로 보여 줄지 판단)
const wasIn = () => { try { return localStorage.getItem("pnp-signed") === "1"; } catch (e) { return false; } };
const setWasIn = (v) => { try { v ? localStorage.setItem("pnp-signed", "1") : localStorage.removeItem("pnp-signed"); } catch (e) {} };

const state = () => ({
  enabled: ENABLED, authReady, signedIn: !!(user && profile), uid: user?.uid || null,
  nickname: profile?.nickname || null, favs: favs.slice(), favsReady, isAdmin,
  likedGames: myLikes.games.slice(), likedComments: myLikes.comments.slice(),
});
const emit = (name) => window.dispatchEvent(new CustomEvent(name, { detail: state() }));

/* ---------------- 공통 UI 도구 ---------------- */
let toastEl, toastTimer;
function toast(msg) {
  if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "pc-toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("on"), 3200);
}
function gtagEv(name, params) { try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) {} }

function dialog(html, onSubmit, setup) {
  const d = document.createElement("dialog");
  d.className = "pc-dlg";
  d.innerHTML = `<form method="dialog" novalidate>${html}</form>`;
  document.body.appendChild(d);
  const form = d.querySelector("form");
  const done = (v) => { d.close(); d.remove(); return v; };
  return new Promise((resolve) => {
    d.addEventListener("cancel", (e) => { e.preventDefault(); resolve(done(null)); });
    form.querySelector("[data-cancel]")?.addEventListener("click", (e) => { e.preventDefault(); resolve(done(null)); });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      try { const r = await onSubmit(form); if (r !== false) resolve(done(r ?? true)); }
      finally { if (d.isConnected) btn.disabled = !!(form.word && !withdrawOk(form.word.value)); }
    });
    if (setup) setup(d);
    d.showModal();
  });
}

function relTime(ms) {
  if (!ms) return t("justNow");
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return t("justNow");
  if (s < 3600) return t("minAgo", Math.floor(s / 60));
  if (s < 86400) return t("hourAgo", Math.floor(s / 3600));
  if (s < 86400 * 7) return t("dayAgo", Math.floor(s / 86400));
  return new Date(ms).toLocaleDateString(lang() === "en" ? "en-US" : "ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });
}

/* ---------------- Firebase 불러오기 ---------------- */
let fbPromise = null;
function loadFirebase() {
  if (fbPromise) return fbPromise;
  fbPromise = (async () => {
    if (PREVIEW_FB) { fb = PREVIEW_FB; return fb; }
    const [appM, A, F] = await Promise.all([
      import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore-lite.js"),
    ]);
    const cfg = USE_EMU && !FIREBASE_CONFIG.apiKey
      ? { apiKey: "demo-key", authDomain: "demo-pnp.firebaseapp.com", projectId: "demo-pnp", appId: "demo" }
      : FIREBASE_CONFIG;
    const app = appM.initializeApp(cfg);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    if (USE_EMU) {
      A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }
    fb = { app, auth, db, A, F };
    return fb;
  })();
  return fbPromise;
}

/* ---------------- 로그인 ---------------- */
/* 인앱 브라우저(카카오톡·인스타그램 등): 구글이 로그인을 막으므로 바깥 브라우저로 안내 */
function inAppKind(ua = navigator.userAgent) {
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/Instagram/i.test(ua)) return "insta";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "fb";
  if (/NAVER\(inapp/i.test(ua)) return "naver";
  if (/\bLine\//i.test(ua)) return "line";
  if (/DaumApps/i.test(ua)) return "daum";
  if (/everytimeApp/i.test(ua)) return "everytime";
  if (/\bBAND\//.test(ua)) return "band";
  if (/; wv\)/.test(ua)) return "app"; // 그 밖의 안드로이드 웹뷰
  return null;
}
/* 바깥 브라우저로 옮기는 주소. 열린 브라우저에서 ?pnp-login=1을 보고 로그인 창을 이어서 띄웁니다.
   · 카카오톡: kakaotalk://web/openExternal (iOS·안드로이드 모두)
   · 라인: ?openExternalBrowser=1
   · 그 밖의 안드로이드 앱(인스타그램·페이스북·네이버 등): intent:// 로 Chrome 열기
   · iOS 인스타그램·페이스북 등: 앱이 자동 전환을 막아서 수동 안내만 가능 → null */
const UA = navigator.userAgent;
const IS_ANDROID = /Android/i.test(UA);
const LOGIN_PARAM = "pnp-login";
function loginReturnUrl() {
  const u = new URL(location.href);
  u.searchParams.delete("openExternalBrowser");
  u.searchParams.set(LOGIN_PARAM, "1");
  return u.href;
}
function externalUrl(kind) {
  const url = loginReturnUrl();
  if (kind === "kakao") return "kakaotalk://web/openExternal?url=" + encodeURIComponent(url);
  if (kind === "line") { const u = new URL(url); u.searchParams.set("openExternalBrowser", "1"); return u.href; }
  if (IS_ANDROID) {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=https;package=com.android.chrome;end`;
  }
  return null;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch (e) { return false; }
}
function inAppSheet(kind) {
  const app = t("iaApps")[kind] || t("iaApps").app;
  const ext = externalUrl(kind);
  gtagEv("login_inapp_blocked", { app: kind, can_escape: ext ? "yes" : "no" });
  const body = ext
    ? `<p class="pc-ia-note">${esc(t("iaOpenNote"))}</p>`
    : `<p class="pc-lead" style="margin-top:-8px">${esc(t("iaManual", app))}</p>
       <ol class="pc-ia-steps"><li>${esc(t(kind === "insta" ? "iaStepInsta" : "iaStepMenu"))}</li><li>${esc(t("iaStepPick"))}</li><li>${esc(t("iaStepLogin"))}</li></ol>`;
  return dialog(`
    <div class="pc-ia-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>
    <h3>${esc(t("iaTitle", app))}</h3>
    <p class="pc-lead">${esc(t("iaLead"))}</p>
    ${body}
    ${ext ? `<p class="pc-ia-alt">${esc(t("iaAlt"))}</p>` : ""}
    <div class="pc-acts pc-ia-acts">
      ${ext ? `<button class="pc-btn main" type="submit" autofocus>${esc(t("iaOpen"))}</button>` : ""}
      <button class="pc-btn ghost" type="button" data-copy>${esc(t("iaCopy"))}</button>
      <button class="pc-btn ghost" type="${ext ? "button" : "submit"}" ${ext ? "data-cancel" : "autofocus"}>${esc(t("close"))}</button>
    </div>`,
  async () => {
    if (ext) { gtagEv("login_inapp_escape", { app: kind }); location.href = ext; }
    return true;
  },
  (d) => {
    d.classList.add("pc-sheet");
    d.querySelector("[data-copy]").addEventListener("click", async (e) => {
      e.preventDefault();
      const ok = await copyText(loginReturnUrl());
      gtagEv("login_inapp_copy", { app: kind, ok: ok ? "yes" : "no" });
      toast(t(ok ? "iaCopied" : "iaCopyFail"));
    });
  });
}

/* 앱에서 바깥 브라우저로 옮겨 온 경우(?pnp-login=1): 주소에서 표시를 지우고, 로그인 전이면 이어서 로그인할지 묻습니다.
   팝업은 사용자가 누른 직후에만 열 수 있어서 버튼을 한 번 더 누르게 합니다. */
const ARRIVED_FOR_LOGIN = (() => {
  try {
    const u = new URL(location.href);
    const has = u.searchParams.has(LOGIN_PARAM);
    if (has || u.searchParams.has("openExternalBrowser")) {
      u.searchParams.delete(LOGIN_PARAM); u.searchParams.delete("openExternalBrowser");
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    }
    return has;
  } catch (e) { return false; }
})();
let arrivalAsked = false;
function maybeContinueLogin() {
  if (!ARRIVED_FOR_LOGIN || arrivalAsked || inAppKind() || user) return;
  arrivalAsked = true;
  gtagEv("login_inapp_arrived", {});
  dialog(`
    <h3>${esc(t("arrTitle"))}</h3>
    <p class="pc-lead">${esc(t("arrLead"))}</p>
    <div class="pc-acts"><button class="pc-btn ghost" type="button" data-cancel>${esc(t("later"))}</button><button class="pc-btn" type="submit" autofocus>${ICON.google}${esc(t("loginGoogle"))}</button></div>`,
  async () => { signIn(); return true; });
}

async function signIn() {
  const kind = inAppKind();
  if (kind) { await inAppSheet(kind); return; }
  const { auth, A } = await loadFirebase();
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await A.signInWithPopup(auth, provider);
    gtagEv("login", { method: "Google" });
  } catch (e) {
    if (e?.code === "auth/popup-blocked") toast(t("popupBlocked"));
    else if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e?.code)) { console.error(e); toast(t("loginFail")); }
  }
}
async function signOut() {
  const { auth, A } = await loadFirebase();
  await A.signOut(auth);
}

async function loadProfile() {
  const { db, F } = fb;
  const snap = await F.getDoc(F.doc(db, "users", user.uid));
  profile = snap.exists() ? snap.data() : null;
}
/* 공개 식별자(publicId): 댓글에는 로그인 식별값(uid) 대신 이 값만 남깁니다.
   영소문자·숫자 16자, 가입 때 한 번 만들고 바꾸지 않습니다(보안 규칙이 강제). */
function newPublicId() {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789", out = [];
  const buf = new Uint8Array(32);
  while (out.length < 16) {
    crypto.getRandomValues(buf);
    for (const b of buf) if (b < 252 && out.length < 16) out.push(abc[b % 36]); // 252 = 36×7, 치우침 없이
  }
  return out.join("");
}
/* 예전에 가입해 publicId가 없는 계정은 한 번 채워 넣습니다.
   여러 기기에서 동시에 로그인해도 값이 하나로 정해지도록 트랜잭션 안에서 다시 읽고 없을 때만 씁니다.
   실패해도(예: 규칙 반영 전) 사이트 이용은 계속되고, 댓글 쓰기·탈퇴 직전에 다시 시도합니다. */
async function ensurePublicId() {
  if (!user || !profile) return false;
  if (profile.publicId) return true;
  const { db, F } = fb;
  try {
    const ref = F.doc(db, "users", user.uid);
    const pid = await F.runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return null;
      const cur = snap.data().publicId;
      if (cur) return cur;
      const next = newPublicId();
      tx.update(ref, { publicId: next });
      return next;
    });
    if (pid) profile.publicId = pid;
    return !!pid;
  } catch (e) { console.warn("publicId", e); return false; }
}
// 좋아요 수는 항상 0 이상의 정수로만 화면에 씁니다(저장된 값이 이상해도 HTML이 되지 않게).
const toCount = (v) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
async function loadFavs() {
  const { db, F } = fb;
  try {
    const snap = await F.getDoc(F.doc(db, "favorites", user.uid));
    favs = snap.exists() ? (snap.data().slugs || []) : [];
  } catch (e) { console.error(e); favs = []; }
  favsReady = true;
}
async function loadMyLikes() {
  const { db, F } = fb;
  try {
    const snap = await F.getDoc(F.doc(db, "myLikes", user.uid));
    const d = snap.exists() ? snap.data() : {};
    myLikes = { games: d.games || [], comments: d.comments || [] };
  } catch (e) { console.error(e); myLikes = { games: [], comments: [] }; }
  myLikesReady = true;
}
async function fetchGameLikes(slug) {
  await loadFirebase();
  const { db, F } = fb;
  try { const snap = await F.getDoc(F.doc(db, "games", slug)); gameLikes.set(slug, snap.exists() ? toCount(snap.data().likes) : 0); }
  catch (e) { console.error(e); if (!gameLikes.has(slug)) gameLikes.set(slug, 0); }
}
async function checkAdmin() {
  const { db, F } = fb;
  try { isAdmin = (await F.getDoc(F.doc(db, "admins", user.uid))).exists(); } catch (e) { isAdmin = false; }
}

function nickError(n) {
  if (!NICK_RE.test(n)) return t("nickBad");
  if (RESERVED_RE.test(n)) return t("nickReserved");
  return "";
}

/* 가입: 닉네임 + 만 14세 확인 + 개인정보처리방침 동의 */
async function signupFlow() {
  const ok = await dialog(`
    <h3>${esc(t("signupTitle"))}</h3>
    <p class="pc-lead">${esc(t("signupLead"))}</p>
    <label class="pc-f" for="pcNick">${esc(t("nickLabel"))}</label>
    <input type="text" id="pcNick" name="nick" maxlength="12" autocomplete="nickname" autocapitalize="off" spellcheck="false" required>
    <p class="pc-hint">${esc(t("nickHint"))}</p>
    <label class="pc-chk"><input type="checkbox" name="age"> ${esc(t("age"))}</label>
    <p class="pc-note">${esc(t("notice"))} <a href="/privacy.html" target="_blank" rel="noopener">${esc(t("noticeLink"))}</a></p>
    <p class="pc-err" aria-live="polite"></p>
    <div class="pc-acts"><button class="pc-btn ghost" type="button" data-cancel>${esc(t("cancel"))}</button><button class="pc-btn" type="submit">${esc(t("save"))}</button></div>`,
  async (form) => {
    const err = form.querySelector(".pc-err");
    const nick = form.nick.value.trim();
    const bad = nickError(nick);
    if (bad) { err.textContent = bad; return false; }
    if (!form.age.checked) { err.textContent = t("needAge"); return false; }
    const { db, F } = fb;
    try {
      if ((await F.getDoc(F.doc(db, "nicknames", nick.toLowerCase()))).exists()) { err.textContent = t("nickTaken"); return false; }
      const b = F.writeBatch(db);
      b.set(F.doc(db, "users", user.uid), { nickname: nick, publicId: newPublicId(), createdAt: F.serverTimestamp(), lastPostAt: null, ageOk: true });
      b.set(F.doc(db, "nicknames", nick.toLowerCase()), { uid: user.uid });
      await b.commit();
    } catch (e) {
      console.error(e);
      err.textContent = e?.code === "permission-denied" ? t("nickTaken") : t("saveFail");
      return false;
    }
    return nick;
  });
  if (!ok) { await signOut(); return false; }
  await loadProfile();
  gtagEv("sign_up", { method: "Google" });
  toast(t("welcome", profile.nickname));
  return true;
}

/* 회원 탈퇴 — 설정 → 프로필에서만 들어옵니다(계정 메뉴에서는 뺐음).
   확인 문구('탈퇴' / 'DELETE')를 직접 입력해야 버튼이 켜집니다. 삭제 순서는 예전과 같습니다:
   좋아요 취소 → 내 댓글 삭제(publicId + 예전 uid) → 계정·닉네임·즐겨찾기·myLikes → 로그인 계정(필요하면 재인증). */
const withdrawOk = (v) => v.trim().toLowerCase() === String(t("withdrawWord")).toLowerCase();
async function withdrawFlow() {
  const word = t("withdrawWord");
  const go = await dialog(`
    <h3>${esc(t("withdrawTitle"))}</h3>
    <p class="pc-lead">${esc(t("withdrawLead"))}</p>
    <ul class="pc-wd-list"><li>${esc(t("withdrawGone"))}</li><li>${esc(t("withdrawKept"))}</li></ul>
    <label class="pc-f" for="pcWdWord">${esc(t("withdrawType", word))}</label>
    <input type="text" id="pcWdWord" name="word" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${esc(t("withdrawTypeLabel"))}">
    <p class="pc-err" aria-live="polite"></p>
    <div class="pc-acts"><button class="pc-btn ghost" type="button" data-cancel>${esc(t("cancel"))}</button><button class="pc-btn danger" type="submit" disabled>${esc(t("withdrawGo"))}</button></div>`,
  async (form) => {
    if (!withdrawOk(form.word.value)) { form.querySelector(".pc-err").textContent = t("withdrawMismatch", word); return false; }
    const { db, F, A, auth } = fb;
    try {
      // 0) 내가 누른 좋아요 취소(수도 함께 줄임). 이미 지워진 댓글이면 기록만 지움.
      if (!myLikesReady) await loadMyLikes();
      for (const slug of myLikes.games) {
        const b = F.writeBatch(db);
        b.delete(F.doc(db, "games", slug, "likes", user.uid));
        b.set(F.doc(db, "games", slug), { likes: F.increment(-1) }, { merge: true });
        try { await b.commit(); } catch (e) { console.warn("like cleanup", slug, e); }
      }
      for (const id of myLikes.comments) {
        const b = F.writeBatch(db);
        b.delete(F.doc(db, "comments", id, "likes", user.uid));
        b.update(F.doc(db, "comments", id), { likes: F.increment(-1) });
        try { await b.commit(); }
        catch (e) { try { await F.deleteDoc(F.doc(db, "comments", id, "likes", user.uid)); } catch (e2) { console.warn("like cleanup", id, e2); } }
      }
      // 1) 내 댓글 전부 삭제 — publicId로 찾고, uid가 남아 있는 예전 댓글도 함께
      await ensurePublicId();
      const found = new Map();
      const qs = [F.query(F.collection(db, "comments"), F.where("uid", "==", user.uid))];
      if (profile?.publicId) qs.push(F.query(F.collection(db, "comments"), F.where("publicId", "==", profile.publicId)));
      for (const q of qs) (await F.getDocs(q)).docs.forEach((d) => found.set(d.id, d.ref));
      const refs = [...found.values()];
      for (let i = 0; i < refs.length; i += 400) {
        const b = F.writeBatch(db);
        refs.slice(i, i + 400).forEach((r) => b.delete(r));
        await b.commit();
      }
      // 2) 계정 정보·닉네임·즐겨찾기 삭제
      const b = F.writeBatch(db);
      b.delete(F.doc(db, "users", user.uid));
      if (profile?.nickname) b.delete(F.doc(db, "nicknames", profile.nickname.toLowerCase()));
      b.delete(F.doc(db, "favorites", user.uid));
      b.delete(F.doc(db, "myLikes", user.uid));
      await b.commit();
      // 3) 로그인 계정 삭제 (오래전에 로그인했다면 한 번 더 확인)
      try { await A.deleteUser(auth.currentUser); }
      catch (e) {
        if (e?.code !== "auth/requires-recent-login") throw e;
        await A.reauthenticateWithPopup(auth.currentUser, new A.GoogleAuthProvider());
        await A.deleteUser(auth.currentUser);
      }
    } catch (e) { console.error(e); form.querySelector(".pc-err").textContent = t("withdrawFail"); return false; }
    return true;
  }, (d) => {
    const inp = d.querySelector("#pcWdWord"), btn = d.querySelector("[type=submit]");
    inp.addEventListener("input", () => { btn.disabled = !withdrawOk(inp.value); });
    setTimeout(() => inp.focus(), 0);
  });
  if (go) { commentCache.clear(); toast(t("withdrawDone")); }
}

/* ---------------- 설정 화면 (#/settings) ----------------
   index.html이 PnPCommunity.mountSettings(el, { setLang, getLang })로 붙입니다.
   묶음은 SETTINGS_GROUPS 배열로 두어, 나중에 알림·데이터 내보내기 같은 묶음을 한 줄씩 덧붙일 수 있게 했습니다.
   테마: localStorage "pnp-theme" = light | dark (없으면 시스템). 각 페이지 <head>의 작은 스크립트가 그려지기 전에 적용합니다. */
const THEME_KEY = "pnp-theme";
function getTheme() { try { const v = localStorage.getItem(THEME_KEY); return v === "light" || v === "dark" ? v : "system"; } catch (e) { return "system"; } }
function setTheme(v) {
  try { v === "light" || v === "dark" ? localStorage.setItem(THEME_KEY, v) : localStorage.removeItem(THEME_KEY); } catch (e) {}
  const r = document.documentElement;
  if (v === "light" || v === "dark") r.dataset.theme = v; else delete r.dataset.theme;
}
let settingsHost = null; // { el, setLang, getLang }

function setRow(label, value, note) {
  return `<div class="pc-set-row"><dt class="pc-set-k">${esc(label)}</dt><dd class="pc-set-v"><span class="pc-set-val">${value}</span>${note ? `<small>${esc(note)}</small>` : ""}</dd></div>`;
}
function setChoice(name, label, cur, opts, note) {
  return `<fieldset class="pc-set-row pc-set-fs"><legend class="pc-set-k">${esc(label)}</legend><div class="pc-set-v"><div class="pc-seg">${opts.map(([v, l]) =>
    `<label><input type="radio" name="${name}" value="${v}"${v === cur ? " checked" : ""}><span>${esc(l)}</span></label>`).join("")}</div>${note ? `<small>${esc(note)}</small>` : ""}</div></fieldset>`;
}
function settingsProfile() {
  if (!ENABLED) return `<p class="pc-set-msg">${esc(t("profileOff"))}</p>`;
  if (!authReady) return `<p class="pc-set-msg">${esc(t("profileWait"))}</p>`;
  if (!(user && profile)) return `<div class="pc-set-msg"><p>${esc(t("profileLogin"))}</p><button type="button" class="pc-btn" data-pc-login>${ICON.google}${esc(t("loginGoogle"))}</button></div>`;
  return `<dl class="pc-set-dl">${setRow(t("fNick"), esc(profile.nickname), t("fNickNote"))}${setRow(t("fEmail"), esc(user.email || "-"), t("fEmailNote"))}${setRow(t("fLogin"), `${ICON.google}${esc(t("fLoginVal"))}`, t("fLoginNote"))}</dl>
    <div class="pc-set-danger"><button type="button" class="pc-set-wd" data-set="withdraw">${esc(t("withdraw"))}</button><small>${esc(t("fWithdrawNote"))}</small></div>`;
}
function settingsSite() {
  const lg = settingsHost?.getLang?.() || lang();
  return setChoice("pcTheme", t("fTheme"), getTheme(), [["light", t("themeLight")], ["dark", t("themeDark")], ["system", t("themeSystem")]], t("themeNote"))
    + setChoice("pcLang", t("fLang"), lg, [["ko", "한국어"], ["en", "English"]], t("siteNote"));
}
const SETTINGS_GROUPS = [
  { id: "profile", title: "grpProfile", render: settingsProfile },
  { id: "site", title: "grpSite", render: settingsSite },
];
function renderSettings() {
  const el = settingsHost?.el;
  if (!el || !el.isConnected) return;
  const focusName = document.activeElement?.closest?.(".pc-settings") ? (document.activeElement.name || document.activeElement.dataset?.set || "") : "";
  el.innerHTML = `<header class="phead"><h1>${esc(t("setTitle"))}</h1><p>${esc(t("setLead"))}</p></header>
    <div class="pc-settings">${SETTINGS_GROUPS.map((g) => `<section class="pc-set-grp" aria-labelledby="pcSet-${g.id}"><h2 class="pc-set-h" id="pcSet-${g.id}">${esc(t(g.title))}</h2><div class="pc-set-card">${g.render()}</div></section>`).join("")}</div>`;
  if (focusName) el.querySelector(`input[name="${focusName}"]:checked, [data-set="${focusName}"]`)?.focus();
}
function mountSettings(el, host = {}) {
  const first = !settingsHost || settingsHost.el !== el;
  settingsHost = { el, setLang: host.setLang, getLang: host.getLang };
  if (first) {
    el.addEventListener("change", (e) => {
      const r = e.target.closest("input[type=radio]");
      if (!r) return;
      if (r.name === "pcTheme") { setTheme(r.value); renderSettings(); }
      if (r.name === "pcLang" && settingsHost.setLang) settingsHost.setLang(r.value); // 화면은 lang 변경 감지(renderAll)로 다시 그림
    });
    el.addEventListener("click", (e) => { if (e.target.closest("[data-set=withdraw]")) withdrawFlow(); });
  }
  renderSettings();
}

/* ---------------- 상단 메뉴: 로그인 / 내 계정 ---------------- */
let openMenu = null;
function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; document.querySelectorAll(".pc-acct[aria-expanded]").forEach((b) => b.setAttribute("aria-expanded", "false")); } }
document.addEventListener("click", (e) => { if (openMenu && !e.target.closest(".pc-acct-wrap")) closeMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

function renderAcct() {
  document.querySelectorAll("[data-acct]").forEach((slot) => {
    slot.hidden = false;
    if (!authReady && wasIn()) { slot.innerHTML = ""; return; } // 로그인 확인 전에는 비워 둠(깜빡임 방지)
    const signed = user && profile;
    slot.innerHTML = signed
      ? `<div class="pc-acct-wrap"><button type="button" class="pc-acct is-in" aria-haspopup="menu" aria-expanded="false" title="${esc(profile.nickname)}"><span class="pc-av" aria-hidden="true">${esc([...profile.nickname][0].toUpperCase())}</span><span class="pc-nick">${esc(profile.nickname)}</span></button></div>`
      : `<div class="pc-acct-wrap"><button type="button" class="pc-acct" data-pc-login>${ICON.user}<span class="pc-lbl">${esc(t("login"))}</span></button></div>`;
    if (!signed) { slot.querySelector(".pc-acct").setAttribute("aria-label", t("login")); return; }
    const btn = slot.querySelector(".pc-acct");
    btn.addEventListener("click", () => {
      if (openMenu) { closeMenu(); return; }
      const m = document.createElement("div");
      m.className = "pc-menu"; m.setAttribute("role", "menu");
      m.innerHTML = `<div class="pc-who"><b>${esc(profile.nickname)}</b>${esc(user.email || "")}</div>
        <a role="menuitem" href="/#/my">${ICON.heart}${esc(t("myFavs"))}</a>
        ${isAdmin ? `<a role="menuitem" href="/admin.html">🛠 댓글 관리</a>` : ""}
        <a role="menuitem" href="/#/settings">${ICON.gear}${esc(t("settings"))}</a>
        <button role="menuitem" type="button" data-a="out">${esc(t("logout"))}</button>`;
      m.addEventListener("click", (e) => {
        const a = e.target.closest("[data-a]")?.dataset.a;
        if (!a && e.target.closest("a")) { closeMenu(); return; }
        if (!a) return;
        closeMenu();
        if (a === "out") signOut();
      });
      btn.parentElement.appendChild(m); openMenu = m; btn.setAttribute("aria-expanded", "true");
      m.querySelector("a,button")?.focus();
    });
  });
}

/* ---------------- 좋아요 (계정당 게임·댓글마다 1번, 수는 공개) ----------------
   games/{slug}.likes · comments/{id}.likes 숫자와 …/likes/{uid} 기록을 한 번에 저장합니다.
   보안 규칙이 '기록이 새로 생길 때만 +1, 지워질 때만 −1'을 강제해 중복·조작을 막습니다. */
function renderLikes() {
  document.querySelectorAll("[data-like]").forEach((el) => {
    const slug = el.dataset.like;
    if (!el.classList.contains("pc-like")) {
      el.classList.add("pc-like");
      el.type = "button";
      el.addEventListener("click", () => toggleGameLike(slug));
    }
    el.hidden = !gameLikes.has(slug);
    const on = !!(user && profile && myLikes.games.includes(slug));
    const n = toCount(gameLikes.get(slug));
    el.setAttribute("aria-pressed", String(on));
    el.title = on ? t("likeOn") : t("likeOff");
    el.innerHTML = `${ICON.thumb}<span>${esc(t("like"))}</span>${n ? `<span class="pc-cnt-n">${n}</span>` : ""}`;
  });
}

let likeWrite = Promise.resolve();
function queueLike(fn) { likeWrite = likeWrite.then(fn).catch(async (e) => { console.error(e); toast(t("likeFail")); await loadMyLikes(); renderAll(); }); return likeWrite; }

async function toggleGameLike(slug) {
  if (!(user && profile)) { await signIn(); return; }
  if (!myLikesReady) return;
  const on = !myLikes.games.includes(slug);
  myLikes.games = on ? [...myLikes.games, slug] : myLikes.games.filter((s) => s !== slug);
  gameLikes.set(slug, Math.max(0, (gameLikes.get(slug) || 0) + (on ? 1 : -1)));
  renderLikes();
  gtagEv(on ? "like_game" : "unlike_game", { game_slug: slug });
  const { db, F } = fb;
  queueLike(async () => {
    const b = F.writeBatch(db);
    const likeRef = F.doc(db, "games", slug, "likes", user.uid);
    on ? b.set(likeRef, { at: F.serverTimestamp() }) : b.delete(likeRef);
    b.set(F.doc(db, "games", slug), { likes: F.increment(on ? 1 : -1) }, { merge: true });
    b.set(F.doc(db, "myLikes", user.uid), { games: on ? F.arrayUnion(slug) : F.arrayRemove(slug), updatedAt: F.serverTimestamp() }, { merge: true });
    await b.commit();
  }).then(() => fetchGameLikes(slug)).then(renderLikes);
}

async function toggleCommentLike(id, root) {
  if (!(user && profile)) { await signIn(); return; }
  if (!myLikesReady) return;
  const slug = root.dataset.comments;
  const c = (commentCache.get(slug) || []).find((x) => x.id === id);
  if (!c) return;
  const on = !myLikes.comments.includes(id);
  myLikes.comments = on ? [...myLikes.comments, id] : myLikes.comments.filter((s) => s !== id);
  c.likes = Math.max(0, (c.likes || 0) + (on ? 1 : -1));
  renderComments(root);
  gtagEv(on ? "like_comment" : "unlike_comment", { game_slug: slug });
  const { db, F } = fb;
  queueLike(async () => {
    const b = F.writeBatch(db);
    const likeRef = F.doc(db, "comments", id, "likes", user.uid);
    on ? b.set(likeRef, { at: F.serverTimestamp() }) : b.delete(likeRef);
    b.update(F.doc(db, "comments", id), { likes: F.increment(on ? 1 : -1) });
    b.set(F.doc(db, "myLikes", user.uid), { comments: on ? F.arrayUnion(id) : F.arrayRemove(id), updatedAt: F.serverTimestamp() }, { merge: true });
    await b.commit();
  });
}

/* ---------------- 즐겨찾기 ---------------- */
function renderFavs() {
  document.querySelectorAll("[data-fav]").forEach((el) => {
    const slug = el.dataset.fav;
    if (!el.classList.contains("pc-fav")) {
      el.classList.add("pc-fav");
      el.type = "button";
      el.addEventListener("click", () => toggleFav(slug));
    }
    el.hidden = !authReady && wasIn();
    const on = !!(user && profile && favs.includes(slug));
    el.setAttribute("aria-pressed", String(on));
    el.title = on ? t("favRemove") : t("favAdd");
    el.innerHTML = `${ICON.heart}<span>${esc(on ? t("faved") : t("fav"))}</span>`;
  });
}

let favWrite = Promise.resolve();
async function toggleFav(slug) {
  if (!(user && profile)) { await signIn(); return; }
  if (!favsReady) return;
  const on = !favs.includes(slug);
  favs = on ? [...favs, slug] : favs.filter((s) => s !== slug);
  renderFavs(); emit("pnp:favs");
  toast(on ? t("favAdded") : t("favRemoved"));
  gtagEv(on ? "favorite_add" : "favorite_remove", { game_slug: slug });
  const { db, F } = fb;
  favWrite = favWrite.then(() =>
    F.setDoc(F.doc(db, "favorites", user.uid), { slugs: on ? F.arrayUnion(slug) : F.arrayRemove(slug), updatedAt: F.serverTimestamp() }, { merge: true })
  ).catch(async (e) => { console.error(e); toast(t("saveFail")); await loadFavs(); renderFavs(); emit("pnp:favs"); });
}

/* ---------------- 댓글 ---------------- */
async function fetchComments(slug) {
  await loadFirebase();
  const { db, F } = fb;
  // 게임별 댓글 수가 많지 않아 slug로만 걸러 받고 정렬은 브라우저에서 합니다(복합 색인 불필요).
  const snap = await F.getDocs(F.query(F.collection(db, "comments"), F.where("slug", "==", slug), F.limit(500)));
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data(), ms: d.data().createdAt?.toMillis?.() || 0 }));
  list.sort((a, b) => a.ms - b.ms);
  commentCache.set(slug, list);
  return list;
}

function renderComments(root) {
  const slug = root.dataset.comments;
  const list = commentCache.get(slug);
  const signed = user && profile;
  if (!root.dataset.pcBuilt) {
    root.dataset.pcBuilt = "1";
    root.classList.add("pc-cm");
    root.innerHTML = `<h2>${ICON.chat}<span class="pc-ttl"></span> <span class="pc-n"></span></h2><div class="pc-box"></div><ul class="pc-list"></ul><p class="pc-rule"></p>`;
  }
  root.hidden = false;
  root.querySelector(".pc-ttl").textContent = t("cmTitle");
  root.querySelector(".pc-n").textContent = list ? list.length : "";
  root.querySelector(".pc-rule").innerHTML = `${esc(t("cmRule"))} · <a href="/privacy.html">${esc(t("cmRuleLink"))}</a>`;

  const box = root.querySelector(".pc-box");
  const mode = !authReady && wasIn() ? "wait" : signed ? "form" : "login";
  if (box.dataset.mode !== mode || (mode === "form" && box.dataset.nick !== profile.nickname) || box.dataset.lang !== lang()) {
    const keep = box.querySelector("textarea")?.value || "";
    box.dataset.mode = mode; box.dataset.lang = lang(); box.dataset.nick = profile?.nickname || "";
    if (mode === "form") {
      box.innerHTML = `<form class="pc-form"><label class="sr" for="pcText-${esc(slug)}" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${esc(t("cmTitle"))}</label>
        <textarea id="pcText-${esc(slug)}" name="text" maxlength="${COMMENT_MAX + 200}"></textarea>
        <div class="pc-form-foot"><span class="pc-as"><span class="pc-av" aria-hidden="true">${esc([...profile.nickname][0].toUpperCase())}</span>${esc(profile.nickname)}</span><span class="pc-cnt">0 / ${COMMENT_MAX}</span><button class="pc-btn" type="submit" disabled>${esc(t("cmPost"))}</button></div></form>`;
      const form = box.querySelector("form"), ta = form.text, cnt = form.querySelector(".pc-cnt"), btn = form.querySelector("button");
      const upd = () => { const n = ta.value.length; cnt.textContent = `${n} / ${COMMENT_MAX}`; cnt.classList.toggle("over", n > COMMENT_MAX); btn.disabled = !ta.value.trim() || n > COMMENT_MAX; };
      ta.value = keep; upd();
      ta.addEventListener("input", upd);
      form.addEventListener("submit", (e) => { e.preventDefault(); postComment(root, slug, ta, btn, upd); });
    } else if (mode === "login") {
      box.innerHTML = `<div class="pc-login-box"><span>${esc(t("cmLogin"))}</span><button type="button" class="pc-btn ghost" data-pc-login>${ICON.google}${esc(t("loginGoogle"))}</button></div>`;
    } else box.innerHTML = "";
  }

  // 상단 '댓글' 버튼의 개수 표시
  document.querySelectorAll("[data-cm-count]").forEach((el) => { if (el.dataset.cmCount === slug) el.textContent = list && list.length ? String(list.length) : ""; });
  const ul = root.querySelector(".pc-list");
  if (!list) { ul.innerHTML = ""; return; }
  if (!list.length) { ul.innerHTML = `<li class="pc-empty">${esc(t("cmEmpty"))}</li>`; return; }
  ul.innerHTML = list.map((c) => {
    // 내 댓글인지: publicId가 양쪽에 다 있을 때만 비교(없는 값끼리 같다고 보지 않음)
    const mine = !!(user && profile?.publicId && c.publicId && c.publicId === profile.publicId);
    const canDel = mine || isAdmin;
    const liked = !!(user && profile && myLikes.comments.includes(c.id));
    const n = toCount(c.likes);
    const likeBtn = `<button type="button" class="pc-clike" data-clike="${esc(c.id)}" aria-pressed="${liked}" title="${esc(liked ? t("likeOn") : t("likeOff"))}" aria-label="${esc(t("like"))}${n ? " " + n : ""}">${ICON.thumb}${n ? `<b>${n}</b>` : ""}</button>`;
    return `<li class="pc-item${mine ? " mine" : ""}" data-id="${esc(c.id)}"><div class="pc-meta"><b>${esc(c.nickname)}</b>${mine ? `<span class="pc-me">${esc(t("me"))}</span>` : ""}<time datetime="${c.ms ? new Date(c.ms).toISOString() : ""}">${esc(relTime(c.ms))}</time>${likeBtn}${canDel ? `<button type="button" class="pc-del" data-del="${esc(c.id)}">${esc(t("cmDelete"))}</button>` : ""}</div><div class="pc-text">${esc(c.text)}</div></li>`;
  }).join("");
}

async function postComment(root, slug, ta, btn, upd) {
  const text = ta.value.trim();
  if (!text) return;
  const last = profile.lastPostAt?.toMillis?.() || profile._lastLocal || 0;
  const wait = Math.ceil(COMMENT_GAP_SEC - (Date.now() - last) / 1000);
  if (last && wait > 0) { toast(t("cmTooFast", wait)); return; }
  btn.disabled = true; btn.textContent = t("cmPosting");
  const { db, F } = fb;
  try {
    if (!(await ensurePublicId())) throw Object.assign(new Error("no publicId"), { code: "no-public-id" });
    const b = F.writeBatch(db);
    b.set(F.doc(F.collection(db, "comments")), { slug, publicId: profile.publicId, nickname: profile.nickname, text, createdAt: F.serverTimestamp() });
    b.update(F.doc(db, "users", user.uid), { lastPostAt: F.serverTimestamp() });
    await b.commit();
    profile._lastLocal = Date.now(); profile.lastPostAt = null;
    ta.value = "";
    gtagEv("comment_post", { game_slug: slug });
    await fetchComments(slug);
  } catch (e) {
    console.error(e);
    toast(e?.code === "permission-denied" && last && Date.now() - last < (COMMENT_GAP_SEC + 5) * 1000 ? t("cmTooFast", COMMENT_GAP_SEC) : t("cmFail"));
  } finally {
    btn.textContent = t("cmPost"); upd(); renderComments(root);
  }
}

async function deleteComment(id, root) {
  const ok = await dialog(`<h3>${esc(t("cmDeleteQ"))}</h3><div class="pc-acts"><button class="pc-btn ghost" type="button" data-cancel>${esc(t("cancel"))}</button><button class="pc-btn danger" type="submit">${esc(t("cmDelete"))}</button></div>`, async () => {
    const { db, F } = fb;
    try { await F.deleteDoc(F.doc(db, "comments", id)); } catch (e) { console.error(e); toast(t("saveFail")); return false; }
    return true;
  });
  if (ok === true) { toast(t("cmDeleted")); await fetchComments(root.dataset.comments); renderComments(root); }
}

document.addEventListener("click", (e) => {
  const login = e.target.closest("[data-pc-login]");
  if (login && ENABLED) { e.preventDefault(); signIn(); return; }
  const cl = e.target.closest("[data-clike]");
  if (cl) { const root = cl.closest("[data-comments]"); if (root) toggleCommentLike(cl.dataset.clike, root); return; }
  const del = e.target.closest("[data-del]");
  if (del) { const root = del.closest("[data-comments]"); if (root) deleteComment(del.dataset.del, root); }
});

/* ---------------- 조회수 (views/{slug}.n — 로그인 없이 누구나 +1, 수는 공개) ----------------
   게임 상세 페이지에 들어오면 이 브라우저에서 그 게임을 하루(한국 시간)에 한 번만 셉니다.
   새로고침·뒤로 가기로 부풀지 않게 하고, 무료 쓰기 한도도 아끼기 위해서입니다.
   검색엔진 로봇·자동화 브라우저와 로컬 테스트(에뮬레이터 제외)는 세지 않습니다. */
const VIEW_KEY = "pnp-viewed";
const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|kakaotalk-scrap|headless|lighthouse|preview/i;
const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
function claimView(slug) {
  if (navigator.webdriver || BOT_RE.test(UA)) return false;
  if (IS_LOCAL && !USE_EMU) return false;
  try {
    const day = kstDay();
    const m = JSON.parse(localStorage.getItem(VIEW_KEY) || "{}") || {};
    if (m[slug] === day) return false;
    for (const k of Object.keys(m)) if (m[k] !== day) delete m[k];
    m[slug] = day;
    localStorage.setItem(VIEW_KEY, JSON.stringify(m));
    return true;
  } catch (e) { return true; }
}
async function countAndFetchViews(slug) {
  await loadFirebase();
  const { db, F } = fb;
  if (claimView(slug)) {
    try { await F.setDoc(F.doc(db, "views", slug), { n: F.increment(1) }, { merge: true }); }
    catch (e) { console.warn("조회수 기록 실패", e); }
  }
  try { const snap = await F.getDoc(F.doc(db, "views", slug)); viewCounts.set(slug, snap.exists() ? toCount(snap.data().n) : 0); }
  catch (e) { console.warn("조회수 읽기 실패", e); }
}
function renderViews() {
  const nf = new Intl.NumberFormat(lang() === "en" ? "en-US" : "ko-KR");
  document.querySelectorAll("[data-views]").forEach((el) => {
    const slug = el.dataset.views;
    el.classList.add("pc-views");
    el.hidden = !viewCounts.has(slug);
    if (el.hidden) return;
    const n = toCount(viewCounts.get(slug));
    el.title = `${t("views")} ${nf.format(n)}`;
    el.innerHTML = `${ICON.eye}<span>${esc(t("views"))}</span><span class="pc-cnt-n">${nf.format(n)}</span>`;
  });
}

/* ---------------- 그리기 ---------------- */
function renderAll() {
  renderAcct();
  renderSettings();
  renderLikes();
  renderViews();
  renderFavs();
  document.querySelectorAll("[data-comments]").forEach(renderComments);
  document.querySelectorAll("[data-community]").forEach((el) => (el.hidden = false));
}

/* ---------------- 시작 ---------------- */
async function start() {
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
  renderAll();
  // 언어가 바뀌면(KO/EN) 다시 그림
  new MutationObserver(() => renderAll()).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  const { auth, A } = await loadFirebase();
  // 좋아요 수와 댓글은 로그인과 무관하게 바로 불러옴
  document.querySelectorAll("[data-like]").forEach((el) => fetchGameLikes(el.dataset.like).then(renderLikes));
  document.querySelectorAll("[data-views]").forEach((el) => countAndFetchViews(el.dataset.views).then(renderViews));
  document.querySelectorAll("[data-comments]").forEach((root) =>
    fetchComments(root.dataset.comments).then(() => renderComments(root)).catch((e) => {
      console.error(e); root.querySelector(".pc-list").innerHTML = `<li class="pc-empty">${esc(t("cmLoadFail"))}</li>`;
    })
  );
  A.onAuthStateChanged(auth, async (u) => {
    user = u; profile = null; favs = []; favsReady = false; isAdmin = false; myLikes = { games: [], comments: [] }; myLikesReady = false;
    if (u) {
      try {
        await loadProfile();
        if (!profile && !(await signupFlow())) return; // 가입 취소 → 로그아웃되며 다시 호출됨
        await Promise.all([loadFavs(), loadMyLikes(), checkAdmin(), ensurePublicId()]);
      } catch (e) { console.error(e); }
    }
    authReady = true;
    setWasIn(!!(user && profile));
    renderAll();
    emit("pnp:auth"); emit("pnp:favs");
    maybeContinueLogin();
  });
}

window.PnPCommunity = {
  enabled: ENABLED,
  state,
  signIn: () => (ENABLED ? signIn() : undefined),
  toggleFav: (slug) => (ENABLED ? toggleFav(slug) : undefined),
  firebase: () => loadFirebase(),
  refresh: () => renderAll(),
  mountSettings,
  toast,
};
// 로컬 테스트 전용: 에뮬레이터에서 가짜 구글 계정으로 로그인
if (USE_EMU) {
  window.PnPCommunity._testSignIn = async (sub, email) => {
    const { auth, A } = await loadFirebase();
    const cred = A.GoogleAuthProvider.credential(JSON.stringify({ sub, email, email_verified: true, name: "Test " + sub }));
    return A.signInWithCredential(auth, cred);
  };
}

if (ENABLED) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
}
window.dispatchEvent(new CustomEvent("pnp:ready", { detail: state() }));
