/**
 * hud.ts — ส่วนติดต่อผู้ใช้ทั้งหมด (DOM overlay): แถบดวง เงิน บุญ มินิแมป
 * ช่องเครื่องราง ป้ายเหตุการณ์ เมนูวัด ร้านค้า หน้าจบเกม และกระดานอันดับ
 * ธีม: ทองคำ-ไม้เข้ม สไตล์รัชกาลที่ ๕
 */
import { SITES, STAT_INFO, CHARMS, THAI_MONTHS, thaiNum, type StatKey, type SiteDef, type CharmDef } from "./data";
import type { RankRow } from "./backend";

const LAND_W = 280;
const LAND_L = 600;

export interface Stats {
  love: number;
  work: number;
  money: number;
}

export class Hud {
  private root: HTMLElement;
  private statEls: Record<StatKey, { fill: HTMLElement; val: HTMLElement }> = {} as never;
  private moneyEl!: HTMLElement;
  private meritEl!: HTMLElement;
  private monthEl!: HTMLElement;
  private promptEl!: HTMLElement;
  private toastWrap!: HTMLElement;
  private bannerEl!: HTMLElement;
  private charmEl!: HTMLElement;
  private minimap!: HTMLCanvasElement;
  private modalEl!: HTMLElement;
  private screensEl!: HTMLElement;
  private promptText = "";

  constructor(overlay: HTMLElement) {
    this.root = overlay;
    this.root.innerHTML = `
      <style>
        .mu-font { font-family: 'Prompt', 'Sarabun', 'Segoe UI', sans-serif; }
        #mu-hud { position:absolute; inset:0; pointer-events:none; user-select:none; }
        .mu-panel { background: linear-gradient(160deg, rgba(28,20,10,0.88), rgba(16,11,6,0.92));
          border:1px solid rgba(214,175,74,0.55); border-radius:12px; box-shadow:0 4px 18px rgba(0,0,0,0.45); }
        #mu-top-left { position:absolute; top:14px; left:14px; padding:12px 14px; min-width:230px; }
        .mu-stat { display:flex; align-items:center; gap:8px; margin:5px 0; }
        .mu-stat .lbl { width:86px; font-size:12px; color:#e8d9ae; text-shadow:0 1px 2px #000; }
        .mu-bar { flex:1; height:12px; background:rgba(0,0,0,0.55); border-radius:7px; overflow:hidden; border:1px solid rgba(214,175,74,0.35); }
        .mu-bar > div { height:100%; border-radius:7px; transition:width .45s ease, background-color .45s; }
        .mu-stat .num { width:30px; text-align:right; font-size:12px; color:#fff; }
        #mu-top-right { position:absolute; top:14px; right:14px; text-align:right; display:flex; flex-direction:column; gap:8px; align-items:flex-end; }
        #mu-res { padding:10px 14px; font-size:14px; color:#ffe9b0; line-height:1.7; }
        #mu-res b { color:#ffd24a; font-size:18px; }
        #mu-minimap { border-radius:12px; border:1px solid rgba(214,175,74,0.55); background:rgba(10,14,10,0.75); }
        #mu-mute { pointer-events:auto; cursor:pointer; padding:6px 12px; font-size:13px; color:#ffe9b0; }
        #mu-mute:hover { background:rgba(214,175,74,0.2); }
        #mu-charms { position:absolute; left:14px; bottom:14px; display:flex; gap:8px; padding:10px; }
        .mu-charm { width:52px; height:60px; border-radius:10px; border:1px solid rgba(214,175,74,0.35);
          background:rgba(0,0,0,0.5); display:flex; flex-direction:column; align-items:center; justify-content:center;
          font-size:20px; color:#fff; position:relative; opacity:0.35; }
        .mu-charm .key { position:absolute; top:2px; left:5px; font-size:10px; color:#c8b47a; }
        .mu-charm .nm { font-size:8px; color:#e8d9ae; margin-top:2px; text-align:center; line-height:1.1; }
        .mu-charm.owned { opacity:0.85; }
        .mu-charm.equipped { opacity:1; border-color:#ffd24a; box-shadow:0 0 12px rgba(255,210,74,0.5); background:rgba(60,44,14,0.75); }
        #mu-prompt { position:absolute; left:50%; bottom:96px; transform:translateX(-50%); padding:10px 22px;
          font-size:15px; color:#fff3cf; display:none; text-align:center; }
        #mu-prompt b { color:#ffd24a; }
        #mu-toasts { position:absolute; left:50%; top:17%; transform:translateX(-50%); display:flex; flex-direction:column; gap:8px; align-items:center; }
        .mu-toast { padding:8px 20px; font-size:15px; color:#ffe9b0; animation: muFade 3.2s forwards; }
        @keyframes muFade { 0%{opacity:0; transform:translateY(-8px)} 10%{opacity:1; transform:none} 80%{opacity:1} 100%{opacity:0} }
        #mu-banner { position:absolute; left:50%; top:26%; transform:translate(-50%,0) scale(0.9); padding:18px 34px;
          text-align:center; opacity:0; transition:all .35s ease; max-width:520px; }
        #mu-banner.show { opacity:1; transform:translate(-50%,0) scale(1); }
        #mu-banner .t { font-size:24px; font-weight:600; }
        #mu-banner .d { font-size:14px; color:#e8d9ae; margin-top:6px; }
        #mu-banner.bad { border-color:rgba(226,101,127,0.8); }
        #mu-banner.bad .t { color:#ff8ba0; }
        #mu-banner.good .t { color:#ffd24a; }
        #mu-flash { position:absolute; inset:0; pointer-events:none; opacity:0; }
        /* เมนูโมดัล */
        #mu-modal { position:absolute; inset:0; display:none; align-items:center; justify-content:center;
          background:rgba(8,5,2,0.55); pointer-events:auto; }
        #mu-modal .box { width:min(560px, 92vw); max-height:84vh; overflow-y:auto; padding:22px 26px; pointer-events:auto; }
        #mu-modal h2 { margin:0 0 4px; font-size:22px; color:#ffd24a; }
        #mu-modal .sub { color:#bfa96e; font-size:13px; margin-bottom:12px; }
        .mu-btn { pointer-events:auto; cursor:pointer; display:inline-block; padding:9px 20px; margin:4px 4px 0 0;
          border-radius:9px; border:1px solid rgba(214,175,74,0.7); background:linear-gradient(180deg, rgba(90,66,20,0.9), rgba(50,36,10,0.95));
          color:#ffe9b0; font-size:14px; font-family:inherit; transition:all .15s; }
        .mu-btn:hover { background:linear-gradient(180deg, rgba(130,96,30,0.95), rgba(70,50,14,0.95)); transform:translateY(-1px); }
        .mu-btn:disabled { opacity:0.4; cursor:not-allowed; transform:none; }
        .mu-btn.primary { border-color:#ffd24a; box-shadow:0 0 10px rgba(255,210,74,0.3); }
        .mu-offer { display:flex; gap:6px; margin:10px 0; }
        .mu-offer .mu-btn.sel { background:linear-gradient(180deg, rgba(170,130,40,1), rgba(90,66,20,1)); border-color:#fff; }
        .mu-shop-item { display:flex; align-items:center; gap:12px; padding:10px; margin:8px 0; border-radius:10px;
          background:rgba(255,255,255,0.04); border:1px solid rgba(214,175,74,0.25); }
        .mu-shop-item .ic { font-size:28px; width:44px; text-align:center; }
        .mu-shop-item .inf { flex:1; }
        .mu-shop-item .nm { color:#ffe9b0; font-size:15px; }
        .mu-shop-item .ds { color:#bfa96e; font-size:12px; margin-top:2px; line-height:1.4; }
        .mu-fortune { font-size:15px; line-height:1.8; color:#f4ead0; background:rgba(255,210,74,0.07);
          border-left:3px solid #d6af4a; padding:12px 16px; margin:12px 0; border-radius:0 8px 8px 0; font-style:italic; }
        .mu-hint { font-size:12.5px; color:#9fd0a0; margin-top:8px; line-height:1.5; }
        /* หน้าจอเต็ม (title/pause/gameover) */
        #mu-screens { position:absolute; inset:0; pointer-events:auto; display:none; align-items:center; justify-content:center; }
        #mu-screens .full { width:min(640px, 94vw); max-height:92vh; overflow-y:auto; padding:30px 36px; text-align:center; }
        #mu-screens h1 { font-size:34px; color:#ffd24a; margin:0 0 2px; text-shadow:0 2px 12px rgba(255,180,60,0.35); }
        #mu-screens .tag { color:#c8b47a; margin-bottom:18px; font-size:14px; }
        #mu-screens input[type=text] { pointer-events:auto; background:rgba(0,0,0,0.55); border:1px solid rgba(214,175,74,0.6);
          color:#fff; padding:10px 14px; border-radius:9px; font-size:16px; width:min(300px, 80%); text-align:center; font-family:inherit; }
        .mu-board { margin:14px auto 0; width:100%; border-collapse:collapse; font-size:13.5px; }
        .mu-board th { color:#c8b47a; padding:5px; border-bottom:1px solid rgba(214,175,74,0.4); font-weight:500; }
        .mu-board td { padding:5px; color:#f0e6c8; border-bottom:1px solid rgba(214,175,74,0.12); }
        .mu-board tr.me td { color:#ffd24a; font-weight:600; }
        .mu-score { display:flex; justify-content:center; gap:26px; margin:14px 0; flex-wrap:wrap; }
        .mu-score .it { text-align:center; }
        .mu-score .v { font-size:26px; color:#ffd24a; font-weight:600; }
        .mu-score .k { font-size:12px; color:#bfa96e; }
        .mu-how { text-align:left; font-size:14px; line-height:1.9; color:#f0e6c8; }
        .mu-how b { color:#ffd24a; }
      </style>
      <div id="mu-hud" class="mu-font">
        <div id="mu-top-left" class="mu-panel">
          ${(["love", "work", "money"] as StatKey[])
            .map(
              (k) => `
            <div class="mu-stat">
              <div class="lbl">${STAT_INFO[k].icon} ${STAT_INFO[k].label}</div>
              <div class="mu-bar"><div id="mu-fill-${k}" style="background:${STAT_INFO[k].color}"></div></div>
              <div class="num" id="mu-num-${k}">60</div>
            </div>`,
            )
            .join("")}
        </div>
        <div id="mu-top-right">
          <div id="mu-res" class="mu-panel">
            <div>เงิน <b id="mu-money">0</b> บาท</div>
            <div>บุญ <b id="mu-merit">0</b></div>
            <div id="mu-month" style="font-size:12px;color:#c8b47a"></div>
          </div>
          <canvas id="mu-minimap" width="180" height="200"></canvas>
          <div id="mu-mute" class="mu-panel">🔊 เสียง</div>
        </div>
        <div id="mu-charms" class="mu-panel"></div>
        <div id="mu-prompt" class="mu-panel"></div>
        <div id="mu-toasts"></div>
        <div id="mu-banner" class="mu-panel"><div class="t"></div><div class="d"></div></div>
        <div id="mu-flash"></div>
        <div id="mu-modal"><div class="box mu-panel"></div></div>
        <div id="mu-screens"><div class="full mu-panel"></div></div>
      </div>`;
    for (const k of ["love", "work", "money"] as StatKey[]) {
      this.statEls[k] = {
        fill: this.root.querySelector(`#mu-fill-${k}`) as HTMLElement,
        val: this.root.querySelector(`#mu-num-${k}`) as HTMLElement,
      };
    }
    this.moneyEl = this.root.querySelector("#mu-money") as HTMLElement;
    this.meritEl = this.root.querySelector("#mu-merit") as HTMLElement;
    this.monthEl = this.root.querySelector("#mu-month") as HTMLElement;
    this.promptEl = this.root.querySelector("#mu-prompt") as HTMLElement;
    this.toastWrap = this.root.querySelector("#mu-toasts") as HTMLElement;
    this.bannerEl = this.root.querySelector("#mu-banner") as HTMLElement;
    this.charmEl = this.root.querySelector("#mu-charms") as HTMLElement;
    this.minimap = this.root.querySelector("#mu-minimap") as HTMLCanvasElement;
    this.modalEl = this.root.querySelector("#mu-modal") as HTMLElement;
    this.screensEl = this.root.querySelector("#mu-screens") as HTMLElement;
  }

  updateStats(s: Stats, money: number, merit: number, months: number): void {
    for (const k of ["love", "work", "money"] as StatKey[]) {
      const v = Math.max(0, Math.min(100, Math.round(s[k])));
      this.statEls[k].fill.style.width = `${v}%`;
      this.statEls[k].val.textContent = String(v);
      this.statEls[k].val.style.color = v < 25 ? "#ff8ba0" : "#fff";
    }
    this.moneyEl.textContent = thaiNum(Math.floor(money));
    this.meritEl.textContent = thaiNum(Math.floor(merit));
    const y = Math.floor(months / 12) + 1;
    const m = Math.floor(months) % 12;
    this.monthEl.textContent = `เดินทางปีที่ ${thaiNum(y)} · ${THAI_MONTHS[m]}`;
  }

  setMuteLabel(muted: boolean): void {
    (this.root.querySelector("#mu-mute") as HTMLElement).textContent = muted ? "🔇 ปิดเสียง" : "🔊 เสียง";
  }

  onMuteClick(fn: () => void): void {
    (this.root.querySelector("#mu-mute") as HTMLElement).addEventListener("click", fn);
  }

  showPrompt(html: string): void {
    if (html === this.promptText) return;
    this.promptText = html;
    if (!html) {
      this.promptEl.style.display = "none";
      return;
    }
    this.promptEl.innerHTML = html;
    this.promptEl.style.display = "block";
  }

  toast(text: string): void {
    const el = document.createElement("div");
    el.className = "mu-toast mu-panel";
    el.textContent = text;
    this.toastWrap.appendChild(el);
    setTimeout(() => el.remove(), 3300);
  }

  /** แบนเนอร์เหตุการณ์ชีวิต (ใหญ่ กลางจอ) */
  banner(title: string, desc: string, kind: "good" | "bad"): void {
    this.bannerEl.className = `mu-panel ${kind}`;
    (this.bannerEl.querySelector(".t") as HTMLElement).textContent = title;
    (this.bannerEl.querySelector(".d") as HTMLElement).textContent = desc;
    this.bannerEl.classList.add("show");
    const flash = this.root.querySelector("#mu-flash") as HTMLElement;
    flash.style.background = kind === "bad" ? "radial-gradient(ellipse at center, transparent 40%, rgba(200,30,50,0.35))" : "radial-gradient(ellipse at center, transparent 40%, rgba(255,200,80,0.25))";
    flash.style.transition = "none";
    flash.style.opacity = "1";
    requestAnimationFrame(() => {
      flash.style.transition = "opacity 1.2s";
      flash.style.opacity = "0";
    });
    setTimeout(() => this.bannerEl.classList.remove("show"), 3600);
  }

  setCharms(owned: Set<string>, equipped: string): void {
    this.charmEl.innerHTML = CHARMS.map((c: CharmDef, i: number) => {
      const has = owned.has(c.id);
      const eq = equipped === c.id;
      return `<div class="mu-charm ${has ? "owned" : ""} ${eq ? "equipped" : ""}" title="${c.name}">
        <span class="key">${i + 1}</span>${c.icon}<span class="nm">${has ? c.name.split(" ")[0] : "?"}</span></div>`;
    }).join("");
  }

  /** มินิแมป — วาดทุกเฟรม (canvas เล็ก ค่าใช้จ่ายต่ำ) */
  drawMinimap(px: number, pz: number, heading: number): void {
    const ctx = this.minimap.getContext("2d")!;
    const W = this.minimap.width;
    const H = this.minimap.height;
    ctx.clearRect(0, 0, W, H);
    const sx = (x: number) => ((x + LAND_W / 2) / LAND_W) * W;
    const sy = (z: number) => ((z + LAND_L / 2) / LAND_L) * H;
    // แผ่นดิน
    ctx.fillStyle = "rgba(70,110,60,0.6)";
    ctx.fillRect(sx(-LAND_W / 2), sy(-LAND_L / 2), W - 1, H - 1);
    // วัด
    for (const s of SITES) {
      ctx.fillStyle = "#ffd24a";
      ctx.beginPath();
      ctx.arc(sx(s.x), sy(s.z), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.stroke();
    }
    // แผงร้าน
    ctx.fillStyle = "#7de0ff";
    ctx.fillRect(sx(-22) - 2.5, sy(168) - 2.5, 5, 5);
    // ผู้เล่น (ลูกศรหัน)
    ctx.save();
    ctx.translate(sx(px), sy(pz));
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.4, 5);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-4.4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ── โมดัล (เมนูวัด / ร้านค้า) ───────────────────────────
  private openModal(html: string): HTMLElement {
    const box = this.modalEl.querySelector(".box") as HTMLElement;
    box.innerHTML = html;
    this.modalEl.style.display = "flex";
    return box;
  }

  closeModal(): void {
    this.modalEl.style.display = "none";
  }

  get modalOpen(): boolean {
    return this.modalEl.style.display === "flex";
  }

  /** เมนูวัด: สักการะ / ดูดวง */
  openSiteMenu(
    site: SiteDef,
    alreadyWorshipped: boolean,
    alreadyFortuned: boolean,
    money: number,
    onWorship: (amount: number) => void,
    onFortune: () => void,
  ): void {
    const offers = [20, 50, 100];
    const box = this.openModal(`
      <h2>${site.name}</h2>
      <div class="sub">${site.province} — ${site.blessing}</div>
      <div style="color:#f0e6c8;font-size:14px;margin-bottom:6px">เงินของท่าน: <b style="color:#ffd24a">${thaiNum(money)}</b> บาท</div>
      <div style="color:#c8b47a;font-size:13px;margin-top:8px">${alreadyWorshipped ? "✔ ได้สักการะแล้วในครั้งนี้ (ทำได้เรื่อยๆ)" : "🙏 ครั้งแรกในทริปนี้ ได้บุญเพิ่ม"}</div>
      <div class="mu-offer" id="mu-offers">
        ${offers.map((o, i) => `<button class="mu-btn ${i === 1 ? "sel" : ""}" data-amt="${o}">${thaiNum(o)} บาท</button>`).join("")}
      </div>
      <button class="mu-btn primary" id="mu-worship">🙏 สักการะทำบุญ</button>
      <hr style="border-color:rgba(214,175,74,0.25);margin:16px 0">
      <div style="color:#c8b47a;font-size:13px">${alreadyFortuned ? "✔ ดูดวงแล้วที่นี่ในทริปนี้" : "🔮 หมอดูเฝ้าซุ้มอยู่ — ดูดวงครั้งแรกได้บุญ"} (ค่าครู 10 บาท)</div>
      <button class="mu-btn" id="mu-fortune" ${money < 10 ? "disabled" : ""}>🔮 ดูดวงกับหมอดู</button>
      <div style="text-align:right;margin-top:14px"><button class="mu-btn" id="mu-close">จากไป</button></div>
    `);
    let amount = 50;
    const offerWrap = box.querySelector("#mu-offers") as HTMLElement;
    offerWrap.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest("[data-amt]") as HTMLElement | null;
      if (!btn) return;
      amount = Number(btn.dataset.amt);
      offerWrap.querySelectorAll(".mu-btn").forEach((b) => b.classList.remove("sel"));
      btn.classList.add("sel");
    });
    (box.querySelector("#mu-worship") as HTMLElement).addEventListener("click", () => onWorship(amount));
    (box.querySelector("#mu-fortune") as HTMLElement).addEventListener("click", () => onFortune());
    (box.querySelector("#mu-close") as HTMLElement).addEventListener("click", () => this.closeModal());
  }

  /** แสดงคำทำนาย */
  showFortune(site: SiteDef, text: string, weakestHint: string): void {
    const box = this.openModal(`
      <h2>🔮 ดวงของท่าน</h2>
      <div class="sub">${site.name} — หมอดูทักทายแล้วกระซิบว่า</div>
      <div class="mu-fortune">“${text}”</div>
      <div class="mu-hint">${weakestHint}</div>
      <div style="text-align:right;margin-top:14px"><button class="mu-btn primary" id="mu-close">รับคำทำนาย</button></div>
    `);
    (box.querySelector("#mu-close") as HTMLElement).addEventListener("click", () => this.closeModal());
  }

  /** ร้านเครื่องราง */
  openStall(
    owned: Set<string>,
    equipped: string,
    money: number,
    onBuy: (id: string) => void,
    onEquip: (id: string) => void,
  ): void {
    const items = CHARMS.map((c) => {
      const has = owned.has(c.id);
      const eq = equipped === c.id;
      const statName = c.stat ? STAT_INFO[c.stat].label.replace("ดวง", "") : "ทุกด้าน";
      return `
        <div class="mu-shop-item">
          <div class="ic">${c.icon}</div>
          <div class="inf">
            <div class="nm">${c.name}</div>
            <div class="ds">${c.desc} (เสริม${statName} +${c.boost}${c.stat ? " · สวมใส่คูณสอง" : ""})</div>
          </div>
          ${has
            ? `<button class="mu-btn ${eq ? "primary" : ""}" data-eq="${c.id}">${eq ? "✔ สวมอยู่" : "สวมใส่"}</button>`
            : `<button class="mu-btn" data-buy="${c.id}" ${money < c.price ? "disabled" : ""}>ซื้อ ${thaiNum(c.price)} บาท</button>`}
        </div>`;
    }).join("");
    const box = this.openModal(`
      <h2>🏮 ตลาดเครื่องราง</h2>
      <div class="sub">ร้านค้าของเซียนพระเกจิ — เงิน <b style="color:#ffd24a">${thaiNum(money)}</b> บาท</div>
      ${items}
      <div class="mu-hint">กด 1-4 เพื่อสลับเครื่องรางที่สวมใส่ขณะเดินทาง</div>
      <div style="text-align:right;margin-top:14px"><button class="mu-btn" id="mu-close">ออกจากร้าน</button></div>
    `);
    box.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("[data-buy],[data-eq]") as HTMLElement | null;
      if (!b) return;
      if (b.dataset.buy) onBuy(b.dataset.buy);
      else if (b.dataset.eq) onEquip(b.dataset.eq);
    });
    (box.querySelector("#mu-close") as HTMLElement).addEventListener("click", () => this.closeModal());
  }

  // ── หน้าจอเต็ม ──────────────────────────────────────────
  private openScreen(html: string): HTMLElement {
    const full = this.screensEl.querySelector(".full") as HTMLElement;
    full.innerHTML = html;
    this.screensEl.style.display = "flex";
    return full;
  }

  closeScreens(): void {
    this.screensEl.style.display = "none";
  }

  get screenOpen(): boolean {
    return this.screensEl.style.display === "flex";
  }

  boardTable(rows: RankRow[], highlightName?: string): string {
    if (!rows.length) return `<div style="color:#bfa96e;font-size:13px;margin-top:10px">ยังไม่มีข้อมูลอันดับ — เป็นคนแรกที่จารึกนาม!</div>`;
    return `
      <table class="mu-board">
        <tr><th>อันดับ</th><th>ชื่อ</th><th>บุญ</th><th>เดือน</th><th>วัด</th></tr>
        ${rows
          .map(
            (r, i) => `<tr class="${r.name === highlightName ? "me" : ""}">
              <td>${thaiNum(i + 1)}</td><td>${escapeHtml(r.name)}</td><td>${thaiNum(r.merit)}</td><td>${thaiNum(r.months)}</td><td>${thaiNum(r.sites)}</td></tr>`,
          )
          .join("")}
      </table>`;
  }

  /** หน้า title */
  showTitle(board: RankRow[], onStart: (name: string) => void): void {
    const box = this.openScreen(`
      <h1>เส้นทางสายมู รัชกาลที่ ๕</h1>
      <div class="tag">เดินทางสักการะสิ่งศักดิ์สิทธิ์ทั่วสยาม เสริมดวงให้รอดฟ้า พิชิตแต้มบุญสูงสุด!</div>
      <div style="margin:10px 0">
        <input type="text" id="mu-name" maxlength="24" placeholder="ตั้งชื่อผู้เดินทางของท่าน…" value="ขุนสายมู">
      </div>
      <button class="mu-btn primary" id="mu-start" style="font-size:17px;padding:12px 34px">🐘 เริ่มเดินทาง</button>
      <button class="mu-btn" id="mu-how">วิธีเล่น</button>
      <div style="margin-top:18px;text-align:left">
        <div style="color:#c8b47a;font-size:13px;text-align:center;margin-bottom:4px">— อันดับเซียนมูแห่งสยาม (ออนไลน์) —</div>
        ${this.boardTable(board)}
      </div>
    `);
    const startBtn = box.querySelector("#mu-start") as HTMLElement;
    const nameInput = box.querySelector("#mu-name") as HTMLInputElement;
    const doStart = () => {
      const name = nameInput.value.trim() || "นักเดินทางนิรนาม";
      this.closeScreens();
      onStart(name);
    };
    startBtn.addEventListener("click", doStart);
    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") doStart();
    });
    (box.querySelector("#mu-how") as HTMLElement).addEventListener("click", () => this.showHowTo());
  }

  showHowTo(): void {
    const box = this.openScreen(`
      <h1>วิธีเล่น</h1>
      <div class="mu-how">
        <b>WASD / ลูกศร</b> เดินทาง · <b>Shift</b> วิ่ง · <b>เมาส์ลาก</b> หมุนกล้อง · <b>E</b> สักการะ/ซื้อของ · <b>1-4</b> สลับเครื่องราง · <b>Esc</b> พัก · <b>M</b> ปิดเสียง<br><br>
        🎯 <b>เป้าหมาย:</b> เก็บแต้มบุญให้มากที่สุด แล้วจารึกนามลงกระดานอันดับออนไลน์<br><br>
        🙏 ทุกวัดมี <b>แท่นบูชา</b> (กด E) ทำบุญได้เรื่อยๆ ครั้งแรกของแต่ละทริปได้บุญพิเศษ<br>
        🔮 ซุ้ม <b>หมอดู</b> ที่ทุกวัด ดูดวงรู้ทางแก้เคราะห์ (ครั้งแรกได้บุญ)<br>
        ⚠️ <b>เหตุการณ์ชีวิต</b> (อกหัก ตกงาน หวยไม่ถูก…) จะกระแทกดวงทุกๆ ครู่ — ดวงด้านไหนต่ำให้รีบไปวัดที่รักษาดวงนั้น พร้อมสวมเครื่องรางให้ตรง<br>
        🏮 <b>ตลาดเครื่องราง</b> กรุงเทพฯ ขายพระเครื่อง หยก ปลัดขลิก เบี้ยแก้ — สวมใส่คูณสอง<br>
        🪙 เก็บ <b>เหรียญโบราณ</b> ตามเส้นทางเพื่อเงินทุน<br>
        💀 ดวงด้านใดหมด (0) = ชีวิตพัง "ดวงแตก" — จบทริปทันที หรือกด <b>จบทริปอย่างสง่า</b> ในหน้าพักเพื่อเก็บคะแนน
      </div>
      <div style="text-align:center;margin-top:18px"><button class="mu-btn primary" id="mu-back">เข้าใจแล้ว</button></div>
    `);
    (box.querySelector("#mu-back") as HTMLElement).addEventListener("click", () => this.closeScreens());
  }

  showPause(onResume: () => void, onRetire: () => void, onRestart: () => void): void {
    const box = this.openScreen(`
      <h1>พักเดินทางชั่วคราว</h1>
      <div class="tag">จิบชาอัญชัน พักสายตาสักครู่…</div>
      <button class="mu-btn primary" id="mu-resume" style="font-size:16px">เดินทางต่อ</button>
      <button class="mu-btn" id="mu-retire">🏳 จบทริปอย่างสง่า (เก็บคะแนน)</button>
      <button class="mu-btn" id="mu-restart">เริ่มทริปใหม่</button>
    `);
    (box.querySelector("#mu-resume") as HTMLElement).addEventListener("click", () => { this.closeScreens(); onResume(); });
    (box.querySelector("#mu-retire") as HTMLElement).addEventListener("click", () => { this.closeScreens(); onRetire(); });
    (box.querySelector("#mu-restart") as HTMLElement).addEventListener("click", () => { this.closeScreens(); onRestart(); });
  }

  /** หน้าจบเกม: collapsed = true คือ "ดวงแตก", false = เกษียณสง่า */
  showGameOver(
    opts: { collapsed: boolean; merit: number; months: number; sites: number; charmName: string; playerName: string },
    board: RankRow[],
    onSubmit: (name: string) => Promise<number | null>,
    onRestart: () => void,
  ): void {
    const title = opts.collapsed ? "💔 ดวงแตกสาหัส!" : "🌅 ปิดทริปอย่างสง่างาม";
    const desc = opts.collapsed
      ? "ดวงด้านหนึ่งหมดสิ้น ชีวิตพังทลายกลางทาง — แต่บุญที่ทำไว้ยังคงติดตัว"
      : "ท่านเลือกเกษียณตัวเองท่ามกลางเสียงระฆัง ด้วยเกียรติของนักเดินทางผู้ศรัทธา";
    const box = this.openScreen(`
      <h1>${title}</h1>
      <div class="tag">${desc}</div>
      <div class="mu-score">
        <div class="it"><div class="v">${thaiNum(opts.merit)}</div><div class="k">แต้มบุญ</div></div>
        <div class="it"><div class="v">${thaiNum(opts.months)}</div><div class="k">เดือนที่เดินทาง</div></div>
        <div class="it"><div class="v">${thaiNum(opts.sites)}</div><div class="k">วัดที่สักการะ</div></div>
        <div class="it"><div class="v" style="font-size:16px;padding-top:6px">${opts.charmName}</div><div class="k">ของคุ้มครอง</div></div>
      </div>
      <div style="margin:8px 0">
        <input type="text" id="mu-name" maxlength="24" value="${escapeHtml(opts.playerName)}">
        <button class="mu-btn primary" id="mu-save">จารึกนามลงกระดาน</button>
      </div>
      <div id="mu-result"></div>
      <div style="text-align:left;margin-top:10px"><div style="color:#c8b47a;font-size:13px;text-align:center;margin-bottom:4px">— อันดับเซียนมูแห่งสยาม —</div><div id="mu-board">${this.boardTable(board)}</div></div>
      <div style="margin-top:16px"><button class="mu-btn" id="mu-restart" style="font-size:16px">🐘 เดินทางอีกครั้ง</button></div>
    `);
    (box.querySelector("#mu-restart") as HTMLElement).addEventListener("click", () => { this.closeScreens(); onRestart(); });
    const saveBtn = box.querySelector("#mu-save") as HTMLElement;
    const nameInput = box.querySelector("#mu-name") as HTMLInputElement;
    const resultEl = box.querySelector("#mu-result") as HTMLElement;
    let saved = false;
    saveBtn.addEventListener("click", async () => {
      if (saved) return;
      const name = nameInput.value.trim() || "นักเดินทางนิรนาม";
      saveBtn.textContent = "กำลังจารึก…";
      const rank = await onSubmit(name);
      saved = true;
      if (rank !== null) {
        resultEl.innerHTML = `<div style="color:#ffd24a;font-size:15px;margin-top:8px">✨ จารึกแล้ว! ท่านอยู่อันดับ <b>${thaiNum(rank)}</b> ของสยาม</div>`;
        saveBtn.textContent = "จารึกแล้ว ✔";
      } else {
        resultEl.innerHTML = `<div style="color:#ff8ba0;font-size:14px;margin-top:8px">จารึกไม่สำเร็จ (เชื่อมต่อเซิร์ฟเวอร์ไม่ได้) ลองอีกครั้งในภายหลัง</div>`;
        saved = false;
        saveBtn.textContent = "จารึกนามลงกระดาน";
      }
    });
  }

  dispose(): void {
    this.root.innerHTML = "";
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
