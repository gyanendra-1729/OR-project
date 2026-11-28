import { NavLink } from "react-router-dom";

export default function Navbar() {
  const linkClass = ({ isActive }) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition ${
      isActive
        ? "bg-emerald-600 text-white"
        : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
    }`;

  return (
    <nav className="flex items-center justify-between border-b border-slate-800 pb-4">
      <div>
        <h1 className="text-xl font-bold text-white">
          Ambulance Positioning & Queuing Optimizer
        </h1>
        <p className="text-xs text-slate-400">
          M/M/c Erlang-C + Discrete-Event Dispatch Simulation
        </p>
      </div>
      <div className="flex items-center gap-2">
        <NavLink to="/" end className={linkClass}>
          Optimizer & Map
        </NavLink>
        <NavLink to="/analytics" className={linkClass}>
          Analytics & Logs
        </NavLink>
      </div>
    </nav>
  );
}