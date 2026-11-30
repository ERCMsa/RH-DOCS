import ContractDocument, { type ContractViewProps } from "@/components/contracts/ContractDocument";

/**
 * Contrat de travail simple : 15 articles, sans article supplémentaire.
 */
export default function SimpleContract(props: ContractViewProps) {
  return <ContractDocument kind="simple" {...props} />;
}
