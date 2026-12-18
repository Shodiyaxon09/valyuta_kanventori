// ============ Ma'lumotlar ============
const currencies = {
  UZS: "O'zbek so'mi",
  USD: "AQSh dollari",
  EUR: "Yevro",
  RUB: "Rossiya rubli",
  GBP: "Funt sterling",
  KZT: "Qozoq tengesi",
  KGS: "Qirg'iz somi",
  CNY: "Xitoy yuani",
  TRY: "Turk lirasi",
  AED: "BAA dirhami",
  KRW: "Koreya voni",
  JPY: "Yapon iyenasi"
};

// Zaxira kurslar (1 USD = ...). Internet bo'lmasa shular ishlatiladi
let rates = {
  USD: 1, UZS: 12700, EUR: 0.92, RUB: 90, GBP: 0.79, KZT: 480,
  KGS: 89, CNY: 7.2, TRY: 32, AED: 3.67, KRW: 1330, JPY: 150
};

let chart = null;   // grafik shu o'zgaruvchida saqlanadi

// ============ Elementlar ============
const $ = id => document.getElementById(id);
const amountEl = $("amount");
const fromEl = $("from");
const toEl = $("to");

// ============ Yordamchi funksiyalar ============
function parseAmount(text) {
  return Number(text.replace(/\s/g, "").replace(",", "."));
}

function fmt(n) {
  const digits = Math.abs(n) < 1 ? 6 : 2;
  return n.toLocaleString("en-US", { maximumFractionDigits: digits }).replace(/,/g, " ");
}

function convert(amount, from, to) {
  return amount / rates[from] * rates[to];
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// ============ Asosiy hisoblash ============
function update() {
  $("error").textContent = "";
  const amount = parseAmount(amountEl.value);
  const from = fromEl.value;
  const to = toEl.value;

  if (amountEl.value.trim() === "" || isNaN(amount) || amount < 0) {
    $("resFrom").textContent = "";
    $("result").textContent = "—";
    $("rateInfo").textContent = "";
    $("multi").innerHTML = "";
    if (amountEl.value.trim() !== "") {
      $("error").textContent = "Iltimos, to'g'ri son kiriting (masalan: 150 yoki 99.5)";
    }
    return null;
  }

  const result = convert(amount, from, to);
  $("resFrom").textContent = fmt(amount) + " " + from + " =";
  $("result").textContent = fmt(result) + " " + to;
  $("rateInfo").textContent = "1 " + from + " = " + fmt(convert(1, from, to)) + " " + to;

  renderMulti(amount, from);
  return fmt(amount) + " " + from + " → " + fmt(result) + " " + to;
}

// ============ Boshqa valyutalarda ============
function renderMulti(amount, from) {
  const list = ["USD", "EUR", "RUB", "UZS", "GBP", "KZT", "CNY", "TRY"];
  let html = "";
  for (const code of list) {
    if (code === from) continue;
    html += "<div><b>" + fmt(convert(amount, from, code)) + "</b><span>" +
            code + " — " + currencies[code] + "</span></div>";
  }
  $("multi").innerHTML = html;
}

// ============ Grafik ============
function renderChart() {
  if (typeof Chart === "undefined") {
    $("chartNote").textContent = "Grafikni ko'rish uchun internet kerak";
    return;
  }
  const codes = ["USD", "EUR", "GBP", "CNY", "TRY", "RUB"];
  const values = codes.map(code => convert(1, code, "UZS"));

  if (chart) {
    chart.destroy();
  }
  chart = new Chart($("chart"), {
    type: "bar",
    data: {
      labels: codes,
      datasets: [{
        label: "so'm",
        data: values,
        backgroundColor: cssVar("--accent"),
        borderRadius: 8
      }]
    },
    options: {
      indexAxis: "y",
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: cssVar("--muted") }, grid: { color: cssVar("--line") } },
        y: { ticks: { color: cssVar("--ink") }, grid: { display: false } }
      }
    }
  });
}

// ============ Jadval ============
function renderTable(filter) {
  const q = (filter || "").trim().toLowerCase();
  let html = "";
  for (const code in currencies) {
    const name = currencies[code];
    if (q && !code.toLowerCase().includes(q) && !name.toLowerCase().includes(q)) continue;
    html += '<tr data-code="' + code + '">' +
            "<td><b>" + code + "</b></td>" +
            "<td>" + name + "</td>" +
            '<td class="num">' + fmt(convert(1, code, "UZS")) + "</td></tr>";
  }
  $("tableBody").innerHTML = html || '<tr><td colspan="3">Hech narsa topilmadi</td></tr>';
}

// ============ Tarix (localStorage) ============
function loadHistory() {
  try { return JSON.parse(localStorage.getItem("history")) || []; }
  catch (e) { return []; }
}

function saveHistory(list) {
  try { localStorage.setItem("history", JSON.stringify(list)); }
  catch (e) {}
}

function renderHistory() {
  const list = loadHistory();
  if (list.length === 0) {
    $("history").innerHTML = "<li><span>Hozircha hisoblash yo'q</span></li>";
    return;
  }
  $("history").innerHTML = list
    .map(item => "<li><span>" + item.text + "</span><span>" + item.time + "</span></li>")
    .join("");
}

function remember() {
  const text = update();
  if (!text) return;
  const list = loadHistory();
  if (list.length > 0 && list[0].text === text) return;
  const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  list.unshift({ text: text, time: time });
  saveHistory(list.slice(0, 5));
  renderHistory();
}

// ============ Ro'yxatlarni to'ldirish ============
function fillSelects() {
  for (const code in currencies) {
    const label = code + " — " + currencies[code];
    fromEl.add(new Option(label, code));
    toEl.add(new Option(label, code));
  }
  fromEl.value = "USD";
  toEl.value = "UZS";
}

// ============ Internetdan kurslar ============
async function loadRates() {
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await response.json();
    for (const code in currencies) {
      if (data.rates[code]) rates[code] = data.rates[code];
    }
    const date = new Date(data.time_last_update_utc).toLocaleDateString("en-GB");
    $("status").textContent = "Kurslar yangilandi: " + date;
  } catch (error) {
    $("status").textContent = "Internetga ulanib bo'lmadi, taxminiy kurslar ishlatilmoqda";
  }
  update();
  renderChart();
  renderTable($("search").value);
}

// ============ Mavzu ============
function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  $("themeBtn").textContent = theme === "dark" ? "☀️" : "🌙";
  try { localStorage.setItem("theme", theme); } catch (e) {}
  renderChart();   // grafik ranglari mavzuga mos bo'lishi uchun
}

// ============ Hodisalar ============
let timer;
amountEl.addEventListener("input", () => {
  update();
  clearTimeout(timer);
  timer = setTimeout(remember, 1000);
});

fromEl.addEventListener("change", remember);
toEl.addEventListener("change", remember);

$("swapBtn").addEventListener("click", () => {
  const temp = fromEl.value;
  fromEl.value = toEl.value;
  toEl.value = temp;
  remember();
});

$("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("result").textContent);
    $("copyBtn").textContent = "Nusxalandi ✓";
    setTimeout(() => { $("copyBtn").textContent = "Nusxalash"; }, 1500);
  } catch (e) {
    $("error").textContent = "Nusxalab bo'lmadi";
  }
});

$("clearBtn").addEventListener("click", () => {
  saveHistory([]);
  renderHistory();
});

$("themeBtn").addEventListener("click", () => {
  const now = document.documentElement.getAttribute("data-theme");
  setTheme(now === "dark" ? "light" : "dark");
});

$("search").addEventListener("input", () => renderTable($("search").value));

$("tableBody").addEventListener("click", (e) => {
  const row = e.target.closest("tr[data-code]");
  if (!row) return;
  fromEl.value = row.dataset.code;
  amountEl.value = "1";
  remember();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// ============ Ishga tushirish ============
fillSelects();

let savedTheme = "dark";
try { savedTheme = localStorage.getItem("theme") || "dark"; } catch (e) {}
setTheme(savedTheme);

update();
renderHistory();
renderTable("");
loadRates();