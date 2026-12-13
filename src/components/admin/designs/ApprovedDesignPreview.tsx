import Image from "next/image";
import type { FieldServerComponent } from "payload";
import { hasAdminRole } from "@/access/roles";
import { DesignFilesPanel } from "./DesignFilesPanel";
import "./design-files.css";

export const ApprovedDesignPreview: FieldServerComponent = async ({
  collectionSlug,
  id,
  req,
  siblingData,
  value,
}) => {
  if (!hasAdminRole(req.user)) return null;

  let image: unknown = value ?? siblingData.image;
  let hasArtwork = false;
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
        select: { artwork: true, image: true },
      });
      image = design?.image;
      hasArtwork = typeof design?.artwork === "string" && design.artwork.length > 0;
    }
  }

  const imageUrl =
    typeof image === "string" && /^data:image\/(?:jpeg|png|webp);base64,/i.test(image)
      ? image
      : null;
  // Las descargas viven en el pedido: el nombre del archivo lleva su número.
  const filesBase =
    collectionSlug === "orders" && id !== undefined
      ? `${req.payload.config.routes.api}/orders/${id}/design-files`
      : null;

  return (
    <section style={{ marginBlock: "16px" }}>
      <h3 style={{ marginBlockEnd: "12px" }}>Vista previa del diseño aprobado</h3>
      {imageUrl ? (
        <Image
          alt="Mockup aprobado por el cliente"
          src={imageUrl}
          width={480}
          height={600}
          unoptimized
          style={{ maxWidth: "100%", height: "auto", objectFit: "contain" }}
        />
      ) : (
        <p>La imagen aprobada no está disponible.</p>
      )}
      {filesBase && imageUrl ? <DesignFilesPanel base={filesBase} hasArtwork={hasArtwork} /> : null}
    </section>
  );
};
