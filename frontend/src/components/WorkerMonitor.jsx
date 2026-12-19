import { useEffect, useState } from "react";

import {
    Cpu,
    CheckCircle2,
    AlertCircle,
    Activity
} from "lucide-react";

import { api } from "../services/api";

function WorkerMonitor() {

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("online");

    useEffect(() => {

        let mounted = true;
        let loading = false;

        const fetchWorkers = async () => {

            if (loading) return;
            loading = true;

            try {

                const result = await api.getWorkers();

                if (mounted) {
                    setData(result);
                    setError("");
                }

            } catch (err) {

                if (mounted) {
                    setError(err.message);
                }

            } finally {
                loading = false;
            }
        };

        void fetchWorkers();

        const interval = setInterval(fetchWorkers, 5000);

        return () => {
            mounted = false;
            clearInterval(interval);
        };

    }, []);

    const filteredWorkers =
        data?.workers.filter(worker =>
            filter === "all" ||
            worker.status === filter
        ) || [];

    return (
        <section className="panel">

            <div className="panel-header">
                <h2>
                    <Cpu size={20} />
                    Worker fleet
                </h2>

                <span className="worker-update-label">
                    Refreshes every 5 seconds
                </span>
            </div>

            {error && (
                <p className="worker-error">
                    Worker information unavailable: {error}
                </p>
            )}

            {!data && !error && (
                <p className="empty-state">
                    Loading workers...
                </p>
            )}

            {data && (
                <>

                    <div className="worker-summary">

                        <div className="worker-metric">
                            <CheckCircle2
                                size={18}
                                className="worker-online"
                            />

                            <span>Online</span>
                            <strong>{data.onlineWorkers}</strong>
                        </div>

                        <div className="worker-metric">
                            <AlertCircle
                                size={18}
                                className="worker-offline"
                            />

                            <span>Offline (24h)</span>
                            <strong>{data.offlineWorkers}</strong>
                        </div>

                        <div className="worker-metric">
                            <Activity size={18} />

                            <span>Available slots</span>
                            <strong>{data.availableSlots}</strong>
                        </div>

                    </div>

                    <div
                        className="worker-filter-bar"
                        role="group"
                        aria-label="Filter workers"
                    >

                        <button
                            type="button"
                            className={`worker-filter-button ${
                                filter === "online" ? "active" : ""
                            }`}
                            aria-pressed={filter === "online"}
                            onClick={() => setFilter("online")}
                        >
                            Online ({data.onlineWorkers})
                        </button>

                        <button
                            type="button"
                            className={`worker-filter-button ${
                                filter === "offline" ? "active" : ""
                            }`}
                            aria-pressed={filter === "offline"}
                            onClick={() => setFilter("offline")}
                        >
                            Offline ({data.offlineWorkers})
                        </button>

                        <button
                            type="button"
                            className={`worker-filter-button ${
                                filter === "all" ? "active" : ""
                            }`}
                            aria-pressed={filter === "all"}
                            onClick={() => setFilter("all")}
                        >
                            All ({data.totalWorkers})
                        </button>

                    </div>

                    {filteredWorkers.length === 0 && (
                        <p className="empty-state">

                            {filter === "online"
                                ? "No workers are currently online."
                                : filter === "offline"
                                    ? "No offline workers in the last 24 hours."
                                    : "No registered workers."}

                        </p>
                    )}

                    <div className="workers-grid">

                        {filteredWorkers.map(worker => {

                            const online =
                                worker.status === "online";

                            const usage =
                                online && worker.concurrency > 0
                                    ? Math.min(
                                        100,
                                        worker.activeJobs /
                                        worker.concurrency * 100
                                    )
                                    : 0;

                            return (

                                <div
                                    className="worker-card"
                                    key={worker.workerId}
                                >

                                    <div className="worker-top">

                                        <Cpu size={24} />

                                        <span className={`worker-badge ${
                                            online
                                                ? "worker-online"
                                                : "worker-offline"
                                        }`}>
                                            {worker.status}
                                        </span>

                                    </div>

                                    <h3>{worker.hostname}</h3>

                                    <p>PID: {worker.pid}</p>

                                    <small className="worker-id">
                                        {worker.workerId}
                                    </small>

                                    <div className="worker-load">

                                        <span>Execution slots</span>

                                        <strong>
                                            {online
                                                ? `${worker.activeJobs}/${worker.concurrency}`
                                                : "Unavailable"}
                                        </strong>

                                    </div>

                                    <div className="worker-progress">

                                        <div
                                            style={{
                                                width: `${usage}%`
                                            }}
                                        />

                                    </div>

                                    <div className="worker-last-seen">

                                        Last seen:{" "}

                                        {new Date(
                                            worker.lastSeen
                                        ).toLocaleString()}

                                    </div>

                                </div>
                            );
                        })}

                    </div>

                </>
            )}

        </section>
    );
}

export default WorkerMonitor;