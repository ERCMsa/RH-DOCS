import type { ContractViewProps } from "@/components/contracts/ContractDocument";
import SimpleContract from "@/components/SimpleContract";
import BaladnaContract from "@/components/BaladnaContract";

interface Props extends ContractViewProps {
  /** Type de contrat à afficher. */
  variant?: "simple" | "baladna";
}

/**
 * Aiguillage rétro-compatible vers le composant dédié au type de contrat.
 * Préférez importer directement `SimpleContract` ou `BaladnaContract`.
 */
export default function ContractPreview({ variant = "simple", ...props }: Props) {
  return variant === "baladna" ? <BaladnaContract {...props} /> : <SimpleContract {...props} />;
}
