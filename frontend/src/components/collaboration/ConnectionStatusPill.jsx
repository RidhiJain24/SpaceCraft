import { useRealtime } from "../../context/RealtimeContext";
import { REALTIME_STATUS } from "../../lib/realtime";

const META = {
  [REALTIME_STATUS.CONNECTED]: {
    label: "Live",
    dot: "bg-olive",
    className: "border-olive/30 bg-olive/[0.08] text-[#55603f]",
    title: "Live collaboration connected",
  },
  [REALTIME_STATUS.CONNECTING]: {
    label: "Connecting…",
    dot: "bg-[#b9893c] animate-pulse",
    className: "border-[#b9893c]/30 bg-[#b9893c]/10 text-[#8a6526]",
    title: "Connecting to live collaboration",
  },
  [REALTIME_STATUS.RECONNECTING]: {
    label: "Reconnecting…",
    dot: "bg-[#b9893c] animate-pulse",
    className: "border-[#b9893c]/35 bg-[#b9893c]/10 text-[#8a6526]",
    title: "Connection lost. Trying to reconnect to live collaboration.",
  },
  [REALTIME_STATUS.OFFLINE]: {
    label: "Offline",
    dot: "bg-terracotta",
    className: "border-terracotta/35 bg-terracotta/[0.08] text-terracotta",
    title: "Live collaboration is offline. Your edits stay on this device until the connection returns.",
  },
  [REALTIME_STATUS.DISCONNECTED]: {
    label: "Offline",
    dot: "bg-terracotta",
    className: "border-terracotta/35 bg-terracotta/[0.08] text-terracotta",
    title: "Live collaboration is offline.",
  },
};

export default function ConnectionStatusPill({ className = "", showLabel = true }) {
  const { connectionStatus } = useRealtime();
  const meta = META[connectionStatus] ?? META.disconnected;
  return (
    <span
      role="status"
      aria-live="polite"
      data-testid="realtime-status"
      data-status={connectionStatus}
      title={meta.title}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 font-sans text-[0.68rem] font-semibold ${meta.className} ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`} aria-hidden="true" />
      <span className={showLabel ? "" : "sr-only"}>{meta.label}</span>
    </span>
  );
}
