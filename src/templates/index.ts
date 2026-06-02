import type { User, ProjectView, SyncLogEntry } from '../db';

export interface ViewConfig {
  brand: string;
  showContact: boolean;
  showNotes: boolean;
  showLaunchDate: boolean;
  clientStatusField: string;
  clientNoteField: string;
  includeCompleted: boolean;
  milestonesOnly: boolean;
  filterField: string;
  filterValue: string;
  primaryContact: string;
  statusOverride: string;
  syncIntervalHours: number;
}

const APP_BASE_URL = process.env.APP_BASE_URL ?? 'http://localhost:3000';

function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(ts: number | null | undefined): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function fmtDateTime(ts: number | null | undefined): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const SHARED_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  background: #f8fafc;
  color: #1e293b;
  min-height: 100vh;
  font-size: 14px;
  line-height: 1.5;
}

/* ─── APP HEADER ─────────────────────────────────────────── */

.app-header {
  background: #ffffff;
  height: 60px;
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04);
  border-bottom: 1px solid #e2e8f0;
}

.app-header .wordmark {
  font-size: 16px;
  font-weight: 700;
  color: #1e293b;
  letter-spacing: -0.3px;
}

.app-header .subtitle {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
}

.app-header .header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.app-header .header-user {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
}

/* ─── WIZARD CONTAINER ───────────────────────────────────── */

.wizard-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 32px 24px;
}

/* ─── STEPPER ────────────────────────────────────────────── */

.stepper {
  display: flex;
  align-items: center;
  margin-bottom: 32px;
}

.stepper-step {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.stepper-step:last-child {
  flex: 0 0 auto;
}

.stepper-item {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.stepper-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
  border: 2px solid #cbd5e1;
  background: #ffffff;
  color: #94a3b8;
}

.stepper-step.active .stepper-circle {
  background: #5b60e8;
  border-color: #5b60e8;
  color: #ffffff;
  box-shadow: 0 0 0 4px rgba(91,96,232,0.15);
}

.stepper-step.completed .stepper-circle {
  background: #22c55e;
  border-color: #22c55e;
  color: #ffffff;
}

.stepper-step.completed .stepper-circle::before {
  content: '';
  display: block;
  width: 10px;
  height: 6px;
  border-left: 2px solid #ffffff;
  border-bottom: 2px solid #ffffff;
  transform: rotate(-45deg) translateY(-1px);
}

.stepper-step.completed .stepper-circle span {
  display: none;
}

.stepper-label {
  font-size: 13px;
  font-weight: 500;
  color: #94a3b8;
  white-space: nowrap;
}

.stepper-step.active .stepper-label {
  color: #1e293b;
  font-weight: 700;
}

.stepper-step.completed .stepper-label {
  color: #64748b;
  font-weight: 500;
}

.stepper-connector {
  flex: 1;
  height: 2px;
  background: #e2e8f0;
  margin: 0 12px;
  transition: background 0.2s;
  min-width: 20px;
}

.stepper-connector.completed {
  background: #22c55e;
}

@media (max-width: 520px) {
  .stepper-label { display: none; }
  .stepper-step.active .stepper-label { display: block; }
}

/* ─── STEP PANELS ────────────────────────────────────────── */

.step-panel {
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.07), 0 4px 16px rgba(0,0,0,0.04);
  border: 1px solid #e2e8f0;
  padding: 32px;
  max-width: 760px;
  margin: 0 auto;
}

.step-panel.hidden { display: none; }

.step-panel-header {
  margin-bottom: 28px;
  padding-bottom: 20px;
  border-bottom: 1px solid #e2e8f0;
}

.step-panel-title {
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 4px;
}

.step-panel-desc {
  font-size: 13px;
  color: #64748b;
}

/* ─── STEP SUMMARY BAR ───────────────────────────────────── */

.step-summary-bar {
  display: flex;
  align-items: center;
  gap: 20px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 12px 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.step-summary-bar .summary-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #64748b;
}

.step-summary-bar .summary-item strong {
  color: #1e293b;
  font-weight: 600;
}

.step-summary-bar .summary-edit {
  margin-left: auto;
  font-size: 12px;
  color: #5b60e8;
  font-weight: 500;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
  background: none;
  border: none;
  padding: 0;
}

.step-summary-bar .summary-edit:hover { color: #4347c4; }

/* ─── SECTION DIVIDERS ───────────────────────────────────── */

.step-section {
  border-top: 1px solid #e2e8f0;
  padding-top: 24px;
  margin-top: 24px;
}

.step-section-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: #64748b;
  margin-bottom: 16px;
}

/* ─── FORM ELEMENTS ──────────────────────────────────────── */

.field-group { margin-bottom: 20px; }

.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

label {
  display: block;
  font-weight: 600;
  font-size: 13px;
  color: #1e293b;
  margin-bottom: 6px;
}

label .required {
  color: #ef4444;
  margin-left: 2px;
}

input[type="text"],
input[type="password"],
input[type="email"],
input[type="url"],
input[type="date"],
select,
textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  color: #1e293b;
  background: #ffffff;
  transition: border-color 0.15s, box-shadow 0.15s;
  outline: none;
  appearance: none;
  -webkit-appearance: none;
}

input[type="text"]:focus,
input[type="password"]:focus,
input[type="email"]:focus,
input[type="url"]:focus,
input[type="date"]:focus,
select:focus,
textarea:focus {
  border-color: #5b60e8;
  box-shadow: 0 0 0 3px rgba(91,96,232,0.12);
}

input[type="text"]::placeholder,
input[type="password"]::placeholder,
input[type="email"]::placeholder,
input[type="url"]::placeholder,
textarea::placeholder {
  color: #94a3b8;
}

input[type="text"]:disabled,
input[type="password"]:disabled,
select:disabled {
  background: #f1f5f9;
  color: #94a3b8;
  cursor: not-allowed;
}

select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 36px;
}

textarea {
  resize: vertical;
  min-height: 80px;
}

.helper-text {
  font-size: 12px;
  color: #64748b;
  margin-top: 4px;
  line-height: 1.4;
}

/* ─── NOTICES / BANNERS ──────────────────────────────────── */

.error-message {
  font-size: 13px;
  color: #dc2626;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 12px;
  line-height: 1.5;
}

.success-banner {
  font-size: 13px;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 12px;
  line-height: 1.5;
}

.info-notice {
  font-size: 13px;
  color: #3730a3;
  background: #eef2ff;
  border: 1px solid #c7d2fe;
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 12px;
  line-height: 1.5;
}

.warning-notice {
  font-size: 13px;
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 6px;
  padding: 10px 14px;
  margin-top: 12px;
  line-height: 1.5;
}

/* ─── TOGGLE SWITCHES ────────────────────────────────────── */

.toggle-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}

.toggle-wrap input[type="checkbox"] {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
  pointer-events: none;
}

.toggle-track {
  position: relative;
  width: 40px;
  height: 22px;
  background: #cbd5e1;
  border-radius: 11px;
  transition: background 0.2s;
  flex-shrink: 0;
}

.toggle-wrap input[type="checkbox"]:checked + .toggle-track {
  background: #5b60e8;
}

.toggle-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  background: #ffffff;
  border-radius: 50%;
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}

.toggle-wrap input[type="checkbox"]:checked + .toggle-track .toggle-thumb {
  transform: translateX(18px);
}

.toggle-label {
  font-size: 13px;
  font-weight: 500;
  color: #1e293b;
}

.toggle-label .toggle-desc {
  font-size: 12px;
  font-weight: 400;
  color: #64748b;
  display: block;
}

/* ─── BUTTONS ────────────────────────────────────────────── */

.btn-primary,
.btn-secondary,
.btn-back,
.btn-danger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
  text-decoration: none;
  white-space: nowrap;
  border: 1px solid transparent;
  outline: none;
}

.btn-primary {
  background: #5b60e8;
  color: #ffffff;
  padding: 10px 20px;
  border-color: #5b60e8;
}

.btn-primary:hover:not(:disabled) {
  background: #4347c4;
  border-color: #4347c4;
  box-shadow: 0 2px 8px rgba(91,96,232,0.3);
}

.btn-primary:focus-visible {
  box-shadow: 0 0 0 3px rgba(91,96,232,0.3);
}

.btn-secondary {
  background: #ffffff;
  color: #5b60e8;
  padding: 10px 20px;
  border-color: #e2e8f0;
}

.btn-secondary:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #5b60e8;
}

.btn-back {
  background: transparent;
  color: #64748b;
  padding: 8px 12px;
  border: none;
  font-size: 13px;
  font-weight: 500;
}

.btn-back:hover:not(:disabled) { color: #1e293b; }

.btn-danger {
  background: #ef4444;
  color: #ffffff;
  padding: 10px 20px;
  border-color: #ef4444;
}

.btn-danger:hover:not(:disabled) {
  background: #dc2626;
  border-color: #dc2626;
}

.btn-primary:disabled,
.btn-secondary:disabled,
.btn-back:disabled,
.btn-danger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-group {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 28px;
  padding-top: 24px;
  border-top: 1px solid #e2e8f0;
}

.btn-group .btn-primary,
.btn-group .btn-secondary { margin-left: auto; }

.btn-group .btn-back { margin-right: auto; }

.step-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 28px;
  padding-top: 24px;
  border-top: 1px solid #e2e8f0;
}

.step-actions .btn-primary { margin-left: auto; }

/* ─── RADIO BUTTON GROUPS ────────────────────────────────── */

.radio-group {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
}

.radio-card {
  position: relative;
  cursor: pointer;
}

.radio-card input[type="radio"] {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.radio-card-inner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 14px 16px;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
  cursor: pointer;
}

.radio-card input[type="radio"]:checked + .radio-card-inner {
  border-color: #5b60e8;
  background: #eef2ff;
  box-shadow: 0 0 0 3px rgba(91,96,232,0.1);
}

.radio-card:hover .radio-card-inner { border-color: #a5b4fc; }

.radio-card-label {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
}

.radio-card-desc {
  font-size: 12px;
  color: #64748b;
}

.color-swatch {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: 1px solid rgba(0,0,0,0.1);
  flex-shrink: 0;
}

.radio-card-swatch-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* ─── PREVIEW TABLE ──────────────────────────────────────── */

.preview-table-wrap {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  margin-top: 16px;
}

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.preview-table th {
  background: #f8fafc;
  color: #64748b;
  font-weight: 600;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  padding: 10px 14px;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}

.preview-table td {
  padding: 10px 14px;
  color: #1e293b;
  border-bottom: 1px solid #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 200px;
}

.preview-table tr:last-child td { border-bottom: none; }

.preview-table tr.section-heading td {
  background: #f8fafc;
  color: #64748b;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 8px 14px;
  border-top: 1px solid #e2e8f0;
}

.preview-table tr:hover:not(.section-heading) td { background: #fafbff; }

/* ─── STATUS BADGE CHIPS ─────────────────────────────────── */

.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 100px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.badge-todo { background: #f1f5f9; color: #475569; }
.badge-inprogress { background: #eff6ff; color: #1d4ed8; }
.badge-done { background: #f0fdf4; color: #15803d; }
.badge-blocked { background: #fef2f2; color: #b91c1c; }
.badge-review { background: #fdf4ff; color: #7e22ce; }
.badge-warning { background: #fffbeb; color: #92400e; }
.badge-ok { background: #f0fdf4; color: #15803d; }
.badge-error { background: #fef2f2; color: #b91c1c; }
.badge-pending { background: #f1f5f9; color: #475569; }

/* ─── DASHBOARD / ADMIN TABLE STYLES ─────────────────────── */

.page-container {
  max-width: 1100px;
  margin: 0 auto;
  padding: 32px 24px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.page-title {
  font-size: 20px;
  font-weight: 700;
  color: #1e293b;
}

.card {
  background: #ffffff;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  overflow: hidden;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.data-table thead th {
  background: #f8fafc;
  color: #64748b;
  font-weight: 600;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 10px 16px;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}

.data-table tbody tr {
  border-bottom: 1px solid #e2e8f0;
  transition: background 0.1s;
}

.data-table tbody tr:last-child { border-bottom: none; }

.data-table tbody tr:hover { background: #f8fafc; }

.data-table tbody td {
  padding: 12px 16px;
  color: #1e293b;
  vertical-align: middle;
}

.data-table tbody tr.row-error { background: #fffbeb; }
.data-table tbody tr.row-error:hover { background: #fef3c7; }

.data-table .actions-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-sm {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  border-radius: 5px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
  text-decoration: none;
  white-space: nowrap;
  border: 1px solid transparent;
  padding: 5px 10px;
}

.btn-sm-primary { background: #5b60e8; color: #fff; border-color: #5b60e8; }
.btn-sm-primary:hover { background: #4347c4; border-color: #4347c4; }

.btn-sm-secondary { background: #fff; color: #5b60e8; border-color: #e2e8f0; }
.btn-sm-secondary:hover { background: #f8fafc; border-color: #5b60e8; }

.btn-sm-danger { background: #ef4444; color: #fff; border-color: #ef4444; }
.btn-sm-danger:hover { background: #dc2626; border-color: #dc2626; }

.btn-sm-neutral { background: #f1f5f9; color: #475569; border-color: #e2e8f0; }
.btn-sm-neutral:hover { background: #e2e8f0; }

.empty-state {
  padding: 48px 24px;
  text-align: center;
}

.empty-state-title {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 6px;
}

.empty-state-desc {
  font-size: 13px;
  color: #64748b;
}

.url-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.url-cell a {
  color: #5b60e8;
  text-decoration: none;
  font-size: 12px;
  font-family: monospace;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.url-cell a:hover { text-decoration: underline; }

.copy-btn {
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  font-size: 12px;
  padding: 2px 4px;
  border-radius: 4px;
  transition: color 0.15s, background 0.15s;
  flex-shrink: 0;
}

.copy-btn:hover { color: #5b60e8; background: #eef2ff; }

.nav-tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid #e2e8f0;
  margin-bottom: 24px;
}

.nav-tab {
  font-size: 13px;
  font-weight: 600;
  color: #64748b;
  text-decoration: none;
  padding: 10px 16px;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  transition: color 0.15s, border-color 0.15s;
}

.nav-tab:hover { color: #1e293b; }

.nav-tab.active {
  color: #5b60e8;
  border-bottom-color: #5b60e8;
}

/* ─── MISC UTILITY ───────────────────────────────────────── */

.field-inline {
  display: flex;
  align-items: center;
  gap: 12px;
}

.field-inline label { margin-bottom: 0; flex-shrink: 0; }

.divider { height: 1px; background: #e2e8f0; margin: 24px 0; }

.text-muted { color: #64748b; }
.text-small { font-size: 12px; }
.font-semibold { font-weight: 600; }
.hidden { display: none !important; }

/* ─── CENTERED CARD ──────────────────────────────────────── */

.centered-layout {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.auth-card {
  background: #ffffff;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 24px rgba(0,0,0,0.08);
  padding: 40px 36px;
  width: 100%;
  max-width: 400px;
  text-align: center;
}

.auth-card-logo {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
  letter-spacing: -0.4px;
  margin-bottom: 6px;
}

.auth-card-tagline {
  font-size: 13px;
  color: #64748b;
  margin-bottom: 28px;
}

/* ─── RESPONSIVE ─────────────────────────────────────────── */

@media (max-width: 640px) {
  .wizard-container { padding: 20px 16px; }
  .step-panel { padding: 20px 16px; }
  .app-header { padding: 0 16px; }
  .app-header .subtitle { display: none; }
  .field-row { grid-template-columns: 1fr; }
  .radio-group { grid-template-columns: 1fr; }
  .page-container { padding: 20px 16px; }

  .step-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
  .step-actions .btn-primary,
  .step-actions .btn-secondary,
  .step-actions .btn-back {
    width: 100%;
    margin: 0;
    justify-content: center;
  }

  .btn-group {
    flex-direction: column-reverse;
    align-items: stretch;
  }
  .btn-group .btn-primary,
  .btn-group .btn-secondary,
  .btn-group .btn-back {
    width: 100%;
    margin: 0;
    justify-content: center;
  }

  .preview-table td,
  .preview-table th { padding: 8px 10px; }

  .step-summary-bar {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .step-summary-bar .summary-edit { margin-left: 0; }
}
`;

export function layout(
  title: string,
  content: string,
  user?: { name: string; is_admin: number }
): string {
  const headerRight = user
    ? `<div class="header-right">
        <span class="header-user">${escapeHtml(user.name)}</span>
        ${user.is_admin ? '<a class="btn-sm btn-sm-neutral" href="/admin">Admin</a>' : ''}
        <form method="POST" action="/auth/logout" style="display:inline;">
          <button type="submit" class="btn-sm btn-sm-secondary">Sign out</button>
        </form>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — Gravity Global</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header class="app-header">
    <a class="wordmark" href="/dashboard" style="text-decoration:none;">Gravity Global</a>
    <div class="subtitle">Asana Client View Builder</div>
    ${headerRight}
  </header>
  ${content}
</body>
</html>`;
}

// ─── 1. LOGIN ─────────────────────────────────────────────────────────────────

export function renderLogin(): string {
  const content = `
  <div class="centered-layout">
    <div class="auth-card">
      <div class="auth-card-logo">Gravity Global</div>
      <div class="auth-card-tagline">Secure project views for your clients</div>
      <a class="btn-primary" href="/auth/login" style="width:100%;justify-content:center;">
        Sign in with Asana
      </a>
    </div>
  </div>`;
  return layout('Sign in', content);
}

// ─── 2. DASHBOARD ─────────────────────────────────────────────────────────────

function syncStatusBadge(status: string | null): string {
  if (status === 'ok') return '<span class="badge badge-ok">OK</span>';
  if (status === 'error') return '<span class="badge badge-error">Error</span>';
  return '<span class="badge badge-pending">Pending</span>';
}

export function renderDashboard(user: User, views: ProjectView[]): string {
  const rows = views.length === 0
    ? `<tr><td colspan="5">
        <div class="empty-state">
          <div class="empty-state-title">No views yet. Create your first one.</div>
          <div class="empty-state-desc">Click "New view" to get started.</div>
        </div>
      </td></tr>`
    : views.map((v) => {
        const shareUrl = `${APP_BASE_URL}/view/${escapeHtml(v.slug)}`;
        return `<tr>
          <td>${escapeHtml(v.project_name)}</td>
          <td>
            <div class="url-cell">
              <a href="${shareUrl}" target="_blank" rel="noopener">${shareUrl}</a>
              <button class="copy-btn" onclick="navigator.clipboard.writeText('${shareUrl}').then(()=>{this.textContent='Copied!';setTimeout(()=>{this.textContent='Copy'},1500)})" title="Copy URL">Copy</button>
            </div>
          </td>
          <td>${v.is_active ? '<span class="badge badge-ok">Active</span>' : '<span class="badge badge-pending">Inactive</span>'}</td>
          <td>${fmtDateTime(v.last_synced_at)} ${syncStatusBadge(v.sync_status)}</td>
          <td>
            <div class="actions-cell">
              <a class="btn-sm btn-sm-secondary" href="/views/${v.id}/edit">Edit</a>
              <form method="POST" action="/views/${v.id}/sync" style="display:inline;">
                <button type="submit" class="btn-sm btn-sm-neutral">Force sync</button>
              </form>
              <a class="btn-sm btn-sm-primary" href="/views/${v.id}/preview">Preview</a>
              <form method="POST" action="/views/${v.id}/deactivate" style="display:inline;">
                <button type="submit" class="btn-sm btn-sm-danger" onclick="return confirm('Deactivate this view?')">Deactivate</button>
              </form>
            </div>
          </td>
        </tr>`;
      }).join('');

  const content = `
  <div class="page-container">
    <div id="flash-messages"></div>
    <div class="page-header">
      <h1 class="page-title">Project Views</h1>
      <a class="btn-primary" href="/views/new">+ New view</a>
    </div>
    <div class="card">
      <table class="data-table">
        <thead>
          <tr>
            <th>Project</th>
            <th>Shareable URL</th>
            <th>Status</th>
            <th>Last synced</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>
  <script>
    (function(){
      var p = new URLSearchParams(location.search);
      var el = document.getElementById('flash-messages');
      if(p.get('created')==='1'){
        el.innerHTML = '<div class="success-banner">View created successfully. Sync is running in the background.</div>';
      } else if(p.get('updated')==='1'){
        el.innerHTML = '<div class="success-banner">View updated successfully.</div>';
      }
    })();
  </script>`;

  return layout('Project Views', content, { name: user.name, is_admin: user.is_admin });
}

// ─── 3. NEW VIEW WIZARD ───────────────────────────────────────────────────────

function stepperHtml(step: number): string {
  function cls(n: number) {
    if (n < step) return 'completed';
    if (n === step) return 'active';
    return '';
  }
  function connCls(n: number) {
    return n < step ? 'completed' : '';
  }
  return `
  <div class="stepper">
    <div class="stepper-step ${cls(1)}">
      <div class="stepper-item">
        <div class="stepper-circle"><span>1</span></div>
        <div class="stepper-label">Connect</div>
      </div>
    </div>
    <div class="stepper-connector ${connCls(1)}"></div>
    <div class="stepper-step ${cls(2)}">
      <div class="stepper-item">
        <div class="stepper-circle"><span>2</span></div>
        <div class="stepper-label">Configure</div>
      </div>
    </div>
    <div class="stepper-connector ${connCls(2)}"></div>
    <div class="stepper-step ${cls(3)}">
      <div class="stepper-item">
        <div class="stepper-circle"><span>3</span></div>
        <div class="stepper-label">Preview &amp; Confirm</div>
      </div>
    </div>
  </div>`;
}

export function renderNewView(step: number, data: any): string {
  let panel = '';

  if (step === 1) {
    const workspaceOptions = (data.workspaces ?? [])
      .map((w: any) => `<option value="${escapeHtml(w.gid)}">${escapeHtml(w.name)}</option>`)
      .join('');

    panel = `
    <div class="step-panel">
      <div class="step-panel-header">
        <h2 class="step-panel-title">Connect to Asana</h2>
        <p class="step-panel-desc">Select your workspace to load available projects.</p>
      </div>
      <form method="GET" action="/views/new">
        <input type="hidden" name="step" value="2" />
        <div class="field-group">
          <label for="workspace_gid">Workspace<span class="required">*</span></label>
          <select id="workspace_gid" name="workspace_gid" required>
            <option value="">— Select a workspace —</option>
            ${workspaceOptions}
          </select>
        </div>
        <div class="step-actions">
          <a class="btn-back" href="/dashboard">Cancel</a>
          <button type="submit" class="btn-primary">Next: Choose project →</button>
        </div>
      </form>
    </div>`;
  } else if (step === 2) {
    const projectOptions = (data.projects ?? [])
      .map((p: any) => `<option value="${escapeHtml(p.gid)}" data-name="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`)
      .join('');

    panel = `
    <div class="step-panel">
      <div class="step-panel-header">
        <h2 class="step-panel-title">Choose a Project</h2>
        <p class="step-panel-desc">Select the Asana project to create a client view for.</p>
      </div>
      <form method="GET" action="/views/new">
        <input type="hidden" name="step" value="3" />
        <input type="hidden" name="workspace_gid" value="${escapeHtml(data.workspaceGid)}" />
        <div class="field-group">
          <label for="project_gid">Project<span class="required">*</span></label>
          <select id="project_gid" name="project_gid" required onchange="document.getElementById('project_name').value=this.options[this.selectedIndex].dataset.name||''">
            <option value="">— Select a project —</option>
            ${projectOptions}
          </select>
          <input type="hidden" name="project_name" id="project_name" value="" />
        </div>
        <div class="step-actions">
          <a class="btn-back" href="/views/new?step=1">Back</a>
          <button type="submit" class="btn-primary">Next: Configure →</button>
        </div>
      </form>
    </div>`;
  } else if (step === 3) {
    const fields: Array<{ name: string }> = data.fields ?? [];
    const fieldOptions = [
      '<option value="">(none)</option>',
      ...fields.map((f) => `<option value="${escapeHtml(f.name)}">${escapeHtml(f.name)}</option>`),
    ].join('');

    panel = `
    <div class="step-panel">
      <div class="step-panel-header">
        <div class="step-summary-bar">
          <span class="summary-item"><strong>${escapeHtml(data.projectName)}</strong></span>
        </div>
        <h2 class="step-panel-title">Configure Fields &amp; Display</h2>
        <p class="step-panel-desc">Map Asana custom fields, apply filters, and choose display options.</p>
      </div>
      <form method="POST" action="/views">
        <input type="hidden" name="project_gid" value="${escapeHtml(data.projectGid)}" />
        <input type="hidden" name="project_name" value="${escapeHtml(data.projectName)}" />

        <div class="step-section">
          <div class="step-section-title">Custom Field Mapping</div>
          <div class="field-group">
            <label for="clientStatusField">Client Status maps to</label>
            <select id="clientStatusField" name="clientStatusField">${fieldOptions}</select>
            <div class="helper-text">The Asana custom field whose value becomes the client-facing status badge.</div>
          </div>
          <div class="field-group">
            <label for="clientNoteField">Client Note maps to</label>
            <select id="clientNoteField" name="clientNoteField">${fieldOptions}</select>
            <div class="helper-text">The Asana custom field shown as a sub-line note under each task title.</div>
          </div>
        </div>

        <div class="step-section">
          <div class="step-section-title">Filters</div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="includeCompleted" id="includeCompleted" />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Include completed tasks</span>
            </label>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="milestonesOnly" id="milestonesOnly" />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Milestones only — hide regular tasks</span>
            </label>
          </div>
          <div class="field-row">
            <div class="field-group">
              <label for="filterField">Filter by custom field (optional)</label>
              <input type="text" id="filterField" name="filterField" placeholder="e.g. Client visible" />
            </div>
            <div class="field-group">
              <label for="filterValue">equals</label>
              <input type="text" id="filterValue" name="filterValue" placeholder="Yes" />
            </div>
          </div>
        </div>

        <div class="step-section">
          <div class="step-section-title">Project Details</div>
          <div class="field-group">
            <label for="primaryContact">Primary Contact / Account Manager</label>
            <input type="text" id="primaryContact" name="primaryContact" placeholder="e.g. Sarah Mitchell" />
          </div>
          <div class="field-row">
            <div class="field-group">
              <label for="statusOverride">Project Status</label>
              <select id="statusOverride" name="statusOverride">
                <option value="On track">On track</option>
                <option value="At risk">At risk</option>
                <option value="Off track">Off track</option>
              </select>
            </div>
            <div class="field-group">
              <label for="syncIntervalHours">Sync every (hours)</label>
              <input type="text" id="syncIntervalHours" name="syncIntervalHours" value="24" placeholder="24" />
            </div>
          </div>
        </div>

        <div class="step-section">
          <div class="step-section-title">Display Options</div>
          <div class="field-group">
            <label>Branding</label>
            <div class="radio-group">
              <label class="radio-card">
                <input type="radio" name="brand" value="gravity" checked />
                <div class="radio-card-inner">
                  <div class="radio-card-swatch-row">
                    <div class="color-swatch" style="background:#111111;"></div>
                    <span class="radio-card-label">Gravity Global</span>
                  </div>
                  <div class="radio-card-desc">Black header, lime green accent, Poppins font</div>
                </div>
              </label>
              <label class="radio-card">
                <input type="radio" name="brand" value="neutral" />
                <div class="radio-card-inner">
                  <div class="radio-card-swatch-row">
                    <div class="color-swatch" style="background:#374151;"></div>
                    <span class="radio-card-label">Neutral</span>
                  </div>
                  <div class="radio-card-desc">Clean grey, unbranded, system font</div>
                </div>
              </label>
            </div>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="showContact" id="showContact" checked />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Show primary contact</span>
            </label>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="showNotes" id="showNotes" checked />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Show client notes</span>
            </label>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="showLaunchDate" id="showLaunchDate" checked />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Show launch date column</span>
            </label>
          </div>
        </div>

        <div class="step-actions">
          <a class="btn-back" href="/views/new?step=2&workspace_gid=${escapeHtml(String(data.workspaceGid ?? ''))}">Back</a>
          <button type="submit" class="btn-primary">Create view</button>
        </div>
      </form>
    </div>`;
  }

  const content = `
  <div class="wizard-container">
    ${stepperHtml(step)}
    ${panel}
  </div>`;

  return layout('New View', content);
}

// ─── 4. EDIT VIEW ─────────────────────────────────────────────────────────────

function checked(val: boolean): string {
  return val ? 'checked' : '';
}

function selectedIf(a: string, b: string): string {
  return a === b ? 'selected' : '';
}

export function renderEditView(view: ProjectView, config: ViewConfig): string {
  const fields = ['clientStatusField', 'clientNoteField'];
  const fieldOpts = (current: string) =>
    current
      ? `<option value="${escapeHtml(current)}" selected>${escapeHtml(current)}</option>`
      : '';

  const syncErrorNotice = view.sync_error
    ? `<div class="warning-notice" style="margin-bottom:16px;">Last sync error: ${escapeHtml(view.sync_error)}</div>`
    : '';

  const content = `
  <div class="wizard-container">
    <div class="step-panel">
      <div class="step-panel-header">
        <h2 class="step-panel-title">Edit View — ${escapeHtml(view.project_name)}</h2>
        <p class="step-panel-desc">Update configuration for this client view. Changes take effect on the next sync.</p>
      </div>
      ${syncErrorNotice}
      <form method="POST" action="/views/${view.id}">

        <div class="step-section">
          <div class="step-section-title">Custom Field Mapping</div>
          <div class="field-group">
            <label for="clientStatusField">Client Status maps to</label>
            <select id="clientStatusField" name="clientStatusField">
              <option value="">(none)</option>
              ${fieldOpts(config.clientStatusField)}
            </select>
            <div class="helper-text">The Asana custom field whose value becomes the client-facing status badge.</div>
          </div>
          <div class="field-group">
            <label for="clientNoteField">Client Note maps to</label>
            <select id="clientNoteField" name="clientNoteField">
              <option value="">(none)</option>
              ${fieldOpts(config.clientNoteField)}
            </select>
            <div class="helper-text">The Asana custom field shown as a sub-line note under each task title.</div>
          </div>
        </div>

        <div class="step-section">
          <div class="step-section-title">Filters</div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="includeCompleted" ${checked(config.includeCompleted)} />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Include completed tasks</span>
            </label>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="milestonesOnly" ${checked(config.milestonesOnly)} />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Milestones only — hide regular tasks</span>
            </label>
          </div>
          <div class="field-row">
            <div class="field-group">
              <label for="filterField">Filter by custom field (optional)</label>
              <input type="text" id="filterField" name="filterField" value="${escapeHtml(config.filterField)}" placeholder="e.g. Client visible" />
            </div>
            <div class="field-group">
              <label for="filterValue">equals</label>
              <input type="text" id="filterValue" name="filterValue" value="${escapeHtml(config.filterValue)}" placeholder="Yes" />
            </div>
          </div>
        </div>

        <div class="step-section">
          <div class="step-section-title">Project Details</div>
          <div class="field-group">
            <label for="primaryContact">Primary Contact / Account Manager</label>
            <input type="text" id="primaryContact" name="primaryContact" value="${escapeHtml(config.primaryContact)}" placeholder="e.g. Sarah Mitchell" />
          </div>
          <div class="field-row">
            <div class="field-group">
              <label for="statusOverride">Project Status</label>
              <select id="statusOverride" name="statusOverride">
                <option value="On track" ${selectedIf(config.statusOverride, 'On track')}>On track</option>
                <option value="At risk" ${selectedIf(config.statusOverride, 'At risk')}>At risk</option>
                <option value="Off track" ${selectedIf(config.statusOverride, 'Off track')}>Off track</option>
              </select>
            </div>
            <div class="field-group">
              <label for="syncIntervalHours">Sync every (hours)</label>
              <input type="text" id="syncIntervalHours" name="syncIntervalHours" value="${escapeHtml(String(config.syncIntervalHours ?? 24))}" />
            </div>
          </div>
        </div>

        <div class="step-section">
          <div class="step-section-title">Display Options</div>
          <div class="field-group">
            <label>Branding</label>
            <div class="radio-group">
              <label class="radio-card">
                <input type="radio" name="brand" value="gravity" ${config.brand === 'gravity' ? 'checked' : ''} />
                <div class="radio-card-inner">
                  <div class="radio-card-swatch-row">
                    <div class="color-swatch" style="background:#111111;"></div>
                    <span class="radio-card-label">Gravity Global</span>
                  </div>
                  <div class="radio-card-desc">Black header, lime green accent</div>
                </div>
              </label>
              <label class="radio-card">
                <input type="radio" name="brand" value="neutral" ${config.brand !== 'gravity' ? 'checked' : ''} />
                <div class="radio-card-inner">
                  <div class="radio-card-swatch-row">
                    <div class="color-swatch" style="background:#374151;"></div>
                    <span class="radio-card-label">Neutral</span>
                  </div>
                  <div class="radio-card-desc">Clean grey, unbranded</div>
                </div>
              </label>
            </div>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="showContact" ${checked(config.showContact)} />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Show primary contact</span>
            </label>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="showNotes" ${checked(config.showNotes)} />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Show client notes</span>
            </label>
          </div>
          <div class="field-group">
            <label class="toggle-wrap">
              <input type="checkbox" name="showLaunchDate" ${checked(config.showLaunchDate)} />
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
              <span class="toggle-label">Show launch date column</span>
            </label>
          </div>
        </div>

        <div class="btn-group">
          <a class="btn-back" href="/dashboard">Cancel</a>
          <button type="submit" class="btn-primary">Save changes</button>
        </div>
      </form>
    </div>
  </div>`;

  return layout(`Edit — ${view.project_name}`, content);
}

// ─── 5. PREVIEW ───────────────────────────────────────────────────────────────

export function renderPreview(view: ProjectView, projectData: any): string {
  const shareUrl = `${APP_BASE_URL}/view/${view.slug}`;

  let tableContent = '';
  if (!projectData || !projectData.tasks || projectData.tasks.length === 0) {
    tableContent = `<tr><td colspan="5"><div class="empty-state"><div class="empty-state-title">No task data available yet.</div><div class="empty-state-desc">Force a sync from the dashboard to load data.</div></div></td></tr>`;
  } else {
    tableContent = (projectData.tasks as any[]).map((task: any) => {
      const isMilestone = task.type === 'milestone';
      const rowClass = isMilestone ? 'section-heading' : '';
      return `<tr class="${rowClass}">
        <td>${escapeHtml(task.name)}</td>
        <td>${task.status ? `<span class="badge">${escapeHtml(task.status)}</span>` : '—'}</td>
        <td>${escapeHtml(task.note ?? '') || '—'}</td>
        <td>${task.due_on ? escapeHtml(task.due_on) : '—'}</td>
        <td>${task.assignee ? escapeHtml(task.assignee) : '—'}</td>
      </tr>`;
    }).join('');
  }

  const content = `
  <div class="page-container">
    <div style="margin-bottom:16px;">
      <a class="btn-back" href="/dashboard">← Back to dashboard</a>
    </div>
    <div class="page-header">
      <h1 class="page-title">Preview — ${escapeHtml(view.project_name)}</h1>
    </div>

    <div class="info-notice" style="margin-bottom:20px;">
      <strong>Share URL:</strong>
      <a href="${shareUrl}" target="_blank" rel="noopener" style="color:#3730a3;margin-left:6px;">${shareUrl}</a>
      <button class="copy-btn" onclick="navigator.clipboard.writeText('${shareUrl}').then(()=>{this.textContent='Copied!';setTimeout(()=>{this.textContent='Copy'},1500)})" style="margin-left:8px;">Copy</button>
    </div>

    <div class="card">
      <div class="preview-table-wrap" style="border:none;border-radius:0;margin-top:0;">
        <table class="preview-table">
          <thead>
            <tr>
              <th>Task</th>
              <th>Status</th>
              <th>Note</th>
              <th>Due date</th>
              <th>Assignee</th>
            </tr>
          </thead>
          <tbody>${tableContent}</tbody>
        </table>
      </div>
    </div>
  </div>`;

  return layout(`Preview — ${view.project_name}`, content);
}

// ─── 6. ADMIN DASHBOARD ───────────────────────────────────────────────────────

export function renderAdminDashboard(
  views: Array<ProjectView & { user_name: string }>,
  users: Array<{ id: number; name: string }>
): string {
  const rows = views.length === 0
    ? `<tr><td colspan="6"><div class="empty-state"><div class="empty-state-title">No views yet.</div></div></td></tr>`
    : views.map((v) => {
        const isError = v.sync_status === 'error';
        const rowClass = isError ? 'row-error' : '';
        const userOpts = users
          .map((u) => `<option value="${u.id}" ${u.id === v.user_id ? 'selected' : ''}>${escapeHtml(u.name)}</option>`)
          .join('');

        return `<tr class="${rowClass}">
          <td><code style="font-size:12px;">${escapeHtml(v.slug)}</code></td>
          <td>${escapeHtml(v.project_name)}</td>
          <td>${escapeHtml(v.user_name)}</td>
          <td>${fmtDateTime(v.last_synced_at)}</td>
          <td>
            ${syncStatusBadge(v.sync_status)}
            ${isError ? `<div class="text-small text-muted" style="margin-top:4px;">${escapeHtml(v.sync_error ?? '')}</div>` : ''}
          </td>
          <td>
            <div class="actions-cell">
              <form method="POST" action="/admin/views/${v.id}/sync" style="display:inline;">
                <button type="submit" class="btn-sm btn-sm-neutral">Force sync</button>
              </form>
              <form method="POST" action="/admin/views/${v.id}/deactivate" style="display:inline;">
                <button type="submit" class="btn-sm btn-sm-danger" onclick="return confirm('Deactivate this view?')">${v.is_active ? 'Deactivate' : 'Activate'}</button>
              </form>
              <form method="POST" action="/admin/views/${v.id}/reassign" style="display:inline;display:flex;align-items:center;gap:4px;">
                <select name="user_id" style="padding:4px 8px;font-size:12px;border:1px solid #e2e8f0;border-radius:5px;height:28px;">
                  ${userOpts}
                </select>
                <button type="submit" class="btn-sm btn-sm-secondary">Reassign</button>
              </form>
            </div>
          </td>
        </tr>`;
      }).join('');

  const content = `
  <div class="page-container">
    <div class="page-header">
      <h1 class="page-title">Admin — All Views</h1>
    </div>
    <div class="nav-tabs">
      <a class="nav-tab active" href="/admin">Views</a>
      <a class="nav-tab" href="/admin/users">Users</a>
      <a class="nav-tab" href="/admin/sync-log">Sync log</a>
    </div>
    <div class="card">
      <table class="data-table">
        <thead>
          <tr>
            <th>Slug</th>
            <th>Project</th>
            <th>PM</th>
            <th>Last synced</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;

  return layout('Admin — Views', content);
}

// ─── 7. ADMIN USERS ───────────────────────────────────────────────────────────

export function renderAdminUsers(users: User[]): string {
  const rows = users.length === 0
    ? `<tr><td colspan="6"><div class="empty-state"><div class="empty-state-title">No users.</div></div></td></tr>`
    : users.map((u) => {
        const isAdmin = u.is_admin === 1;
        return `<tr>
          <td>${escapeHtml(u.name)}</td>
          <td>${escapeHtml(u.email)}</td>
          <td>${isAdmin ? '<span class="badge badge-ok">Admin</span>' : '<span class="badge badge-pending">User</span>'}</td>
          <td>${fmtDate(u.created_at)}</td>
          <td>${fmtDateTime(u.last_login_at)}</td>
          <td>
            <div class="actions-cell">
              <form method="POST" action="/admin/users/${u.id}/${isAdmin ? 'demote' : 'promote'}" style="display:inline;">
                <button type="submit" class="btn-sm ${isAdmin ? 'btn-sm-danger' : 'btn-sm-primary'}">
                  ${isAdmin ? 'Demote' : 'Promote to admin'}
                </button>
              </form>
            </div>
          </td>
        </tr>`;
      }).join('');

  const content = `
  <div class="page-container">
    <div class="page-header">
      <h1 class="page-title">Admin — Users</h1>
    </div>
    <div class="nav-tabs">
      <a class="nav-tab" href="/admin">Views</a>
      <a class="nav-tab active" href="/admin/users">Users</a>
      <a class="nav-tab" href="/admin/sync-log">Sync log</a>
    </div>
    <div class="card">
      <table class="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Created</th>
            <th>Last login</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;

  return layout('Admin — Users', content);
}

// ─── 8. ADMIN SYNC LOG ────────────────────────────────────────────────────────

export function renderAdminSyncLog(entries: SyncLogEntry[]): string {
  const rows = entries.length === 0
    ? `<tr><td colspan="5"><div class="empty-state"><div class="empty-state-title">No sync log entries.</div></div></td></tr>`
    : entries.map((e) => {
        const isError = e.status === 'error';
        const rowClass = isError ? 'row-error' : '';
        return `<tr class="${rowClass}">
          <td>${e.view_id}</td>
          <td>${fmtDateTime(e.synced_at)}</td>
          <td>${isError ? '<span class="badge badge-error">Error</span>' : '<span class="badge badge-ok">OK</span>'}</td>
          <td>${e.duration_ms != null ? `${e.duration_ms}ms` : '—'}</td>
          <td style="max-width:320px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(e.error_message ?? '') || '—'}</td>
        </tr>`;
      }).join('');

  const content = `
  <div class="page-container">
    <div class="page-header">
      <h1 class="page-title">Admin — Sync Log</h1>
    </div>
    <div class="nav-tabs">
      <a class="nav-tab" href="/admin">Views</a>
      <a class="nav-tab" href="/admin/users">Users</a>
      <a class="nav-tab active" href="/admin/sync-log">Sync log</a>
    </div>
    <div class="card">
      <table class="data-table">
        <thead>
          <tr>
            <th>View ID</th>
            <th>Timestamp</th>
            <th>Status</th>
            <th>Duration</th>
            <th>Error</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;

  return layout('Admin — Sync Log', content);
}

// ─── 9. ERROR PAGE ────────────────────────────────────────────────────────────

export function renderError(code: number, message: string): string {
  const content = `
  <div class="centered-layout">
    <div class="auth-card" style="max-width:480px;">
      <div style="font-size:48px;font-weight:700;color:#e2e8f0;margin-bottom:8px;">${code}</div>
      <div class="auth-card-logo" style="font-size:18px;">${escapeHtml(message)}</div>
      <div style="margin-top:24px;">
        <a class="btn-secondary" href="/dashboard">Go to dashboard</a>
      </div>
    </div>
  </div>`;
  return layout(`${code} Error`, content);
}

// ─── 10. INACTIVE ─────────────────────────────────────────────────────────────

export function renderInactive(): string {
  const content = `
  <div class="centered-layout">
    <div class="auth-card" style="max-width:440px;">
      <div style="font-size:36px;margin-bottom:16px;">🔒</div>
      <div class="auth-card-logo">This link is no longer active</div>
      <div class="auth-card-tagline">The project view you are looking for has been deactivated or removed. Please contact your account manager for an updated link.</div>
    </div>
  </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Link Inactive — Gravity Global</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header class="app-header">
    <div class="wordmark">Gravity Global</div>
  </header>
  ${content}
</body>
</html>`;
}

// ─── 11. PENDING ──────────────────────────────────────────────────────────────

export function renderPending(): string {
  const content = `
  <div class="centered-layout">
    <div class="auth-card" style="max-width:440px;">
      <div style="font-size:36px;margin-bottom:16px;">⏳</div>
      <div class="auth-card-logo">Data not yet available</div>
      <div class="auth-card-tagline">Your project view is being prepared. Please check back shortly — this usually takes less than a minute.</div>
    </div>
  </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Coming Soon — Gravity Global</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header class="app-header">
    <div class="wordmark">Gravity Global</div>
  </header>
  ${content}
</body>
</html>`;
}
