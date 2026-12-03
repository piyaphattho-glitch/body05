/* ==========================================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   แต่ละส่วนจะทำงานเฉพาะเมื่อพบ element ของหน้านั้นๆ
   ========================================================================== */

const ORDER_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbw1P3rcqaUYNXUIJI6d_2rSp5O56Tx4KAjqy-iD8v1i6Hgr00KvZpjQCCZ7AhVpIL5Y/exec";

const ORDERS_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSg0R70fA6gqEVmp0dI_TmHi-BGODJNyu7hF_kWg38rCJ9F8_ad0Mkb349FjwVn_U5l3k9X9tgYblmd/pub?gid=0&single=true&output=csv";

const MOODS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "fresh", label: "Fresh" },
  { key: "sweet", label: "Sweet" },
  { key: "confident", label: "Confident" },
  { key: "romance", label: "Romance" },
];

/* ---------- helpers ---------- */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatBaht(n) {
  return Number(n).toLocaleString("th-TH");
}

/* ==========================================================================
   1) product.html
   ========================================================================== */
function initProductPage() {
  const filterBar = document.getElementById("filter-bar");
  const list = document.getElementById("product-list");
  if (!filterBar || !list) return;

  const validMoods = MOODS.map((m) => m.key);
  const paramMood = (new URLSearchParams(window.location.search).get("mood") || "").toLowerCase();
  let currentMood = validMoods.includes(paramMood) ? paramMood : "all";
  let products = [];

  function renderFilters() {
    filterBar.textContent = "";
    MOODS.forEach((m) => {
      const btn = el("button", "filter", m.label);
      btn.type = "button";
      btn.dataset.mood = m.key;
      btn.setAttribute("aria-pressed", String(m.key === currentMood));
      if (m.key === currentMood) btn.classList.add("is-active");
      if (m.key !== "all") {
        btn.dataset.moodTone = m.key;
      }
      btn.addEventListener("click", () => {
        currentMood = m.key;
        // อัปเดต URL ให้แชร์ลิงก์ที่กรองไว้ได้ (ไม่รีโหลดหน้า)
        const url = new URL(window.location.href);
        if (currentMood === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", currentMood);
        history.replaceState(null, "", url);
        renderFilters();
        renderProducts();
      });
      filterBar.appendChild(btn);
    });
  }

  function buildCard(p) {
    const card = el("article", "card");
    card.dataset.mood = p.mood;

    const media = el("div", "card__media");
    const img = document.createElement("img");
    img.src = p.image;
    img.alt = p.name;
    img.loading = "lazy";
    media.appendChild(img);

    const body = el("div", "card__body");

    const mood = el("div", "card__mood");
    mood.appendChild(el("span", "mood-dot"));
    mood.appendChild(document.createTextNode(p.mood.charAt(0).toUpperCase() + p.mood.slice(1)));

    const title = el("h3", "card__title", p.name);
    const meta = el("div", "card__meta", p.size ? p.size : p.type === "rollon" ? "โรลออน" : "");

    const foot = el("div", "card__foot");
    const price = el("span", "price", formatBaht(p.price));
    price.appendChild(el("small", "", "บาท"));

    const itemName = p.size ? `${p.name} ${p.size}` : p.name;
    const order = el("a", "btn", "สั่งซื้อ");
    order.href = `order.html?item=${encodeURIComponent(itemName)}&price=${encodeURIComponent(p.price)}`;

    foot.append(price, order);
    body.append(mood, title, meta, foot);
    card.append(media, body);
    return card;
  }

  function renderProducts() {
    list.textContent = "";
    const shown = currentMood === "all" ? products : products.filter((p) => p.mood === currentMood);
    if (!shown.length) {
      list.appendChild(el("p", "", "ยังไม่มีสินค้าในหมวดนี้"));
      return;
    }
    shown.forEach((p) => list.appendChild(buildCard(p)));
  }

  renderFilters();
  fetch("products.json")
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      products = data;
      renderProducts();
    })
    .catch((error) => {
      console.error(error);
      list.textContent = "";
      list.appendChild(el("p", "", "โหลดรายการสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง"));
    });
}

/* ==========================================================================
   2) order.html
   ========================================================================== */
function initOrderPage() {
  const form = document.getElementById("orderForm");
  if (!form) return;

  const field = (id) => document.getElementById(id);

  // เติมข้อมูลจาก URL ทันทีที่โหลดหน้า: item -> #items, price -> #total
  const params = new URLSearchParams(window.location.search);
  const item = params.get("item");
  const price = params.get("price");
  if (item !== null) field("items").value = item;
  if (price !== null) field("total").value = price;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const payload = {
      customerName: field("customerName").value.trim(),
      contact: field("contact").value.trim(),
      items: field("items").value.trim(),
      total: field("total").value.trim(),
      note: field("note").value.trim(),
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(ORDER_ENDPOINT, {
      method: "POST",
      body: JSON.stringify(payload),
    })
      .then(() => {
        window.location.href = "thankyou.html";
      })
      .catch((error) => {
        console.error(error);
        alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        if (submitBtn) submitBtn.disabled = false;
      });
  });
}

/* ==========================================================================
   3) admin.html
   ========================================================================== */

// parse CSV เอง: รองรับ "ข้อความที่มี, คอมมา", "" (quote ซ้อน) และขึ้นบรรทัดใหม่ในช่อง
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function initAdminPage() {
  const tbody = document.querySelector("#ordersTable tbody");
  if (!tbody) return;

  function showMessage(message) {
    tbody.textContent = "";
    const tr = document.createElement("tr");
    const td = el("td", "", message);
    td.colSpan = 6;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  showMessage("กำลังโหลดข้อมูล...");

  fetch(ORDERS_CSV_URL + "&t=" + Date.now())
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.text();
    })
    .then((text) => {
      const rows = parseCSV(text).filter((r) => r.some((c) => c.trim() !== ""));
      rows.shift(); // แถวแรกคือหัวคอลัมน์
      rows.reverse(); // แถวใหม่ถูกต่อท้ายชีตเสมอ จึงกลับลำดับให้ล่าสุดขึ้นก่อน

      if (!rows.length) {
        showMessage("ยังไม่มีรายการสั่งซื้อ");
        return;
      }

      tbody.textContent = "";
      rows.forEach((r) => {
        const tr = document.createElement("tr");
        // คอลัมน์: วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
        for (let i = 0; i < 6; i++) {
          let value = r[i] !== undefined ? r[i] : "";
          if (i === 4 && value.trim() !== "" && !isNaN(Number(value))) value = formatBaht(value);
          tr.appendChild(el("td", "", value)); // textContent กัน HTML จากลูกค้า
        }
        tbody.appendChild(tr);
      });
    })
    .catch((error) => {
      console.error(error);
      showMessage("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง");
    });
}

/* ---------- start ---------- */
document.addEventListener("DOMContentLoaded", () => {
  initProductPage();
  initOrderPage();
  initAdminPage();
});
