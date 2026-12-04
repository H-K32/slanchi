export default function Chip({ label, on, onClick }) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}`} onClick={onClick}>
      {label}
    </button>
  );
}
