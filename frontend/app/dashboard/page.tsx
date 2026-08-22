"use client";

import { useEffect, useState } from "react";

import Navbar from "../../components/Navbar";
import { getMetrics, type Metrics, type Profile } from "../../lib/api";

const WORKOUT_TARGET = 20;

const BMI_TONE: Record<string, string> = {
  Underweight: "tone-amber",
  Healthy: "tone-green",
  Overweight: "tone-amber",
  Obese: "tone-red",
};

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [workouts, setWorkouts] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    getMetrics()
      .then((data) => {
        if (cancelled) return;
        setProfile(data.profile);
        setMetrics(data.metrics);
        setWorkouts(data.workouts);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load your data."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const progress = Math.min(
    Math.round((workouts / WORKOUT_TARGET) * 100),
    100
  );

  const value = (input: number | string | null | undefined, suffix = "") =>
    input === null || input === undefined || input === ""
      ? "—"
      : `${input}${suffix}`;

  return (
    <main className="app-page">
      <Navbar />

      <div className="dashboard">
        <header className="page-header">
          <h1>Health Dashboard</h1>
          <p>
            Live figures derived from your saved profile — nothing here is
            estimated or simulated.
          </p>
        </header>

        {loading && <div className="panel-note">Loading your metrics…</div>}

        {error && (
          <div className="banner">
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="metric-row">
              <div className="metric-card metric-hero">
                <h3>Body Mass Index</h3>
                <p className="metric-value">{value(metrics?.bmi)}</p>
                {metrics?.bmi_category && (
                  <span
                    className={`metric-tag ${
                      BMI_TONE[metrics.bmi_category] ?? ""
                    }`}
                  >
                    {metrics.bmi_category}
                  </span>
                )}
                <span className="metric-formula">weight ÷ height²</span>
              </div>

              <div className="metric-card">
                <h3>Protein Target</h3>
                <p className="metric-value">
                  {value(metrics?.protein_target, " g")}
                </p>
                <span className="metric-formula">1.8 g per kg bodyweight</span>
              </div>

              <div className="metric-card">
                <h3>Maintenance Calories</h3>
                <p className="metric-value">
                  {value(metrics?.maintenance_calories)}
                </p>
                <span className="metric-formula">30 kcal per kg</span>
              </div>

              <div className="metric-card">
                <h3>Fat-Loss Calories</h3>
                <p className="metric-value">
                  {value(metrics?.fat_loss_calories)}
                </p>
                <span className="metric-formula">maintenance − 500 kcal</span>
              </div>
            </div>

            <div className="dashboard-grid">
              <div className="dashboard-card">
                <h3>Name</h3>
                <p>{value(profile?.name)}</p>
              </div>

              <div className="dashboard-card">
                <h3>Age</h3>
                <p>{value(profile?.age)}</p>
              </div>

              <div className="dashboard-card">
                <h3>Weight</h3>
                <p>{value(profile?.weight, " kg")}</p>
              </div>

              <div className="dashboard-card">
                <h3>Height</h3>
                <p>{value(profile?.height, " cm")}</p>
              </div>

              <div className="dashboard-card">
                <h3>Goal</h3>
                <p className="card-text">{value(profile?.goal)}</p>
              </div>

              <div className="dashboard-card">
                <h3>Diet Type</h3>
                <p className="card-text">{value(profile?.diet_type)}</p>
              </div>

              <div className="dashboard-card">
                <h3>Activity Level</h3>
                <p className="card-text">{value(profile?.activity_level)}</p>
              </div>

              <div className="dashboard-card">
                <h3>Workouts Logged</h3>
                <p>{workouts}</p>

                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <span className="metric-formula">
                  {progress}% of a {WORKOUT_TARGET}-session block
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
