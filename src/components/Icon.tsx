export default function Icon({ name, filled }: { name: string; filled?: boolean }) {
  return <span className={`material-symbols-rounded${filled ? ' filled' : ''}`} aria-hidden>{name}</span>;
}
