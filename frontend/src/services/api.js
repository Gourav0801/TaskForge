
export const API_URL =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV
        ? "http://127.0.0.1:5000"
        : window.location.origin);

let accessToken = "";

export const setAccessToken = token => {
    accessToken = token || "";
};

const request = async (path, options = {}) => {

    const currentToken = accessToken;

    const response = await fetch(`${API_URL}${path}`, {

        ...options,

        headers: {

            "Content-Type": "application/json",

            ...(currentToken
                ? {
                    Authorization: `Bearer ${currentToken}`
                }
                : {}),

            ...options.headers
        }
    });

    const data = await response.json();

    if (
        response.status === 401 &&
        currentToken &&
        currentToken === accessToken
    ) {
        window.dispatchEvent(
            new Event("taskforge:unauthorized")
        );
    }

    if (!response.ok) {
        throw new Error(
            data.message || "API request failed"
        );
    }

    return data;
};

export const api = {

    login: credentials =>
        request("/api/auth/login", {
            method: "POST",
            body: JSON.stringify(credentials)
        }),

    getJobs: () =>
        request("/api/jobs"),

    getStats: () =>
        request("/api/jobs/stats"),

    getHealth: () =>
        request("/api/health"),

    getWorkers: () =>
        request("/api/workers"),

    createJob: data =>
        request("/api/jobs", {
            method: "POST",
            body: JSON.stringify(data)
        }),

    retryJob: id =>
        request(
            `/api/jobs/${encodeURIComponent(id)}/retry`,
            { method: "POST" }
        ),

    getHistory: (page = 1, status = "all") =>
        request(
            `/api/history?page=${page}&limit=10&status=${status}`
        ),

    getHistoryStats: () =>
        request("/api/history/stats")
};
