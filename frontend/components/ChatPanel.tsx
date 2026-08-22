"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import Sidebar, { type HistoryTurn } from "./Sidebar";
import { AGENT_META } from "../lib/agents";
import {
  ApiError,
  clearHistory,
  getHistory,
  getProfile,
  getStatus,
  sendChat,
  speak,
  type HistoryMessage,
  type Profile,
} from "../lib/api";

type Role = "user" | "assistant";

interface Message {
  id: number;
  role: Role;
  text: string;
  agent?: string;
  agentLabel?: string;
  agentIcon?: string;
  ragUsed?: boolean;
  isError?: boolean;
}

/** idle → listening → processing → speaking → idle */
type VoicePhase = "idle" | "listening" | "processing" | "speaking";

/* Minimal shape of the Web Speech API surface this component uses. */
interface SpeechResultEvent {
  results: { 0: { 0: { transcript: string } } };
}

interface SpeechErrorEvent {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const VOICE_HINTS: Record<VoicePhase, string> = {
  idle: "Tap the microphone to speak",
  listening: "Listening…",
  processing: "Processing…",
  speaking: "Speaking…",
};

/** One prompt per agent, so every route can be demonstrated in one click. */
const SUGGESTIONS = [
  { icon: "🥗", label: "Create a diet plan for me" },
  { icon: "🏋️", label: "Give me a workout plan" },
  { icon: "🩺", label: "I have a headache" },
  { icon: "🧘", label: "I feel unmotivated" },
  { icon: "📊", label: "Calculate my BMI" },
  { icon: "🧠", label: "What do you know about me" },
];

function toTurns(messages: HistoryMessage[]): HistoryTurn[] {
  const turns: HistoryTurn[] = [];

  messages.forEach((entry, index) => {
    if (entry.role !== "user") return;

    // The assistant reply is the next assistant entry after this question.
    const reply = messages
      .slice(index + 1)
      .find((candidate) => candidate.role === "assistant");

    // Skip repeated questions that never got an answer (older data has some).
    const next = messages[index + 1];
    if (next && next.role === "user") return;

    turns.push({
      id: `turn-${index}`,
      question: entry.message,
      answer: reply?.message ?? "",
      agent: reply?.agent,
      timestamp: entry.timestamp,
    });
  });

  return turns.reverse();
}

export default function ChatPanel() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [turns, setTurns] = useState<HistoryTurn[]>([]);
  const [activeTurn, setActiveTurn] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [online, setOnline] = useState<boolean | null>(null);

  const idRef = useRef(0);
  const busyRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const voiceStarted = useRef(false);

  const nextId = () => ++idRef.current;

  const greeting = useCallback(
    (name?: string | null): Message => ({
      id: nextId(),
      role: "assistant",
      text: name
        ? `Hello ${name} 👋 I'm AURA, your AI health companion. Ask me about diet, fitness, health or motivation — or tap the microphone.`
        : "Hello 👋 I'm AURA, your AI health companion. Ask me about diet, fitness, health or motivation — or tap the microphone.",
    }),
    []
  );

  /* ------------------------------------------------------------- loading */

  const refreshHistory = useCallback(async () => {
    try {
      const { messages: stored } = await getHistory(200);
      setTurns(toTurns(stored));
    } catch {
      setTurns([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const status = await getStatus();
        if (cancelled) return;

        setOnline(true);

        if (!status.gemini.available) {
          setBanner(
            "The AI service is not responding — memory, profile and health calculators still work."
          );
        }
      } catch {
        if (!cancelled) {
          setOnline(false);
          setBanner(
            "Backend offline. Start it with: uvicorn main:app --reload"
          );
        }
      }

      try {
        const loaded = await getProfile();
        if (cancelled) return;

        setProfile(loaded);
        setMessages([greeting(loaded.name)]);
      } catch {
        if (!cancelled) setMessages([greeting()]);
      }

      if (!cancelled) await refreshHistory();
    })();

    return () => {
      cancelled = true;
    };
  }, [greeting, refreshHistory]);

  /* Auto-scroll the transcript, not the whole page. */
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy]);

  /* Stop audio and recognition when the panel unmounts. */
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {
        /* nothing to abort */
      }
    };
  }, []);

  /* ---------------------------------------------------------------- TTS */

  const stopAudio = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    setSpeakingId(null);
    setPhase((current) => (current === "speaking" ? "idle" : current));
  }, []);

  const playReply = useCallback(
    async (text: string, messageId: number) => {
      stopAudio();

      try {
        setPhase("speaking");
        setSpeakingId(messageId);

        const url = await speak(text);
        audioUrlRef.current = url;

        const audio = new Audio(url);
        audioRef.current = audio;

        const finish = () => {
          setSpeakingId(null);
          setPhase((current) => (current === "speaking" ? "idle" : current));

          if (audioUrlRef.current) {
            URL.revokeObjectURL(audioUrlRef.current);
            audioUrlRef.current = null;
          }
        };

        audio.onended = finish;
        audio.onerror = finish;

        await audio.play();
      } catch {
        setSpeakingId(null);
        setPhase((current) => (current === "speaking" ? "idle" : current));
        setBanner("Voice playback failed — the text reply is still above.");
      }
    },
    [stopAudio]
  );

  /* --------------------------------------------------------------- send */

  const send = useCallback(
    async (raw: string, withVoice = false) => {
      const text = raw.trim();

      // Guard against double submits from Enter + click or a stuck mic.
      if (!text || busyRef.current) return;

      // A new question always cancels whatever AURA is still reading out.
      stopAudio();

      busyRef.current = true;
      setBusy(true);
      setBanner(null);
      setActiveTurn(null);
      setPhase("processing");

      setMessages((prev) => [
        ...prev,
        { id: nextId(), role: "user", text },
      ]);

      setInput("");

      try {
        const reply = await sendChat(text);

        setOnline(true);

        const replyId = nextId();

        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: "assistant",
            text: reply.response,
            agent: reply.agent,
            agentLabel: reply.agent_label,
            agentIcon: reply.agent_icon,
            ragUsed: reply.rag_used,
          },
        ]);

        void refreshHistory();

        // Typed messages are never spoken automatically; voice input is.
        if (withVoice) {
          await playReply(reply.response, replyId);
        } else {
          setPhase("idle");
        }
      } catch (error) {
        setPhase("idle");

        const offline = error instanceof ApiError && error.offline;
        const detail =
          error instanceof ApiError
            ? error.message
            : "Something went wrong. Please try again.";

        if (offline) setOnline(false);
        setBanner(detail);

        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            role: "assistant",
            text: offline
              ? "I can't reach the AURA backend right now. Start the server and send that again."
              : detail,
            isError: true,
          },
        ]);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [playReply, refreshHistory, stopAudio]
  );

  /* -------------------------------------------------------------- voice */

  const startVoiceInput = useCallback(() => {
    if (busyRef.current) return;

    if (phase === "listening") {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* already stopped */
      }
      setPhase("idle");
      return;
    }

    if (phase === "speaking") {
      stopAudio();
      return;
    }

    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };

    const SpeechRecognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setBanner(
        "Voice input needs Chrome or Edge. You can still type your question."
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    let heard = false;

    recognition.onstart = () => {
      setBanner(null);
      setPhase("listening");
    };

    recognition.onresult = (event: SpeechResultEvent) => {
      heard = true;
      const transcript = event.results[0][0].transcript;
      void send(transcript, true);
    };

    recognition.onerror = (event: SpeechErrorEvent) => {
      // A late error must not drag an already-dispatched query out of
      // PROCESSING; only LISTENING falls back to IDLE here.
      if (heard) return;

      setPhase((current) => (current === "listening" ? "idle" : current));

      const message =
        event?.error === "not-allowed"
          ? "Microphone access was blocked. Allow it in the address bar and try again."
          : event?.error === "no-speech"
            ? "I didn't hear anything. Tap the microphone and try again."
            : "Voice input failed. You can type your question instead.";

      setBanner(message);
    };

    recognition.onend = () => {
      // Only reset if no transcript arrived; otherwise send() owns the phase.
      if (!heard) setPhase((current) => (current === "listening" ? "idle" : current));
    };

    try {
      recognition.start();
    } catch {
      setPhase("idle");
      setBanner("Voice input could not start. Please try again.");
    }
  }, [phase, send, stopAudio]);

  /* Arriving from the landing page's Voice Assistant button (/chat?voice=1)
     opens the microphone once the connection check has settled. */
  useEffect(() => {
    if (voiceStarted.current || online === null) return;

    const wantsVoice =
      new URLSearchParams(window.location.search).get("voice") === "1";

    if (!wantsVoice) return;

    voiceStarted.current = true;

    // Deferred so opening the mic happens after this render commits.
    const timer = window.setTimeout(startVoiceInput, 0);

    return () => window.clearTimeout(timer);
  }, [online, startVoiceInput]);

  /* ------------------------------------------------------------ history */

  const openTurn = (turn: HistoryTurn) => {
    stopAudio();
    setActiveTurn(turn.id);
    setBanner(null);

    const meta = turn.agent ? AGENT_META[turn.agent] : undefined;

    setMessages([
      { id: nextId(), role: "user", text: turn.question },
      {
        id: nextId(),
        role: "assistant",
        text: turn.answer || "(no reply was recorded for this message)",
        agent: turn.agent,
        agentLabel: meta?.label,
        agentIcon: meta?.icon,
      },
    ]);
  };

  const newChat = () => {
    stopAudio();
    setActiveTurn(null);
    setInput("");
    setBanner(null);
    setPhase("idle");
    setMessages([greeting(profile?.name)]);
  };

  const onClearHistory = async () => {
    if (!window.confirm("Clear the saved conversation history?")) return;

    try {
      await clearHistory();
      setTurns([]);
      newChat();
    } catch {
      setBanner("Could not clear history — the backend did not respond.");
    }
  };

  /* --------------------------------------------------------------- view */

  const bmi = (() => {
    const weight = Number(String(profile?.weight ?? "").replace(/[^\d.]/g, ""));
    const height = Number(String(profile?.height ?? "").replace(/[^\d.]/g, ""));

    if (!weight || !height) return "—";

    return (weight / (height / 100) ** 2).toFixed(1);
  })();

  const micClass = `mic-btn mic-${phase}`;

  return (
    <div className="app-shell">
      <Sidebar
        turns={turns}
        activeId={activeTurn}
        profile={profile}
        bmi={bmi}
        loading={historyLoading}
        onSelect={openTurn}
        onNewChat={newChat}
        onClearHistory={onClearHistory}
      />

      <div className="chat-panel">
        <header className="chat-header">
          <div>
            <h2>AURA Assistant</h2>
            <p className="chat-subtitle">{VOICE_HINTS[phase]}</p>
          </div>

          <div className="chat-header-meta">
            <span
              className={
                online === false
                  ? "conn conn-offline"
                  : online === true
                    ? "conn conn-online"
                    : "conn conn-checking"
              }
            >
              <span className="conn-dot" />
              {online === false
                ? "Offline"
                : online === true
                  ? "Connected"
                  : "Checking…"}
            </span>
          </div>
        </header>

        {banner && (
          <div className="banner">
            <span>{banner}</span>
            <button onClick={() => setBanner(null)} aria-label="Dismiss">
              ✕
            </button>
          </div>
        )}

        {activeTurn && (
          <div className="banner banner-info">
            <span>Viewing a saved conversation — send a message to continue live.</span>
            <button onClick={newChat}>New Chat</button>
          </div>
        )}

        <div className="messages" ref={scrollRef}>
          {messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="user-message">
                {msg.text}
              </div>
            ) : (
              <div
                key={msg.id}
                className={
                  msg.isError ? "ai-message ai-message-error" : "ai-message"
                }
              >
                {msg.agentLabel && (
                  <div className="agent-badge">
                    <span>{msg.agentIcon}</span>
                    <span>{msg.agentLabel}</span>
                    {msg.ragUsed && <span className="agent-rag">RAG</span>}
                  </div>
                )}

                <div className="ai-text">{msg.text}</div>

                {!msg.isError && (
                  <button
                    className="speak-btn"
                    onClick={() =>
                      speakingId === msg.id
                        ? stopAudio()
                        : playReply(msg.text, msg.id)
                    }
                    title={speakingId === msg.id ? "Stop" : "Read aloud"}
                  >
                    {speakingId === msg.id ? "■ Stop" : "🔊 Listen"}
                  </button>
                )}
              </div>
            )
          )}

          {busy && (
            <div className="ai-message typing">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
              <span className="typing-label">AURA is thinking</span>
            </div>
          )}
        </div>

        {messages.length <= 1 && !busy && (
          <div className="suggestions">
            {SUGGESTIONS.map((item) => (
              <button
                key={item.label}
                className="suggestion"
                onClick={() => send(item.label)}
                disabled={busy}
              >
                <span>{item.icon}</span> {item.label}
              </button>
            ))}
          </div>
        )}

        <div className="input-area">
          <button
            className={micClass}
            onClick={startVoiceInput}
            disabled={busy && phase !== "speaking"}
            title={VOICE_HINTS[phase]}
            aria-label={VOICE_HINTS[phase]}
          >
            {phase === "speaking" ? "■" : "🎤"}
          </button>

          <textarea
            value={input}
            rows={1}
            placeholder={
              busy ? "AURA is replying…" : "Ask AURA anything about your health…"
            }
            disabled={busy}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(input);
              }
            }}
          />

          <button
            className="send-btn"
            onClick={() => send(input)}
            disabled={busy || !input.trim()}
          >
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
      </div>
    </div>
  );
}
