/** Loading indicator: the ember ring loader. */
export function Spinner({ size = 18, className = "" }: { size?: number; className?: string }) {
  return <span className={`ring-loader ${className}`} style={{ width: size, height: size }} role="status" aria-label="Loading" />;
}
