import { checkDesignRequest } from "@/lib/design-guard";
import { stripControlCharacters } from "@/lib/sanitize";

/**
 * Sugerencias de ideas de diseño en texto (HU-31).
 *
 * Este módulo no llama a ningún proveedor: define las ocasiones o estilos que el
 * cliente puede elegir y limpia la respuesta del modelo para que solo lleguen al
 * personalizador ideas cortas, distintas y que cumplan las normas de uso (HU-12).
 * Se usa en el navegador y en el servidor.
 */

export type DesignIdeaOccasion = {
  id: string;
  label: string;
  /** Contexto que recibe el modelo; no se muestra al cliente. */
  prompt: string;
};

export const DESIGN_IDEA_OCCASIONS: readonly DesignIdeaOccasion[] = [
  {
    id: "deportivo",
    label: "Deportivo",
    prompt: "estilo deportivo: movimiento, energía, entrenamiento o un deporte",
  },
  {
    id: "regalo",
    label: "Regalo",
    prompt: "una prenda para regalar a alguien especial: un amigo, la pareja o la familia",
  },
  {
    id: "equipo",
    label: "Equipo",
    prompt: "un equipo, grupo, curso o club que quiere una prenda que los identifique",
  },
  {
    id: "cumpleanos",
    label: "Cumpleaños",
    prompt: "una celebración de cumpleaños",
  },
  {
    id: "urbano",
    label: "Urbano",
    prompt: "estilo urbano o streetwear: ciudad, grafiti, música",
  },
  {
    id: "minimalista",
    label: "Minimalista",
    prompt: "estilo minimalista: pocas formas, líneas limpias y espacio libre",
  },
  {
    id: "naturaleza",
    label: "Naturaleza",
    prompt: "naturaleza: paisajes, animales, plantas o el mar",
  },
] as const;

/** El criterio 1 de HU-31 pide al menos tres ideas. */
export const MIN_DESIGN_IDEAS = 3;

/** Se piden y muestran como máximo cuatro, para no saturar el paso de diseño. */
export const MAX_DESIGN_IDEAS = 4;

/** Una idea es un punto de partida editable, no una descripción completa. */
export const DESIGN_IDEA_MAX_LENGTH = 180;

const MIN_DESIGN_IDEA_LENGTH = 12;

export const getDesignIdeaOccasion = (id: unknown): DesignIdeaOccasion | null =>
  typeof id === "string"
    ? (DESIGN_IDEA_OCCASIONS.find((occasion) => occasion.id === id) ?? null)
    : null;

/**
 * Quita lo que los modelos suelen agregar alrededor de cada idea: restos de un
 * JSON mal cerrado (corchetes, comas y comillas escapadas), viñetas, numeración,
 * comillas y prefijos como «Idea 2:».
 */
const cleanIdea = (value: string): string =>
  stripControlCharacters(value)
    .replace(/\\"/g, '"')
    .replace(/"{2,}/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\[+|\]+$/g, "")
    .replace(/,+$/, "")
    .trim()
    .replace(/^(?:[-*•·]|\d{1,2}[.)-])\s*/, "")
    .replace(/^["'“”«»]+|["'“”«»]+$/g, "")
    .replace(/^idea\s*\d*\s*:\s*/i, "")
    .trim();

/** Recorta en el último espacio para no cortar palabras. */
const limitLength = (value: string): string => {
  if (value.length <= DESIGN_IDEA_MAX_LENGTH) {
    return value;
  }

  const cut = value.slice(0, DESIGN_IDEA_MAX_LENGTH);
  const lastSpace = cut.lastIndexOf(" ");
  const words = lastSpace > DESIGN_IDEA_MAX_LENGTH / 2 ? cut.slice(0, lastSpace) : cut;

  return `${words.replace(/[\s,;:.-]+$/, "")}.`;
};

const toIdeaList = (parsed: unknown): unknown[] | null => {
  if (Array.isArray(parsed)) {
    return parsed;
  }

  if (parsed && typeof parsed === "object") {
    const { ideas } = parsed as { ideas?: unknown };
    return Array.isArray(ideas) ? ideas : null;
  }

  return null;
};

/** Lee la lista desde JSON (`["…"]` o `{ "ideas": [...] }`) o, si no, línea por línea. */
const extractCandidates = (raw: string): string[] => {
  const text = raw.trim();
  const jsonStart = text.search(/[[{]/);

  if (jsonStart >= 0) {
    const jsonEnd = Math.max(text.lastIndexOf("]"), text.lastIndexOf("}"));
    const json = text.slice(jsonStart, jsonEnd + 1);

    // Algunos modelos dejan una coma antes de cerrar el arreglo: se intenta también sin ella.
    for (const candidate of [json, json.replace(/,\s*([\]}])/g, "$1")]) {
      try {
        const list = toIdeaList(JSON.parse(candidate) as unknown);

        if (list) {
          return list.filter((item): item is string => typeof item === "string");
        }
      } catch {
        // El modelo no siempre devuelve JSON válido; se intenta por líneas.
      }
    }
  }

  return text.split(/\r?\n/);
};

/**
 * Convierte la respuesta del modelo en ideas listas para mostrar: limpias, sin
 * repetidas, con longitud acotada y sin contenido que las normas de uso de HU-12
 * rechazarían al generar la propuesta. Devuelve como máximo `MAX_DESIGN_IDEAS`.
 */
export const parseDesignIdeas = (raw: unknown): string[] => {
  if (typeof raw !== "string" || raw.trim() === "") {
    return [];
  }

  const ideas: string[] = [];
  const seen = new Set<string>();

  for (const candidate of extractCandidates(raw)) {
    const idea = limitLength(cleanIdea(candidate));
    const key = idea.toLowerCase();

    // Una línea que termina en «:» es una introducción del modelo, no una idea.
    if (idea.length < MIN_DESIGN_IDEA_LENGTH || idea.endsWith(":") || seen.has(key)) {
      continue;
    }

    if (checkDesignRequest({ idea, mode: "create" })) {
      continue;
    }

    seen.add(key);
    ideas.push(idea);

    if (ideas.length === MAX_DESIGN_IDEAS) {
      break;
    }
  }

  return ideas;
};
