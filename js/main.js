/* Shared layout + calculator engine for the Mortgage Website */

/* ---------- Shared header/footer injection ---------- */
(function injectLayout() {
  if (window.mortgageLayoutInjected) return;
  window.mortgageLayoutInjected = true;

  var HEADER = `
  <header class="site-nav">
    <div class="container nav-inner">
      <a class="brand" href="index.html">
        <span class="logo">🏠</span> HomeLoan Calc
      </a>
      <button class="nav-toggle" aria-label="Menu" onclick="toggleNav()">☰</button>
      <ul class="nav-links" id="navLinks">
        <li><a href="index.html" data-nav="home">Home</a></li>
        <li><a href="calculator.html" data-nav="calculator">Calculator</a></li>
        <li><a href="about.html" data-nav="about">About</a></li>
        <li><a href="contact.html" data-nav="contact">Contact</a></li>
      </ul>
    </div>
  </header>`;

  var FOOTER = `
  <footer class="site-footer">
    <div class="footer-inner">
      <div>
        <a class="brand" href="index.html"><span class="logo">🏠</span> HomeLoan Calc</a>
        <p style="margin-top:12px;">Simple, free mortgage payment estimates. Plan your home purchase with confidence.</p>
      </div>
      <div>
        <h4>Site</h4>
        <ul>
          <li><a href="index.html">Home</a></li>
          <li><a href="calculator.html">Mortgage Calculator</a></li>
          <li><a href="about.html">About</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </div>
      <div>
        <h4>Resources</h4>
        <ul>
          <li><a href="calculator.html#schedule">Amortization Schedule</a></li>
          <li><a href="about.html#faq">FAQs</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      © <span id="year"></span> HomeLoan Calc. Estimates only — not financial advice.
    </div>
  </footer>`;

  document.getElementById("site-header").innerHTML = HEADER;
  document.getElementById("site-footer").innerHTML = FOOTER;
  document.getElementById("year").textContent = new Date().getFullYear();

  // Highlight active nav link based on current page
  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var map = { "index.html": "home", "calculator.html": "calculator", "about.html": "about", "contact.html": "contact" };
  var active = map[page];
  if (active) {
    var link = document.querySelector('[data-nav="' + active + '"]');
    if (link) link.classList.add("active");
  }
})();

function toggleNav() {
  document.getElementById("navLinks").classList.toggle("open");
}

/* ---------- Formatting helpers ---------- */
function fmtMoney(n) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtMoney0(n) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

/* ---------- Mortgage calculation ---------- */
function createMortgage(P, annualRate, years) {
  if (P < 0) P = 0;
  if (annualRate < 0) annualRate = 0;
  if (years <= 0) years = 0;

  var monthlyRate = annualRate / 100 / 12;
  var n = years * 12;

  var monthly;
  if (monthlyRate === 0 || n === 0) {
    monthly = n > 0 ? P / n : 0;
  } else {
    monthly = P * (monthlyRate * Math.pow(1 + monthlyRate, n)) /
              (Math.pow(1 + monthlyRate, n) - 1);
  }

  var totalPaid = monthly * n;
  var totalInterest = totalPaid - P;

  return {
    principal: P,
    annualRate: annualRate,
    years: years,
    months: n,
    monthly: monthly,
    totalPaid: totalPaid,
    totalInterest: totalInterest <= 0 ? 0 : totalInterest
  };
}

/* Build amortization schedule rows */
function buildSchedule(S) {
  var rows = [];
  if (S.principal <= 0 || S.months <= 0) return rows;

  var balance = S.principal;
  var monthlyRate = S.annualRate / 100 / 12;

  for (var i = 1; i <= S.months; i++) {
    var interest = balance * monthlyRate;
    var principal = S.monthly - interest;
    if (principal < 0) principal = 0;
    balance = balance - principal;
    if (balance < 0) balance = 0;
    rows.push({ month: i, payment: S.monthly, principal: principal, interest: interest, balance: balance });
  }
  return rows;
}

/* Main function used by calculator page */
function runCalculator() {
  var elLoan = document.getElementById("loan");
  var elRate = document.getElementById("rate");
  var elYears = document.getElementById("years");

  var P = parseFloat((elLoan.value || "").replace(/[^0-9.]/g, "")) || 0;
  var rate = parseFloat((elRate.value || "").replace(/[^0-9.]/g, "")) || 0;
  var years = parseFloat(elYears.value) || 0;

  if (years > 50) years = 50; // sanity cap

  var S = createMortgage(P, rate, years);

  // Summary tiles
  document.getElementById("tMonthly").textContent = fmtMoney0(S.monthly);
  document.getElementById("tTotal").textContent = fmtMoney0(S.totalPaid);
  document.getElementById("tInterest").textContent = fmtMoney0(S.totalInterest);

  // Breakdown
  document.getElementById("rLoan").textContent = fmtMoney(S.principal);
  document.getElementById("rRate").textContent = S.annualRate.toFixed(2) + "%";
  document.getElementById("rTerm").textContent = S.years + " yrs (" + S.months + " mo)";
  document.getElementById("rTotal").textContent = fmtMoney(S.totalPaid);
  document.getElementById("rInterest").textContent = fmtMoney(S.totalInterest);
  document.getElementById("rMonthly").textContent = fmtMoney(S.monthly);

  // Payment split chart
  var pct = S.totalPaid > 0 ? (S.principal / S.totalPaid) * 100 : 0;
  document.getElementById("barPrincipal").style.width = Math.max(0, Math.min(100, pct)) + "%";
  document.getElementById("barInterest").style.width = Math.max(0, 100 - pct) + "%";

  // Schedule
  renderSchedule(S);

  // Reveal
  document.getElementById("result").classList.remove("hidden");
  document.getElementById("tableCard").classList.remove("hidden");
}

function renderSchedule(S) {
  var tbody = document.getElementById("scheduleBody");
  var summary = document.getElementById("scheduleSummary");
  if (S.principal <= 0 || S.months <= 0) {
    tbody.innerHTML = "<tr><td colspan='6' style='text-align:center;color:var(--muted);'>Enter a loan amount to see the schedule.</td></tr>";
    summary.textContent = "";
    return;
  }

  if (S.months > 360) {
    tbody.innerHTML = "<tr><td colspan='6' style='text-align:center;color:var(--muted);'>Schedule is too long to display for this term.</td></tr>";
    summary.textContent = "";
    return;
  }

  var rows = buildSchedule(S);
  var html = "";
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    html += "<tr>" +
      "<td>" + r.month + "</td>" +
      "<td>" + fmtMoney(r.payment) + "</td>" +
      "<td>" + fmtMoney(r.principal) + "</td>" +
      "<td>" + fmtMoney(r.interest) + "</td>" +
      "<td>" + fmtMoney(r.balance) + "</td>" +
      "</tr>";
  }
  tbody.innerHTML = html;
  summary.textContent = "Total payments: " + fmtMoney(S.totalPaid) + "  •  Total interest: " + fmtMoney(S.totalInterest);
}

function resetCalculator() {
  document.getElementById("loan").value = 300000;
  document.getElementById("rate").value = 6.5;
  document.getElementById("years").value = 30;
  runCalculator();
}

/* ---------- Mini calculator (used on home page) ---------- */
function runMini() {
  var P = parseFloat((document.getElementById("mLoan").value || "").replace(/[^0-9.]/g, "")) || 0;
  var rate = parseFloat((document.getElementById("mRate").value || "").replace(/[^0-9.]/g, "")) || 0;
  var years = parseFloat(document.getElementById("mYears").value) || 0;
  var S = createMortgage(P, rate, years);
  document.getElementById("mMonthly").textContent = fmtMoney0(S.monthly);
  document.getElementById("mTotal").textContent = fmtMoney0(S.totalPaid);
  document.getElementById("mInterest").textContent = fmtMoney0(S.totalInterest);
}

/* ---------- Contact form (demo) ---------- */
function submitContact(event) {
  event.preventDefault();
  document.getElementById("formSuccess").classList.add("show");
  document.getElementById("contactForm").reset();
  return false;
}