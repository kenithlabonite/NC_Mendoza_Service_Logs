const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyBMJS8biNW4-mj-N5G41eQ-VW9i5KZSrMcPrmPwSHaDL_inKiMZ1j8iJAJfKVEVvoY/exec";

const SERVICE_CATALOG = {
  "Nails": [
    { name: "Classic Manicure", price: 150 },
    { name: "Classic Pedicure", price: 180 },
    { name: "Gel Manicure", price: 450 },
    { name: "Gel Pedicure", price: 500 },
    { name: "Soft Gel Extensions", price: 850 },
    { name: "Foot Spa with Pedicure", price: 400 }
  ],
  "Hair": [
    { name: "Haircut & Blowdry", price: 200 },
    { name: "Hair Color (Full)", price: 1200 },
    { name: "Root Touch-up", price: 800 },
    { name: "Hair Rebond", price: 1800 },
    { name: "Brazilian Blowout / Keratin", price: 1500 },
    { name: "Hair Spa / Hot Oil", price: 450 }
  ],
  "Lashes & Brows": [
    { name: "Classic Eyelash Extensions", price: 650 },
    { name: "Hybrid / Volume Lashes", price: 950 },
    { name: "Lash Lift & Tint", price: 550 },
    { name: "Eyebrow Threading / Shaping", price: 150 },
    { name: "Brow Lamination", price: 600 }
  ],
  "Facial & Skin": [
    { name: "Basic Cleansing Facial", price: 450 },
    { name: "Diamond Peel Facial", price: 750 },
    { name: "Hydrating / Whitening Facial", price: 850 },
    { name: "Acne / Extraction Facial", price: 700 }
  ],
  "Waxing": [
    { name: "Underarm Wax", price: 250 },
    { name: "Upper Lip / Chin Threading", price: 120 },
    { name: "Half Leg Wax", price: 450 },
    { name: "Full Leg Wax", price: 750 },
    { name: "Brazilian Wax", price: 950 }
  ]
};

// View Switching Elements
const showFormBtn = document.getElementById("showFormBtn");
const showLogsBtn = document.getElementById("showLogsBtn");
const formView = document.getElementById("formView");
const logsView = document.getElementById("logsView");

// Form Elements
const form = document.getElementById("serviceForm");
const serviceCategorySelect = document.getElementById("serviceCategory");
const specificServiceSelect = document.getElementById("specificService");
const customServiceGroup = document.getElementById("customServiceGroup");
const customServiceInput = document.getElementById("customServiceInput");
const amountInput = document.getElementById("amount");
const submitBtn = document.getElementById("submitBtn");
const statusMsg = document.getElementById("statusMessage");

// Logs View Elements
const refreshLogsBtn = document.getElementById("refreshLogsBtn");
const filterDateScope = document.getElementById("filterDateScope");
const filterStatus = document.getElementById("filterStatus");
const logsTableBody = document.getElementById("logsTableBody");
const logsLoader = document.getElementById("logsLoader");

// Total Display Elements
const paidTotalDisplay = document.getElementById("paidTotalDisplay");
const unpaidTotalDisplay = document.getElementById("unpaidTotalDisplay");
const overallTotalDisplay = document.getElementById("overallTotalDisplay");

let cachedLogs = [];

function formatPeso(value) {
  return "₱" + Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

// Populate Specific Service dropdown when Category changes
serviceCategorySelect.addEventListener("change", () => {
  const category = serviceCategorySelect.value;
  specificServiceSelect.innerHTML = "";
  customServiceGroup.classList.add("hidden");
  customServiceInput.required = false;
  customServiceInput.value = "";
  amountInput.value = "";

  if (!category || !SERVICE_CATALOG[category]) {
    specificServiceSelect.disabled = true;
    specificServiceSelect.innerHTML = `<option value="">Select Category First</option>`;
    return;
  }

  specificServiceSelect.disabled = false;
  specificServiceSelect.innerHTML = `<option value="">Select Service</option>`;

  SERVICE_CATALOG[category].forEach((service) => {
    const option = document.createElement("option");
    option.value = service.name;
    option.textContent = `${service.name} (₱${service.price})`;
    option.dataset.price = service.price;
    specificServiceSelect.appendChild(option);
  });

  const otherOption = document.createElement("option");
  otherOption.value = "__OTHER__";
  otherOption.textContent = "Other (Custom Service)";
  specificServiceSelect.appendChild(otherOption);
});

// Auto-fill price or reveal custom service input
specificServiceSelect.addEventListener("change", () => {
  const selectedOption = specificServiceSelect.options[specificServiceSelect.selectedIndex];

  if (specificServiceSelect.value === "__OTHER__") {
    customServiceGroup.classList.remove("hidden");
    customServiceInput.required = true;
    amountInput.value = "";
    customServiceInput.focus();
  } else {
    customServiceGroup.classList.add("hidden");
    customServiceInput.required = false;
    customServiceInput.value = "";
    if (selectedOption && selectedOption.dataset.price) {
      amountInput.value = Number(selectedOption.dataset.price).toFixed(2);
    }
  }
});

function getLocalDateKey(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function switchToFormView() {
  formView.classList.remove("hidden");
  logsView.classList.add("hidden");
  showFormBtn.classList.add("active");
  showLogsBtn.classList.remove("active");
}

function switchToLogsView() {
  formView.classList.add("hidden");
  logsView.classList.remove("hidden");
  showLogsBtn.classList.add("active");
  showFormBtn.classList.remove("active");

  filterDateScope.value = "TODAY";
  fetchLogsFromSheet();
}

showFormBtn.addEventListener("click", switchToFormView);
showLogsBtn.addEventListener("click", switchToLogsView);
refreshLogsBtn.addEventListener("click", fetchLogsFromSheet);
filterDateScope.addEventListener("change", renderLogsTable);
filterStatus.addEventListener("change", renderLogsTable);

// 1. Log New Unpaid Service
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  submitBtn.disabled = true;
  submitBtn.textContent = "Recording Unpaid Service...";
  statusMsg.textContent = "";
  statusMsg.className = "status-msg";

  const finalServiceName =
    specificServiceSelect.value === "__OTHER__"
      ? customServiceInput.value.trim()
      : specificServiceSelect.value;

  const payload = {
    action: "create",
    logId: "LOG-" + Date.now(),
    serviceCategory: serviceCategorySelect.value,
    specificService: finalServiceName,
    attendant: document.getElementById("attendant").value,
    amount: parseFloat(amountInput.value).toFixed(2)
  };

  try {
    await fetch(SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    statusMsg.textContent = "Service logged as UNPAID! Switch to 'View Logs' when paid.";
    statusMsg.classList.add("status-success");

    form.reset();
    specificServiceSelect.disabled = true;
    specificServiceSelect.innerHTML = `<option value="">Select Category First</option>`;
    customServiceGroup.classList.add("hidden");
    customServiceInput.required = false;
  } catch (error) {
    console.error(error);
    statusMsg.textContent = "Failed to connect to Google Sheets.";
    statusMsg.classList.add("status-error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Log Service (Unpaid)";
  }
});

// 2. Fetch Data from Google Sheets
async function fetchLogsFromSheet() {
  logsLoader.classList.remove("hidden");
  logsTableBody.innerHTML = "";

  try {
    const response = await fetch(SCRIPT_URL);
    const data = await response.json();

    if (data.status === "success") {
      cachedLogs = data.logs;
      renderLogsTable();
    } else {
      logsTableBody.innerHTML = `<tr><td colspan="7">Error loading logs.</td></tr>`;
    }
  } catch (error) {
    console.error(error);
    logsTableBody.innerHTML = `<tr><td colspan="7">Unable to fetch Google Sheet. Check deployment permissions.</td></tr>`;
  } finally {
    logsLoader.classList.add("hidden");
  }
}

// 3. Render Filtered Table & Calculate Totals
function renderLogsTable() {
  const selectedScope = filterDateScope.value;
  const selectedStatus = filterStatus.value;
  const todayKey = getLocalDateKey(new Date());
  logsTableBody.innerHTML = "";

  // Filter by selected date range first so Paid & Unpaid totals stay accurate for that period
  const dateFiltered = cachedLogs.filter((item) => {
    return selectedScope === "ALL" || getLocalDateKey(item.timestamp) === todayKey;
  });

  let paidSum = 0;
  let unpaidSum = 0;

  dateFiltered.forEach((item) => {
    const amt = parseFloat(item.amount) || 0;
    if (item.status === "Paid") {
      paidSum += amt;
    } else {
      unpaidSum += amt;
    }
  });

  paidTotalDisplay.textContent = formatPeso(paidSum);
  unpaidTotalDisplay.textContent = formatPeso(unpaidSum);
  overallTotalDisplay.textContent = formatPeso(paidSum + unpaidSum);

  const filtered = dateFiltered.filter((item) => {
    return selectedStatus === "ALL" || item.status === selectedStatus;
  });

  if (filtered.length === 0) {
    logsTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#777;">No records found for this filter.</td></tr>`;
    return;
  }

  filtered.forEach((log) => {
    const tr = document.createElement("tr");
    const isUnpaid = log.status === "Unpaid";
    const formattedTime = log.timestamp
      ? new Date(log.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
      : "";

    tr.innerHTML = `
      <td>${formattedTime}</td>
      <td>${log.serviceCategory}</td>
      <td><strong>${log.specificService}</strong></td>
      <td>${log.attendant}</td>
      <td>${formatPeso(log.amount)}</td>
      <td>
        <span class="badge ${isUnpaid ? "badge-unpaid" : "badge-paid"}">
          ${log.status}${!isUnpaid ? ` (${log.paymentMethod})` : ""}
        </span>
      </td>
      <td>
        ${isUnpaid
        ? `<button type="button" class="btn-pay" onclick="markAsPaid('${log.logId}', this)">Mark as Paid</button>`
        : "✓"
      }
      </td>
    `;
    logsTableBody.appendChild(tr);
  });
}

// 4. Mark Unpaid Row as Paid in Google Sheets
async function markAsPaid(logId, btnElement) {
  const method = prompt("Enter Payment Method (Cash, GCash, Maya, Card):", "Cash");
  if (!method) return;

  btnElement.disabled = true;
  btnElement.textContent = "Updating...";

  try {
    await fetch(SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "markPaid",
        logId: logId,
        paymentMethod: method.trim()
      })
    });

    setTimeout(fetchLogsFromSheet, 800);
  } catch (error) {
    console.error(error);
    alert("Error updating payment status.");
    btnElement.disabled = false;
    btnElement.textContent = "Mark as Paid";
  }
}