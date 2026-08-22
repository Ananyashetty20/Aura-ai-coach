"use client";

import { agentIcon } from "../lib/agents";
import type { Profile } from "../lib/api";

export interface HistoryTurn {
  id: string;
  question: string;
  answer: string;
  agent?: string;
  timestamp?: string;
}

interface SidebarProps {
  turns: HistoryTurn[];
  activeId: string | null;
  profile: Profile | null;
  bmi: string;
  loading: boolean;
  onSelect: (turn: HistoryTurn) => void;
  onNewChat: () => void;
  onClearHistory: () => void;
}

function formatTime(timestamp?: string) {
  if (!timestamp) return "";

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Sidebar({
  turns,
  activeId,
  profile,
  bmi,
  loading,
  onSelect,
  onNewChat,
  onClearHistory,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">AURA AI</div>

      <div className="profile-card">
        <h3>{profile?.name ?? "Set up your profile"}</h3>
        <p>Goal: {profile?.goal ?? "—"}</p>
        <p>BMI: {bmi}</p>
      </div>

      <button className="new-chat-btn" onClick={onNewChat}>
        + New Chat
      </button>

      <div className="history-heading">
        <span>Chat History</span>
        {turns.length > 0 && <span className="history-count">{turns.length}</span>}
      </div>

      <div className="history-list">
        {loading && <p className="history-empty">Loading history…</p>}

        {!loading && turns.length === 0 && (
          <p className="history-empty">
            No conversations yet. Ask AURA something to start building your
            history.
          </p>
        )}

        {!loading &&
          turns.map((turn) => (
            <button
              key={turn.id}
              className={
                turn.id === activeId
                  ? "history-item history-item-active"
                  : "history-item"
              }
              onClick={() => onSelect(turn)}
              title={turn.question}
            >
              <span className="history-item-icon">{agentIcon(turn.agent)}</span>

              <span className="history-item-body">
                <span className="history-item-title">{turn.question}</span>
                {turn.timestamp && (
                  <span className="history-item-time">
                    {formatTime(turn.timestamp)}
                  </span>
                )}
              </span>
            </button>
          ))}
      </div>

      {turns.length > 0 && (
        <button className="clear-history-btn" onClick={onClearHistory}>
          Clear history
        </button>
      )}
    </aside>
  );
}
