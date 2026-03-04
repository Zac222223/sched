import React, { useState, useRef } from "react";

const COST_CODES = [
  { code: "01-000", description: "General Conditions", laborRate: 65 },
  { code: "02-100", description: "Site Preparation", laborRate: 55 },
  { code: "03-300", description: "Concrete", laborRate: 72 },
  { code: "04-200", description: "Masonry", laborRate: 68 },
  { code: "05-100", description: "Structural Steel", laborRate: 85 },
  { code: "06-100", description: "Rough Carpentry", laborRate: 62 },
  { code: "07-200", description: "Insulation", laborRate: 52 },
  { code: "08-100", description: "Doors & Frames", laborRate: 60 },
  { code: "09-200", description: "Drywall", laborRate: 58 },
  { code: "15-000", description: "Mechanical / HVAC", laborRate: 92 },
  { code: "16-000", description: "Electrical", laborRate: 95 },
  { code: "02-500", description: "Paving & Surfacing", laborRate: 58 },
];

const TEMPLATES = [
  {
    name: "Residential Build",
    tasks: [
      { name: "Site Clearing", costCode: "02-100", quantity: 1, hoursPerUnit: 40, crew: 4 },
      { name: "Foundation / Slab", costCode: "03-300", quantity: 1, hoursPerUnit: 80, crew: 6 },
      { name: "Framing", costCode: "06-100", quantity: 1, hoursPerUnit: 120, crew: 5 },
      { name: "Roofing", costCode: "07-200", quantity: 1, hoursPerUnit: 60, crew: 4 },
      { name: "Rough Electrical", costCode: "16-000", quantity: 1, hoursPerUnit: 50, crew: 3 },
      { name: "Rough Plumbing / HVAC", costCode: "15-000", quantity: 1, hoursPerUnit: 60, crew: 3 },
      { name: "Insulation", costCode: "07-200", quantity: 1, hoursPerUnit: 24, crew: 2 },
      { name: "Drywall", costCode: "09-200", quantity: 1, hoursPerUnit: 80, crew: 4 },
      { name: "Finish Electrical", costCode: "16-000", quantity: 1, hoursPerUnit: 30, crew: 2 },
      { name: "Final Inspection", costCode: "01-000", quantity: 1, hoursPerUnit: 8, crew: 1 },
    ],
  },
  {
    name: "Commercial Renovation",
    tasks: [
      { name: "Demolition", costCode: "02-100", quantity: 1, hoursPerUnit: 48, crew: 4 },
      { name: "Structural Steel", costCode: "05-100", quantity: 1, hoursPerUnit: 96, crew: 5 },
      { name: "Masonry Repairs", costCode: "04-200", quantity: 1, hoursPerUnit: 40, crew: 3 },
      { name: "MEP Rough-In", costCode: "15-000", quantity: 1, hoursPerUnit: 120, crew: 6 },
      { name: "Drywall & Framing", costCode: "09-200", quantity: 1, hoursPerUnit: 80, crew: 4 },
      { name: "Doors & Hardware", costCode: "08-100", quantity: 1, hoursPerUnit: 32, crew: 2 },
      { name: "Electrical Finish", costCode: "16-000", quantity: 1, hoursPerUnit: 40, crew: 3 },
      { name: "Paving & Parking", costCode: "02-500", quantity: 1, hoursPerUnit: 48, crew: 4 },
    ],
  },
];

function suggestDays(quantity, hoursPerUnit, crew) {
  if (!quantity || !hoursPerUnit || !crew) return 1;
  return Math.ceil((quantity * hoursPerUnit) / (crew * 8));
}

let idCounter = 1;
function makeId() { return idCounter++; }

export default function App() {
  const [tab, setTab] = useState("schedule");
  const [tasks, setTasks] = useState([]);
  const [costCodes, setCostCodes] = useState(COST_CODES);
  const [budgets, setBudgets] = useState([]);
  const [projectName, setProjectName] = useState("My Construction Project");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [editingId, setEditingId] = useState(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [toast, setToast] = useState("");
  const ccFileRef = useRef();
  const budgetFileRef = useRef();

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  function addTask() {
    const id = makeId();
    const t = { id, name: "New Task", costCode: "02-100", quantity: 1, hoursPerUnit: 8, crew: 2, duration: 1, predecessors: [], budget: 0, notes: "" };
    setTasks(prev => [...prev, t]);
    setEditingId(id);
  }

  function updateTask(id, field, value) {
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const u = { ...t, [field]: value };
      if (["quantity","hoursPerUnit","crew"].includes(field)) {
        u.duration = suggestDays(
          field === "quantity" ? value : u.quantity,
          field === "hoursPerUnit" ? value : u.hoursPerUnit,
          field === "crew" ? value : u.crew
        );
      }
      return u;
    }));
  }

  function removeTask(id) {
    setTasks(prev => prev.filter(t => t.id !== id));
  }

  function loadTemplate(tmpl) {
    const newTasks = tmpl.tasks.map(t => ({
      id: makeId(),
      name: t.name,
      costCode: t.costCode,
      quantity: t.quantity,
      hoursPerUnit: t.hoursPerUnit,
      crew: t.crew,
      duration: suggestDays(t.quantity, t.hoursPerUnit, t.crew),
      predecessors: [],
      budget: 0,
      notes: "",
    }));
    setTasks(newTasks);
    setShowTemplates(false);
    showToast("Template loaded!");
  }

  function getStartDay(taskId, allTasks) {
    const task = allTasks.find(t => t.id === taskId);
    if (!task || !task.predecessors || task.predecessors.length === 0) return 0;
    return Math.max(...task.predecessors.map(pid => {
      const pred = allTasks.find(t => t.id === pid);
      if (!pred) return 0;
      return getStartDay(pred.id, allTasks) + (pred.duration || 1);
    }));
  }

  function dayToDate(day) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + day);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  const scheduledTasks = tasks.map(t => ({ ...t, startDay: getStartDay(t.id, tasks) }));
  const totalDays = scheduledTasks.reduce((max, t) => Math.max(max, t.startDay + (t.duration || 1)), 0);
  const estimatedLabor = tasks.reduce((sum, t) => {
    const cc = costCodes.find(c => c.code === t.costCode);
    return sum + (t.quantity * t.hoursPerUnit * (cc ? cc.laborRate : 65));
  }, 0);
  const totalBudget = budgets.reduce((s, b) => s + b.budget, 0);

  function handleCCUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const lines = ev.target.result.split("\n").filter(Boolean).slice(1);
      const parsed = lines.map(l => {
        const [code, description, laborRate] = l.split(",");
        return { code: (code||"").trim(), description: (description||"").trim(), laborRate: parseFloat(laborRate) || 65 };
      }).filter(r => r.code);
      setCostCodes(parsed);
      showToast(parsed.length + " cost codes loaded!");
    };
    reader.readAsText(file);
  }

  function handleBudgetUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const lines = ev.target.result.split("\n").filter(Boolean).slice(1);
      const parsed = lines.map(l => {
        const [costCode, description, budget] = l.split(",");
        return { costCode: (costCode||"").trim(), description: (description||"").trim(), budget: parseFloat(budget) || 0 };
      }).filter(r => r.costCode);
      setBudgets(parsed);
      showToast(parsed.length + " budget items loaded!");
    };
    reader.readAsText(file);
  }

  const s = {
    app: { fontFamily: "'Segoe UI', sans-serif", background: "#0f1923", minHeight: "100vh", color: "#e8dcc8" },
    header: { background: "#1a2a3a", borderBottom: "2px solid #c8a86b", padding: "16px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 },
    logo: { fontFamily: "Georgia, serif", fontSize: 22, color: "#c8a86b", fontWeight: "bold" },
    nameInput: { background: "transparent", border: "none", borderBottom: "1px solid #c8a86b55", color: "#e8dcc8", fontFamily: "Georgia, serif", fontSize: 18, outline: "none", width: 280, padding: "4px 0" },
    tabs: { display: "flex", background: "#131f2b", borderBottom: "1px solid #1e3045", padding: "0 28px" },
    tab: (active) => ({ padding: "12px 20px", cursor: "pointer", fontSize: 13, fontWeight: 600, letterSpacing: 1, textTransform: "uppercase", color: active ? "#c8a86b" : "#5a7a9a", borderBottom: active ? "3px solid #c8a86b" : "3px solid transparent" }),
    content: { padding: "24px 28px" },
    btn: { padding: "8px 18px", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13, fontWeight: 600 },
    btnGold: { background: "#c8a86b", color: "#0f1923" },
    btnOutline: { background: "transparent", border: "1px solid #c8a86b55", color: "#c8a86b" },
    btnDanger: { background: "transparent", border: "1px solid #cc444455", color: "#cc6666", padding: "4px 10px", fontSize: 12, borderRadius: 4, cursor: "pointer" },
    card: { background: "#131f2b", border: "1px solid #1e3045", borderRadius: 8, padding: 20, marginBottom: 16 },
    statGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 20 },
    statCard: { background: "#131f2b", border: "1px solid #1e3045", borderRadius: 8, padding: 16 },
    statLabel: { fontSize: 11, color: "#5a7a9a", textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 },
    statValue: { fontFamily: "Georgia, serif", fontSize: 24, color: "#c8a86b" },
    taskRow: (editing) => ({ background: "#0f1923", border: editing ? "1px solid #c8a86b55" : "1px solid #1e3045", borderRadius: 6, padding: 16, marginBottom: 10 }),
    label: { fontSize: 11, color: "#8a9bb0", marginBottom: 4, display: "block", textTransform: "uppercase", letterSpacing: 0.5 },
    input: { background: "#131f2b", border: "1px solid #1e3045", borderRadius: 4, color: "#e8dcc8", padding: "7px 10px", fontSize: 13, outline: "none", width: "100%" },
    select: { background: "#131f2b", border: "1px solid #1e3045", borderRadius: 4, color: "#e8dcc8", padding: "7px 10px", fontSize: 13, outline: "none", width: "100%" },
    toast: { position: "fixed", top: 20, right: 20, background: "#1a3a2a", border: "1px solid #2a7a4a", color: "#7adba0", padding: "12px 20px", borderRadius: 6, fontSize: 13, zIndex: 999 },
    modal: { position: "fixed", inset: 0, background: "#000000aa", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 },
    modalBox: { background: "#131f2b", border: "1px solid #c8a86b44", borderRadius: 10, padding: 28, width: 460, maxWidth: "90vw" },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
    th: { textAlign: "left", padding: "10px 12px", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, color: "#5a7a9a", borderBottom: "1px solid #1e3045" },
    td: { padding: "10px 12px", borderBottom: "1px solid #0f1923" },
    ganttLabel: { width: 200, minWidth: 200, fontSize: 12, paddingRight: 12 },
    ganttBar: (left, width) => ({ position: "absolute", height: 20, top: 4, left: left + "%", width: Math.max(width, 0.5) + "%", background: "linear-gradient(90deg,#c8a86b,#dbb97c)", borderRadius: 3 }),
    chipActive: { display: "inline-block", background: "#1a3a1a", border: "1px solid #c8a86b", borderRadius: 12, padding: "2px 8px", fontSize: 11, color: "#c8a86b", margin: 2, cursor: "pointer" },
    chipInactive: { display: "inline-block", background: "#1a2a3a", border: "1px solid #1e3045", borderRadius: 12, padding: "2px 8px", fontSize: 11, color: "#8a9bb0", margin: 2, cursor: "pointer" },
  };

  return (
    <div style={s.app}>
      {toast && <div style={s.toast}>{toast}</div>}

      {showTemplates && (
        <div style={s.modal} onClick={() => setShowTemplates(false)}>
          <div style={s.modalBox} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontFamily: "Georgia,serif", color: "#c8a86b", marginBottom: 16 }}>Load Template</h2>
            {TEMPLATES.map((tmpl, i) => (
              <div key={i} onClick={() => loadTemplate(tmpl)} style={{ background: "#0f1923", border: "1px solid #1e3045", borderRadius: 6, padding: 14, marginBottom: 10, cursor: "pointer" }}>
                <div style={{ fontWeight: 600, color: "#e8dcc8" }}>{tmpl.name}</div>
                <div style={{ fontSize: 12, color: "#5a7a9a", marginTop: 4 }}>{tmpl.tasks.length} tasks · durations auto-calculated</div>
              </div>
            ))}
            <div style={{ textAlign: "right", marginTop: 16 }}>
              <button style={{ ...s.btn, ...s.btnOutline }} onClick={() => setShowTemplates(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div style={s.header}>
        <div>
          <div style={s.logo}>⬛ BUILDSCHED PRO</div>
          <div style={{ fontSize: 12, color: "#5a7a9a", marginTop: 2 }}>Construction Project Scheduling</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: "#5a7a9a", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>Project Name</div>
          <input style={s.nameInput} value={projectName} onChange={e => setProjectName(e.target.value)} />
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
          <div>
            <div style={{ fontSize: 11, color: "#5a7a9a", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>Start Date</div>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{ ...s.input, width: 160 }} />
          </div>
          <button style={{ ...s.btn, ...s.btnGold }} onClick={() => window.print()}>🖨 Print / PDF</button>
        </div>
      </div>

      <div style={s.tabs}>
        {[["schedule","📋 Schedule"],["gantt","📊 Gantt"],["budget","💰 Budget"],["codes","🏷 Cost Codes"]].map(([id, label]) => (
          <div key={id} style={s.tab(tab === id)} onClick={() => setTab(id)}>{label}</div>
        ))}
      </div>

      <div style={s.content}>

        {tab === "schedule" && (
          <div>
            <div style={s.statGrid}>
              <div style={s.statCard}><div style={s.statLabel}>Total Tasks</div><div style={s.statValue}>{tasks.length}</div></div>
              <div style={s.statCard}><div style={s.statLabel}>Duration</div><div style={s.statValue}>{totalDays} <span style={{ fontSize: 14 }}>days</span></div></div>
              <div style={s.statCard}><div style={s.statLabel}>Est. Finish</div><div style={{ ...s.statValue, fontSize: 18, paddingTop: 4 }}>{totalDays ? dayToDate(totalDays) : "—"}</div></div>
              <div style={s.statCard}><div style={s.statLabel}>Est. Labor</div><div style={{ ...s.statValue, fontSize: 18, paddingTop: 4 }}>${estimatedLabor.toLocaleString()}</div></div>
            </div>

            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              <button style={{ ...s.btn, ...s.btnGold }} onClick={addTask}>+ Add Task</button>
              <button style={{ ...s.btn, ...s.btnOutline }} onClick={() => setShowTemplates(true)}>📁 Load Template</button>
            </div>

            {tasks.length === 0 && (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#3a5a7a" }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🏗</div>
                <div style={{ fontSize: 16 }}>No tasks yet — add one or load a template</div>
              </div>
            )}

            {scheduledTasks.map(task => (
              <div key={task.id} style={s.taskRow(editingId === task.id)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => setEditingId(editingId === task.id ? null : task.id)}>
                  <div>
                    <div style={{ fontWeight: 600, color: "#e8dcc8" }}>
                      {task.name}
                      <span style={{ background: "#1a3a2a", border: "1px solid #2a5a3a", color: "#6adb8a", padding: "2px 8px", borderRadius: 12, fontSize: 11, marginLeft: 8 }}>{task.duration} days</span>
                    </div>
                    <div style={{ fontSize: 12, color: "#5a7a9a", marginTop: 3 }}>
                      {task.costCode} · Start: {dayToDate(task.startDay)} · Crew: {task.crew} · {task.quantity} units × {task.hoursPerUnit}h
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <button style={s.btnDanger} onClick={e => { e.stopPropagation(); removeTask(task.id); }}>Remove</button>
                    <span style={{ color: "#3a5a7a" }}>{editingId === task.id ? "▲" : "▼"}</span>
                  </div>
                </div>

                {editingId === task.id && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                      <div><label style={s.label}>Task Name</label><input style={s.input} value={task.name} onChange={e => updateTask(task.id, "name", e.target.value)} /></div>
                      <div><label style={s.label}>Cost Code</label>
                        <select style={s.select} value={task.costCode} onChange={e => updateTask(task.id, "costCode", e.target.value)}>
                          {costCodes.map(cc => <option key={cc.code} value={cc.code}>{cc.code} — {cc.description}</option>)}
                        </select>
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
                      <div><label style={s.label}>Quantity</label><input style={s.input} type="number" value={task.quantity} onChange={e => updateTask(task.id, "quantity", parseFloat(e.target.value)||0)} /></div>
                      <div><label style={s.label}>Hours / Unit</label><input style={s.input} type="number" value={task.hoursPerUnit} onChange={e => updateTask(task.id, "hoursPerUnit", parseFloat(e.target.value)||0)} /></div>
                      <div><label style={s.label}>Crew Size</label><input style={s.input} type="number" value={task.crew} onChange={e => updateTask(task.id, "crew", parseInt(e.target.value)||1)} /></div>
                      <div><label style={s.label}>Duration <span style={{ color: "#c8a86b", fontSize: 10 }}>AUTO</span></label><input style={s.input} type="number" value={task.duration} onChange={e => updateTask(task.id, "duration", parseInt(e.target.value)||1)} /></div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                      <div>
                        <label style={s.label}>Predecessors (click to toggle)</label>
                        <div style={{ marginTop: 6 }}>
                          {tasks.filter(t => t.id !== task.id).map(t => (
                            <span key={t.id} style={task.predecessors.includes(t.id) ? s.chipActive : s.chipInactive}
                              onClick={() => {
                                const p = task.predecessors.includes(t.id) ? task.predecessors.filter(x => x !== t.id) : [...task.predecessors, t.id];
                                updateTask(task.id, "predecessors", p);
                              }}>
                              {t.name.slice(0,22)}
                            </span>
                          ))}
                          {tasks.filter(t => t.id !== task.id).length === 0 && <span style={{ fontSize: 12, color: "#3a5a7a" }}>Add more tasks to set predecessors</span>}
                        </div>
                      </div>
                      <div><label style={s.label}>Budget ($)</label><input style={s.input} type="number" value={task.budget} onChange={e => updateTask(task.id, "budget", parseFloat(e.target.value)||0)} /></div>
                    </div>
                    <div><label style={s.label}>Notes</label><textarea style={{ ...s.input, resize: "vertical" }} value={task.notes} onChange={e => updateTask(task.id, "notes", e.target.value)} rows={2} /></div>
                    <div style={{ marginTop: 10, padding: "10px 14px", background: "#1a2a3a", borderRadius: 6, fontSize: 12, color: "#8a9bb0" }}>
                      💡 <strong style={{ color: "#c8a86b" }}>Suggested duration:</strong> {task.quantity} units × {task.hoursPerUnit}h ÷ ({task.crew} crew × 8h/day) = <strong style={{ color: "#6adb8a" }}>{suggestDays(task.quantity, task.hoursPerUnit, task.crew)} days</strong>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "gantt" && (
          <div style={s.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h2 style={{ fontFamily: "Georgia,serif", color: "#c8a86b", fontSize: 18 }}>Gantt Chart — {projectName}</h2>
              <button style={{ ...s.btn, ...s.btnGold }} onClick={() => window.print()}>🖨 Export PDF</button>
            </div>
            {tasks.length === 0 ? (
              <div style={{ textAlign: "center", padding: 40, color: "#3a5a7a" }}>Add tasks in the Schedule tab to see the Gantt chart</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <div style={{ display: "flex", borderBottom: "1px solid #1e3045", paddingBottom: 8, marginBottom: 8 }}>
                  <div style={s.ganttLabel}><span style={{ fontSize: 11, color: "#5a7a9a", textTransform: "uppercase" }}>Task</span></div>
                  <div style={{ flex: 1, position: "relative", height: 20 }}>
                    {Array.from({ length: Math.ceil(totalDays / 5) + 1 }).map((_, i) => (
                      <div key={i} style={{ position: "absolute", left: ((i * 5) / Math.max(totalDays, 1)) * 100 + "%", fontSize: 10, color: "#3a5a7a" }}>{dayToDate(i * 5)}</div>
                    ))}
                  </div>
                </div>
                {scheduledTasks.map(task => (
                  <div key={task.id} style={{ display: "flex", alignItems: "center", borderBottom: "1px solid #1a2a3a", padding: "6px 0" }}>
                    <div style={s.ganttLabel}>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{task.name}</div>
                      <div style={{ fontSize: 10, color: "#5a7a9a" }}>{task.costCode}</div>
                    </div>
                    <div style={{ flex: 1, position: "relative", height: 28 }}>
                      <div style={s.ganttBar((task.startDay / Math.max(totalDays, 1)) * 100, ((task.duration || 1) / Math.max(totalDays, 1)) * 100)} title={task.name} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "budget" && (
          <div>
            <div style={s.statGrid}>
              <div style={s.statCard}><div style={s.statLabel}>Total Budget</div><div style={{ ...s.statValue, fontSize: 20 }}>${totalBudget.toLocaleString()}</div></div>
              <div style={s.statCard}><div style={s.statLabel}>Est. Labor</div><div style={{ ...s.statValue, fontSize: 20 }}>${estimatedLabor.toLocaleString()}</div></div>
              <div style={s.statCard}>
                <div style={s.statLabel}>Variance</div>
                <div style={{ ...s.statValue, fontSize: 20, color: totalBudget - estimatedLabor >= 0 ? "#6adb8a" : "#da6a6a" }}>${Math.abs(totalBudget - estimatedLabor).toLocaleString()}</div>
                <div style={{ fontSize: 12, color: "#3a5a7a" }}>{totalBudget - estimatedLabor >= 0 ? "under budget" : "over budget"}</div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
              <div style={s.card}>
                <div style={{ fontFamily: "Georgia,serif", color: "#c8a86b", fontSize: 16, marginBottom: 12 }}>Upload Budget CSV</div>
                <p style={{ fontSize: 13, color: "#5a7a9a", marginBottom: 12 }}>CSV columns: Cost Code, Description, Budget Amount</p>
                <div style={{ border: "1px dashed #1e3045", borderRadius: 6, padding: 20, textAlign: "center", color: "#5a7a9a", cursor: "pointer" }} onClick={() => budgetFileRef.current.click()}>
                  📤 Click to upload budget CSV
                  <input ref={budgetFileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={handleBudgetUpload} />
                </div>
              </div>
              <div style={s.card}>
                <div style={{ fontFamily: "Georgia,serif", color: "#c8a86b", fontSize: 16, marginBottom: 12 }}>CSV Example</div>
                <pre style={{ fontSize: 12, color: "#5a7a9a", lineHeight: 1.8 }}>{`Cost Code,Description,Budget\n03-300,Concrete,45000\n06-100,Framing,32000\n16-000,Electrical,28000`}</pre>
              </div>
            </div>
            <div style={s.card}>
              <div style={{ fontFamily: "Georgia,serif", color: "#c8a86b", fontSize: 16, marginBottom: 16 }}>Budget Line Items</div>
              {budgets.length === 0 ? <div style={{ textAlign: "center", padding: 30, color: "#3a5a7a" }}>No budget uploaded yet</div> : (
                <table style={s.table}>
                  <thead><tr><th style={s.th}>Code</th><th style={s.th}>Description</th><th style={s.th}>Budget</th><th style={s.th}>Est. Labor</th><th style={s.th}>Variance</th></tr></thead>
                  <tbody>
                    {budgets.map((b, i) => {
                      const cc = costCodes.find(c => c.code === b.costCode);
                      const labor = tasks.filter(t => t.costCode === b.costCode).reduce((s, t) => s + t.quantity * t.hoursPerUnit * (cc ? cc.laborRate : 65), 0);
                      const v = b.budget - labor;
                      return (
                        <tr key={i}>
                          <td style={{ ...s.td, color: "#c8a86b" }}>{b.costCode}</td>
                          <td style={s.td}>{b.description}</td>
                          <td style={s.td}>${b.budget.toLocaleString()}</td>
                          <td style={s.td}>${labor.toLocaleString()}</td>
                          <td style={{ ...s.td, color: v >= 0 ? "#6adb8a" : "#da6a6a" }}>{v >= 0 ? "+" : ""}${v.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {tab === "codes" && (
          <div style={s.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontFamily: "Georgia,serif", color: "#c8a86b", fontSize: 16 }}>Cost Code Library</div>
              <div style={{ border: "1px dashed #1e3045", borderRadius: 4, padding: "6px 14px", color: "#c8a86b", cursor: "pointer", fontSize: 13 }} onClick={() => ccFileRef.current.click()}>
                📤 Upload CSV
                <input ref={ccFileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={handleCCUpload} />
              </div>
            </div>
            <p style={{ fontSize: 13, color: "#5a7a9a", marginBottom: 16 }}>Upload CSV format: Code, Description, Labor Rate ($/hr)</p>
            <table style={s.table}>
              <thead><tr><th style={s.th}>Code</th><th style={s.th}>Description</th><th style={s.th}>Labor Rate</th></tr></thead>
              <tbody>
                {costCodes.map((cc, i) => (
                  <tr key={i}>
                    <td style={{ ...s.td, color: "#c8a86b", fontFamily: "monospace" }}>{cc.code}</td>
                    <td style={s.td}>{cc.description}</td>
                    <td style={s.td}>${cc.laborRate}/hr</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}
