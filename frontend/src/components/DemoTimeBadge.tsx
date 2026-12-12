import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { appClockOffsetMinutes } from "../lib/appClock";
import { formatInClinic } from "../lib/almaty";
import { Icon } from "./Icons";
import "../styles/demoTime.css";

export function formatOffset(minutes: number) {
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.round(Math.abs(minutes));
  const days = Math.floor(abs / 1440);
  const hours = Math.floor((abs % 1440) / 60);
  const mins = abs % 60;
  if (!abs) return sign + "<1 min";
  return sign + [days && `${days} d`, hours && `${hours} h`, mins && `${mins} min`].filter(Boolean).join(" ");
}

/** Labels shifted platform time without covering page controls. */
export function DemoTimeBadge() {
  const { user } = useAuth();
  const [offset, setOffset] = useState(appClockOffsetMinutes);
  const [, tick] = useState(0);
  useEffect(() => {
    const update = () => setOffset(appClockOffsetMinutes());
    window.addEventListener("hp:clock-change", update);
    const timer = window.setInterval(() => tick(value => value + 1), 1000);
    return () => { window.removeEventListener("hp:clock-change", update); window.clearInterval(timer); };
  }, []);
  if (!offset) return null;
  return (
    <div className="demo-time-badge" role="status">
      <Icon name="clock" size={16} />
      <span><strong>Demo time</strong> {formatInClinic(new Date(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} · {formatOffset(offset)}</span>
      {user?.role === "MANAGER" && <Link to="/manager/dashboard?tab=time">Change</Link>}
    </div>
  );
}
