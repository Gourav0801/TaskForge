
import { useEffect, useState } from "react";

import {
    Layers3,
    LockKeyhole,
    Mail
} from "lucide-react";

import App from "../App";

import {
    api,
    setAccessToken
} from "../services/api";

function AuthGate() {

    const [session, setSession] = useState(null);

    const [email, setEmail] = useState("");

    const [password, setPassword] = useState("");

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    const logout = () => {

        setAccessToken("");

        setSession(null);
    };

    useEffect(() => {

        if (!session) return;

        const expireSession = () => {

            setAccessToken("");

            setSession(null);

            setError(
                "Your session has expired. Please log in again."
            );
        };

        window.addEventListener(
            "taskforge:unauthorized",
            expireSession
        );

        const timer = setTimeout(
            expireSession,
            session.expiresIn * 1000
        );

        return () => {

            clearTimeout(timer);

            window.removeEventListener(
                "taskforge:unauthorized",
                expireSession
            );
        };

    }, [session]);

    const handleLogin = async event => {

        event.preventDefault();

        setLoading(true);
        setError("");

        try {

            const result = await api.login({
                email,
                password
            });

            setAccessToken(result.token);

            setSession(result);

            setPassword("");

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    };

    if (session) {

        return (
            <App
                accessToken={session.token}
                user={session.user}
                onLogout={logout}
            />
        );
    }

    return (

        <div className="auth-shell">

            <div className="auth-card">

                <div className="auth-brand">
                    <Layers3 size={36} />
                </div>

                <h1>TaskForge</h1>

                <p>Sign in to your execution workspace</p>

                <form onSubmit={handleLogin}>

                    <label>
                        <Mail size={16} />
                        Email address
                    </label>

                    <input
                        type="email"
                        autoComplete="username"
                        placeholder="Enter your email"
                        required
                        value={email}
                        onChange={e =>
                            setEmail(e.target.value)
                        }
                    />

                    <label>
                        <LockKeyhole size={16} />
                        Password
                    </label>

                    <input
                        type="password"
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        required
                        value={password}
                        onChange={e =>
                            setPassword(e.target.value)
                        }
                    />

                    {error && (
                        <div className="auth-error" role="alert">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                    >
                        {loading
                            ? "Signing in..."
                            : "Sign in"}
                    </button>

                </form>

            </div>

        </div>
    );
}

export default AuthGate;
