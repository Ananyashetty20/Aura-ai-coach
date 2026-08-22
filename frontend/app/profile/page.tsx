"use client";

import { useEffect, useState } from "react";

import Navbar from "../../components/Navbar";
import { getProfile, saveProfile, type Profile } from "../../lib/api";

const DIET_TYPES = ["Vegetarian", "Non-Vegetarian", "Vegan", "Eggetarian"];

const ACTIVITY_LEVELS = [
  "Sedentary",
  "Lightly Active",
  "Moderately Active",
  "Active",
  "Very Active",
];

type Form = Record<keyof Profile, string>;

const EMPTY: Form = {
  name: "",
  age: "",
  weight: "",
  height: "",
  goal: "",
  diet_type: "",
  activity_level: "",
};

export default function ProfilePage() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getProfile()
      .then((profile) => {
        if (cancelled) return;

        setForm({
          name: profile.name ?? "",
          age: profile.age?.toString() ?? "",
          weight: profile.weight?.toString() ?? "",
          height: profile.height?.toString() ?? "",
          goal: profile.goal ?? "",
          diet_type: profile.diet_type ?? "",
          activity_level: profile.activity_level ?? "",
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load your profile."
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

  const update = (field: keyof Form) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const updated = await saveProfile(form);

      setForm({
        name: updated.name ?? "",
        age: updated.age?.toString() ?? "",
        weight: updated.weight?.toString() ?? "",
        height: updated.height?.toString() ?? "",
        goal: updated.goal ?? "",
        diet_type: updated.diet_type ?? "",
        activity_level: updated.activity_level ?? "",
      });

      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const bmi = (() => {
    const weight = Number(form.weight.replace(/[^\d.]/g, ""));
    const height = Number(form.height.replace(/[^\d.]/g, ""));

    if (!weight || !height) return null;

    return (weight / (height / 100) ** 2).toFixed(1);
  })();

  return (
    <main className="app-page">
      <Navbar />

      <div className="profile-page">
        <header className="page-header">
          <h1>Your Profile</h1>
          <p>
            AURA uses these values in every agent prompt and in every health
            calculation.
          </p>
        </header>

        {loading ? (
          <div className="panel-note">Loading your profile…</div>
        ) : (
          <div className="profile-layout">
            {/* noValidate: the backend is the single source of validation
                truth, so its message is what the user sees rather than a
                browser-native tooltip. */}
            <form className="profile-form" onSubmit={submit} noValidate>
              <div className="field-row">
                <label>
                  <span>Name</span>
                  <input
                    value={form.name}
                    placeholder="Ananya"
                    onChange={(e) => update("name")(e.target.value)}
                  />
                </label>

                <label>
                  <span>Age (1-120)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.age}
                    placeholder="25"
                    onChange={(e) => update("age")(e.target.value)}
                  />
                </label>
              </div>

              <div className="field-row">
                <label>
                  <span>Weight in kg (20-400)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.weight}
                    placeholder="100"
                    onChange={(e) => update("weight")(e.target.value)}
                  />
                </label>

                <label>
                  <span>Height in cm (50-260)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.height}
                    placeholder="175"
                    onChange={(e) => update("height")(e.target.value)}
                  />
                </label>
              </div>

              <label>
                <span>Goal</span>
                <input
                  value={form.goal}
                  placeholder="Lose 20 kg"
                  onChange={(e) => update("goal")(e.target.value)}
                />
              </label>

              <div className="field-row">
                <label>
                  <span>Diet Type</span>
                  <select
                    value={form.diet_type}
                    onChange={(e) => update("diet_type")(e.target.value)}
                  >
                    <option value="">Not set</option>
                    {DIET_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Activity Level</span>
                  <select
                    value={form.activity_level}
                    onChange={(e) => update("activity_level")(e.target.value)}
                  >
                    <option value="">Not set</option>
                    {ACTIVITY_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {error && <div className="form-error">{error}</div>}
              {saved && <div className="form-success">Profile saved ✓</div>}

              <button className="primary" type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save Profile"}
              </button>
            </form>

            <aside className="profile-preview">
              <h3>How AURA sees you</h3>

              <dl>
                <div>
                  <dt>Name</dt>
                  <dd>{form.name || "—"}</dd>
                </div>
                <div>
                  <dt>Age</dt>
                  <dd>{form.age || "—"}</dd>
                </div>
                <div>
                  <dt>Weight</dt>
                  <dd>{form.weight ? `${form.weight} kg` : "—"}</dd>
                </div>
                <div>
                  <dt>Height</dt>
                  <dd>{form.height ? `${form.height} cm` : "—"}</dd>
                </div>
                <div>
                  <dt>Goal</dt>
                  <dd>{form.goal || "—"}</dd>
                </div>
                <div>
                  <dt>Diet</dt>
                  <dd>{form.diet_type || "—"}</dd>
                </div>
                <div>
                  <dt>Activity</dt>
                  <dd>{form.activity_level || "—"}</dd>
                </div>
                <div>
                  <dt>BMI</dt>
                  <dd>{bmi ?? "—"}</dd>
                </div>
              </dl>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
