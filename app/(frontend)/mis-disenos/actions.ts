"use server";

import { revalidatePath } from "next/cache";
import { APIError } from "payload";
import { getSessionCustomer } from "@/lib/auth";
import { getPayloadClient } from "@/lib/payload";

export async function removeApprovedDesign(id: number): Promise<string | null> {
  const customer = await getSessionCustomer();
  if (!customer) return "Inicia sesión para eliminar el diseño.";
  if (!Number.isSafeInteger(id) || id < 1) return "El diseño no está disponible.";

  try {
    const payload = await getPayloadClient();
    await payload.delete({
      collection: "approved-designs",
      id,
      depth: 0,
      overrideAccess: false,
      user: customer,
    });
  } catch (error) {
    if (error instanceof APIError && error.status === 409) return error.message;
    return "No se pudo eliminar el diseño. Actualiza la página y vuelve a intentarlo.";
  }

  revalidatePath("/mis-disenos");
  return null;
}
