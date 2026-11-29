import Image from "next/image";
import type { FieldServerComponent } from "payload";
import { hasAdminRole } from "@/access/roles";

export const ApprovedDesignPreview: FieldServerComponent = async ({
  collectionSlug,
  id,
  req,
  siblingData,
  value,
}) => {
  if (!hasAdminRole(req.user)) return null;

  let image: unknown = value ?? siblingData.image;
  if (collectionSlug === "orders") {
    if (id === undefined || siblingData.catalogProductId) return null;
    const selected: unknown = siblingData.design;
    const designId =
      selected && typeof selected === "object" && "id" in selected ? selected.id : selected;
    image = undefined;
    if (typeof designId === "number" || typeof designId === "string") {
      const design = await req.payload.findByID({
        collection: "approved-designs",
        id: designId,
        depth: 0,
        disableErrors: true,
        overrideAccess: false,
        req,
        select: { image: true },
      });
      image = design?.image;
    }
  }

  return (
    <section style={{ marginBlock: "16px" }}>
      <h3 style={{ marginBlockEnd: "12px" }}>Vista previa del diseño aprobado</h3>
      {typeof image === "string" && /^data:image\/(?:jpeg|png|webp);base64,/i.test(image) ? (
        <Image
          alt="Mockup aprobado por el cliente"
          src={image}
          width={480}
          height={600}
          unoptimized
          style={{ maxWidth: "100%", height: "auto", objectFit: "contain" }}
        />
      ) : (
        <p>La imagen aprobada no está disponible.</p>
      )}
    </section>
  );
};
