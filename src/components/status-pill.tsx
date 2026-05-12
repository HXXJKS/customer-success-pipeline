export function StatusPill({ value }: { value: string }) {
  return <span className={`pill pill-${value}`}>{humanize(value)}</span>;
}

export function humanize(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
