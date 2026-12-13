# Tareas y validación — Sprint 4

Los responsables de cada HU se consultan en Notion. Las tareas pendientes no cambian el estado del backlog.

## HU-29 · Integración

- [ ] Crear la prueba repetible del recorrido completo con cliente y administrador.
- [ ] Comprobar historial, estado actualizado, privacidad por propietario e inventario ante solicitudes simultáneas.
- [ ] Ejecutar la prueba en el entorno de entrega, en escritorio y móvil, y registrar evidencia.

## HU-26 / HU-27 · Contacto desde el pedido

- [ ] **Emanuel:** confirmar el número oficial de WhatsApp con indicativo de país.
- [ ] Añadir una acción en el detalle del pedido propio que permita revisar el resumen y abrir el chat.
- [ ] Probar en escritorio y móvil, con pedidos personalizados y de catálogo, y con el número sin configurar.

## HU-28 · Aviso administrativo

- [ ] Alinear el criterio de Notion con el envío manual aprobado.
- [ ] Añadir el aviso preparado después de guardar el cambio de estado.
- [ ] Verificar número y estado en el mensaje; probar teléfono ausente o inválido sin perder el cambio guardado.

Implementación de Kevin Burgos en `feat/HU-28-sprint-4-manual-status-notification`:
aviso manual con estado persistido, revisión previa y control de acceso administrativo.
Pruebas y pendientes de aceptación: [evidencia HU-28](evidence/HU-28.md).

## HU-31 · Sugerencias de ideas

- [x] Confirmar un proveedor de texto sin costo antes de habilitar solicitudes: Cloudflare Workers AI, la misma cuenta gratuita del personalizador (Acta n.° 2). Ver [evidencia](evidence/HU-31.md).
- [x] Validar tres sugerencias como mínimo, inserción editable y continuidad manual ante fallos. Ver [evidencia](evidence/HU-31.md).

## Ajustes del 2026-12-11

- [x] Diseño por separado para el administrador (acta del Sprint 3): el pedido ofrece en el
  panel el diseño sin fondo, el recorte con fondo y la prenda con diseño, en PNG generados
  al momento. Decisión y límites en `specs/000-sprint0/clarifications.md`; código en
  `src/services/approved-designs/design-files.ts` y `src/services/orders/design-files.ts`.
- [x] Prenda agotada: tarjeta en gris y sin enlace; el detalle muestra el aviso sin selector
  ni pedido.
- [x] Avisos sin barras laterales de color.
- [x] Teléfono de Colombia con +57 automático, precio «Desde» del catálogo y bloqueo de la
  cancelación del cliente en producción (ver `clarifications.md`).

## Cierre

- [ ] Ejecutar los chequeos del proyecto y la prueba de integración.
- [ ] Guardar evidencia sin credenciales ni datos privados y actualizar el estado de las historias en Notion.
