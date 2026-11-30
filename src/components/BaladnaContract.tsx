import ContractDocument, { type ContractViewProps } from "@/components/contracts/ContractDocument";

/**
 * Contrat Baladna : même structure que le contrat simple, avec un article 07
 * supplémentaire (« يمكن ذلك »). La pagination s'adapte automatiquement au
 * contenu (3 pages, 4 pages, etc.).
 */
export default function BaladnaContract(props: ContractViewProps) {
  return <ContractDocument kind="baladna" {...props} />;
}
