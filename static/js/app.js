/**
 * NutriBot — AI Nutrition Agent
 * Frontend JavaScript
 * IBM Watsonx.ai + Granite  |  Flask Backend
 */

"use strict";

/* ════════════════════════════════════════════════════════════
   GLOBAL STATE
   ════════════════════════════════════════════════════════════ */
const state = {
  theme:         localStorage.getItem("nutribot-theme") || "light",
  activeTab:     "chat",
  familyMembers: [],
  isLoading:     false,
};

/* ════════════════════════════════════════════════════════════
   DAILY NUTRITION TIPS  (rotated each session)
   ════════════════════════════════════════════════════════════ */
const NUTRITION_TIPS = [
  { icon: "🌿", title: "Turmeric Power",      body: "Add a pinch of haldi to warm water in the morning — curcumin has powerful anti-inflammatory benefits." },
  { icon: "💧", title: "Hydration First",      body: "Drink a glass of warm water 30 minutes before meals to improve digestion and reduce overeating." },
  { icon: "🥜", title: "Snack Smart",          body: "Replace chips with roasted chana or makhana — high protein, low calories, and very Indian!" },
  { icon: "🌙", title: "Early Dinner",         body: "Try to have dinner by 7–8 PM. Eating late disrupts metabolism and disturbs sleep quality." },
  { icon: "🫙", title: "Fermented Foods",      body: "Include idli, dosa, curd, or kanji in your diet — they promote gut health and immunity." },
  { icon: "🌾", title: "Switch Grains",        body: "Replace white rice & maida with jowar, bajra, or ragi rotis for better fibre and lower glycemic index." },
  { icon: "🫐", title: "Rainbow Plate",        body: "Eat a variety of coloured vegetables and fruits daily to ensure a wide range of micronutrients." },
  { icon: "🧄", title: "Spice Benefits",       body: "Jeera (cumin), methi seeds, and cinnamon help regulate blood sugar — add them to your cooking!" },
  { icon: "🏃", title: "Move After Meals",     body: "A 10-minute walk after lunch or dinner significantly improves blood sugar regulation." },
  { icon: "🥣", title: "Protein Breakfast",    body: "Start your day with protein — moong dal chilla, eggs, or Greek yogurt reduce mid-morning hunger cravings." },
];

/* ════════════════════════════════════════════════════════════
   INIT
   ════════════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  applyTheme(state.theme, false);
  bindNavbar();
  bindTabPills();
  bindChat();
  bindMealPlan();
  bindBMI();
  bindFamily();
  bindAnalyzer();
  rotateDailyTip();
  checkApiStatus();
  // Refresh status every 60 s
  setInterval(checkApiStatus, 60_000);
});

/* ════════════════════════════════════════════════════════════
   THEME
   ════════════════════════════════════════════════════════════ */
function applyTheme(theme, save = true) {
  document.documentElement.setAttribute("data-theme", theme);
  const icon = document.getElementById("themeIcon");
  if (icon) {
    icon.className = theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-stars-fill";
  }
  if (save) localStorage.setItem("nutribot-theme", theme);
}

function bindNavbar() {
  document.getElementById("themeToggle")?.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme(state.theme);
  });

  // Navbar links → tab switch
  document.querySelectorAll("[data-tab]").forEach(el => {
    el.addEventListener("click", e => {
      e.preventDefault();
      switchTab(el.dataset.tab);
      // Close mobile menu
      const nav = document.getElementById("navMenu");
      if (nav?.classList.contains("show")) {
        bootstrap.Collapse.getInstance(nav)?.hide();
      }
    });
  });
}

/* ════════════════════════════════════════════════════════════
   TAB SWITCHING
   ════════════════════════════════════════════════════════════ */
function bindTabPills() {
  document.querySelectorAll(".tab-pill").forEach(pill => {
    pill.addEventListener("click", () => switchTab(pill.dataset.tab));
  });
}

function switchTab(tabId) {
  // Hide all tabs
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-pill").forEach(p => p.classList.remove("active"));

  // Show selected
  const tab = document.getElementById(`tab-${tabId}`);
  if (tab) tab.classList.add("active");

  document.querySelectorAll(`[data-tab="${tabId}"]`).forEach(el => {
    if (el.classList.contains("tab-pill")) el.classList.add("active");
  });

  state.activeTab = tabId;

  // Hide hero on non-chat tabs to give more space
  const hero = document.getElementById("heroBanner");
  if (hero) hero.style.display = tabId === "chat" ? "" : "none";
}

/* ════════════════════════════════════════════════════════════
   API STATUS CHECK
   ════════════════════════════════════════════════════════════ */
async function checkApiStatus() {
  const badge = document.getElementById("statusBadge");
  const text  = badge?.querySelector(".status-text");
  try {
    const res  = await fetch("/api/status");
    const data = await res.json();
    if (badge && text) {
      if (data.api_configured) {
        badge.className = "status-badge online";
        text.textContent = "Watsonx.ai Online";
      } else {
        badge.className = "status-badge";
        text.textContent = "Demo Mode";
      }
    }
  } catch {
    if (badge && text) {
      badge.className = "status-badge offline";
      text.textContent = "Offline";
    }
  }
}

/* ════════════════════════════════════════════════════════════
   CHAT
   ════════════════════════════════════════════════════════════ */
function bindChat() {
  const input   = document.getElementById("chatInput");
  const sendBtn = document.getElementById("sendBtn");
  const clearBtn = document.getElementById("clearChatBtn");

  // Auto-resize textarea
  input?.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 140) + "px";
    updateCharCount(input.value.length);
  });

  // Enter to send, Shift+Enter for newline
  input?.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  sendBtn?.addEventListener("click", sendMessage);
  clearBtn?.addEventListener("click", clearChat);

  // Quick prompts
  document.getElementById("quickPrompts")?.addEventListener("click", e => {
    const btn = e.target.closest(".quick-btn");
    if (btn) {
      const prompt = btn.dataset.prompt;
      if (input) {
        input.value = prompt;
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 140) + "px";
        updateCharCount(prompt.length);
      }
      sendMessage();
    }
  });
}

function updateCharCount(len) {
  const el = document.getElementById("charCount");
  if (!el) return;
  el.textContent = `${len}/1000`;
  el.className = "char-count" + (len >= 1000 ? " at-limit" : len >= 850 ? " near-limit" : "");
}

async function sendMessage() {
  if (state.isLoading) return;
  const input = document.getElementById("chatInput");
  const msg   = (input?.value || "").trim();
  if (!msg) return;

  // Clear input
  input.value = "";
  input.style.height = "auto";
  updateCharCount(0);

  // Render user message
  appendMessage("user", msg);
  showTyping(true);
  state.isLoading = true;
  document.getElementById("sendBtn").disabled = true;

  try {
    const res  = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ message: msg }),
    });
    const data = await res.json();
    showTyping(false);
    appendMessage("bot", data.reply, data.timestamp);
  } catch (err) {
    showTyping(false);
    appendMessage("bot", "⚠️ Connection error. Please check your server is running.");
  } finally {
    state.isLoading = false;
    document.getElementById("sendBtn").disabled = false;
    document.getElementById("chatInput")?.focus();
  }
}

function appendMessage(role, content, time) {
  const container = document.getElementById("chatMessages");
  if (!container) return;

  const isBot = role === "bot";
  const div   = document.createElement("div");
  div.className = `message ${isBot ? "bot" : "user"}-message animate__animated animate__fadeInUp`;

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = isBot ? "🥗" : "👤";

  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";

  // Render markdown for bot messages
  const html = (typeof marked !== "undefined")
    ? marked.parse(content, { breaks: true, gfm: true })
    : escapeHtml(content).replace(/\n/g, "<br>");

  const contentDiv = document.createElement("div");
  contentDiv.className = "rendered-md";
  contentDiv.innerHTML = html;

  bubble.appendChild(contentDiv);

  if (time) {
    const timeSpan = document.createElement("span");
    timeSpan.className = "msg-time";
    timeSpan.textContent = time;
    bubble.appendChild(timeSpan);
  }

  div.appendChild(avatar);
  div.appendChild(bubble);
  container.appendChild(div);

  // Scroll to bottom
  setTimeout(() => { container.scrollTop = container.scrollHeight; }, 50);
}

function showTyping(show) {
  const indicator = document.getElementById("typingIndicator");
  if (!indicator) return;
  indicator.classList.toggle("d-none", !show);
  if (show) {
    const container = document.getElementById("chatMessages");
    setTimeout(() => { container.scrollTop = container.scrollHeight; }, 50);
  }
}

async function clearChat() {
  const container = document.getElementById("chatMessages");
  if (!container) return;

  // Keep only the first welcome message
  const msgs = container.querySelectorAll(".message");
  msgs.forEach((m, i) => { if (i > 0) m.remove(); });

  await fetch("/api/clear-history", { method: "POST" });
  showToast("Conversation cleared", "success");
}

/* ════════════════════════════════════════════════════════════
   MEAL PLAN
   ════════════════════════════════════════════════════════════ */
function bindMealPlan() {
  document.getElementById("generatePlanBtn")?.addEventListener("click", generateMealPlan);
  document.getElementById("copyPlanBtn")?.addEventListener("click", () => {
    const text = document.getElementById("mealPlanResult")?.innerText || "";
    navigator.clipboard.writeText(text).then(() => showToast("Meal plan copied!", "success"));
  });
}

async function generateMealPlan() {
  const result = document.getElementById("mealPlanResult");
  const copyBtn = document.getElementById("copyPlanBtn");
  if (!result) return;

  const profile = {
    age:              parseInt(document.getElementById("mp_age")?.value)     || 30,
    gender:           document.getElementById("mp_gender")?.value             || "Male",
    weight:           parseFloat(document.getElementById("mp_weight")?.value) || 70,
    height:           parseFloat(document.getElementById("mp_height")?.value) || 170,
    goal:             document.getElementById("mp_goal")?.value               || "Maintain weight",
    diet_type:        document.getElementById("mp_diet")?.value               || "Vegetarian",
    activity_level:   document.getElementById("mp_activity")?.value           || "Moderate",
    health_conditions:document.getElementById("mp_conditions")?.value         || "none",
    cuisine_pref:     "Indian",
  };

  result.innerHTML = loadingHTML("Generating your personalised meal plan…");
  setButtonLoading("generatePlanBtn", true);

  try {
    const res  = await fetch("/api/meal-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(profile),
    });
    const data = await res.json();
    result.innerHTML = `<div class="rendered-md">${marked.parse(data.plan || "No plan generated.", { gfm: true, breaks: true })}</div>`;
    if (copyBtn) copyBtn.style.display = "";
  } catch {
    result.innerHTML = errorHTML("Failed to generate meal plan. Please try again.");
  } finally {
    setButtonLoading("generatePlanBtn", false);
  }
}

/* ════════════════════════════════════════════════════════════
   BMI CALCULATOR
   ════════════════════════════════════════════════════════════ */
function bindBMI() {
  document.getElementById("calcBmiBtn")?.addEventListener("click", calculateBMI);

  // Allow pressing Enter in height/weight fields
  ["bmi_weight", "bmi_height"].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", e => {
      if (e.key === "Enter") calculateBMI();
    });
  });
}

async function calculateBMI() {
  const weight = parseFloat(document.getElementById("bmi_weight")?.value);
  const height = parseFloat(document.getElementById("bmi_height")?.value);

  if (!weight || !height || weight <= 0 || height <= 0) {
    showToast("Please enter valid weight and height", "error");
    return;
  }

  setButtonLoading("calcBmiBtn", true);
  document.getElementById("bmiPlaceholder").style.display = "none";
  document.getElementById("bmiResultCard").style.display  = "";

  const detailsEl = document.getElementById("bmiDetails");
  const adviceEl  = document.getElementById("bmiAdvice");
  detailsEl.innerHTML = loadingHTML("Calculating…");
  adviceEl.innerHTML  = "";

  try {
    const res  = await fetch("/api/bmi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ weight, height }),
    });
    const data = await res.json();

    // Update gauge needle
    animateGauge(data.bmi);

    // BMI number
    const numEl = document.getElementById("bmiNumber");
    animateNumber(numEl, 0, data.bmi, 600);

    // Category chip
    const catEl = document.getElementById("bmiCategory");
    if (catEl) {
      catEl.textContent = data.category;
      catEl.style.background = data.color + "22";
      catEl.style.color = data.color;
    }

    // Details rows
    detailsEl.innerHTML = `
      <div class="detail-row"><span>Your BMI</span><span class="detail-val" style="color:${data.color}">${data.bmi}</span></div>
      <div class="detail-row"><span>Category</span><span class="detail-val">${data.category}</span></div>
      <div class="detail-row"><span>Healthy weight range</span><span class="detail-val">${data.ideal_low_kg} – ${data.ideal_high_kg} kg</span></div>
      <div class="detail-row"><span>Your weight</span><span class="detail-val">${weight} kg</span></div>
      <div class="detail-row"><span>Your height</span><span class="detail-val">${height} cm</span></div>
    `;

    // Advice
    adviceEl.innerHTML = `
      <div class="advice-title"><i class="bi bi-lightbulb-fill" style="color:${data.color}"></i> Personalised Tips</div>
      <div class="rendered-md">${marked.parse(data.advice || "", { gfm: true, breaks: true })}</div>
    `;
  } catch {
    detailsEl.innerHTML = errorHTML("Failed to calculate BMI.");
  } finally {
    setButtonLoading("calcBmiBtn", false);
  }
}

function animateGauge(bmi) {
  // Map BMI (10–40) to angle (-90° to +90°)
  const clampedBmi = Math.max(10, Math.min(40, bmi));
  const pct   = (clampedBmi - 10) / 30;            // 0 → 1
  const angle = -90 + pct * 180;                   // -90° → +90°
  const rad   = (angle * Math.PI) / 180;
  const cx = 100, cy = 100, len = 65;
  const x2 = cx + len * Math.sin(rad);
  const y2 = cy - len * Math.cos(rad);

  const needle = document.getElementById("gaugeNeedle");
  if (needle) {
    needle.setAttribute("x2", x2.toFixed(1));
    needle.setAttribute("y2", y2.toFixed(1));
  }
}

function animateNumber(el, from, to, duration) {
  if (!el) return;
  const start = performance.now();
  const update = now => {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const val = from + (to - from) * easeOut(progress);
    el.textContent = val.toFixed(1);
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

/* ════════════════════════════════════════════════════════════
   FAMILY PLAN
   ════════════════════════════════════════════════════════════ */
function bindFamily() {
  document.getElementById("addMemberBtn")?.addEventListener("click", () => {
    clearMemberModal();
    new bootstrap.Modal(document.getElementById("memberModal")).show();
  });

  document.getElementById("saveMemberBtn")?.addEventListener("click", saveFamilyMember);
  document.getElementById("generateFamilyPlanBtn")?.addEventListener("click", generateFamilyPlan);
}

function clearMemberModal() {
  ["mem_name","mem_age","mem_conditions"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

function saveFamilyMember() {
  const name       = document.getElementById("mem_name")?.value.trim()    || "Member";
  const age        = parseInt(document.getElementById("mem_age")?.value)   || 30;
  const gender     = document.getElementById("mem_gender")?.value          || "Male";
  const goal       = document.getElementById("mem_goal")?.value            || "Maintain weight";
  const conditions = document.getElementById("mem_conditions")?.value.trim() || "none";

  const member = { name, age, gender, goal, conditions };
  state.familyMembers.push(member);
  renderFamilyMembers();

  bootstrap.Modal.getInstance(document.getElementById("memberModal"))?.hide();
}

function renderFamilyMembers() {
  const container = document.getElementById("familyMembers");
  const genBtn    = document.getElementById("generateFamilyPlanBtn");
  if (!container) return;

  container.innerHTML = state.familyMembers.length === 0
    ? '<p class="text-muted text-center py-3">No members added yet.</p>'
    : state.familyMembers.map((m, i) => `
        <div class="member-card" data-index="${i}">
          <div class="member-info">
            <div class="member-avatar">${memberEmoji(m.age, m.gender)}</div>
            <div>
              <div class="member-name">${escapeHtml(m.name)}</div>
              <div class="member-meta">${m.age} yrs · ${m.gender} · ${m.goal}</div>
              ${m.conditions !== "none" ? `<div class="member-meta" style="color:var(--warning)">⚠️ ${escapeHtml(m.conditions)}</div>` : ""}
            </div>
          </div>
          <button class="btn-remove-member" onclick="removeMember(${i})" title="Remove">
            <i class="bi bi-x"></i>
          </button>
        </div>`
      ).join("");

  if (genBtn) genBtn.disabled = state.familyMembers.length === 0;
}

function memberEmoji(age, gender) {
  if (age < 12)  return "🧒";
  if (age < 18)  return gender === "Female" ? "👧" : "👦";
  if (age >= 60) return gender === "Female" ? "👵" : "👴";
  return gender === "Female" ? "👩" : "👨";
}

window.removeMember = function(index) {
  state.familyMembers.splice(index, 1);
  renderFamilyMembers();
};

async function generateFamilyPlan() {
  if (state.familyMembers.length === 0) return;
  const result = document.getElementById("familyPlanResult");
  if (!result) return;

  result.innerHTML = loadingHTML(`Generating plan for ${state.familyMembers.length} family members…`);
  setButtonLoading("generateFamilyPlanBtn", true);

  try {
    const res  = await fetch("/api/family-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ members: state.familyMembers }),
    });
    const data = await res.json();
    result.innerHTML = `<div class="rendered-md">${marked.parse(data.family_plan || "", { gfm: true, breaks: true })}</div>`;
  } catch {
    result.innerHTML = errorHTML("Failed to generate family plan.");
  } finally {
    setButtonLoading("generateFamilyPlanBtn", false);
  }
}

// On page load, render empty state
document.addEventListener("DOMContentLoaded", () => renderFamilyMembers());

/* ════════════════════════════════════════════════════════════
   MEAL ANALYZER
   ════════════════════════════════════════════════════════════ */
function bindAnalyzer() {
  document.getElementById("analyzeMealBtn")?.addEventListener("click", analyzeMeal);
  document.getElementById("analyzeInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.ctrlKey) analyzeMeal();
  });
}

async function analyzeMeal() {
  const input  = document.getElementById("analyzeInput")?.value.trim();
  const result = document.getElementById("analyzeResult");
  if (!input) { showToast("Please describe your meal", "error"); return; }
  if (!result) return;

  result.innerHTML = loadingHTML("Analyzing nutritional content…");
  setButtonLoading("analyzeMealBtn", true);

  try {
    const res  = await fetch("/api/nutrition-analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ meal: input }),
    });
    const data = await res.json();

    if (data.analysis) {
      const a = data.analysis;
      result.innerHTML = `
        <div class="nutrient-grid">
          <div class="nutrient-card"><div class="nutrient-val">${a.calories || "–"}</div><div class="nutrient-label">kcal</div></div>
          <div class="nutrient-card"><div class="nutrient-val">${a.protein_g || "–"}g</div><div class="nutrient-label">Protein</div></div>
          <div class="nutrient-card"><div class="nutrient-val">${a.carbs_g || "–"}g</div><div class="nutrient-label">Carbs</div></div>
          <div class="nutrient-card"><div class="nutrient-val">${a.fat_g || "–"}g</div><div class="nutrient-label">Fat</div></div>
        </div>
        ${a.health_score ? `
        <div class="mb-3">
          <div class="d-flex justify-content-between mb-1">
            <small class="fw-bold">Health Score</small>
            <small class="fw-bold" style="color:var(--accent)">${a.health_score}/10</small>
          </div>
          <div class="health-score-bar">
            <div class="health-score-fill" style="width:${(1 - a.health_score/10)*100}%"></div>
          </div>
        </div>` : ""}
        ${a.tips ? `<div class="rendered-md">${marked.parse("**Tips:**\n" + (Array.isArray(a.tips) ? a.tips.map(t=>`- ${t}`).join("\n") : a.tips), { gfm:true, breaks:true })}</div>` : ""}
        <hr style="border-color:var(--border-color)">
        <div class="rendered-md">${marked.parse(data.raw || "", { gfm: true, breaks: true })}</div>
      `;
    } else {
      result.innerHTML = `<div class="rendered-md">${marked.parse(data.raw || "No analysis available.", { gfm: true, breaks: true })}</div>`;
    }
  } catch {
    result.innerHTML = errorHTML("Failed to analyze meal.");
  } finally {
    setButtonLoading("analyzeMealBtn", false);
  }
}

/* ════════════════════════════════════════════════════════════
   DAILY TIP ROTATION
   ════════════════════════════════════════════════════════════ */
function rotateDailyTip() {
  const el  = document.getElementById("dailyTip");
  if (!el) return;
  const tip = NUTRITION_TIPS[Math.floor(Math.random() * NUTRITION_TIPS.length)];
  el.innerHTML = `
    <span class="tip-icon">${tip.icon}</span>
    <p><strong>${tip.title}:</strong> ${tip.body}</p>
  `;
}

/* ════════════════════════════════════════════════════════════
   UTILITY HELPERS
   ════════════════════════════════════════════════════════════ */
function loadingHTML(msg = "Loading…") {
  return `
    <div class="loading-spinner">
      <div class="spinner-ring"></div>
      <span>${msg}</span>
    </div>
  `;
}

function errorHTML(msg) {
  return `
    <div class="empty-state">
      <span class="empty-icon">⚠️</span>
      <p style="color:var(--danger)">${msg}</p>
    </div>
  `;
}

function setButtonLoading(id, loading) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    btn._originalHTML = btn.innerHTML;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Generating…`;
  } else {
    btn.innerHTML = btn._originalHTML || btn.innerHTML;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* Toast notifications */
let toastContainer = null;
function showToast(message, type = "success") {
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.className = "toast-container-custom";
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement("div");
  toast.className = `custom-toast ${type}`;
  toast.innerHTML = `${type === "success" ? "✅" : "⚠️"} ${message}`;
  toastContainer.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);
}
