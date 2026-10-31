/* =========================================================
   공동구매 플랫폼 데모 — 공통 데이터 & 로직 (정적 프런트엔드, 서버 없음)
   - 모든 데이터는 사업계획서 + 개발 프롬프트를 바탕으로 만든 목업(Mock)입니다.
   - localStorage로 "참여/승인/정책" 등 일부 동작만 가볍게 시뮬레이션합니다.
   ========================================================= */

const BRAND_NAME = "모여봐요 (가칭)"; // 관리자 설정에서 변경 가능하도록 설계한다는 가정의 데모 표기

/* ---------------- 상태 메타 (공동구매 상태머신 — 개발 프롬프트 5-3) ---------------- */
const STATUS_META = {
  DRAFT:          { label: "임시작성",      pill: "st-muted",   badge: "badge-muted" },
  REVIEW:         { label: "심사중",        pill: "st-warning", badge: "badge-warning" },
  APPROVED:       { label: "승인완료",      pill: "st-info",    badge: "badge-info" },
  SCHEDULED:      { label: "오픈예정",      pill: "st-info",    badge: "badge-info" },
  RECRUITING:     { label: "모집중",        pill: "st-info",    badge: "badge-info" },
  TARGET_REACHED: { label: "목표달성",      pill: "st-good",    badge: "badge-good" },
  ORDER_OPEN:     { label: "결제진행중",    pill: "st-warning", badge: "badge-warning" },
  CONFIRMED:      { label: "판매확정",      pill: "st-good",    badge: "badge-good" },
  FULFILLING:     { label: "배송준비중",    pill: "st-info",    badge: "badge-info" },
  SHIPPING:       { label: "배송중",        pill: "st-info",    badge: "badge-info" },
  COMPLETED:      { label: "공동구매 성공", pill: "st-muted",   badge: "badge-muted" },
  FAILED:         { label: "목표미달 종료", pill: "st-critical",badge: "badge-critical" },
  CANCELLED:      { label: "취소",          pill: "st-critical",badge: "badge-critical" },
  REFUNDING:      { label: "환불진행",      pill: "st-warning", badge: "badge-warning" },
  REFUNDED:       { label: "환불완료",      pill: "st-muted",   badge: "badge-muted" },
};

const CATEGORIES = [
  { key: "all",      label: "전체",      icon: "🛒" },
  { key: "local",    label: "지역특산품", icon: "🌾" },
  { key: "bakery",   label: "베이커리",   icon: "🥐" },
  { key: "pet",      label: "반려동물",   icon: "🐶" },
  { key: "living",   label: "생활용품",   icon: "🧺" },
  { key: "craft",    label: "수공예",     icon: "🎨" },
];

/* ---------------- 공동구매 캠페인 목업 데이터 ----------------
   목표 인원은 사업계획서 권장(100~300명 단계적 모집)에 맞춰 설정했습니다.
   원 프롬프트 예시의 1,000명 목표는 '안동 한지 공예' 1건에만 반영해
   실패 사례(FAILED)로 보여줍니다 — 비현실적 목표의 결과를 데모로 설명합니다. */
const CAMPAIGNS = [
  {
    id: 1, icon: "🌿", category: "local",
    name: "완도 자연산 돌미역 선물세트 (5속)",
    seller: "완도바다영농조합", sellerVerified: true,
    origPrice: 18000, groupPrice: 13900,
    target: 150, current: 128,
    deadline: "D-2", status: "RECRUITING",
    shippingFee: 3000, delivery: "3~5일 내 발송",
    desc: "완도 청정해역에서 자연산 그대로 채취한 돌미역입니다. 국가건강식품 인증을 받은 생산자가 직접 건조·포장하며, 중간 유통 단계 없이 산지에서 바로 발송합니다.",
    reviews: [
      { who: "구매자 박**", stars: "★★★★★", text: "미역국 끓였는데 향이 진하고 부드럽네요. 재구매 의사 있습니다." },
      { who: "구매자 이**", stars: "★★★★☆", text: "포장이 꼼꼼해서 좋았어요. 다음에도 공동구매 열리면 참여할게요." },
    ],
  },
  {
    id: 2, icon: "🌶️", category: "local",
    name: "순창 3년 전통 재래식 고추장 1kg",
    seller: "순창장독대", sellerVerified: true,
    origPrice: 15000, groupPrice: 11500,
    target: 200, current: 206,
    deadline: "D-1", status: "TARGET_REACHED",
    shippingFee: 2500, delivery: "4~6일 내 발송",
    desc: "순창 전통 장류 명인이 3년간 숙성한 재래식 고추장입니다. 전통 메주와 국산 고춧가루만을 사용합니다.",
    reviews: [{ who: "구매자 최**", stars: "★★★★★", text: "단맛이 아니라 깊은 장맛이 나요. 시판 제품과 완전히 다릅니다." }],
  },
  {
    id: 3, icon: "🌰", category: "local",
    name: "홍성 유기농 알밤 10kg (중대립)",
    seller: "홍성밤농장", sellerVerified: true,
    origPrice: 42000, groupPrice: 32000,
    target: 100, current: 41,
    deadline: "D-6", status: "RECRUITING",
    shippingFee: 0, delivery: "수확 후 순차발송 (5~7일)",
    desc: "유기농 인증을 받은 홍성 밤 농가에서 직접 재배한 알밤입니다. 당일 수확분만 선별 발송합니다.",
    reviews: [],
  },
  {
    id: 4, icon: "🍞", category: "bakery",
    name: "오월의빵공방 수제 르방 사워도우 캄파뉴",
    seller: "오월의빵공방", sellerVerified: true,
    origPrice: 12000, groupPrice: 9000,
    target: 120, current: 120,
    deadline: "모집마감", status: "ORDER_OPEN",
    shippingFee: 3500, delivery: "냉동 배송, 주문 후 3일 내",
    desc: "48시간 저온 발효한 천연 발효종(르방) 사워도우입니다. 모집이 마감되어 결제가 진행 중입니다.",
    reviews: [{ who: "구매자 정**", stars: "★★★★★", text: "겉은 바삭하고 속은 쫀득해요. 빵집 가격보다 훨씬 합리적입니다." }],
  },
  {
    id: 5, icon: "🐾", category: "pet",
    name: "멍멍키친 무항생제 수제 간식 종합세트",
    seller: "멍멍키친", sellerVerified: true,
    origPrice: 25000, groupPrice: 18900,
    target: 80, current: 80,
    deadline: "판매확정", status: "CONFIRMED",
    shippingFee: 3000, delivery: "주문 후 2~3일",
    desc: "무항생제 국내산 원육만 사용한 반려동물 수제 간식입니다. 목표 인원 달성 후 결제가 완료되어 배송을 준비 중입니다.",
    reviews: [{ who: "구매자 한**", stars: "★★★★★", text: "강아지가 너무 잘 먹어요! 성분표 보니 믿을만 하네요." }],
  },
  {
    id: 6, icon: "🍯", category: "local",
    name: "제주 황칠 유자차 (1.2kg, 유리병)",
    seller: "제주황칠농원", sellerVerified: true,
    origPrice: 20000, groupPrice: 15000,
    target: 150, current: 150,
    deadline: "종료", status: "COMPLETED",
    shippingFee: 0, delivery: "완료",
    desc: "제주 황칠나무와 유자를 함께 숙성한 건강차입니다. 지난 공동구매가 목표 인원을 달성해 성공적으로 종료되었습니다.",
    reviews: [
      { who: "구매자 오**", stars: "★★★★★", text: "선물용으로 샀는데 반응이 정말 좋았어요." },
      { who: "구매자 윤**", stars: "★★★★★", text: "당도가 적당하고 향이 진해요. 재구매했습니다." },
    ],
  },
  {
    id: 7, icon: "🧻", category: "living",
    name: "그린리빙 대나무 친환경 주방타올 6매",
    seller: "그린리빙스튜디오", sellerVerified: true,
    origPrice: 16000, groupPrice: 10900,
    target: 300, current: 54,
    deadline: "D-9", status: "RECRUITING",
    shippingFee: 3000, delivery: "주문 후 2~4일",
    desc: "일회용 키친타올을 대체하는 대나무 섬유 소재 친환경 타올입니다. 세탁 후 최대 300회 재사용 가능합니다.",
    reviews: [],
  },
  {
    id: 8, icon: "🗃️", category: "craft",
    name: "안동 한지공방 '결' 전통 수납함",
    seller: "한지공방 결", sellerVerified: false,
    origPrice: 38000, groupPrice: 29000,
    target: 1000, current: 19,
    deadline: "종료(미달)", status: "FAILED",
    shippingFee: 4000, delivery: "-",
    desc: "전통 한지 공예 수납함입니다. ※ 데모 설명: 이 캠페인은 목표 인원을 1,000명으로 설정했으나 19명 참여에 그쳐 목표 미달로 종료되었습니다. 사업계획서가 지적한 '1,000명 목표의 비현실성'을 보여주는 예시입니다.",
    reviews: [],
  },
];

/* ---------------- MD 제휴 서비스 목업 (시장조사 기반 가격대) ---------------- */
const PARTNER_SERVICES = [
  { icon: "📷", name: "상품 전문 사진 촬영", range: "10만 ~ 70만원 (평균 약 20만원)", fee: 15, company: "스튜디오 라이트박스", desc: "상세페이지용 제품컷 10~20매 기준" },
  { icon: "🖥️", name: "상세페이지 제작", range: "10만 ~ 80만원 (기본형 10~25만)", fee: 15, company: "콘텐츠메이커 스튜디오", desc: "기획·카피·디자인 포함 PSD 전달" },
  { icon: "🎬", name: "제품 홍보 영상 제작", range: "30만 ~ 150만원 (견적 편차 큼)", fee: 12, company: "브이로그 프로덕션", desc: "15~30초 숏폼 광고영상" },
  { icon: "🎨", name: "패키지·브랜드 디자인", range: "20만 ~ 100만원", fee: 12, company: "스몰브랜드 디자인랩", desc: "로고·패키지·라벨 디자인" },
  { icon: "📱", name: "SNS 홍보 콘텐츠 제작", range: "월 15만원~ (구독형)", fee: 10, company: "소셜그로우 에이전시", desc: "월 8~12건 콘텐츠 제작/운영" },
  { icon: "🧭", name: "상품 MD 컨설팅", range: "건별 상담 (협의)", fee: null, company: "플랫폼 자체 MD팀", desc: "가격설계·목표인원 산정 컨설팅" },
];

/* =========================================================
   공통 유틸
   ========================================================= */
function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }
function manwon(n) { return (n / 10000).toLocaleString("ko-KR") + "만원"; }
function pct(cur, target) { return Math.min(100, Math.round((cur / target) * 100)); }
function discountRate(orig, group) { return Math.round((1 - group / orig) * 100); }

function liveCurrent(c) {
  const ov = localStorage.getItem("participants_" + c.id);
  return ov !== null ? parseInt(ov, 10) : c.current;
}
function hasJoined(id) { return localStorage.getItem("joined_" + id) === "1"; }

function paymentPolicy() {
  return localStorage.getItem("paymentPolicy") || "B"; // 기본값: 사업계획서 권장 B안(사전결제+에스크로)
}
function setPaymentPolicy(p) { localStorage.setItem("paymentPolicy", p); }

/* ---------------- 토스트 ---------------- */
function toast(msg, type) {
  let wrap = document.querySelector(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    document.body.appendChild(wrap);
  }
  const el = document.createElement("div");
  el.className = "toast" + (type ? " " + type : "");
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ---------------- 테마 토글 ---------------- */
function applyStoredTheme() {
  const t = localStorage.getItem("theme");
  if (t) document.documentElement.setAttribute("data-theme", t);
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute("data-theme");
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
  const btn = document.getElementById("themeToggleBtn");
  if (btn) btn.textContent = next === "dark" ? "🌙" : "☀️";
}
function initThemeButton() {
  const btn = document.getElementById("themeToggleBtn");
  if (!btn) return;
  const cur = document.documentElement.getAttribute("data-theme") ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  btn.textContent = cur === "dark" ? "🌙" : "☀️";
  btn.addEventListener("click", toggleTheme);
}

/* =========================================================
   카드 렌더링 (홈)
   ========================================================= */
function campaignCardHTML(c) {
  const cur = liveCurrent(c);
  const p = pct(cur, c.target);
  const meta = STATUS_META[c.status];
  const disc = discountRate(c.origPrice, c.groupPrice);
  return `
  <a class="card" href="product.html?id=${c.id}">
    <div class="thumb" style="background:var(--surface-raised)">
      <span class="badge ${meta.badge}">${meta.label}</span>
      ${c.icon}
    </div>
    <div class="body">
      <div class="seller">${c.seller}${c.sellerVerified ? " ✅" : ""}</div>
      <div class="name">${c.name}</div>
      <div class="pricebox">
        <span class="discount">${disc}%</span>
        <span class="price">${won(c.groupPrice)}</span>
      </div>
      <div class="orig">${won(c.origPrice)}</div>
      <div class="progress-wrap">
        <div class="progress-track"><div class="progress-fill" style="width:${p}%"></div></div>
        <div class="progress-meta"><span><b>${p}%</b> 달성</span><span>${cur}/${c.target}명</span></div>
      </div>
      <div class="ddate">${c.deadline}</div>
    </div>
  </a>`;
}

function renderCampaignGrid(targetEl, list) {
  if (!list.length) {
    targetEl.innerHTML = `<div class="empty">조건에 맞는 공동구매가 없습니다.</div>`;
    return;
  }
  targetEl.innerHTML = list.map(campaignCardHTML).join("");
}

/* =========================================================
   페이지별 초기화
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  initThemeButton();

  if (document.getElementById("homeRecruiting")) initHomePage();
  if (document.getElementById("pdRoot")) initProductPage();
  if (document.getElementById("sellerRoot")) initSellerPage();
  if (document.getElementById("partnerRoot")) initPartnerPage();
  if (document.getElementById("adminRoot")) initAdminPage();
});

/* ---------------- 홈 ---------------- */
function initHomePage() {
  const recruiting = CAMPAIGNS.filter(c => c.status === "RECRUITING" || c.status === "TARGET_REACHED" || c.status === "ORDER_OPEN");
  const urgent = [...recruiting].sort((a, b) => pct(liveCurrent(b), b.target) - pct(liveCurrent(a), a.target)).slice(0, 4);
  const success = CAMPAIGNS.filter(c => c.status === "COMPLETED" || c.status === "CONFIRMED");
  const all = CAMPAIGNS;

  renderCampaignGrid(document.getElementById("homeRecruiting"), recruiting);
  renderCampaignGrid(document.getElementById("homeUrgent"), urgent);
  renderCampaignGrid(document.getElementById("homeSuccess"), success);

  const catrow = document.getElementById("catRow");
  if (catrow) {
    catrow.innerHTML = CATEGORIES.map((cat, i) =>
      `<button class="catchip ${i === 0 ? "active" : ""}" data-cat="${cat.key}" style="border:none;background:none;">
        <span class="ico">${cat.icon}</span>${cat.label}
      </button>`).join("");
    catrow.addEventListener("click", (e) => {
      const btn = e.target.closest(".catchip");
      if (!btn) return;
      catrow.querySelectorAll(".catchip").forEach(x => x.classList.remove("active"));
      btn.classList.add("active");
      const key = btn.dataset.cat;
      const filtered = key === "all" ? all : all.filter(c => c.category === key);
      renderCampaignGrid(document.getElementById("homeRecruiting"), filtered.filter(c => ["RECRUITING","TARGET_REACHED","ORDER_OPEN"].includes(c.status)));
      document.getElementById("homeRecruitingLabel").textContent = key === "all" ? "진행 중인 공동구매" : `${CATEGORIES.find(c=>c.key===key).label} 공동구매`;
    });
  }

  const search = document.getElementById("searchInput");
  if (search) {
    search.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const kw = search.value.trim();
      const filtered = kw ? CAMPAIGNS.filter(c => c.name.includes(kw) || c.seller.includes(kw)) : CAMPAIGNS;
      renderCampaignGrid(document.getElementById("homeRecruiting"), filtered);
      document.getElementById("homeRecruitingLabel").textContent = kw ? `'${kw}' 검색 결과` : "진행 중인 공동구매";
    });
  }
}

/* ---------------- 상품 상세 ---------------- */
function initProductPage() {
  const id = parseInt(new URLSearchParams(location.search).get("id") || "1", 10);
  const c = CAMPAIGNS.find(x => x.id === id) || CAMPAIGNS[0];
  const cur = liveCurrent(c);
  const p = pct(cur, c.target);
  const meta = STATUS_META[c.status];
  const disc = discountRate(c.origPrice, c.groupPrice);
  const joined = hasJoined(c.id);
  const policy = paymentPolicy();

  document.title = c.name + " · " + BRAND_NAME;
  const root = document.getElementById("pdRoot");
  root.innerHTML = `
    <div class="crumb"><a href="index.html">홈</a> / <a href="index.html">${CATEGORIES.find(k=>k.key===c.category)?.label || "전체"}</a> / ${c.name}</div>
    <div class="pd-wrap">
      <div>
        <div class="gallery-main">${c.icon}</div>
        <div class="gallery-thumbs">
          <div class="active">${c.icon}</div><div>📦</div><div>🏷️</div><div>📝</div>
        </div>
      </div>
      <div>
        <div class="pd-sellerline"><span class="av">🏪</span> ${c.seller} ${c.sellerVerified ? '<span class="pill-status st-good">사업자 인증✓</span>' : '<span class="pill-status st-warning">인증 검토중</span>'}</div>
        <div class="pd-title">${c.name}</div>
        <span class="pill-status ${meta.pill}">${meta.label}</span>

        <div class="pd-price-box" style="margin-top:14px;">
          <div class="pd-price-row">
            <span class="pd-discount">${disc}%</span>
            <span class="pd-price">${won(c.groupPrice)}</span>
            <span class="pd-orig">${won(c.origPrice)}</span>
          </div>
          <div class="pd-save">공동구매 참여 시 1개당 ${won(c.origPrice - c.groupPrice)} 절약</div>

          <div class="pd-progress-box">
            <div class="pd-progress-top"><b>${p}%</b><span>목표 ${c.target}명 중 <b class="tabular">${cur}</b>명 참여</span></div>
            <div class="pd-progress-track"><div class="pd-progress-fill" style="width:${p}%"></div></div>
            <div class="pd-progress-bottom"><span>${c.deadline}</span><span>최소 목표 인원 달성 시 구매 확정</span></div>
          </div>

          <div class="pd-meta-list">
            <div class="row"><span>배송비</span><b>${c.shippingFee ? won(c.shippingFee) : "무료배송"}</b></div>
            <div class="row"><span>배송 안내</span><b>${c.delivery}</b></div>
            <div class="row"><span>결제 정책</span><b>${policy === "B" ? "사전결제 + 에스크로 보호(B안)" : "모집완료 후 결제(A안)"}</b></div>
          </div>

          <div class="pd-cta">
            <button id="joinBtn" class="btn btn-primary btn-block" ${(["COMPLETED","CONFIRMED","FAILED","CANCELLED","ORDER_OPEN"].includes(c.status) || joined) ? "disabled" : ""}>
              ${joined ? "✅ 참여 완료" : ctaLabel(c.status, policy)}
            </button>
            <button class="btn btn-outline" id="wishBtn">♡</button>
            <button class="btn btn-outline" id="shareBtn">공유</button>
          </div>
          <div class="legal-note">
            ※ 본 거래는 통신판매업자인 <b>${c.seller}</b>와 소비자 간 거래이며, ${BRAND_NAME}는 전자상거래법상 <b>통신판매중개자</b>로서 거래를 알선합니다.
            ${policy === "B" ? "결제대금은 PG사 에스크로(결제대금예치)에 보관되며, 목표 인원 미달 시 전액 자동 환불됩니다." : "목표 인원 달성 후에만 결제가 개시되며, 미달 시 참여가 자동 취소됩니다."}
          </div>
        </div>
      </div>
    </div>

    <div class="pd-tabs">
      <div class="pd-tab active" data-tab="desc">상품 상세</div>
      <div class="pd-tab" data-tab="seller">판매자 정보</div>
      <div class="pd-tab" data-tab="review">후기 (${c.reviews.length})</div>
      <div class="pd-tab" data-tab="refund">취소/환불 정책</div>
    </div>
    <div class="pd-panel active" data-panel="desc">${c.desc}</div>
    <div class="pd-panel" data-panel="seller">
      판매자: <b>${c.seller}</b><br>
      사업자 인증 상태: ${c.sellerVerified ? "인증 완료" : "검토 중"}<br>
      플랫폼 MD 상품 심사: 완료 (생산 CAPA·품질·법규 적합성 검증)
    </div>
    <div class="pd-panel" data-panel="review">
      ${c.reviews.length ? c.reviews.map(r => `<div class="review-item"><span class="stars">${r.stars}</span><span class="who">${r.who}</span><p style="margin:6px 0 0;">${r.text}</p></div>`).join("") : '<div class="empty">아직 등록된 후기가 없습니다.</div>'}
    </div>
    <div class="pd-panel" data-panel="refund">
      · 목표 인원 미달로 캠페인이 종료되면 결제 금액은 영업일 기준 3일 이내 전액 환불됩니다.<br>
      · 단순 변심 환불은 상품 발송 전까지 가능하며, 발송 후에는 상품 특성(신선/수제 식품 등)에 따라 제한될 수 있습니다.<br>
      · 환불 시 플랫폼 수수료 및 PG 결제수수료도 함께 환불 처리됩니다(사업계획서 8-1 정책).
    </div>
  `;

  root.querySelectorAll(".pd-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      root.querySelectorAll(".pd-tab").forEach(t => t.classList.remove("active"));
      root.querySelectorAll(".pd-panel").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      root.querySelector(`.pd-panel[data-panel="${tab.dataset.tab}"]`).classList.add("active");
    });
  });

  const joinBtn = document.getElementById("joinBtn");
  joinBtn.addEventListener("click", () => openJoinModal(c));
  document.getElementById("wishBtn").addEventListener("click", () => toast("♡ 관심 상품에 등록되었습니다."));
  document.getElementById("shareBtn").addEventListener("click", () => toast("🔗 링크가 복사되었습니다. (데모)"));
}

function ctaLabel(status, policy) {
  if (status === "RECRUITING") return policy === "B" ? "지금 결제하고 참여하기" : "공동구매 참여 신청";
  if (status === "TARGET_REACHED") return "목표 달성! 결제 대기 중";
  return "참여하기";
}

function openJoinModal(c) {
  const policy = paymentPolicy();
  const overlay = ensureOverlay();
  overlay.innerHTML = `
    <div class="modal">
      <button class="close" data-close>×</button>
      <h3>${policy === "B" ? "결제하고 공동구매 참여" : "공동구매 참여 신청"}</h3>
      <div class="sub">${c.name}</div>
      <div class="breakdown" style="margin-bottom:12px;">
        <div class="row"><span>공동구매가</span><span>${won(c.groupPrice)}</span></div>
        <div class="row"><span>배송비</span><span>${c.shippingFee ? won(c.shippingFee) : "무료"}</span></div>
        <div class="row total"><span>결제 예정 금액</span><span class="v">${won(c.groupPrice + c.shippingFee)}</span></div>
      </div>
      ${policy === "B"
        ? `<div class="callout info">💳 결제대금은 PG사 에스크로에 안전하게 보관됩니다. 목표 인원(${c.target}명) 미달 시 전액 자동 환불됩니다.</div>`
        : `<div class="callout info">📝 지금은 참여 의사만 등록합니다. 목표 인원(${c.target}명) 달성 시에만 실제 결제가 진행됩니다.</div>`}
      <div class="modal-foot">
        <button class="btn btn-outline btn-block" data-close>취소</button>
        <button class="btn btn-primary btn-block" id="confirmJoin">${policy === "B" ? "결제하기" : "참여 신청하기"}</button>
      </div>
    </div>`;
  overlay.classList.add("open");
  wireOverlayClose(overlay);
  document.getElementById("confirmJoin").addEventListener("click", () => {
    confirmJoin(c);
    overlay.classList.remove("open");
  });
}

function confirmJoin(c) {
  const key = "participants_" + c.id;
  const curVal = liveCurrent(c) + 1;
  localStorage.setItem(key, String(curVal));
  localStorage.setItem("joined_" + c.id, "1");
  if (curVal >= c.target) {
    toast("🎉 목표 인원을 달성했습니다! 결제가 확정됩니다.", "good");
  } else {
    toast("참여가 완료되었습니다. (" + curVal + "/" + c.target + "명)", "good");
  }
  setTimeout(() => location.reload(), 650);
}

function ensureOverlay() {
  let overlay = document.getElementById("overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "overlay";
    overlay.className = "overlay";
    document.body.appendChild(overlay);
  }
  return overlay;
}
function wireOverlayClose(overlay) {
  overlay.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => overlay.classList.remove("open")));
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.classList.remove("open"); });
}

/* ---------------- 판매자 대시보드 ---------------- */
function initSellerPage() {
  const myCampaigns = CAMPAIGNS.slice(0, 5);
  const tbody = document.getElementById("sellerCampaignTbody");
  if (tbody) {
    tbody.innerHTML = myCampaigns.map(c => {
      const cur = liveCurrent(c); const p = pct(cur, c.target); const meta = STATUS_META[c.status];
      return `<tr>
        <td><b>${c.name}</b></td>
        <td>${won(c.groupPrice)}</td>
        <td class="tabular">${cur}/${c.target}명 (${p}%)</td>
        <td><span class="pill-status ${meta.pill}">${meta.label}</span></td>
        <td class="tright">${won(cur * c.groupPrice)}</td>
      </tr>`;
    }).join("");
  }

  const pendingTbody = document.getElementById("sellerPendingTbody");
  if (pendingTbody) {
    const pending = [
      { name: "완도 자연산 전복 (소) 10마리", status: "REVIEW", note: "이미지 보정 요청" },
      { name: "순창 재래식 된장 900g", status: "REVIEW", note: "원산지 표기 확인 중" },
    ];
    pendingTbody.innerHTML = pending.map(p => `<tr>
      <td><b>${p.name}</b></td>
      <td><span class="pill-status ${STATUS_META[p.status].pill}">${STATUS_META[p.status].label}</span></td>
      <td>${p.note}</td>
    </tr>`).join("");
  }

  const form = document.getElementById("productForm");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      toast("상품 등록 신청이 접수되었습니다. MD 심사 후 승인 여부를 안내드립니다.", "good");
      form.reset();
    });
  }

  initCommissionBreakdown();
}

function initCommissionBreakdown() {
  const el = document.getElementById("settlementBreakdown");
  if (!el) return;
  // 사업계획서 14-1 "루시파이" 예시를 올바르게 재계산한 버전 (GMV ≠ 매출 ≠ 순이익)
  const gmv = 4000000, refund = 80000, feeRate = 0.05, pgRate = 0.033, cost = 2940000, mdRevenue = 50000;
  const effective = gmv - refund;
  const platformFee = Math.round(effective * feeRate);
  const pgFee = Math.round(effective * pgRate);
  const settlement = effective - platformFee - pgFee;
  const sellerProfit = settlement - cost;
  const platformRevenue = platformFee + mdRevenue;

  el.innerHTML = `
    <div class="callout">
      <b>GMV(거래액) ≠ 플랫폼 매출 ≠ 판매자 순이익</b> — 사업계획서 14-1장의 핵심 원칙을 그대로 반영했습니다.
    </div>
    <div class="breakdown">
      <div class="row"><span>① 총 상품 판매액 (GMV, 1,000명 × 4,000원)</span><span>${won(gmv)}</span></div>
      <div class="row sub"><span>취소·환불 금액 (20건)</span><span class="minus">-${won(refund)}</span></div>
      <div class="row"><span>유효 거래액</span><span>${won(effective)}</span></div>
      <div class="row sub"><span>플랫폼 수수료 (5%)</span><span class="minus">-${won(platformFee)}</span></div>
      <div class="row sub"><span>PG 결제수수료 (3.3%)</span><span class="minus">-${won(pgFee)}</span></div>
      <div class="row total"><span>② 판매자 정산 지급액</span><span class="v">${won(settlement)}</span></div>
    </div>
    <div class="breakdown" style="margin-top:14px;">
      <div class="row"><span>정산 지급액</span><span>${won(settlement)}</span></div>
      <div class="row sub"><span>상품 원가 (980개 × 3,000원)</span><span class="minus">-${won(cost)}</span></div>
      <div class="row total"><span>③ 판매자 실질 순이익</span><span class="v">${won(sellerProfit)}</span></div>
    </div>
    <div class="breakdown" style="margin-top:14px;">
      <div class="row"><span>플랫폼 수수료 매출</span><span>${won(platformFee)}</span></div>
      <div class="row sub"><span>MD 제휴 소개수익</span><span>+${won(mdRevenue)}</span></div>
      <div class="row total"><span>④ 플랫폼 총 매출 (운영비 차감 전)</span><span class="v">${won(platformRevenue)}</span></div>
    </div>
    <div class="panel hint" style="margin:10px 0 0;">
      정산 예정일: 구매확정 + 3영업일 · 본 데이터는 정산 확정 후 수정 불가(이력 보존) 정책을 전제로 한 예시입니다.
    </div>`;
}

/* ---------------- MD 제휴업체 페이지 ---------------- */
function initPartnerPage() {
  const grid = document.getElementById("partnerGrid");
  if (grid) {
    grid.innerHTML = PARTNER_SERVICES.map((s, i) => `
      <div class="panel" style="margin-bottom:0;">
        <div style="font-size:30px;">${s.icon}</div>
        <h3 style="margin-top:10px;">${s.name}</h3>
        <p class="hint">${s.desc}</p>
        <div class="pd-meta-list">
          <div class="row"><span>시장 가격대</span><b>${s.range}</b></div>
          <div class="row"><span>제휴 업체</span><b>${s.company}</b></div>
          <div class="row"><span>플랫폼 소개수수료</span><b>${s.fee ? s.fee + "%" : "협의"}</b></div>
        </div>
        <button class="btn btn-primary btn-block" style="margin-top:14px;" data-quote="${i}">견적 요청하기</button>
      </div>`).join("");

    grid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-quote]");
      if (!btn) return;
      openQuoteModal(PARTNER_SERVICES[btn.dataset.quote]);
    });
  }
}

function openQuoteModal(service) {
  const overlay = ensureOverlay();
  overlay.innerHTML = `
    <div class="modal">
      <button class="close" data-close>×</button>
      <h3>${service.icon} ${service.name} 견적 요청</h3>
      <div class="sub">${service.company} · 소개수수료 ${service.fee ? service.fee + "%" : "협의"} (판매자 매출에는 영향 없음)</div>
      <div class="field" style="margin-bottom:10px;"><label>상호명 / 상품명</label><input placeholder="예: 완도바다영농조합"></div>
      <div class="field" style="margin-bottom:10px;"><label>요청 내용</label><textarea placeholder="원하는 촬영 컷 수, 희망 일정 등을 적어주세요."></textarea></div>
      <div class="modal-foot">
        <button class="btn btn-outline btn-block" data-close>취소</button>
        <button class="btn btn-primary btn-block" id="sendQuote">요청 보내기</button>
      </div>
    </div>`;
  overlay.classList.add("open");
  wireOverlayClose(overlay);
  document.getElementById("sendQuote").addEventListener("click", () => {
    toast("견적 요청이 접수되었습니다. 1~2영업일 내 연락드립니다. (데모)", "good");
    overlay.classList.remove("open");
  });
}

/* ---------------- 관리자 대시보드 ---------------- */
const MONTHLY_GMV = [600, 1200, 2000, 3000, 4200, 5400]; // 만원, 사업계획서 14-4 기준 시나리오 근사치
const MONTHS = ["1월", "2월", "3월", "4월", "5월", "6월"];

function initAdminPage() {
  renderAdminStats();
  renderAdminCharts();
  renderPendingApprovals();
  renderAdminCampaignTable();
  initCommissionSimulator();
  initPolicySwitch();
}

function renderAdminStats() {
  const gmv = MONTHLY_GMV[MONTHLY_GMV.length - 1] * 10000;
  const feeRevenue = Math.round(gmv * 0.05);
  const mdRevenue = 1180000;
  const stats = [
    { lbl: "총 회원수", val: "4,382명", delta: "+312 (전월)", up: true },
    { lbl: "활성 판매자", val: "18곳", delta: "+3 (전월)", up: true },
    { lbl: "진행 중 캠페인", val: CAMPAIGNS.filter(c=>["RECRUITING","TARGET_REACHED","ORDER_OPEN"].includes(c.status)).length + "건", delta: "실시간", up: null },
    { lbl: "목표미달 캠페인", val: CAMPAIGNS.filter(c=>c.status==="FAILED").length + "건", delta: "누적", up: false },
    { lbl: "월 거래액 (GMV)", val: manwon(gmv), delta: "매출 아님 · 거래총액", up: null, accent:"brand" },
    { lbl: "플랫폼 수수료 매출", val: manwon(feeRevenue), delta: "GMV × 5%", up: true, accent:"accent" },
    { lbl: "MD 제휴 소개수익", val: manwon(mdRevenue), delta: "6개 서비스 제휴 중", up: true, accent:"violet" },
    { lbl: "판매자 정산 예정액", val: manwon(gmv*0.9), delta: "구매확정 + 3영업일 지급", up: null },
  ];
  const row = document.getElementById("adminStatRow");
  row.innerHTML = stats.map(s => `
    <div class="stat-tile ${s.accent ? "accent-"+s.accent : ""}">
      <div class="lbl">${s.lbl}</div>
      <div class="val tabular">${s.val}</div>
      <div class="delta ${s.up===true?"up":s.up===false?"down":""}">${s.delta}</div>
    </div>`).join("");
}

function renderAdminCharts() {
  const max = Math.max(...MONTHLY_GMV);
  const gmvChart = document.getElementById("gmvChart");
  gmvChart.innerHTML = MONTHLY_GMV.map((v, i) => `
    <div class="bar-col">
      <div class="bar" style="height:${(v/max*100)}%"><span class="tip">${v}만원</span></div>
      <span class="xlabel">${MONTHS[i]}</span>
    </div>`).join("");

  const feeSeries = MONTHLY_GMV.map(v => Math.round(v * 0.05 * 10) / 10);
  const maxFee = Math.max(...feeSeries);
  const feeChart = document.getElementById("feeChart");
  feeChart.innerHTML = feeSeries.map((v, i) => `
    <div class="bar-col">
      <div class="bar is-accent" style="height:${(v/maxFee*100)}%"><span class="tip">${v}만원</span></div>
      <span class="xlabel">${MONTHS[i]}</span>
    </div>`).join("");
}

function renderPendingApprovals() {
  const tbody = document.getElementById("approvalTbody");
  const items = [
    { id: 1, name: "완도 자연산 전복 (소) 10마리", seller: "완도바다영농조합", price: 45000, cat: "지역특산품" },
    { id: 2, name: "순창 재래식 된장 900g", seller: "순창장독대", price: 13000, cat: "지역특산품" },
    { id: 3, name: "유기농 강아지 호박고구마 트릿", seller: "멍멍키친", price: 9900, cat: "반려동물" },
  ];
  function row(it) {
    return `<tr data-row="${it.id}">
      <td><b>${it.name}</b><div class="hint" style="margin:0;">${it.cat}</div></td>
      <td>${it.seller}</td>
      <td class="tright">${won(it.price)}</td>
      <td><span class="pill-status st-warning" data-status>심사중</span></td>
      <td class="tright">
        <button class="btn btn-sm btn-good" data-approve="${it.id}">승인</button>
        <button class="btn btn-sm btn-outline" data-reject="${it.id}">반려</button>
      </td>
    </tr>`;
  }
  tbody.innerHTML = items.map(row).join("");
  tbody.addEventListener("click", (e) => {
    const approveId = e.target.closest("[data-approve]");
    const rejectId = e.target.closest("[data-reject]");
    if (approveId) {
      const tr = approveId.closest("tr");
      tr.querySelector("[data-status]").outerHTML = '<span class="pill-status st-good">승인완료</span>';
      tr.querySelectorAll("button").forEach(b => b.remove());
      toast("상품이 승인되어 판매자에게 알림이 전송되었습니다.", "good");
    }
    if (rejectId) {
      const tr = rejectId.closest("tr");
      tr.querySelector("[data-status]").outerHTML = '<span class="pill-status st-critical">반려</span>';
      tr.querySelectorAll("button").forEach(b => b.remove());
      toast("상품이 반려되었습니다. 판매자에게 수정 요청이 전달됩니다.", "critical");
    }
  });
}

function renderAdminCampaignTable() {
  const tbody = document.getElementById("adminCampaignTbody");
  tbody.innerHTML = CAMPAIGNS.map(c => {
    const cur = liveCurrent(c); const p = pct(cur, c.target); const meta = STATUS_META[c.status];
    return `<tr>
      <td><b>${c.name}</b></td>
      <td>${c.seller}</td>
      <td class="tabular">${cur}/${c.target}명 (${p}%)</td>
      <td><span class="pill-status ${meta.pill}">${meta.label}</span></td>
      <td class="tright tabular">${won(cur*c.groupPrice)}</td>
    </tr>`;
  }).join("");
}

function initCommissionSimulator() {
  const slider = document.getElementById("feeSlider");
  const badge = document.getElementById("feeSliderVal");
  const baseGmv = 30000000; // 사업계획서 15-2 "월 GMV 3,000만원" 기준 예시
  const fixedCost = 2200000;
  function update() {
    const rate = parseFloat(slider.value);
    badge.textContent = rate + "%";
    const revenue = Math.round(baseGmv * (rate / 100));
    const result = revenue - fixedCost;
    document.getElementById("simRevenue").textContent = won(revenue);
    document.getElementById("simFixed").textContent = won(fixedCost);
    const resultEl = document.getElementById("simResult");
    resultEl.textContent = (result >= 0 ? "+" : "") + won(result);
    resultEl.style.color = result >= 0 ? "var(--good)" : "var(--critical)";
  }
  slider.addEventListener("input", update);
  update();
}

function initPolicySwitch() {
  const wrap = document.getElementById("policySwitch");
  if (!wrap) return;
  const current = paymentPolicy();
  wrap.querySelectorAll(".chip-opt").forEach(chip => {
    if (chip.dataset.policy === current) chip.classList.add("active");
    chip.addEventListener("click", () => {
      wrap.querySelectorAll(".chip-opt").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      setPaymentPolicy(chip.dataset.policy);
      toast("결제 정책이 변경되었습니다. 상품 상세 페이지에 즉시 반영됩니다.", "good");
    });
  });
}
