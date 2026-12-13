/**
 * Instrucciones del panel por sección («Leer instrucciones»). Se muestran
 * plegadas al inicio de cada formulario para orientar al administrador al crear
 * o editar. Los pedidos tienen su propia guía según el estado.
 */
export type AdminGuide = {
  /** Para qué sirve la sección, en una frase. */
  intro: string;
  steps: string[];
  /** Advertencia importante, si la hay. */
  note?: string;
};

export const ADMIN_GUIDES: Record<string, AdminGuide> = {
  admins: {
    intro: "Personas del equipo que pueden entrar a este panel.",
    steps: [
      "Escribe el correo del integrante del equipo.",
      "Define una contraseña de al menos 8 caracteres que sea difícil de adivinar.",
      "Pulsa «Guardar» y entrégale los datos por un canal privado.",
    ],
    note: "Crea administradores solo para personal de Valdra Store. No se puede eliminar el último administrador.",
  },
  customers: {
    intro: "Cuentas de los clientes que compran en la tienda.",
    steps: [
      "Revisa nombre, apellidos y correo del cliente.",
      "El teléfono es de Colombia (10 dígitos); el +57 se agrega solo. Se usa para los avisos por WhatsApp.",
      "Más abajo ves los pedidos del cliente.",
    ],
    note: "Un cliente con pedidos en curso no se puede eliminar: primero cancela o cierra sus pedidos.",
  },
  media: {
    intro: "Imágenes públicas del catálogo: fotos de prendas y de diseños.",
    steps: [
      "Sube una imagen JPEG, PNG o WebP de máximo 10 MB.",
      "Escribe el texto alternativo: describe la imagen en pocas palabras (por ejemplo, «Camiseta negra, vista frontal»).",
      "Pulsa «Guardar». Luego elige la imagen desde la prenda o el diseño.",
    ],
    note: "Estas imágenes son públicas. No subas fotos de clientes ni diseños privados.",
  },
  categories: {
    intro: "Grupos del catálogo, como Camisetas, Hoodies o Gorras.",
    steps: [
      "Escribe el nombre de la categoría; el identificador para la URL se crea solo.",
      "Déjala marcada como «Visible para clientes» para que se vea en el catálogo.",
      "Asígnala a cada prenda desde la sección Prendas.",
    ],
    note: "Si desactivas una categoría, sus prendas dejan de mostrarse en la tienda.",
  },
  designs: {
    intro: "Estampados que se muestran junto a las prendas del catálogo.",
    steps: [
      "Escribe un nombre único, por ejemplo «Estampado 50 Cent».",
      "Elige o sube la imagen del diseño.",
      "Para mostrarlo, abre la prenda y agrégalo en «Diseños asociados».",
    ],
    note: "Desmarca «Disponible para clientes» para ocultarlo sin borrarlo.",
  },
  products: {
    intro: "Prendas del catálogo que los clientes pueden ver y pedir.",
    steps: [
      "Escribe el nombre, elige la categoría y agrega el material.",
      "Activa el precio en COP y escríbelo (obligatorio para publicar).",
      "Elige la imagen principal; agrega otras vistas en «Imágenes adicionales» si quieres.",
      "Para vender por tallas, activa las variantes, elige el tipo «Talla» y crea una variante por talla con su precio.",
      "«Unidades disponibles»: vacío es sin límite y 0 la muestra como agotada.",
      "Pulsa «Publicar» para que aparezca en la tienda; «Guardar borrador» la deja oculta.",
    ],
  },
  variants: {
    intro: "Cada combinación que se puede pedir de una prenda, por ejemplo la talla M.",
    steps: [
      "Elige la prenda y la opción (talla o color).",
      "Activa el precio y escríbelo; es el que se cobra al pedir esa opción.",
      "Publica la variante para que el cliente pueda elegirla.",
    ],
  },
  variantTypes: {
    intro: "Tipos de opción que pueden tener las prendas, como Talla o Color.",
    steps: [
      "Escribe el nombre interno y la etiqueta que verá el cliente.",
      "Después crea sus opciones en «Opciones de variante».",
    ],
  },
  variantOptions: {
    intro: "Valores de cada tipo de opción, como S, M, L o Negro.",
    steps: [
      "Elige el tipo al que pertenece (Talla, Color…).",
      "Escribe la etiqueta que verá el cliente y su valor.",
    ],
  },
  "approved-designs": {
    intro: "Diseños que los clientes aprobaron en el personalizador.",
    steps: [
      "Los crea el cliente al aprobar; aquí solo se consultan.",
      "Para producirlos, abre el pedido: ahí están el arte limpio y las descargas.",
    ],
    note: "Son diseños privados del cliente: no los compartas fuera del equipo.",
  },
  "garment-stock": {
    intro: "Inventario de las prendas base del personalizador, por talla.",
    steps: [
      "Cada fila es una prenda base y una talla, por ejemplo Camiseta negra M.",
      "Ajusta la cantidad disponible y pulsa «Guardar».",
      "La cantidad baja sola al crear pedidos y vuelve si el pedido se cancela.",
    ],
    note: "Desmarca «Activa» para dejar de ofrecer esa talla en el personalizador.",
  },
};
