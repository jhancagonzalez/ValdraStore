"use client";

import { useEffect, useRef, useState } from "react";
import { DESIGN_IDEA_OCCASIONS, MIN_DESIGN_IDEAS } from "@/lib/design-ideas";
import { StatusMark } from "../_components/status-mark";
import { DesignNotice } from "./design-notice";

type DesignIdeasProps = {
  disabled: boolean;
  onUseIdea: (idea: string) => void;
  onWriteOwnIdea: () => void;
};

type IdeasState =
  | { status: "idle" }
  | { status: "loading"; occasion: string }
  | { status: "ready"; occasion: string; ideas: string[] }
  | { status: "error"; occasion: string; message: string };

/** Si el proveedor tarda más, se corta y el cliente sigue con su propia idea. */
const CLIENT_IDEAS_TIMEOUT_MS = 25_000;

const FALLBACK_MESSAGE =
  "No pudimos traer ideas en este momento. Puedes escribir tu idea y seguir con la personalización.";

/**
 * Sugerencias de ideas por ocasión o estilo (HU-31). Es un atajo opcional sobre
 * la descripción de HU-12: la idea elegida se copia al campo y el cliente la
 * edita. Si el servicio falla, el campo manual sigue disponible (criterio 3).
 */
export const DesignIdeas = ({ disabled, onUseIdea, onWriteOwnIdea }: DesignIdeasProps) => {
  const [state, setState] = useState<IdeasState>({ status: "idle" });
  const [usedIdea, setUsedIdea] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const requestIdeas = async (occasion: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), CLIENT_IDEAS_TIMEOUT_MS);

    setUsedIdea(null);
    setState({ status: "loading", occasion });

    try {
      const response = await fetch("/api/personalization/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occasion }),
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => null)) as {
        error?: unknown;
        ideas?: unknown;
      } | null;

      if (abortRef.current !== controller) {
        return;
      }

      const rawIdeas = data?.ideas;
      const ideas = Array.isArray(rawIdeas)
        ? rawIdeas.filter((idea): idea is string => typeof idea === "string")
        : [];

      if (!response.ok || ideas.length < MIN_DESIGN_IDEAS) {
        const message = typeof data?.error === "string" ? data.error : FALLBACK_MESSAGE;
        setState({ status: "error", occasion, message });
        return;
      }

      setState({ status: "ready", occasion, ideas });
    } catch {
      if (abortRef.current === controller) {
        setState({ status: "error", occasion, message: FALLBACK_MESSAGE });
      }
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const activeOccasion = state.status === "idle" ? null : state.occasion;
  const loading = state.status === "loading";

  return (
    <section className="design-ideas" aria-labelledby="design-ideas-title">
      <div className="design-ideas-head">
        <h3 id="design-ideas-title">¿No sabes qué estampar?</h3>
        <p className="form-hint">
          Elige una ocasión o un estilo y la IA te propondrá ideas. Puedes editar la que elijas.
        </p>
      </div>

      <fieldset className="design-ideas-occasions" disabled={disabled || loading}>
        <legend className="sr-only">Ocasión o estilo</legend>
        {DESIGN_IDEA_OCCASIONS.map((occasion) => (
          <button
            key={occasion.id}
            type="button"
            className="design-zone"
            aria-pressed={activeOccasion === occasion.id}
            onClick={() => requestIdeas(occasion.id)}
          >
            {occasion.label}
          </button>
        ))}
      </fieldset>

      {loading ? (
        <div className="design-ideas-loading" role="status">
          <StatusMark />
          <span>Buscando ideas…</span>
        </div>
      ) : null}

      {state.status === "error" ? (
        <DesignNotice
          tone="info"
          title="Las sugerencias no están disponibles"
          actions={[
            { label: "Reintentar", onClick: () => requestIdeas(state.occasion) },
            { label: "Escribir mi idea", onClick: onWriteOwnIdea },
          ]}
        >
          {state.message}
        </DesignNotice>
      ) : null}

      {state.status === "ready" ? (
        <ul className="design-ideas-list" aria-label="Ideas sugeridas">
          {state.ideas.map((idea) => (
            <li key={idea} className="design-idea" data-used={usedIdea === idea || undefined}>
              <p>{idea}</p>
              <button
                type="button"
                className="design-text-action"
                disabled={disabled}
                onClick={() => {
                  setUsedIdea(idea);
                  onUseIdea(idea);
                }}
              >
                {usedIdea === idea ? "En la descripción" : "Usar esta idea"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {state.status === "ready" ? (
        <p className="form-hint">
          Al usar una idea, reemplaza el texto de la descripción. Ajústala antes de generar.
        </p>
      ) : null}
    </section>
  );
};
