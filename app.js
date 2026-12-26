/*
  1) Replace the two placeholder values below with your Supabase Project URL
     and Publishable key. Never use a service-role/secret key in this file.
  2) The database must have the candidates table, public SELECT policy,
     and submit_candidate RPC function created using the setup SQL.
*/
const SUPABASE_URL = "https://jbwvgkgfysinuuhuivot.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_cZoDhvSF523dHZsiMSBrwQ_uC-nrGU3";

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "dsssb_electrical_45_26_submission";
let supabaseClient = null;
let allCandidates = [];

function setMessage(message, isError = false) {
  $("form-message").textContent = message;
  $("form-message").style.color = isError ? "#b42318" : "#2457d6";
}
function configured() {
  return SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("PASTE_") &&
    SUPABASE_PUBLISHABLE_KEY &&
    !SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");
}
function getSavedSubmission() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); }
  catch { return null; }
}
function makeToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
function tieRank(sorted, index, valueGetter) {
  if (index > 0 && valueGetter(sorted[index - 1]) === valueGetter(sorted[index])) {
    return tieRank(sorted, index - 1, valueGetter);
  }
  return index + 1;
}
function calculateRanks(rows) {
  const sorted = [...rows].sort((a,b) => Number(b.marks) - Number(a.marks) ||
    new Date(a.created_at) - new Date(b.created_at));
  const categoryRows = {};
  for (const row of sorted) (categoryRows[row.category] ||= []).push(row);
  return sorted.map((row, index) => {
    const group = categoryRows[row.category];
    const categoryIndex = group.findIndex(x => x.id === row.id);
    return {
      ...row,
      overallRank: tieRank(sorted, index, x => Number(x.marks)),
      categoryRank: tieRank(group, categoryIndex, x => Number(x.marks))
    };
  });
}
function renderStats(rows) {
  $("total-count").textContent = rows.length;
  $("highest-score").textContent = rows.length ? Number(Math.max(...rows.map(x => Number(x.marks)))).toFixed(2) : "—";
  $("above-165").textContent = rows.filter(x => Number(x.marks) >= 165).length;
  $("above-150").textContent = rows.filter(x => Number(x.marks) >= 150).length;
}
function renderLeaderboard() {
  const ranked = calculateRanks(allCandidates);
  const term = $("search").value.trim().toLowerCase();
  const category = $("category-filter").value;
  const filtered = ranked.filter(row =>
    row.candidate_name.toLowerCase().includes(term) &&
    (category === "ALL" || row.category === category)
  );
  const body = $("leaderboard-body");
  body.replaceChildren();
  if (!filtered.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5; td.className = "empty";
    td.textContent = allCandidates.length ? "No matching candidates." : "No scores submitted yet.";
    tr.append(td); body.append(tr); return;
  }
  for (const row of filtered) {
    const tr = document.createElement("tr");
    const values = [
      {text: `#${row.overallRank}`, cls:"rank"},
      {text: row.candidate_name},
      {text: row.category},
      {text: Number(row.marks).toFixed(2), cls:"score"},
      {text: `#${row.categoryRank}`}
    ];
    for (const value of values) {
      const td = document.createElement("td");
      td.textContent = value.text;
      if (value.cls) td.className = value.cls;
      tr.append(td);
    }
    body.append(tr);
  }
}
async function loadLeaderboard() {
  if (!configured()) {
    $("leaderboard-body").innerHTML = '<tr><td colspan="5" class="empty">Add your Supabase URL and Publishable key in app.js to connect the leaderboard.</td></tr>';
    $("leaderboard-message").textContent = "Database connection has not been configured yet.";
    return;
  }
  $("leaderboard-message").textContent = "Refreshing community-submitted scores…";
  const { data, error } = await supabaseClient
    .from("candidates")
    .select("id,candidate_name,category,marks,created_at")
    .order("marks", {ascending:false});
  if (error) {
    $("leaderboard-message").textContent = "Could not load scores: " + error.message;
    return;
  }
  allCandidates = data || [];
  renderStats(allCandidates);
  renderLeaderboard();
  $("leaderboard-message").textContent = `Showing ${allCandidates.length} community submission(s).`;
}
async function submitScore(event) {
  event.preventDefault();
  if (!configured()) return setMessage("Website setup is incomplete. Add the Supabase credentials in app.js.", true);
  const candidateName = $("candidate-name").value.trim();
  const category = $("category").value;
  const marks = Number($("marks").value);
  if (candidateName.length < 2 || candidateName.length > 80) return setMessage("Enter a name between 2 and 80 characters.", true);
  if (!["UR","OBC","SC","ST","EWS"].includes(category)) return setMessage("Select a valid category.", true);
  if (!Number.isFinite(marks) || marks < 0 || marks > 200) return setMessage("Marks must be between 0 and 200.", true);

  const button = $("submit-button");
  button.disabled = true;
  setMessage("Submitting…");
  const saved = getSavedSubmission();
  const token = saved?.token || makeToken();
  const args = {
    p_candidate_name: candidateName,
    p_category: category,
    p_marks: marks,
    p_edit_token: token,
    p_candidate_id: saved?.id || null
  };
  const { data, error } = await supabaseClient.rpc("submit_candidate", args);
  button.disabled = false;
  if (error) return setMessage("Submission failed: " + error.message, true);

  localStorage.setItem(STORAGE_KEY, JSON.stringify({id:data, token}));
  $("edit-button").hidden = false;
  setMessage(saved ? "Your saved submission has been updated." : "Score submitted successfully. Keep this browser data to edit your score later.");
  await loadLeaderboard();
}
function loadSavedForm() {
  const saved = getSavedSubmission();
  if (saved?.id && saved?.token) $("edit-button").hidden = false;
}
function startEdit() {
  const saved = getSavedSubmission();
  if (!saved?.id || !saved?.token) return setMessage("No saved submission found in this browser.", true);
  const own = allCandidates.find(row => row.id === saved.id);
  if (!own) return setMessage("Your saved entry was not found in the leaderboard.", true);
  $("candidate-name").value = own.candidate_name;
  $("category").value = own.category;
  $("marks").value = Number(own.marks).toFixed(2);
  $("candidate-name").focus();
  setMessage("Edit your details and submit to update this browser's saved entry.");
}

$("score-form").addEventListener("submit", submitScore);
$("refresh-button").addEventListener("click", loadLeaderboard);
$("search").addEventListener("input", renderLeaderboard);
$("category-filter").addEventListener("change", renderLeaderboard);
$("edit-button").addEventListener("click", startEdit);

if (configured()) supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
loadSavedForm();
loadLeaderboard();
