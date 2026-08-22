"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import Navbar from "../components/Navbar";
import { getMetrics, type Metrics, type Profile } from "../lib/api";

export default function Home() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getMetrics()
      .then((data) => {
        if (cancelled) return;
        setProfile(data.profile);
        setMetrics(data.metrics);
      })
      .catch(() => {
        if (!cancelled) setOffline(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const show = (value: number | string | null | undefined, suffix = "") =>
    value === null || value === undefined || value === "" ? "—" : `${value}${suffix}`;

  return (
    <main className="hero">
      <div className="grid-bg" />

      <Navbar />

      <div className="hero-content">
        <span className="badge">AI HEALTH • FITNESS • NUTRITION</span>

        <h1>
          AURA <span>AI</span>
        </h1>

        <p>
          Personal AI Health Coach with Memory, Voice Assistant, Diet Planning,
          Fitness Tracking and RAG Intelligence
        </p>

        <div className="voice-orb">
          <div className="voice-core" />
        </div>

        <div className="buttons">
          <button className="primary" onClick={() => router.push("/chat")}>
            Start Conversation
          </button>

          <button
            className="secondary"
            onClick={() => router.push("/chat?voice=1")}
          >
            🎤 Voice Assistant
          </button>
        </div>

        {offline && (
          <p className="hero-offline">
            Backend offline — start it with <code>uvicorn main:app --reload</code>
          </p>
        )}

        <div className="stats-panel">
          <div className="stat-card">
            <h3>BMI</h3>
            <p>{show(metrics?.bmi)}</p>
            {metrics?.bmi_category && (
              <span className="stat-note">{metrics.bmi_category}</span>
            )}
          </div>

          <div className="stat-card">
            <h3>Protein</h3>
            <p>{show(metrics?.protein_target, "g")}</p>
            <span className="stat-note">daily target</span>
          </div>

          <div className="stat-card">
            <h3>Goal</h3>
            <p className="stat-small">{show(profile?.goal)}</p>
            <span className="stat-note">{show(profile?.activity_level)}</span>
          </div>
        </div>
      </div>
    </main>
  );
}
