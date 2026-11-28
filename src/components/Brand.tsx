import Link from "next/link";
import { PlaneSolid } from "./Icon";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand">
      <i><PlaneSolid size={16} /></i>Viaje en cuentas
    </Link>
  );
}
