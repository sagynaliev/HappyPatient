import { Link, Outlet, useLocation } from "react-router-dom";
import "../styles/adminPortal.css";
import "../styles/adminOperations.css";

const tools = [
  { to: "/manager/dashboard", label: "Dashboard" },
  { to: "/manager/pricing", label: "Pricing" },
  { to: "/manager/statistics", label: "Statistics" },
  { to: "/manager/reference-data", label: "Specialties & locations" },
  { to: "/manager/time", label: "Demo time" },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const current = tools.find((tool) => pathname.startsWith(tool.to))?.to ?? (pathname.replace(/\/$/, "") === "/manager" ? "/manager/dashboard" : undefined);
  return (
    <div className="admin-shell manager-story-layout">
      <section className="admin-main">
        <nav className="admin-tools" aria-label="Manager tools">
          {tools.map((tool) => <Link key={tool.to} to={tool.to} className={`admin-tool${current === tool.to ? " is-active" : ""}`} aria-current={current === tool.to ? "page" : undefined}>{tool.label}</Link>)}
        </nav>
        <Outlet />
      </section>
    </div>
  );
}
