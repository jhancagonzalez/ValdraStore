# Plan — Sprint 4

## 1. HU-29: validar primero el flujo existente

Preparar una prueba Playwright repetible del recorrido registro → catálogo → personalización → aprobación → pedido → seguimiento. Usar cuentas y datos sintéticos, sesiones separadas y limpieza de los registros de prueba. Validar en escritorio y móvil en el entorno de entrega. El administrador debe ver el pedido, actualizar su estado y el cliente debe ver ese cambio en su historial y detalle. Incluir una comprobación de acceso a pedidos propios y una prueba de solicitudes simultáneas por la última unidad del inventario personalizado.

## 2. HU-26 y HU-27: una entrada para el cliente

En el detalle de un pedido propio, **Consultar por WhatsApp** prepara un mensaje editable con el número de pedido, la prenda, el diseño en texto cuando corresponda y el estado. Mostrar el resumen antes de abrir el chat. No incluir imágenes privadas, enlaces privados ni datos de otros pedidos. Para pedidos de catálogo sin diseño, omitir ese campo.

El destino se configura con el número oficial que confirme Emanuel. Hasta entonces, el acceso no debe abrir chats con un destino provisional.

## 3. HU-28: aviso manual desde administración

Guardar el estado antes de ofrecer un enlace con el número de pedido y el nuevo estado. El administrador revisa y envía el mensaje en WhatsApp. Si falta un teléfono válido, explicar por qué no se puede preparar el aviso y mantener el estado guardado.

**Conflicto pendiente:** Notion habla de recepción y registro de fallos de envío. La decisión aprobada en [arquitectura](../../docs/architecture.md) es el envío manual con `wa.me`. Proponer ajustar los criterios para comprobar que el aviso se puede preparar tras guardar el estado y que este no se pierde si el aviso no puede iniciarse. No registrar «enviado» ni «entregado» a partir de un clic.

## 4. HU-31: ideas de diseño en texto

Validar primero un proveedor de texto a costo cero. Si se confirma, permitir elegir ocasión o estilo, presentar al menos tres sugerencias y cargar la seleccionada como descripción editable en el personalizador. Si no responde o no se confirma un proveedor gratuito, el flujo manual debe seguir disponible. No enviar imágenes privadas para generar sugerencias.
