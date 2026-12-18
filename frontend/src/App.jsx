
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import WorkerMonitor from "./components/WorkerMonitor";

import {
  Layers3,
  LayoutDashboard,
  History,
  Activity,
  CheckCircle2,
  AlertCircle,
  Clock,
  Plus,
  RefreshCw,
  Search,
  Moon,
  Sun
} from "lucide-react";

import { api, API_URL } from "./services/api";
import "./App.css";

const priorityNames = {
  0: "Unassigned",
  1: "High",
  5: "Medium",
  10: "Low"
};

const initialForm = {
  name: "",
  priority: 5,
  delay: 0,
  duration: 5,
  failUntil: 0,
  taskType: "simulation",
  payload: "",
};

function StatCard({ label, value, icon, color }) {
  const Icon = icon;

  return (
    <div className="stat-card">
      <div className="stat-header">
        <span>{label}</span>

        <div className={`stat-icon ${color}`}>
          <Icon size={20} />
        </div>
      </div>

      <h2>{value ?? "—"}</h2>
    </div>
  );
}

function JobTable({ jobs, onRetry, history = false, busy }) {
  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Job ID</th>
            <th>Job name</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Progress</th>
            <th>Attempts</th>
            <th>Details</th>

            {!history && <th>Action</th>}
          </tr>
        </thead>

        <tbody>
          {jobs.map(job => (
            <tr key={job.archiveKey || job.jobId}>

              <td>#{job.jobId}</td>

              <td className="job-name">
                {job.name}
              </td>

              <td>
                <span className={`status ${job.status}`}>
                  {job.status}
                </span>
              </td>

              <td>
                {priorityNames[job.priority] ||
                  "Unknown"}
              </td>

              <td>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          Number(job.progress) || 0
                        )
                      )}%`
                    }}
                  />
                </div>

                <small>
                  {Number(job.progress) || 0}%
                </small>
              </td>

              <td>{job.attemptsMade || 0}</td>

              <td>
                <details>
                  <summary>View</summary>
                  <pre>
                    {JSON.stringify({
                      createdAt: job.createdAt,
                      finishedAt: job.finishedAt,
                      result: job.result,
                      failedReason: job.failedReason
                    }, null, 2)}
                  </pre>
                </details>
              </td>

              {!history && (
                <td>
                  {job.status === "failed" ? (
                    <button
                      className="retry-button"
                      disabled={busy}
                      onClick={() =>
                        onRetry(job.jobId)
                      }
                    >
                      Retry
                    </button>
                  ) : "—"}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {jobs.length === 0 && (
        <div className="empty-state">
          No matching jobs found.
        </div>
      )}
    </div>
  );
}

function App({ accessToken, user, onLogout }) {

  const [page, setPage] = useState("dashboard");
  const [dark, setDark] = useState(true);

  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState({
    jobs: [],
    totalPages: 0
  });

  const [analytics, setAnalytics] = useState(null);

  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [historyFilter, setHistoryFilter] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);

  const [form, setForm] = useState(initialForm);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const refreshRef = useRef(() => { });

  // Live queue data and Socket.IO connection
  useEffect(() => {

    let mounted = true;
    let loading = false;
    let refreshRequested = false;
    let debounceTimer;

    const refresh = async () => {

      if (!mounted) return;

      if (loading) {
        refreshRequested = true;
        return;
      }

      loading = true;

      try {
        const [jobsData, statsData] =
          await Promise.all([
            api.getJobs(),
            api.getStats()
          ]);

        if (mounted) {
          setJobs(jobsData.jobs);
          setStats(statsData);
          setError("");
        }

      } catch (err) {
        if (mounted) setError(err.message);

      } finally {
        loading = false;

        if (mounted && refreshRequested) {
          refreshRequested = false;
          void refresh();
        }
      }
    };

    refreshRef.current = refresh;

    const socket = io(API_URL, {
      auth: {
        token: accessToken
      }
    });
    socket.on("connect", () => {
      setConnected(true);
      void refresh();
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("connect_error", () => {
      setConnected(false);
    });

    socket.on("job:updated", event => {

      setLastEvent(event);

      // Avoid excessive API requests during event bursts
      if (!debounceTimer) {
        debounceTimer = setTimeout(() => {
          debounceTimer = null;
          void refresh();
        }, 250);
      }
    });

    void refresh();

    // Fallback if socket events are missed
    const interval = setInterval(refresh, 5000);

    return () => {
      mounted = false;
      clearInterval(interval);
      clearTimeout(debounceTimer);

      socket.removeAllListeners();
      socket.disconnect();

      refreshRef.current = () => { };
    };

  }, [accessToken]);

  // Persistent job history and analytics
  useEffect(() => {

    let mounted = true;
    let loading = false;

    const loadHistory = async () => {

      if (loading) return;
      loading = true;

      try {
        const [historyData, analyticsData] =
          await Promise.all([
            api.getHistory(historyPage, historyFilter),
            api.getHistoryStats()
          ]);

        if (mounted) {
          setHistory(historyData);
          setAnalytics(analyticsData);
          setHistoryError("");
        }

      } catch (err) {
        if (mounted) setHistoryError(err.message);

      } finally {
        loading = false;
      }
    };

    void loadHistory();

    const interval = setInterval(loadHistory, 10000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };

  }, [historyPage, historyFilter]);

  const updateForm = (key, value) => {
    setForm(previous => ({
      ...previous,
      [key]: value
    }));
  };

  const submitJob = async event => {
    event.preventDefault();

    setBusy(true);
    setNotice("");

    try {
      const payload =
        form.taskType === "simulation"
          ? {}
          : JSON.parse(form.payload || "{}");

      if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
      ) {
        throw new Error("Payload must be a JSON object");
      }

      const result = await api.createJob({
        name: form.name.trim(),
        priority: Number(form.priority),
        delay: Number(form.delay) * 1000,

        data: {
          taskType: form.taskType,
          payload,
          durationMs: Number(form.duration) * 1000,
          failUntil: Number(form.failUntil),
        },
      });

      setNotice(`Job #${result.jobId} submitted successfully.`);
      setForm(initialForm);

      void refreshRef.current();

    } catch (err) {
      setNotice(err.message);

    } finally {
      setBusy(false);
    }
  };

  const retryJob = async id => {
    setBusy(true);
    setNotice("");

    try {
      const result = await api.retryJob(id);

      setNotice(
        `Job #${id} resubmitted as #${result.jobId}.`
      );

      void refreshRef.current();

    } catch (err) {
      setNotice(err.message);

    } finally {
      setBusy(false);
    }
  };

  const filteredJobs = jobs.filter(job => {

    const matchesStatus =
      filter === "all" || job.status === filter;

    const query = search.toLowerCase();

    const matchesSearch =
      job.name.toLowerCase().includes(query) ||
      String(job.jobId).includes(query);

    return matchesStatus && matchesSearch;
  });

  const queued = stats
    ? (stats.waiting || 0) +
    (stats.prioritized || 0) +
    (stats.paused || 0)
    : null;

  return (
    <div className={`app ${dark ? "dark" : "light"}`}>

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <Layers3 size={25} />
          </div>

          <div>
            <h2>TaskForge</h2>
            <small>Execution platform</small>
          </div>
        </div>

        <nav>

          <button
            className={page === "dashboard"
              ? "nav-button selected"
              : "nav-button"}
            onClick={() => setPage("dashboard")}
          >
            <LayoutDashboard size={19} />
            Dashboard
          </button>

          <button
            className={page === "history"
              ? "nav-button selected"
              : "nav-button"}
            onClick={() => setPage("history")}
          >
            <History size={19} />
            Job history
          </button>

        </nav>

        <div className="sidebar-footer">
          <div className="operator-profile">
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>

          <button
            className="theme-button"
            onClick={onLogout}
          >
            Sign out
          </button>

          <span className="connection-label">
            <span className={`connection-dot ${connected ? "online" : "offline"
              }`} />

            {connected
              ? "Live connection"
              : "Polling mode"}
          </span>

          <button
            className="theme-button"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
            {dark ? "Light mode" : "Dark mode"}
          </button>

        </div>

      </aside>

      <main className="main">

        <header className="page-header">

          <div>
            <h1>
              {page === "dashboard"
                ? "Dashboard"
                : "Job history"}
            </h1>

            <p>
              {page === "dashboard"
                ? "Monitor and manage background jobs."
                : "Archived execution records and performance."}
            </p>
          </div>

          <button
            className="secondary-button"
            onClick={() => void refreshRef.current()}
          >
            <RefreshCw size={16} />
            Refresh queue
          </button>

        </header>

        {error && (
          <div className="message error-message">
            {error}
          </div>
        )}

        {notice && (
          <div className="message" role="status">
            {notice}
          </div>
        )}

        {page === "dashboard" ? (
          <>

            <section className="stats-grid">

              <StatCard
                label="Total queue jobs"
                value={stats?.total}
                icon={Layers3}
                color="purple"
              />

              <StatCard
                label="Completed"
                value={stats?.completed}
                icon={CheckCircle2}
                color="green"
              />

              <StatCard
                label="Processing"
                value={stats?.active}
                icon={Activity}
                color="blue"
              />

              <StatCard
                label="Failed"
                value={stats?.failed}
                icon={AlertCircle}
                color="red"
              />

              <StatCard
                label="Queued"
                value={queued}
                icon={Clock}
                color="orange"
              />

              <StatCard
                label="Delayed"
                value={stats?.delayed}
                icon={Clock}
                color="purple"
              />

            </section>
            <WorkerMonitor />
            <section className="panel">

              <h2>
                <Plus size={20} />
                Create a job
              </h2>

              <form
                className="job-form"
                onSubmit={submitJob}
              >

                <label>
                  Job name

                  <input
                    required
                    maxLength={100}
                    placeholder="generate-report"
                    value={form.name}
                    onChange={e =>
                      updateForm("name", e.target.value)
                    }
                  />
                </label>
                <label>
                  Job Type

                  <select
                    value={form.taskType}
                    onChange={(e) =>
                      updateForm("taskType", e.target.value)
                    }
                  >
                    <option value="simulation">
                      Simulation
                    </option>

                    <option value="number-report">
                      Number Report
                    </option>

                    <option value="text-analysis">
                      Text Analysis
                    </option>
                  </select>
                </label>

                {form.taskType !== "simulation" && (
                  <label>
                    Job Payload (JSON)

                    <textarea
                      className="job-payload"
                      rows={5}
                      value={form.payload}
                      onChange={(e) =>
                        updateForm("payload", e.target.value)
                      }
                      placeholder={
                        form.taskType === "number-report"
                          ? '{"values":[10,20,30]}'
                          : '{"text":"Hello from TaskForge"}'
                      }
                      required
                    />
                  </label>
                )}

                <label>
                  Priority

                  <select
                    value={form.priority}
                    onChange={e =>
                      updateForm("priority", e.target.value)
                    }
                  >
                    <option value="1">High</option>
                    <option value="5">Medium</option>
                    <option value="10">Low</option>
                  </select>
                </label>

                <label>
                  Delay (seconds)

                  <input
                    type="number"
                    min="0"
                    max="604800"
                    required
                    value={form.delay}
                    onChange={e =>
                      updateForm("delay", e.target.value)
                    }
                  />
                </label>

                <label>
                  Test duration (seconds)

                  <input
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={form.duration}
                    onChange={e =>
                      updateForm("duration", e.target.value)
                    }
                  />
                </label>

                <label>
                  Simulated failures

                  <select
                    value={form.failUntil}
                    onChange={e =>
                      updateForm("failUntil", e.target.value)
                    }
                  >
                    <option value="0">None</option>
                    <option value="1">1 failure</option>
                    <option value="2">2 failures</option>
                    <option value="3">Permanent failure</option>
                  </select>
                </label>

                <button
                  className="primary-button"
                  disabled={busy || !form.name.trim()}
                >
                  <Plus size={17} />
                  Submit job
                </button>

              </form>

            </section>

            <section className="panel">

              <div className="panel-header">
                <h2>Recent jobs</h2>

                <div className="table-controls">

                  <div className="search-box">
                    <Search size={16} />

                    <input
                      placeholder="Search jobs..."
                      value={search}
                      onChange={e =>
                        setSearch(e.target.value)
                      }
                    />
                  </div>

                  <select
                    aria-label="Filter by job status"
                    value={filter}
                    onChange={e =>
                      setFilter(e.target.value)
                    }
                  >
                    <option value="all">All statuses</option>

                    {[
                      "waiting",
                      "prioritized",
                      "active",
                      "completed",
                      "failed",
                      "delayed",
                      "paused"
                    ].map(status => (
                      <option
                        key={status}
                        value={status}
                      >
                        {status}
                      </option>
                    ))}
                  </select>

                </div>
              </div>

              <JobTable
                jobs={filteredJobs}
                onRetry={retryJob}
                busy={busy}
              />

            </section>

            {lastEvent && (
              <div className="event-footer">
                <Activity size={16} />
                Latest live event: Job #{lastEvent.jobId}
                {" — "}{lastEvent.event}
              </div>
            )}

          </>
        ) : (
          <>

            {historyError && (
              <div className="message error-message">
                {historyError}
              </div>
            )}

            <section className="stats-grid">

              <StatCard
                label="Archived jobs"
                value={analytics?.total}
                icon={History}
                color="purple"
              />

              <StatCard
                label="Success rate"
                value={analytics
                  ? `${analytics.successRate}%`
                  : null}
                icon={CheckCircle2}
                color="green"
              />

              <StatCard
                label="Failed jobs"
                value={analytics?.failed}
                icon={AlertCircle}
                color="red"
              />

              <StatCard
                label="Average successful attempt"
                value={analytics
                  ? `${analytics.avgExecutionTime} ms`
                  : null}
                icon={Clock}
                color="blue"
              />

            </section>

            <section className="panel">

              <div className="panel-header">
                <h2>Execution history</h2>

                <select
                  aria-label="Filter history"
                  value={historyFilter}
                  onChange={e => {
                    setHistoryFilter(e.target.value);
                    setHistoryPage(1);
                  }}
                >
                  <option value="all">All records</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              <JobTable
                jobs={history.jobs}
                history
              />

              <div className="pagination">

                <button
                  disabled={historyPage <= 1}
                  onClick={() =>
                    setHistoryPage(p => p - 1)
                  }
                  className="secondary-button"
                >
                  Previous
                </button>

                <span>
                  Page {historyPage} of{" "}
                  {Math.max(1, history.totalPages)}
                </span>

                <button
                  disabled={
                    historyPage >= history.totalPages
                  }
                  onClick={() =>
                    setHistoryPage(p => p + 1)
                  }
                  className="secondary-button"
                >
                  Next
                </button>

              </div>

            </section>

          </>
        )}

      </main>

    </div>
  );
}

export default App;
