/* ==========================================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   สคริปต์จะตรวจว่าหน้านั้นมี element ไหน แล้วทำงานเฉพาะส่วนที่เกี่ยวข้อง
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   ========================================================================== */

/* ---------- ตั้งค่า ---------- */
var ORDER_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbyoGRgECoIIhqUU3Zbq790q84PvrNsZ4cQ-9ANo9ezbsKERzg2RIXo9P-esB-ePMJ7aiQ/exec";

var ORDERS_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vT1Kji23Oh2QUwTFoOc3_ajt__aY0Ha1falchsTkVDgoGz-6g86sB17nClofuTHfYh_Lz_ghRhnH5zQ/pub?gid=0&single=true&output=csv";

var MOODS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "fresh", label: "Fresh" },
  { key: "sweet", label: "Sweet" },
  { key: "confident", label: "Confident" },
  { key: "romance", label: "Romance" }
];

/* ---------- ตัวช่วย ---------- */

// สร้าง element แบบปลอดภัย (ใช้ textContent เสมอ ไม่ใช้ innerHTML)
function el(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function formatPrice(n) {
  var num = Number(n);
  return isNaN(num) ? String(n) : num.toLocaleString("th-TH");
}

/* ==========================================================================
   1) product.html — แสดงสินค้า + ตัวกรอง mood
   ========================================================================== */
function initProductPage() {
  var list = document.getElementById("product-list");
  var bar = document.getElementById("filter-bar");
  if (!list) return;

  var products = [];
  var validKeys = MOODS.map(function (m) { return m.key; });

  // อ่าน ?mood=xxx (ค่าที่ไม่รู้จักให้ถือเป็น "ทั้งหมด")
  var fromUrl = (new URLSearchParams(window.location.search).get("mood") || "").toLowerCase();
  var activeMood = validKeys.indexOf(fromUrl) > -1 ? fromUrl : "all";

  function buildFilterBar() {
    if (!bar) return;
    bar.textContent = "";
    MOODS.forEach(function (m) {
      var btn = el("button", "filter__btn");
      btn.type = "button";
      btn.setAttribute("data-filter", m.key);
      if (m.key !== "all") {
        btn.setAttribute("data-mood", m.key); // ให้จุดสีดึงสี mood
        btn.appendChild(el("span", "mood-dot"));
      }
      btn.appendChild(el("span", null, m.label));
      btn.addEventListener("click", function () {
        setMood(m.key);
      });
      bar.appendChild(btn);
    });
  }

  function updateFilterState() {
    if (!bar) return;
    var buttons = bar.querySelectorAll(".filter__btn");
    for (var i = 0; i < buttons.length; i++) {
      var isActive = buttons[i].getAttribute("data-filter") === activeMood;
      buttons[i].setAttribute("aria-pressed", isActive ? "true" : "false");
    }
  }

  function syncUrl() {
    try {
      var url = new URL(window.location.href);
      if (activeMood === "all") url.searchParams.delete("mood");
      else url.searchParams.set("mood", activeMood);
      window.history.replaceState(null, "", url);
    } catch (e) {
      /* บางสภาพแวดล้อม (เช่น เปิดไฟล์ตรงๆ) ไม่อนุญาต — ข้ามได้ */
    }
  }

  function setMood(key) {
    activeMood = key;
    updateFilterState();
    syncUrl();
    renderProducts();
  }

  function buildCard(p) {
    var card = el("article", "product-card");
    card.setAttribute("data-mood", p.mood);

    var media = el("div", "product-card__media");
    var img = el("img");
    img.src = p.image;
    img.alt = p.name;
    img.loading = "lazy";
    media.appendChild(img);

    var body = el("div", "product-card__body");

    var moodLine = el("p", "product-card__mood");
    moodLine.appendChild(el("span", "mood-dot"));
    var moodLabel = MOODS.filter(function (m) { return m.key === p.mood; })[0];
    moodLine.appendChild(el("span", null, moodLabel ? moodLabel.label : p.mood));

    var name = el("h3", "product-card__name", p.name);

    body.appendChild(moodLine);
    body.appendChild(name);
    if (p.size) body.appendChild(el("p", "product-card__meta", p.size));

    var foot = el("div", "product-card__foot");
    var price = el("span", "price", formatPrice(p.price));
    price.appendChild(el("span", "price__unit", "บาท"));

    // item = ชื่อสินค้า + ไซส์ (ถ้ามี) เช่น "น้ำหอมฉีดตัว Fresh เล็ก 30ml"
    var itemName = [p.name, p.size].filter(Boolean).join(" ");
    var buy = el("a", "btn btn--outline", "สั่งซื้อ");
    buy.href =
      "order.html?item=" + encodeURIComponent(itemName) +
      "&price=" + encodeURIComponent(p.price);

    foot.appendChild(price);
    foot.appendChild(buy);
    body.appendChild(foot);

    card.appendChild(media);
    card.appendChild(body);
    return card;
  }

  function renderProducts() {
    list.textContent = "";
    var shown = products.filter(function (p) {
      return activeMood === "all" || p.mood === activeMood;
    });
    if (shown.length === 0) {
      list.appendChild(el("p", null, "ไม่พบสินค้าในหมวดนี้"));
      return;
    }
    shown.forEach(function (p) {
      list.appendChild(buildCard(p));
    });
  }

  buildFilterBar();
  updateFilterState();

  fetch("products.json")
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      products = data;
      renderProducts();
    })
    .catch(function (error) {
      console.error(error);
      list.textContent = "";
      list.appendChild(el("p", null, "โหลดข้อมูลสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"));
    });
}

/* ==========================================================================
   2) order.html — เติมฟอร์มอัตโนมัติ + ส่งออเดอร์
   ========================================================================== */
function initOrderPage() {
  var form = document.getElementById("orderForm");
  if (!form) return;

  // เติม item -> #items และ price -> #total ทันทีที่โหลดหน้า
  var params = new URLSearchParams(window.location.search);
  var item = params.get("item");
  var price = params.get("price");
  var itemsInput = document.getElementById("items");
  var totalInput = document.getElementById("total");
  if (item !== null && itemsInput) itemsInput.value = item;
  if (price !== null && totalInput) totalInput.value = price;

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true; // กันกดซ้ำ

    var payload = {
      customerName: document.getElementById("customerName").value.trim(),
      contact: document.getElementById("contact").value.trim(),
      items: document.getElementById("items").value.trim(),
      total: document.getElementById("total").value.trim(),
      note: document.getElementById("note").value.trim()
    };

    fetch(ORDER_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) submitBtn.disabled = false;
    });
  });
}

/* ==========================================================================
   3) admin.html — ดึง CSV จาก Google Sheet มาแสดงเป็นตาราง
   ========================================================================== */

// parse CSV เอง: รองรับ "..." ครอบค่า, "" แทนเครื่องหมายคำพูด,
// ขึ้นบรรทัดใหม่ในช่อง, ทั้ง \n และ \r\n, และ BOM
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  var rows = [];
  var row = [];
  var field = "";
  var inQuotes = false;

  for (var i = 0; i < text.length; i++) {
    var c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // ตัดแถวว่าง
  return rows.filter(function (r) {
    return r.some(function (cell) { return cell.trim() !== ""; });
  });
}

function initAdminPage() {
  var tbody = document.querySelector("#ordersTable tbody");
  if (!tbody) return;

  function showMessage(text) {
    tbody.textContent = "";
    var tr = el("tr");
    var td = el("td", null, text);
    td.colSpan = 6;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  showMessage("กำลังโหลดข้อมูล...");

  fetch(ORDERS_CSV_URL, { cache: "no-store" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.text();
    })
    .then(function (text) {
      var rows = parseCSV(text);

      // ถ้าแถวแรกเป็นหัวตาราง (คอลัมน์ E "จำนวนเงินรวม" ไม่ใช่ตัวเลข) ให้ข้ามไป
      if (rows.length > 0) {
        var first = (rows[0][4] || "").replace(/,/g, "").trim();
        if (first !== "" && isNaN(Number(first))) rows.shift();
      }

      if (rows.length === 0) {
        showMessage("ยังไม่มีรายการสั่งซื้อ");
        return;
      }

      // Apps Script เพิ่มแถวต่อท้ายตามเวลา จึงกลับลำดับเพื่อให้ล่าสุดขึ้นก่อน
      rows.reverse();

      tbody.textContent = "";
      rows.forEach(function (r) {
        var tr = el("tr");
        for (var i = 0; i < 6; i++) {
          tr.appendChild(el("td", null, r[i] !== undefined ? r[i] : ""));
        }
        tbody.appendChild(tr);
      });
    })
    .catch(function (error) {
      console.error(error);
      showMessage("โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    });
}

/* ==========================================================================
   เริ่มทำงาน
   ========================================================================== */
function init() {
  initProductPage();
  initOrderPage();
  initAdminPage();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
