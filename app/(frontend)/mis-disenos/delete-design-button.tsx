"use client";

import { useActionState } from "react";
import { removeApprovedDesign } from "./actions";

export function DeleteDesignButton({ id }: { id: number }) {
  const [error, remove, pending] = useActionState(() => removeApprovedDesign(id), null);

  return (
    <form
      action={remove}
      onSubmit={(event) => {
        if (!window.confirm("¿Eliminar este diseño aprobado? Esta acción no se puede deshacer.")) {
          event.preventDefault();
        }
      }}
    >
      <button type="submit" className="button button-secondary" disabled={pending}>
        {pending ? "Eliminando…" : "Eliminar diseño"}
      </button>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
