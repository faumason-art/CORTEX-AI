@import "tailwindcss";

:root {
  --white: #ffffff;
  --background: #f8faf9;
  --emerald: #059669;
  --gold: #d97706;
  --text: #17211f;
  --muted: #7b8983;
  --border: #e7eeea;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--background);
  color: var(--text);
  font-family: Arial, Helvetica, sans-serif;
}

button,
input {
  font: inherit;
}

button {
  cursor: pointer;
}

/* MAIN LAYOUT */

.workspace {
  display: grid;
  grid-template-columns: 245px minmax(0, 1fr) 290px;
  min-height: 100vh;
  gap: 1px;
  background: var(--border);
}

/* LEFT SIDEBAR */

.sidebar {
  background: white;
  padding: 28px 20px;
  display: flex;
  flex-direction: column;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 45px;
}

.brand-logo {
  width: 39px;
  height: 39px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  color: white;
  background: var(--emerald);
  font-size: 21px;
  font-weight: bold;
}

.brand h2 {
  font-size: 15px;
  margin: 0;
  letter-spacing: 1px;
}

.brand span {
  font-size: 9px;
  color: var(--muted);
  letter-spacing: 1px;
}

.nav-heading {
  font-size: 10px;
  font-weight: bold;
  color: #a0aaa5;
  letter-spacing: 2px;
  margin-bottom: 12px;
}

.nav-button {
  border: none;
  background: transparent;
  padding: 13px;
  text-align: left;
  color: #64736c;
  border-radius: 9px;
  margin-bottom: 4px;
  font-size: 13px;
}

.nav-button:hover,
.nav-button.active {
  background: #edf8f3;
  color: var(--emerald);
  font-weight: bold;
}

.sidebar-bottom {
  margin-top: auto;
  border-top: 1px solid var(--border);
  padding-top: 20px;
  font-size: 12px;
}

.sidebar-bottom p {
  font-weight: bold;
  margin-bottom: 5px;
}

.sidebar-bottom span {
  color: var(--muted);
}

/* MAIN CONTENT */

.main {
  background: white;
  padding: 30px;
  min-width: 0;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 35px;
}

.eyebrow {
  font-size: 10px;
  font-weight: bold;
  color: var(--emerald);
  letter-spacing: 2px;
}

.topbar h1 {
  font-size: 31px;
  letter-spacing: -1px;
  margin: 10px 0;
}

.topbar p {
  color: var(--muted);
  font-size: 13px;
}

.status {
  border: 1px solid var(--border);
  padding: 10px 14px;
  border-radius: 30px;
  color: var(--emerald);
  font-size: 11px;
}

/* CENTRAL CORTEX */

.brain-container {
  height: 315px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background:
    radial-gradient(
      circle at center,
      #effaf4 0%,
      #ffffff 65%
    );
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
}

.brain-orb {
  width: 130px;
  height: 130px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background:
    radial-gradient(
      circle at 35% 30%,
      #ffffff,
      #d9e8df 55%,
      #a8c4b4
    );
  border: 1px solid #c5d9ce;
  box-shadow:
    0 0 0 12px #0596690a,
    0 0 55px #05966925,
    inset -8px -10px 20px #526e5c25;
}

.brain-symbol {
  font-size: 55px;
  color: #527b66;
}

.brain-container h2 {
  font-size: 15px;
  margin: 20px 0 5px;
}

.brain-container p {
  color: var(--muted);
  font-size: 11px;
}

/* INTELLIGENCE SYSTEMS */

.systems-section h2 {
  font-size: 14px;
  margin: 27px 0 14px;
}

.systems-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 11px;
}

.system-card {
  background: white;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 15px;
  text-align: left;
  transition: 0.2s;
}

.system-card:hover,
.system-card.selected {
  border-color: #83c8a8;
  background: #f7fcf9;
}

.system-icon {
  font-size: 20px;
  color: var(--emerald);
}

.system-card h3 {
  font-size: 12px;
  margin: 10px 0 5px;
}

.system-card p {
  font-size: 10px;
  line-height: 1.5;
  color: var(--muted);
}

/* INSTRUCTION BAR */

.instruction-bar {
  margin-top: 20px;
  display: flex;
  gap: 10px;
  border: 1px solid var(--border);
  padding: 10px;
  border-radius: 12px;
}

.instruction-bar input {
  flex: 1;
  border: none;
  outline: none;
  min-width: 0;
  font-size: 12px;
}

.instruction-bar button {
  border: none;
  border-radius: 8px;
  padding: 10px 17px;
  color: white;
  background: var(--emerald);
}

/* RIGHT PANEL */

.right-panel {
  background: white;
  padding: 30px 20px;
}

.right-panel h3 {
  font-size: 13px;
  margin-top: 12px;
}

.right-panel p {
  font-size: 11px;
  line-height: 1.7;
  color: var(--muted);
}

.right-panel hr {
  border: none;
  border-top: 1px solid var(--border);
  margin: 22px 0;
}

/* RESPONSIVE DESIGN */

@media (max-width: 1100px) {
  .workspace {
    grid-template-columns: 210px minmax(0, 1fr);
  }

  .right-panel {
    display: none;
  }

  .systems-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 650px) {
  .workspace {
    display: block;
  }

  .sidebar {
    padding: 15px;
  }

  .brand {
    margin-bottom: 15px;
  }

  .nav-button {
    display: inline-block;
    margin-right: 4px;
  }

  .main {
    padding: 20px 15px;
  }

  .topbar h1 {
    font-size: 25px;
  }

  .status {
    display: none;
  }
}
