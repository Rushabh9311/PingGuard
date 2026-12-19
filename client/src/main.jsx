import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { generateCheckHistoryCsv } from './csv.js';
import { api, isAbortError } from './api.js';
import './styles.css';

const statusOf = (monitor) => monitor.enabled ? monitor.status : 'paused';
const statusNames = { up: 'Operational', down: 'Down', pending: 'Pending', paused: 'Paused' };
const formatTime = (value) => value ? new Date(value).toLocaleString(undefined, {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
}) : '—';
const latency = (value) => value == null ? '—' : `${value} ms`;

function Status({ value }) {
  return <span className={`status ${value}`}><span className="status-dot" />{statusNames[value] || value}</span>;
}

function Metric({ label, value, note, kind }) {
  return <article className={`metric ${kind}`}>
    <div className="metric-top">{label}</div>
    <strong>{value}</strong><small>{note}</small>
  </article>;
}

function MonitorForm({ monitor, onClose, onSave }) {
  const [name, setName] = useState(monitor?.name || '');
  const [url, setUrl] = useState(monitor?.url || '');
  const [interval, setIntervalValue] = useState(monitor?.intervalSeconds || 60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const key = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose, busy]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { await onSave({ name, url, intervalSeconds: Number(interval) }); }
    catch (e) { setError(e.message); setBusy(false); }
  }
  return <div className="modal-backdrop" onClick={busy ? undefined : onClose}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" onClick={(e) => e.stopPropagation()}>
      <div className="panel-heading"><h2 id="form-title">{monitor ? 'Edit monitor' : 'Create monitor'}</h2><button className="icon-button" onClick={onClose} disabled={busy} aria-label="Close">×</button></div>
      <form onSubmit={submit}>
        <label>Monitor name<input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Production API" /></label>
        <label>Website or API URL<input required type="url" maxLength={2048} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" /></label>
        <label>Check interval (seconds)<input required type="number" min="30" max="3600" step="1" value={interval} onChange={(e) => setIntervalValue(e.target.value)} /></label>
        <p className="hint">Public HTTP or HTTPS endpoints, every 30–3,600 seconds.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions"><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving…' : monitor ? 'Save changes' : 'Create monitor'}</button></div>
      </form>
    </section>
  </div>;
}

function CheckHistory({ monitor, checks, loading, error }) {
  const recent = checks.slice(0, 24).reverse();
  const max = Math.max(1, ...recent.map((check) => check.responseTimeMs || 0));
  const uptime = checks.length ? `${(checks.filter((check) => check.status === 'up').length / checks.length * 100).toFixed(1)}%` : '—';
  function exportCsv() {
    if (!monitor || !checks.length) return;
    const csv = generateCheckHistoryCsv(checks);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const safeName = monitor.name.trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'monitor';
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeName}-check-history.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return <section className="panel history-panel" id="history">
    <div className="panel-heading"><div><h2>Response history</h2><p>{monitor ? monitor.name : 'Select a monitor to see its checks'}</p></div><div className="history-actions">{monitor && <span className="history-count">{checks.length} recent checks</span>}<button className="secondary history-export" type="button" onClick={exportCsv} disabled={!monitor || !checks.length} title={!checks.length && monitor ? 'No check history to export' : undefined}>Export CSV</button></div></div>
    {error ? <p className="error" role="alert">{error}</p> : !monitor ? <div className="empty-state">No monitor selected</div> : loading && !checks.length ? <div className="empty-state">Loading check history…</div> : !checks.length ? <div className="empty-state">Waiting for the first recorded check.</div> : <>
      <div className="history-summary"><div><small>Latest response</small><strong>{latency(checks[0].responseTimeMs)}</strong></div><div><small>Observed uptime</small><strong>{uptime}</strong></div><div><small>Latest HTTP status</small><strong>{checks[0].statusCode ?? '—'}</strong></div></div>
      <div className="chart" role="group" aria-label="Response times for the latest checks, oldest to newest">
        <div className="chart-axis"><span>{max} ms</span><span>{Math.round(max / 2)} ms</span><span>0</span></div>
        <div className="chart-plot">{recent.map((check, index) => <div className="chart-column" key={check._id || index}><div className={`chart-bar ${check.status}`} style={{ height: `${Math.max(3, (check.responseTimeMs || 0) / max * 100)}%` }} title={`${formatTime(check.checkedAt)} · ${latency(check.responseTimeMs)} · ${statusNames[check.status]}`} /></div>)}</div>
      </div>
      <div className="chart-caption"><span>Oldest</span><span>Newest</span></div>
      <div className="history-list">{checks.slice(0, 5).map((check) => <div className="history-row" key={check._id}><Status value={check.status} /><span>{formatTime(check.checkedAt)}</span><span>{check.statusCode ?? check.error ?? '—'}</span><strong>{latency(check.responseTimeMs)}</strong></div>)}</div>
    </>}
  </section>;
}

function App() {
  const [monitors, setMonitors] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [checks, setChecks] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const refreshRequest = useRef(null);
  const refresh = useCallback(async () => {
    refreshRequest.current?.abort();
    const controller = new AbortController();
    refreshRequest.current = controller;
    try {
      const data = await api('/monitors', { signal: controller.signal });
      if (controller.signal.aborted) return;
      setMonitors(data); setError(''); setLastSync(new Date());
      setSelectedId((current) => data.some((m) => m._id === current) ? current : data[0]?._id || null);
    } catch (e) {
      if (!controller.signal.aborted && !isAbortError(e)) setError(e.message);
    }
    finally {
      if (refreshRequest.current === controller) {
        refreshRequest.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    let suspended = false;
    const poll = () => { if (!suspended && !refreshRequest.current) refresh(); };
    poll();
    const id = setInterval(poll, 5000);
    const abortOnClose = () => { suspended = true; refreshRequest.current?.abort(); };
    const resume = () => { suspended = false; poll(); };
    window.addEventListener('pagehide', abortOnClose);
    window.addEventListener('pageshow', resume);
    return () => {
      clearInterval(id);
      abortOnClose();
      window.removeEventListener('pagehide', abortOnClose);
      window.removeEventListener('pageshow', resume);
    };
  }, [refresh]);
  useEffect(() => {
    if (!selectedId) {
      setChecks([]);
      setHistoryError('');
      setHistoryLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    let requestInFlight = false;
    setChecks([]); setHistoryError('');
    setHistoryLoading(true);
    async function load() {
      if (!active || controller.signal.aborted || requestInFlight) return;
      requestInFlight = true;
      try {
        const data = await api(`/monitors/${selectedId}/checks`, { signal: controller.signal });
        if (active) { setChecks(data); setHistoryError(''); }
      } catch (e) {
        if (active && !isAbortError(e)) setHistoryError(e.message);
      } finally {
        requestInFlight = false;
        if (active) setHistoryLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
      controller.abort();
    };
  }, [selectedId]);
  useEffect(() => { if (!notice) return undefined; const timer = setTimeout(() => setNotice(''), 4000); return () => clearTimeout(timer); }, [notice]);

  const selected = monitors.find((monitor) => monitor._id === selectedId);
  const online = monitors.filter((m) => statusOf(m) === 'up').length;
  const offline = monitors.filter((m) => statusOf(m) === 'down').length;
  const measured = monitors.filter((m) => m.enabled && m.lastResponseTimeMs != null);
  const average = measured.length ? `${Math.round(measured.reduce((sum, m) => sum + m.lastResponseTimeMs, 0) / measured.length)} ms` : '—';
  const visible = useMemo(() => monitors.filter((m) => (filter === 'all' || statusOf(m) === filter) && `${m.name} ${m.url}`.toLowerCase().includes(query.toLowerCase())), [monitors, query, filter]);

  async function save(data) {
    const updated = await api(form.monitor ? `/monitors/${form.monitor._id}` : '/monitors', { method: form.monitor ? 'PATCH' : 'POST', body: JSON.stringify(data) });
    await refresh(); setSelectedId(updated._id); setForm(null); setNotice(form.monitor ? 'Monitor updated.' : 'Monitor created.');
  }
  async function action(monitor, remove) {
    if (remove && !window.confirm(`Delete ${monitor.name}?`)) return;
    setBusy(true); setNotice('');
    try {
      await api(`/monitors/${monitor._id}`, remove ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify({ enabled: !monitor.enabled }) });
      await refresh(); setNotice(remove ? 'Monitor deleted.' : monitor.enabled ? 'Monitor paused.' : 'Monitor resumed.');
    } catch (e) { setNotice(`Action failed: ${e.message}`); }
    finally { setBusy(false); }
  }

  return <div className="layout">
    <header className="sidebar"><a className="brand" href="#overview"><span className="brand-icon" aria-hidden="true"><i /><i /><i /></span><span>PingGuard</span></a><nav aria-label="Navigation"><a href="#overview">Overview</a><a href="#monitors">Monitors</a><a href="#history">History</a></nav><div className="sidebar-status"><span className={`connection-dot ${error ? 'disconnected' : ''}`} />{loading ? 'Connecting…' : error ? 'API unavailable' : 'API connected'}</div></header>
    <main id="overview">
      <header className="topbar"><h1>Overview</h1><div className="header-actions"><button className="secondary" onClick={() => refresh()}>Refresh</button><button className="primary" onClick={() => setForm({})}>+ Add monitor</button></div></header>
      {error && <div className="error banner" role="alert">Unable to load monitors. {error} Make sure your backend is running on port 5000.</div>}
      <div className="metrics"><Metric label="Total monitors" value={loading ? '—' : monitors.length} note={`${monitors.filter((m) => !m.enabled).length} paused`} kind="total" /><Metric label="Operational" value={loading ? '—' : online} note="Currently responding" kind="good" /><Metric label="Down" value={loading ? '—' : offline} note="Attention required" kind="bad" /><Metric label="Avg response time" value={average} note="Latest enabled monitors" kind="speed" /></div>
      <section className="panel" id="monitors"><div className="panel-heading"><div><h2>Monitors</h2><p>{lastSync ? `Synced ${lastSync.toLocaleTimeString()}` : 'Waiting for data'}</p></div><span className="live-label"><span className={`connection-dot ${error ? 'disconnected' : ''}`} /> Auto-refresh 5s</span></div>
        <div className="table-controls"><input aria-label="Search monitors" placeholder="Search monitors…" value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Filter monitors" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All statuses</option>{Object.entries(statusNames).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></div>
        <div className="table-scroll"><table><thead><tr><th>Monitor</th><th>Status</th><th>Response time</th><th>HTTP</th><th>Last checked</th><th>Interval</th></tr></thead><tbody>{visible.map((monitor) => <tr key={monitor._id} className={selectedId === monitor._id ? 'selected' : ''} onClick={() => setSelectedId(monitor._id)}><td><button className="monitor-name" onClick={() => setSelectedId(monitor._id)}><span className="monitor-avatar">{monitor.name.slice(0, 1).toUpperCase()}</span><span><strong>{monitor.name}</strong><small>{monitor.url}</small></span></button></td><td><Status value={statusOf(monitor)} /></td><td>{latency(monitor.lastResponseTimeMs)}</td><td>{monitor.lastStatusCode ?? '—'}</td><td>{formatTime(monitor.lastCheckedAt)}</td><td>{monitor.intervalSeconds}s</td></tr>)}</tbody></table></div>
        {!visible.length && <div className="empty-state">{loading ? 'Loading monitors…' : monitors.length ? 'No monitors match your search.' : 'No monitors yet. Add an endpoint to get started.'}</div>}
      </section>
      <div className="detail-grid"><CheckHistory monitor={selected} checks={checks} loading={historyLoading} error={historyError} /><section className="panel settings-panel"><div className="panel-heading"><h2>Monitor details</h2>{selected && <Status value={statusOf(selected)} />}</div>{selected ? <><h3>{selected.name}</h3><p className="endpoint-url">{selected.url}</p><dl><div><dt>Check interval</dt><dd>{selected.intervalSeconds}s</dd></div><div><dt>Next check</dt><dd>{selected.enabled ? formatTime(selected.nextCheckAt) : 'Paused'}</dd></div><div><dt>Created</dt><dd>{formatTime(selected.createdAt)}</dd></div></dl><div className="detail-actions"><button className="secondary" onClick={() => setForm({ monitor: selected })}>Edit settings</button><button className="secondary" disabled={busy} onClick={() => action(selected, false)}>{selected.enabled ? 'Pause monitor' : 'Resume monitor'}</button><button className="danger" disabled={busy} onClick={() => action(selected, true)}>Delete monitor</button></div></> : <div className="empty-state">Select a monitor to manage its settings.</div>}</section></div>
    </main>{form && <MonitorForm key={form.monitor?._id || 'new'} monitor={form.monitor} onClose={() => setForm(null)} onSave={save} />}{notice && <div className="toast" role="status">{notice}</div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
