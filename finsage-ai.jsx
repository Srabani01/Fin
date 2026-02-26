import { useState, useEffect, useRef, useCallback } from "react";

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
const hashPassword = async (password) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
};

const generateToken = (email) => btoa(`${email}:${Date.now()}`);

const validatePassword = (password) => {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*]/.test(password),
  };
  return checks;
};

const calculateHealthScore = (data) => {
  if (!data) return 0;
  let score = 0;
  const { income, expenses, savings, investments, debts, emergency } = data;
  if (!income || income === 0) return 0;

  // Savings ratio (30 pts)
  const savingsRatio = savings / income;
  score += Math.min(30, savingsRatio * 150);

  // Debt-to-income ratio (30 pts)
  const debtRatio = debts / income;
  if (debtRatio < 0.1) score += 30;
  else if (debtRatio < 0.2) score += 22;
  else if (debtRatio < 0.35) score += 14;
  else if (debtRatio < 0.5) score += 7;

  // Emergency fund (25 pts) — months coverage
  const monthlyExpenses = expenses || 1;
  const months = emergency / monthlyExpenses;
  if (months >= 6) score += 25;
  else if (months >= 3) score += 17;
  else if (months >= 1) score += 8;

  // Investment allocation (15 pts)
  const investRatio = investments / income;
  score += Math.min(15, investRatio * 75);

  return Math.min(100, Math.round(score));
};

const getScoreGrade = (score) => {
  if (score >= 80) return { grade: "Excellent", color: "#00f5a0", emoji: "🌟" };
  if (score >= 65) return { grade: "Good", color: "#00c9ff", emoji: "✅" };
  if (score >= 45) return { grade: "Fair", color: "#f7971e", emoji: "⚠️" };
  return { grade: "At Risk", color: "#fc466b", emoji: "🔴" };
};

// Simulated stock data (since external APIs require CORS setup)
const generateStockData = () => [
  { symbol: "NIFTY 50", price: (22450 + Math.random() * 200 - 100).toFixed(2), change: (Math.random() * 2 - 1).toFixed(2), volume: "1.2B" },
  { symbol: "SENSEX", price: (73800 + Math.random() * 400 - 200).toFixed(2), change: (Math.random() * 2 - 1).toFixed(2), volume: "890M" },
  { symbol: "NASDAQ", price: (18200 + Math.random() * 300 - 150).toFixed(2), change: (Math.random() * 3 - 1.5).toFixed(2), volume: "2.4B" },
  { symbol: "S&P 500", price: (5100 + Math.random() * 100 - 50).toFixed(2), change: (Math.random() * 2 - 1).toFixed(2), volume: "3.1B" },
  { symbol: "RELIANCE", price: (2950 + Math.random() * 80 - 40).toFixed(2), change: (Math.random() * 3 - 1).toFixed(2), volume: "12M" },
  { symbol: "TCS", price: (4100 + Math.random() * 120 - 60).toFixed(2), change: (Math.random() * 2.5 - 1).toFixed(2), volume: "8M" },
  { symbol: "INFOSYS", price: (1780 + Math.random() * 60 - 30).toFixed(2), change: (Math.random() * 2 - 0.8).toFixed(2), volume: "15M" },
  { symbol: "HDFC BANK", price: (1640 + Math.random() * 50 - 25).toFixed(2), change: (Math.random() * 1.8 - 0.7).toFixed(2), volume: "20M" },
];

// ============================================================
// STORAGE HELPERS (Simulating DB with localStorage)
// ============================================================
const DB = {
  getUsers: () => JSON.parse(localStorage.getItem("fs_users") || "{}"),
  saveUsers: (u) => localStorage.setItem("fs_users", JSON.stringify(u)),
  getProfiles: () => JSON.parse(localStorage.getItem("fs_profiles") || "{}"),
  saveProfiles: (p) => localStorage.setItem("fs_profiles", JSON.stringify(p)),
  getChats: () => JSON.parse(localStorage.getItem("fs_chats") || "{}"),
  saveChats: (c) => localStorage.setItem("fs_chats", JSON.stringify(c)),
};

// ============================================================
// STYLES
// ============================================================
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=JetBrains+Mono:wght@300;400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #050a15;
    --surface: #0c1628;
    --surface2: #112040;
    --border: rgba(0,180,255,0.12);
    --accent: #00b4ff;
    --accent2: #00f5a0;
    --accent3: #fc466b;
    --text: #e8f4ff;
    --muted: #7a9ab8;
    --gold: #f7c948;
  }

  body { font-family: 'Syne', sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; overflow-x: hidden; }

  .app { min-height: 100vh; position: relative; }

  /* Background grid */
  .app::before {
    content: '';
    position: fixed; inset: 0; z-index: 0;
    background-image: 
      linear-gradient(rgba(0,180,255,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,180,255,0.03) 1px, transparent 1px);
    background-size: 50px 50px;
    pointer-events: none;
  }

  /* Glow orbs */
  .orb1 {
    position: fixed; width: 600px; height: 600px; border-radius: 50%;
    background: radial-gradient(circle, rgba(0,180,255,0.08) 0%, transparent 70%);
    top: -200px; right: -200px; pointer-events: none; z-index: 0;
    animation: float1 8s ease-in-out infinite;
  }
  .orb2 {
    position: fixed; width: 400px; height: 400px; border-radius: 50%;
    background: radial-gradient(circle, rgba(0,245,160,0.06) 0%, transparent 70%);
    bottom: -100px; left: -100px; pointer-events: none; z-index: 0;
    animation: float2 10s ease-in-out infinite;
  }

  @keyframes float1 { 0%,100% { transform: translateY(0) } 50% { transform: translateY(30px) } }
  @keyframes float2 { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-20px) } }

  /* AUTH SCREENS */
  .auth-container {
    position: relative; z-index: 1;
    display: flex; align-items: center; justify-content: center;
    min-height: 100vh; padding: 20px;
  }

  .auth-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 48px 40px;
    width: 100%; max-width: 440px;
    box-shadow: 0 0 80px rgba(0,180,255,0.08), 0 40px 80px rgba(0,0,0,0.5);
    animation: slideUp 0.5s ease;
  }

  @keyframes slideUp { from { opacity:0; transform:translateY(30px) } to { opacity:1; transform:translateY(0) } }

  .logo {
    display: flex; align-items: center; gap: 12px;
    margin-bottom: 32px;
  }
  .logo-icon {
    width: 44px; height: 44px; border-radius: 12px;
    background: linear-gradient(135deg, var(--accent), var(--accent2));
    display: flex; align-items: center; justify-content: center;
    font-size: 20px; box-shadow: 0 0 20px rgba(0,180,255,0.4);
  }
  .logo-text { font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
  .logo-text span { color: var(--accent); }

  .auth-title { font-size: 26px; font-weight: 700; margin-bottom: 6px; }
  .auth-sub { color: var(--muted); font-size: 14px; margin-bottom: 28px; font-family: 'JetBrains Mono', monospace; }

  .input-group { margin-bottom: 16px; }
  .input-label { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; display: block; }
  
  .input-field {
    width: 100%; padding: 12px 16px;
    background: rgba(0,180,255,0.05);
    border: 1px solid var(--border);
    border-radius: 10px;
    color: var(--text);
    font-family: 'JetBrains Mono', monospace;
    font-size: 14px;
    transition: all 0.2s;
    outline: none;
  }
  .input-field:focus {
    border-color: var(--accent);
    background: rgba(0,180,255,0.08);
    box-shadow: 0 0 0 3px rgba(0,180,255,0.1);
  }
  .input-field::placeholder { color: var(--muted); }

  .password-checks { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px; }
  .check-pill {
    font-size: 11px; font-family: 'JetBrains Mono', monospace;
    padding: 3px 8px; border-radius: 20px;
    transition: all 0.3s;
  }
  .check-pill.pass { background: rgba(0,245,160,0.15); color: var(--accent2); border: 1px solid rgba(0,245,160,0.3); }
  .check-pill.fail { background: rgba(255,255,255,0.05); color: var(--muted); border: 1px solid rgba(255,255,255,0.08); }

  .btn-primary {
    width: 100%; padding: 14px;
    background: linear-gradient(135deg, var(--accent), #0080cc);
    border: none; border-radius: 10px;
    color: white; font-family: 'Syne', sans-serif;
    font-size: 15px; font-weight: 700; letter-spacing: 0.5px;
    cursor: pointer; transition: all 0.3s;
    margin-top: 8px; position: relative; overflow: hidden;
  }
  .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(0,180,255,0.4); }
  .btn-primary:active { transform: translateY(0); }
  .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

  .auth-switch { text-align: center; margin-top: 20px; font-size: 14px; color: var(--muted); }
  .auth-switch button { background: none; border: none; color: var(--accent); cursor: pointer; font-weight: 600; font-family: 'Syne', sans-serif; }

  .error-msg { background: rgba(252,70,107,0.1); border: 1px solid rgba(252,70,107,0.3); color: #fc466b; border-radius: 8px; padding: 10px 14px; font-size: 13px; margin-bottom: 16px; font-family: 'JetBrains Mono', monospace; }

  /* DASHBOARD */
  .dashboard { position: relative; z-index: 1; display: flex; min-height: 100vh; }

  .sidebar {
    width: 240px; min-height: 100vh;
    background: var(--surface);
    border-right: 1px solid var(--border);
    display: flex; flex-direction: column;
    padding: 24px 0; position: fixed; left: 0; top: 0; bottom: 0;
    z-index: 10;
  }

  .sidebar-logo { padding: 0 20px 24px; border-bottom: 1px solid var(--border); margin-bottom: 16px; }
  
  .nav-item {
    display: flex; align-items: center; gap: 12px;
    padding: 12px 20px; cursor: pointer;
    color: var(--muted); font-size: 14px; font-weight: 600;
    transition: all 0.2s; border-left: 3px solid transparent;
    margin-bottom: 2px;
  }
  .nav-item:hover { color: var(--text); background: rgba(0,180,255,0.05); }
  .nav-item.active { color: var(--accent); background: rgba(0,180,255,0.08); border-left-color: var(--accent); }
  .nav-item .nav-icon { font-size: 16px; }

  .sidebar-bottom { margin-top: auto; padding: 16px 20px; border-top: 1px solid var(--border); }
  .user-chip {
    display: flex; align-items: center; gap: 10px;
    margin-bottom: 12px;
  }
  .user-avatar {
    width: 34px; height: 34px; border-radius: 50%;
    background: linear-gradient(135deg, var(--accent), var(--accent2));
    display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 700; color: var(--bg);
  }
  .user-name { font-size: 13px; font-weight: 600; }
  .user-email { font-size: 11px; color: var(--muted); font-family: 'JetBrains Mono', monospace; }

  .btn-logout {
    width: 100%; padding: 9px;
    background: rgba(252,70,107,0.1);
    border: 1px solid rgba(252,70,107,0.2);
    border-radius: 8px; color: #fc466b;
    font-family: 'Syne', sans-serif; font-size: 13px; font-weight: 600;
    cursor: pointer; transition: all 0.2s;
  }
  .btn-logout:hover { background: rgba(252,70,107,0.2); }

  .main-content { margin-left: 240px; flex: 1; padding: 32px; max-width: 1200px; }

  .page-header { margin-bottom: 32px; }
  .page-title { font-size: 28px; font-weight: 800; }
  .page-sub { color: var(--muted); font-size: 14px; margin-top: 4px; font-family: 'JetBrains Mono', monospace; }

  /* CARDS */
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px; padding: 24px;
    transition: border-color 0.2s;
  }
  .card:hover { border-color: rgba(0,180,255,0.25); }
  .card-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--muted); margin-bottom: 12px; }

  .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px; }
  .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; margin-bottom: 24px; }

  /* SCORE CIRCLE */
  .score-display { text-align: center; padding: 8px 0; }
  .score-ring { position: relative; width: 160px; height: 160px; margin: 0 auto 16px; }
  .score-ring svg { transform: rotate(-90deg); }
  .score-value { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .score-number { font-size: 42px; font-weight: 800; line-height: 1; }
  .score-label { font-size: 11px; color: var(--muted); font-family: 'JetBrains Mono', monospace; margin-top: 2px; }
  .score-grade { font-size: 18px; font-weight: 700; margin-bottom: 4px; }

  /* STAT CARDS */
  .stat-card { padding: 20px; }
  .stat-value { font-size: 24px; font-weight: 800; font-family: 'JetBrains Mono', monospace; }
  .stat-change { font-size: 12px; font-family: 'JetBrains Mono', monospace; margin-top: 4px; }
  .positive { color: var(--accent2); }
  .negative { color: var(--accent3); }

  /* STOCK TICKER */
  .ticker-bar {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 10px; padding: 12px 20px; margin-bottom: 24px;
    overflow: hidden; position: relative;
  }
  .ticker-track { display: flex; gap: 40px; animation: ticker 25s linear infinite; width: max-content; }
  .ticker-track:hover { animation-play-state: paused; }
  @keyframes ticker { from { transform: translateX(0) } to { transform: translateX(-50%) } }
  .ticker-item { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
  .ticker-sym { font-size: 12px; font-weight: 700; color: var(--muted); font-family: 'JetBrains Mono', monospace; }
  .ticker-price { font-size: 13px; font-weight: 600; font-family: 'JetBrains Mono', monospace; }
  .ticker-chg { font-size: 11px; font-family: 'JetBrains Mono', monospace; padding: 2px 6px; border-radius: 4px; }
  .ticker-chg.up { background: rgba(0,245,160,0.12); color: var(--accent2); }
  .ticker-chg.down { background: rgba(252,70,107,0.12); color: var(--accent3); }

  /* STOCK TABLE */
  .stock-table { width: 100%; border-collapse: collapse; }
  .stock-table th { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); }
  .stock-table td { padding: 12px; font-family: 'JetBrains Mono', monospace; font-size: 13px; border-bottom: 1px solid rgba(0,180,255,0.06); }
  .stock-table tr:hover td { background: rgba(0,180,255,0.03); }

  /* FINANCIAL FORM */
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .input-wrapper { position: relative; }
  .input-prefix { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--muted); font-family: 'JetBrains Mono', monospace; font-size: 13px; }
  .input-field.with-prefix { padding-left: 28px; }

  /* CHATBOT */
  .chat-container { display: flex; flex-direction: column; height: 600px; }
  .chat-messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
  .chat-messages::-webkit-scrollbar { width: 4px; }
  .chat-messages::-webkit-scrollbar-track { background: transparent; }
  .chat-messages::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }

  .msg { max-width: 80%; animation: msgIn 0.3s ease; }
  @keyframes msgIn { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:translateY(0) } }
  .msg.user { align-self: flex-end; }
  .msg.ai { align-self: flex-start; }

  .msg-bubble {
    padding: 12px 16px; border-radius: 16px;
    font-size: 14px; line-height: 1.6;
  }
  .msg.user .msg-bubble {
    background: linear-gradient(135deg, var(--accent), #0080cc);
    color: white; border-bottom-right-radius: 4px;
  }
  .msg.ai .msg-bubble {
    background: var(--surface2); border: 1px solid var(--border);
    color: var(--text); border-bottom-left-radius: 4px;
    white-space: pre-wrap;
  }
  .msg-time { font-size: 10px; color: var(--muted); margin-top: 4px; font-family: 'JetBrains Mono', monospace; }
  .msg.user .msg-time { text-align: right; }

  .chat-input-area {
    display: flex; gap: 12px; padding: 16px;
    border-top: 1px solid var(--border);
  }
  .chat-input {
    flex: 1; padding: 12px 16px;
    background: var(--surface2); border: 1px solid var(--border);
    border-radius: 10px; color: var(--text);
    font-family: 'Syne', sans-serif; font-size: 14px;
    outline: none; transition: all 0.2s; resize: none;
  }
  .chat-input:focus { border-color: var(--accent); }
  .chat-input::placeholder { color: var(--muted); }

  .btn-send {
    padding: 12px 20px;
    background: linear-gradient(135deg, var(--accent), #0080cc);
    border: none; border-radius: 10px; color: white;
    font-family: 'Syne', sans-serif; font-size: 14px; font-weight: 700;
    cursor: pointer; transition: all 0.2s; white-space: nowrap;
  }
  .btn-send:hover { transform: translateY(-1px); box-shadow: 0 4px 15px rgba(0,180,255,0.4); }
  .btn-send:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

  .typing-indicator { display: flex; gap: 4px; align-items: center; padding: 12px 16px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); animation: blink 1.4s infinite; }
  .dot:nth-child(2) { animation-delay: 0.2s; }
  .dot:nth-child(3) { animation-delay: 0.4s; }
  @keyframes blink { 0%,80%,100% { opacity:0.2 } 40% { opacity:1 } }

  /* PROGRESS BARS */
  .progress-bar { height: 6px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden; margin-top: 6px; }
  .progress-fill { height: 100%; border-radius: 3px; transition: width 1s ease; }

  /* METRIC ROWS */
  .metric-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid rgba(0,180,255,0.06); }
  .metric-row:last-child { border-bottom: none; }
  .metric-label { font-size: 13px; color: var(--muted); }
  .metric-value { font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 600; }

  /* ALERT BARS */
  .alert { border-radius: 10px; padding: 12px 16px; font-size: 13px; margin-bottom: 12px; }
  .alert.info { background: rgba(0,180,255,0.08); border: 1px solid rgba(0,180,255,0.2); color: var(--accent); }
  .alert.warn { background: rgba(247,201,72,0.08); border: 1px solid rgba(247,201,72,0.2); color: var(--gold); }
  .alert.danger { background: rgba(252,70,107,0.08); border: 1px solid rgba(252,70,107,0.2); color: var(--accent3); }

  .btn-save {
    padding: 12px 28px;
    background: linear-gradient(135deg, var(--accent2), #00a870);
    border: none; border-radius: 10px; color: var(--bg);
    font-family: 'Syne', sans-serif; font-size: 15px; font-weight: 700;
    cursor: pointer; transition: all 0.3s; margin-top: 16px;
  }
  .btn-save:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(0,245,160,0.3); }
  .btn-save:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

  .success-toast {
    position: fixed; bottom: 24px; right: 24px; z-index: 100;
    background: rgba(0,245,160,0.15); border: 1px solid rgba(0,245,160,0.4);
    color: var(--accent2); padding: 14px 20px; border-radius: 12px;
    font-size: 14px; font-weight: 600;
    animation: toastIn 0.3s ease;
    box-shadow: 0 8px 30px rgba(0,0,0,0.3);
  }
  @keyframes toastIn { from { opacity:0; transform:translateY(20px) } to { opacity:1; transform:translateY(0) } }

  /* QUICK INSIGHTS */
  .insight-card {
    border-left: 3px solid var(--accent);
    background: rgba(0,180,255,0.04);
    border-radius: 0 10px 10px 0;
    padding: 14px 16px;
    margin-bottom: 10px;
  }
  .insight-card h4 { font-size: 13px; font-weight: 700; margin-bottom: 4px; }
  .insight-card p { font-size: 12px; color: var(--muted); line-height: 1.5; }

  /* RESPONSIVE */
  @media (max-width: 900px) {
    .sidebar { width: 60px; }
    .sidebar-logo, .nav-label, .user-chip .user-info, .sidebar-bottom .btn-logout { display: none; }
    .main-content { margin-left: 60px; padding: 20px; }
    .grid-4 { grid-template-columns: 1fr 1fr; }
    .grid-2 { grid-template-columns: 1fr; }
  }

  .pulse { animation: pulse 2s infinite; }
  @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.5 } }

  .badge {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 3px 8px; border-radius: 20px;
    font-size: 11px; font-weight: 700; font-family: 'JetBrains Mono', monospace;
  }
  .badge.live { background: rgba(0,245,160,0.15); color: var(--accent2); border: 1px solid rgba(0,245,160,0.3); }
`;

// ============================================================
// COMPONENTS
// ============================================================

function ScoreRing({ score }) {
  const { grade, color, emoji } = getScoreGrade(score);
  const r = 68, cx = 80, cy = 80;
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;

  return (
    <div className="score-display">
      <div className="score-ring">
        <svg width="160" height="160" viewBox="0 0 160 160">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
          <circle
            cx={cx} cy={cy} r={r} fill="none"
            stroke={color} strokeWidth="10"
            strokeDasharray={`${dash} ${circumference}`}
            strokeLinecap="round"
            style={{ transition: "stroke-dasharray 1s ease, stroke 0.5s" }}
          />
        </svg>
        <div className="score-value">
          <div className="score-number" style={{ color }}>{score}</div>
          <div className="score-label">/100</div>
        </div>
      </div>
      <div className="score-grade" style={{ color }}>{emoji} {grade}</div>
    </div>
  );
}

function TickerBar({ stocks }) {
  const doubled = [...stocks, ...stocks];
  return (
    <div className="ticker-bar">
      <div className="ticker-track">
        {doubled.map((s, i) => {
          const up = parseFloat(s.change) >= 0;
          return (
            <div className="ticker-item" key={i}>
              <span className="ticker-sym">{s.symbol}</span>
              <span className="ticker-price">₹{Number(s.price).toLocaleString()}</span>
              <span className={`ticker-chg ${up ? "up" : "down"}`}>{up ? "▲" : "▼"}{Math.abs(s.change)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// MAIN APP
// ============================================================
export default function FinSageAI() {
  const [screen, setScreen] = useState("login"); // login | signup | dashboard
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const [stocks, setStocks] = useState(generateStockData());
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Form states
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [signupForm, setSignupForm] = useState({ name: "", email: "", password: "" });
  const [financialData, setFinancialData] = useState({
    income: "", expenses: "", savings: "", investments: "", debts: "", emergency: ""
  });

  const score = calculateHealthScore({
    income: parseFloat(financialData.income) || 0,
    expenses: parseFloat(financialData.expenses) || 0,
    savings: parseFloat(financialData.savings) || 0,
    investments: parseFloat(financialData.investments) || 0,
    debts: parseFloat(financialData.debts) || 0,
    emergency: parseFloat(financialData.emergency) || 0,
  });

  // Stock refresh
  useEffect(() => {
    const interval = setInterval(() => setStocks(generateStockData()), 5000);
    return () => clearInterval(interval);
  }, []);

  // Scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  // ---- AUTH ----
  const handleSignup = async () => {
    setError("");
    const { name, email, password } = signupForm;
    if (!name || !email || !password) { setError("All fields are required."); return; }
    const checks = validatePassword(password);
    if (!Object.values(checks).every(Boolean)) { setError("Password does not meet requirements."); return; }

    const users = DB.getUsers();
    if (users[email]) { setError("Email already registered."); return; }

    const hashed = await hashPassword(password);
    users[email] = { name, email, password: hashed, createdAt: new Date().toISOString() };
    DB.saveUsers(users);

    const token = generateToken(email);
    const user = { name, email, token };
    setCurrentUser(user);
    setScreen("dashboard");

    // Init chat
    const chats = DB.getChats();
    chats[email] = [{ role: "ai", content: `Welcome to FinSage AI, ${name}! 👋\n\nI'm your personal financial intelligence assistant. Start by entering your financial data in the Profile tab, and I'll give you personalized insights.\n\nYou can ask me things like:\n• "How is my financial health?"\n• "Am I saving enough?"\n• "Am I at financial risk?"`, time: new Date().toLocaleTimeString() }];
    DB.saveChats(chats);
    setChatMessages(chats[email]);
  };

  const handleLogin = async () => {
    setError("");
    const { email, password } = loginForm;
    if (!email || !password) { setError("All fields are required."); return; }

    const users = DB.getUsers();
    if (!users[email]) { setError("No account found with this email."); return; }

    const hashed = await hashPassword(password);
    if (users[email].password !== hashed) { setError("Incorrect password."); return; }

    const user = { name: users[email].name, email, token: generateToken(email) };
    setCurrentUser(user);

    // Load financial data
    const profiles = DB.getProfiles();
    if (profiles[email]) {
      setFinancialData(profiles[email]);
    }

    // Load chat history
    const chats = DB.getChats();
    if (chats[email]) {
      setChatMessages(chats[email]);
    } else {
      const initMsg = [{ role: "ai", content: `Welcome back, ${user.name}! 👋\n\nYour financial data has been loaded. I'm ready to help you with personalized financial insights.`, time: new Date().toLocaleTimeString() }];
      chats[email] = initMsg;
      DB.saveChats(chats);
      setChatMessages(initMsg);
    }

    setScreen("dashboard");
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setFinancialData({ income: "", expenses: "", savings: "", investments: "", debts: "", emergency: "" });
    setChatMessages([]);
    setScreen("login");
    setActiveTab("overview");
  };

  // ---- FINANCIAL DATA ----
  const handleSaveFinancial = () => {
    setSaving(true);
    const profiles = DB.getProfiles();
    profiles[currentUser.email] = financialData;
    DB.saveProfiles(profiles);
    setTimeout(() => {
      setSaving(false);
      showToast("✅ Financial profile saved successfully!");
    }, 600);
  };

  // ---- CHATBOT ----
  const buildSystemPrompt = () => {
    const fd = financialData;
    const income = parseFloat(fd.income) || 0;
    const expenses = parseFloat(fd.expenses) || 0;
    const savings = parseFloat(fd.savings) || 0;
    const investments = parseFloat(fd.investments) || 0;
    const debts = parseFloat(fd.debts) || 0;
    const emergency = parseFloat(fd.emergency) || 0;
    const monthsCoverage = expenses > 0 ? (emergency / expenses).toFixed(1) : "N/A";
    const debtRatio = income > 0 ? ((debts / income) * 100).toFixed(1) : "N/A";
    const savingsRatio = income > 0 ? ((savings / income) * 100).toFixed(1) : "N/A";

    return `You are FinSage AI, an expert financial intelligence assistant. You have access to the user's complete financial profile:

USER: ${currentUser?.name}
FINANCIAL HEALTH SCORE: ${score}/100
GRADE: ${getScoreGrade(score).grade}

FINANCIAL DATA:
- Monthly Income: ₹${income.toLocaleString()}
- Monthly Expenses: ₹${expenses.toLocaleString()}
- Savings: ₹${savings.toLocaleString()} (${savingsRatio}% of income)
- Investments: ₹${investments.toLocaleString()}
- Debts: ₹${debts.toLocaleString()} (${debtRatio}% of income)
- Emergency Fund: ₹${emergency.toLocaleString()} (${monthsCoverage} months coverage)

MARKET DATA: NIFTY ~22,400 | SENSEX ~73,800 | NASDAQ ~18,200 | S&P 500 ~5,100

INSTRUCTIONS:
- Be concise but insightful. Use bullet points for clarity.
- Always reference the user's actual numbers when relevant.
- Provide specific, actionable advice.
- Flag risks clearly but constructively.
- If financial data is missing/zero, encourage them to fill their profile.
- Use Indian financial context (₹, SIP, FD, PPF, EPF, etc.) when relevant.
- Keep responses under 200 words unless a detailed analysis is requested.`;
  };

  const sendMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = { role: "user", content: chatInput.trim(), time: new Date().toLocaleTimeString() };
    const newMessages = [...chatMessages, userMsg];
    setChatMessages(newMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      // Build conversation for API
      const apiMessages = newMessages.map(m => ({
        role: m.role === "ai" ? "assistant" : "user",
        content: m.content
      }));

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: buildSystemPrompt(),
          messages: apiMessages,
        }),
      });

      const data = await response.json();
      const aiText = data.content?.[0]?.text || "I'm having trouble connecting. Please try again.";

      const aiMsg = { role: "ai", content: aiText, time: new Date().toLocaleTimeString() };
      const finalMessages = [...newMessages, aiMsg];
      setChatMessages(finalMessages);

      // Save to DB
      const chats = DB.getChats();
      chats[currentUser.email] = finalMessages;
      DB.saveChats(chats);
    } catch (e) {
      const errMsg = { role: "ai", content: "⚠️ Connection error. Please check your network and try again.", time: new Date().toLocaleTimeString() };
      setChatMessages(prev => [...prev, errMsg]);
    }
    setChatLoading(false);
  };

  const pwChecks = validatePassword(signupForm.password);

  // ============================================================
  // RENDER
  // ============================================================

  if (screen === "login" || screen === "signup") {
    return (
      <>
        <style>{styles}</style>
        <div className="app">
          <div className="orb1" /><div className="orb2" />
          <div className="auth-container">
            <div className="auth-card">
              <div className="logo">
                <div className="logo-icon">💎</div>
                <div className="logo-text">Fin<span>Sage</span> AI</div>
              </div>

              {screen === "login" ? (
                <>
                  <div className="auth-title">Welcome back</div>
                  <div className="auth-sub">→ Sign in to your financial dashboard</div>
                  {error && <div className="error-msg">{error}</div>}
                  <div className="input-group">
                    <label className="input-label">Email</label>
                    <input className="input-field" type="email" placeholder="you@example.com"
                      value={loginForm.email} onChange={e => setLoginForm(p => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Password</label>
                    <input className="input-field" type="password" placeholder="••••••••"
                      value={loginForm.password} onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))}
                      onKeyDown={e => e.key === "Enter" && handleLogin()} />
                  </div>
                  <button className="btn-primary" onClick={handleLogin}>Sign In →</button>
                  <div className="auth-switch">No account? <button onClick={() => { setScreen("signup"); setError(""); }}>Create one</button></div>
                </>
              ) : (
                <>
                  <div className="auth-title">Create account</div>
                  <div className="auth-sub">→ Start your financial intelligence journey</div>
                  {error && <div className="error-msg">{error}</div>}
                  <div className="input-group">
                    <label className="input-label">Full Name</label>
                    <input className="input-field" placeholder="Rahul Sharma"
                      value={signupForm.name} onChange={e => setSignupForm(p => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Email</label>
                    <input className="input-field" type="email" placeholder="you@example.com"
                      value={signupForm.email} onChange={e => setSignupForm(p => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Password</label>
                    <input className="input-field" type="password" placeholder="Min 8 chars"
                      value={signupForm.password} onChange={e => setSignupForm(p => ({ ...p, password: e.target.value }))} />
                    <div className="password-checks">
                      {[["length","8+ chars"],["upper","A-Z"],["lower","a-z"],["number","0-9"],["special","!@#"]].map(([k,l]) => (
                        <span key={k} className={`check-pill ${pwChecks[k] ? "pass" : "fail"}`}>{pwChecks[k] ? "✓" : "·"} {l}</span>
                      ))}
                    </div>
                  </div>
                  <button className="btn-primary" onClick={handleSignup}>Create Account →</button>
                  <div className="auth-switch">Have an account? <button onClick={() => { setScreen("login"); setError(""); }}>Sign in</button></div>
                </>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // ---- DASHBOARD ----
  const fd = {
    income: parseFloat(financialData.income) || 0,
    expenses: parseFloat(financialData.expenses) || 0,
    savings: parseFloat(financialData.savings) || 0,
    investments: parseFloat(financialData.investments) || 0,
    debts: parseFloat(financialData.debts) || 0,
    emergency: parseFloat(financialData.emergency) || 0,
  };
  const monthsCoverage = fd.expenses > 0 ? (fd.emergency / fd.expenses).toFixed(1) : "—";
  const debtRatio = fd.income > 0 ? ((fd.debts / fd.income) * 100).toFixed(1) : "—";
  const savingsRate = fd.income > 0 ? ((fd.savings / fd.income) * 100).toFixed(1) : "—";
  const { grade, color } = getScoreGrade(score);

  const navItems = [
    { id: "overview", icon: "📊", label: "Overview" },
    { id: "profile", icon: "💾", label: "Profile" },
    { id: "stocks", icon: "📈", label: "Markets" },
    { id: "chat", icon: "🤖", label: "AI Chat" },
  ];

  return (
    <>
      <style>{styles}</style>
      <div className="app">
        <div className="orb1" /><div className="orb2" />
        {toast && <div className="success-toast">{toast}</div>}

        <div className="dashboard">
          {/* SIDEBAR */}
          <aside className="sidebar">
            <div className="sidebar-logo">
              <div className="logo">
                <div className="logo-icon" style={{ width: 36, height: 36, fontSize: 16 }}>💎</div>
                <div className="logo-text" style={{ fontSize: 18 }}>Fin<span>Sage</span> AI</div>
              </div>
            </div>

            {navItems.map(n => (
              <div key={n.id} className={`nav-item ${activeTab === n.id ? "active" : ""}`} onClick={() => setActiveTab(n.id)}>
                <span className="nav-icon">{n.icon}</span>
                <span className="nav-label">{n.label}</span>
              </div>
            ))}

            <div className="sidebar-bottom">
              <div className="user-chip">
                <div className="user-avatar">{currentUser?.name?.[0]?.toUpperCase()}</div>
                <div className="user-info">
                  <div className="user-name">{currentUser?.name}</div>
                  <div className="user-email">{currentUser?.email}</div>
                </div>
              </div>
              <button className="btn-logout" onClick={handleLogout}>Sign Out</button>
            </div>
          </aside>

          {/* MAIN */}
          <main className="main-content">

            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <>
                <div className="page-header">
                  <div className="page-title">Financial Overview</div>
                  <div className="page-sub">→ Your complete financial health at a glance</div>
                </div>

                <TickerBar stocks={stocks} />

                <div className="grid-4">
                  {[
                    { label: "Monthly Income", value: `₹${fd.income.toLocaleString()}`, sub: "Gross income", color: "var(--accent2)" },
                    { label: "Monthly Expenses", value: `₹${fd.expenses.toLocaleString()}`, sub: `${fd.income > 0 ? ((fd.expenses/fd.income)*100).toFixed(0) : 0}% of income`, color: "var(--accent3)" },
                    { label: "Total Savings", value: `₹${fd.savings.toLocaleString()}`, sub: `${savingsRate}% savings rate`, color: "var(--gold)" },
                    { label: "Investments", value: `₹${fd.investments.toLocaleString()}`, sub: "Deployed capital", color: "var(--accent)" },
                  ].map((s, i) => (
                    <div className="card stat-card" key={i}>
                      <div className="card-title">{s.label}</div>
                      <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
                      <div className="stat-change" style={{ color: "var(--muted)" }}>{s.sub}</div>
                    </div>
                  ))}
                </div>

                <div className="grid-2">
                  <div className="card">
                    <div className="card-title">Financial Health Score</div>
                    <ScoreRing score={score} />
                    <div style={{ marginTop: 20 }}>
                      {[
                        { label: "Savings Rate", val: savingsRate + "%", pct: Math.min(100, (fd.savings/fd.income)*300) || 0, color: "var(--accent2)" },
                        { label: "Emergency Coverage", val: monthsCoverage + " mo", pct: Math.min(100, (parseFloat(monthsCoverage)||0)/6*100), color: "var(--accent)" },
                        { label: "Debt Exposure", val: debtRatio + "%", pct: Math.min(100, parseFloat(debtRatio)||0), color: debtRatio > 30 ? "var(--accent3)" : "var(--gold)" },
                      ].map(b => (
                        <div key={b.label} style={{ marginBottom: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
                            <span>{b.label}</span><span style={{ fontFamily: "JetBrains Mono", color: "var(--text)" }}>{b.val}</span>
                          </div>
                          <div className="progress-bar"><div className="progress-fill" style={{ width: b.pct + "%", background: b.color }} /></div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="card">
                    <div className="card-title">Financial Breakdown</div>
                    <div className="metric-row"><span className="metric-label">Monthly Income</span><span className="metric-value" style={{color:"var(--accent2)"}}>₹{fd.income.toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Monthly Expenses</span><span className="metric-value" style={{color:"var(--accent3)"}}>₹{fd.expenses.toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Net Cash Flow</span><span className="metric-value" style={{color: fd.income-fd.expenses>=0?"var(--accent2)":"var(--accent3)"}}>₹{(fd.income-fd.expenses).toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Total Savings</span><span className="metric-value">₹{fd.savings.toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Investments</span><span className="metric-value" style={{color:"var(--accent)"}}>₹{fd.investments.toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Total Debts</span><span className="metric-value" style={{color:"var(--accent3)"}}>₹{fd.debts.toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Emergency Fund</span><span className="metric-value" style={{color:"var(--gold)"}}>₹{fd.emergency.toLocaleString()}</span></div>
                    <div className="metric-row"><span className="metric-label">Emergency Coverage</span><span className="metric-value">{monthsCoverage} months</span></div>
                    <div className="metric-row"><span className="metric-label">Debt-to-Income</span><span className="metric-value" style={{color: parseFloat(debtRatio)>35?"var(--accent3)":"var(--text)"}}>{debtRatio}%</span></div>
                  </div>
                </div>

                <div className="card">
                  <div className="card-title">AI Insights</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                    {score < 40 && <div className="insight-card" style={{borderColor:"var(--accent3)"}}><h4 style={{color:"var(--accent3)"}}>⚠️ High Risk</h4><p>Your financial health needs immediate attention. Focus on reducing debts and building an emergency fund.</p></div>}
                    {parseFloat(debtRatio) > 35 && <div className="insight-card" style={{borderColor:"var(--accent3)"}}><h4 style={{color:"var(--accent3)"}}>💳 Debt Alert</h4><p>Debt-to-income ratio is {debtRatio}%. Target below 30% for financial stability.</p></div>}
                    {parseFloat(monthsCoverage) < 3 && fd.expenses > 0 && <div className="insight-card" style={{borderColor:"var(--gold)"}}><h4 style={{color:"var(--gold)"}}>🛡️ Emergency Fund</h4><p>Only {monthsCoverage} months coverage. Build to 6 months for security.</p></div>}
                    {parseFloat(savingsRate) < 20 && fd.income > 0 && <div className="insight-card" style={{borderColor:"var(--gold)"}}><h4 style={{color:"var(--gold)"}}>💰 Save More</h4><p>Savings rate is {savingsRate}%. Aim for 20%+ to build long-term wealth.</p></div>}
                    {score >= 65 && <div className="insight-card" style={{borderColor:"var(--accent2)"}}><h4 style={{color:"var(--accent2)"}}>✅ {grade}</h4><p>Your financial health score is {score}/100. Keep up the excellent work!</p></div>}
                    {fd.investments === 0 && fd.income > 0 && <div className="insight-card" style={{borderColor:"var(--accent)"}}><h4 style={{color:"var(--accent)"}}>📈 Start Investing</h4><p>No investments recorded. Consider SIP, mutual funds, or FD to grow wealth.</p></div>}
                    {!fd.income && <div className="insight-card"><h4>👋 Get Started</h4><p>Enter your financial data in the Profile tab to unlock personalized AI insights.</p></div>}
                  </div>
                </div>
              </>
            )}

            {/* PROFILE TAB */}
            {activeTab === "profile" && (
              <>
                <div className="page-header">
                  <div className="page-title">Financial Profile</div>
                  <div className="page-sub">→ Your data is encrypted and stored securely</div>
                </div>

                <div className="grid-2">
                  <div className="card">
                    <div className="card-title" style={{ marginBottom: 20 }}>Monthly Financials</div>
                    <div className="form-grid">
                      {[
                        { key: "income", label: "Monthly Income" },
                        { key: "expenses", label: "Monthly Expenses" },
                        { key: "savings", label: "Total Savings" },
                        { key: "investments", label: "Investments" },
                        { key: "debts", label: "Total Debts" },
                        { key: "emergency", label: "Emergency Fund" },
                      ].map(f => (
                        <div key={f.key} className="input-group">
                          <label className="input-label">{f.label}</label>
                          <div className="input-wrapper">
                            <span className="input-prefix">₹</span>
                            <input
                              className="input-field with-prefix"
                              type="number" placeholder="0"
                              value={financialData[f.key]}
                              onChange={e => setFinancialData(p => ({ ...p, [f.key]: e.target.value }))}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <button className="btn-save" onClick={handleSaveFinancial} disabled={saving}>
                      {saving ? "Saving..." : "💾 Save Profile"}
                    </button>
                  </div>

                  <div>
                    <div className="card" style={{ marginBottom: 16 }}>
                      <div className="card-title">Live Score Preview</div>
                      <ScoreRing score={score} />
                    </div>
                    <div className="card">
                      <div className="card-title">Score Factors</div>
                      {[
                        { label: "Savings Ratio", target: "≥20%", current: savingsRate + "%", ok: parseFloat(savingsRate) >= 20 },
                        { label: "Debt Ratio", target: "<30%", current: debtRatio + "%", ok: parseFloat(debtRatio) < 30 },
                        { label: "Emergency Fund", target: "≥6mo", current: monthsCoverage + "mo", ok: parseFloat(monthsCoverage) >= 6 },
                        { label: "Investment Rate", target: "≥10%", current: fd.income > 0 ? ((fd.investments/fd.income)*100).toFixed(1)+"%" : "—", ok: fd.income > 0 && (fd.investments/fd.income) >= 0.1 },
                      ].map(f => (
                        <div className="metric-row" key={f.label}>
                          <div>
                            <div className="metric-label">{f.label}</div>
                            <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "JetBrains Mono" }}>Target: {f.target}</div>
                          </div>
                          <span style={{ color: f.ok ? "var(--accent2)" : "var(--accent3)", fontFamily: "JetBrains Mono", fontSize: 14, fontWeight: 600 }}>
                            {f.ok ? "✓ " : "✗ "}{f.current}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* MARKETS TAB */}
            {activeTab === "stocks" && (
              <>
                <div className="page-header">
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
                    <div className="page-title">Market Intelligence</div>
                    <span className="badge live"><span className="pulse">●</span> LIVE</span>
                  </div>
                  <div className="page-sub">→ Auto-refreshes every 5 seconds with simulated market data</div>
                </div>

                <TickerBar stocks={stocks} />

                <div className="grid-2" style={{ marginBottom: 24 }}>
                  {stocks.slice(0, 4).map((s, i) => {
                    const up = parseFloat(s.change) >= 0;
                    return (
                      <div className="card" key={i}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <div>
                            <div className="card-title">{s.symbol}</div>
                            <div style={{ fontSize: 28, fontWeight: 800, fontFamily: "JetBrains Mono", color: up ? "var(--accent2)" : "var(--accent3)" }}>
                              ₹{Number(s.price).toLocaleString()}
                            </div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: 20, marginBottom: 4 }}>{up ? "📈" : "📉"}</div>
                            <span className={`ticker-chg ${up ? "up" : "down"}`} style={{ fontSize: 14, padding: "5px 10px" }}>
                              {up ? "▲" : "▼"} {Math.abs(s.change)}%
                            </span>
                          </div>
                        </div>
                        <div style={{ marginTop: 12, display: "flex", gap: 16, fontSize: 12, color: "var(--muted)", fontFamily: "JetBrains Mono" }}>
                          <span>Vol: {s.volume}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="card">
                  <div className="card-title">All Market Data</div>
                  <table className="stock-table">
                    <thead>
                      <tr>
                        <th>Symbol</th><th>Price</th><th>Change %</th><th>Volume</th><th>Signal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stocks.map((s, i) => {
                        const up = parseFloat(s.change) >= 0;
                        return (
                          <tr key={i}>
                            <td style={{ fontWeight: 700, color: "var(--text)" }}>{s.symbol}</td>
                            <td>₹{Number(s.price).toLocaleString()}</td>
                            <td className={up ? "positive" : "negative"}>{up ? "▲" : "▼"} {Math.abs(s.change)}%</td>
                            <td style={{ color: "var(--muted)" }}>{s.volume}</td>
                            <td><span className={`badge ${up ? "live" : ""}`} style={up ? {} : {background:"rgba(252,70,107,0.12)",color:"var(--accent3)",border:"1px solid rgba(252,70,107,0.3)"}}>{up ? "BUY" : "WATCH"}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* CHAT TAB */}
            {activeTab === "chat" && (
              <>
                <div className="page-header">
                  <div className="page-title">AI Financial Advisor</div>
                  <div className="page-sub">→ Powered by Claude • Context-aware • Knows your financial profile</div>
                </div>

                <div className="card" style={{ padding: 0 }}>
                  <div className="chat-container">
                    <div className="chat-messages">
                      {chatMessages.map((m, i) => (
                        <div key={i} className={`msg ${m.role === "user" ? "user" : "ai"}`}>
                          {m.role === "ai" && (
                            <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontFamily: "JetBrains Mono", display: "flex", alignItems: "center", gap: 6 }}>
                              <span style={{ fontSize: 16 }}>💎</span> FinSage AI
                            </div>
                          )}
                          <div className="msg-bubble">{m.content}</div>
                          <div className="msg-time">{m.time}</div>
                        </div>
                      ))}

                      {chatLoading && (
                        <div className="msg ai">
                          <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4, fontFamily: "JetBrains Mono" }}>💎 FinSage AI</div>
                          <div className="msg-bubble">
                            <div className="typing-indicator">
                              <div className="dot" /><div className="dot" /><div className="dot" />
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <div style={{ padding: "8px 16px", borderTop: "1px solid var(--border)", display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["How is my financial health?", "Am I at risk?", "How to improve my score?", "Investment suggestions?"].map(q => (
                        <button key={q} onClick={() => setChatInput(q)} style={{ fontSize: 11, padding: "5px 10px", background: "rgba(0,180,255,0.08)", border: "1px solid var(--border)", borderRadius: 20, color: "var(--accent)", cursor: "pointer", fontFamily: "JetBrains Mono" }}>
                          {q}
                        </button>
                      ))}
                    </div>

                    <div className="chat-input-area">
                      <textarea
                        className="chat-input"
                        rows={2}
                        placeholder="Ask about your financial health, risk, investments..."
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                      />
                      <button className="btn-send" onClick={sendMessage} disabled={chatLoading || !chatInput.trim()}>
                        {chatLoading ? "..." : "Send →"}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

          </main>
        </div>
      </div>
    </>
  );
}
