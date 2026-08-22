/** Agent identity, mirroring AGENTS in backend/agents/router_agent.py. */

export interface AgentMeta {
  label: string;
  icon: string;
}

export const AGENT_META: Record<string, AgentMeta> = {
  memory: { label: "Memory", icon: "🧠" },
  calculator: { label: "Health Calculator", icon: "📊" },
  progress: { label: "Progress Tracker", icon: "📈" },
  diet: { label: "Diet Expert", icon: "🥗" },
  fitness: { label: "Fitness Coach", icon: "🏋️" },
  health: { label: "Health Expert", icon: "🩺" },
  life_coach: { label: "Life Coach", icon: "🧘" },
};

export const agentIcon = (agent?: string) =>
  (agent && AGENT_META[agent]?.icon) || "💬";
