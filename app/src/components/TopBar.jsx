export default function TopBar({ title, onExit }) {
  return (
    <div className="topbar">
      <span className="topbar-title">{title}</span>
      <button className="btn-exit" onClick={onExit}>Exit</button>
    </div>
  );
}
