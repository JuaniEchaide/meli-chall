/**
 * Base documental de análisis técnico (RAG).
 *
 * MVP: reglas estáticas tomadas de la especificación. En producción, sustituir
 * `retrieveRules` por una búsqueda vectorial (p. ej. pgvector en Neon) que
 * devuelva los chunks más relevantes para la ventana de mercado.
 */
export interface RagRule {
  id: string;
  title: string;
  text: string;
}

export const RULES: RagRule[] = [
  {
    id: "#14",
    title: "Stop Hunt / Barrida de Liquidez",
    text: "Mecha inferior >= 2.5x el cuerpo de la vela en zona de soporte, acompañada de volumen >= 3x el promedio de las últimas 20 velas, con cierre dentro del rango previo. Alta probabilidad de reversión alcista de corto plazo.",
  },
  {
    id: "#08",
    title: "Mercado Lateralizado",
    text: "ATR < 1.2% y precio oscilando entre soporte y resistencia sin cierres confirmados fuera de banda. Evitar entradas por ruptura sin confirmación de volumen.",
  },
];

export async function retrieveRules(): Promise<RagRule[]> {
  return RULES;
}

export function formatRules(rules: RagRule[]): string {
  return rules.map((r) => `- Regla ${r.id} (${r.title}): ${r.text}`).join("\n");
}
