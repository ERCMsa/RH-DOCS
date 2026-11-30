/** Valeur soulignée affichée dans le contrat. */
export function D({ value }: { value?: string | null }) {
  return (
    <span style={{ fontWeight: "bold", color: "#000", borderBottom: "1px dotted #000", padding: "0 5px", minWidth: 40, display: "inline-block" }}>
      {value || "................"}
    </span>
  );
}
