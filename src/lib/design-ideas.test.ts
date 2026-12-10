import { describe, expect, it } from "vitest";
import {
  DESIGN_IDEA_MAX_LENGTH,
  DESIGN_IDEA_OCCASIONS,
  getDesignIdeaOccasion,
  MAX_DESIGN_IDEAS,
  parseDesignIdeas,
} from "./design-ideas";

describe("ocasiones y estilos de HU-31", () => {
  it("incluye los ejemplos del criterio 1: deportivo, regalo y equipo", () => {
    const ids = DESIGN_IDEA_OCCASIONS.map((occasion) => occasion.id);

    expect(ids).toEqual(expect.arrayContaining(["deportivo", "regalo", "equipo"]));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("solo acepta ocasiones de la lista", () => {
    expect(getDesignIdeaOccasion("regalo")?.label).toBe("Regalo");
    expect(getDesignIdeaOccasion("cualquier cosa")).toBeNull();
    expect(getDesignIdeaOccasion(42)).toBeNull();
    expect(getDesignIdeaOccasion(undefined)).toBeNull();
  });
});

describe("parseDesignIdeas (HU-31)", () => {
  it("lee un arreglo JSON de ideas", () => {
    const raw = JSON.stringify([
      "Un balón de fútbol con líneas de velocidad en naranja y negro.",
      "Una zapatilla de correr dibujada con trazo fino y detalles en azul.",
      "Un corazón formado por pesas de gimnasio en rojo y gris.",
    ]);

    expect(parseDesignIdeas(raw)).toHaveLength(3);
  });

  it("acepta el formato { ideas: [...] } y texto alrededor del JSON", () => {
    const raw = `Aquí tienes: {"ideas": ["Un colibrí geométrico en verde y fucsia.", "Montañas al atardecer con sol naranja.", "Una ola de mar en líneas azules."]}`;

    expect(parseDesignIdeas(raw)).toEqual([
      "Un colibrí geométrico en verde y fucsia.",
      "Montañas al atardecer con sol naranja.",
      "Una ola de mar en líneas azules.",
    ]);
  });

  it("si no hay JSON, separa por líneas y quita viñetas, numeración y comillas", () => {
    const raw = [
      "1. «Un trofeo dorado con estrellas alrededor.»",
      "- Un escudo original con un león y la frase “Juntos”.",
      "• Idea 3: Tres manos unidas en estilo de línea fina.",
    ].join("\n");

    expect(parseDesignIdeas(raw)).toEqual([
      "Un trofeo dorado con estrellas alrededor.",
      "Un escudo original con un león y la frase “Juntos”.",
      "Tres manos unidas en estilo de línea fina.",
    ]);
  });

  it("limpia un JSON mal cerrado: coma final, comillas escapadas e introducción", () => {
    const trailingComma = `["Un sol naranja con rayos cortos.", "Una luna creciente en azul.", "Un cometa con estela dorada.",]`;
    const broken = [
      "Aquí tienes las ideas:",
      '"Corazón estrellado en rosa y blanco, ilustración minimalista",',
      '"Lazo infinito con \\"Amor\\"", en trazo sencillo, morado y gris",',
      '"Pájaros unidos en una rama, ilustración colorida",',
    ].join("\n");

    expect(parseDesignIdeas(trailingComma)).toHaveLength(3);
    expect(parseDesignIdeas(broken)).toEqual([
      "Corazón estrellado en rosa y blanco, ilustración minimalista",
      'Lazo infinito con "Amor", en trazo sencillo, morado y gris',
      "Pájaros unidos en una rama, ilustración colorida",
    ]);
  });

  it("descarta ideas que las normas de uso de HU-12 rechazarían", () => {
    const raw = JSON.stringify([
      "El logo de Nike con llamas rojas.",
      "Una calavera con sangre goteando.",
      "Una camiseta completa de color verde.",
      "Un cohete despegando entre planetas de colores.",
    ]);

    expect(parseDesignIdeas(raw)).toEqual(["Un cohete despegando entre planetas de colores."]);
  });

  it("quita repetidas y textos demasiado cortos", () => {
    const raw = JSON.stringify([
      "Un gato astronauta flotando.",
      "un gato astronauta flotando.",
      "Sol",
    ]);

    expect(parseDesignIdeas(raw)).toEqual(["Un gato astronauta flotando."]);
  });

  it("acota la longitud sin cortar palabras y devuelve como máximo cuatro ideas", () => {
    const long = `Un dragón ${"muy detallado ".repeat(30)}en colores cálidos.`;
    const raw = JSON.stringify([
      long,
      "Una brújula antigua con rosa de los vientos.",
      "Un faro iluminando el mar de noche.",
      "Una bicicleta de montaña en líneas simples.",
      "Un cactus con flores rosadas.",
    ]);
    const ideas = parseDesignIdeas(raw);

    expect(ideas).toHaveLength(MAX_DESIGN_IDEAS);
    expect(ideas[0].length).toBeLessThanOrEqual(DESIGN_IDEA_MAX_LENGTH + 1);
    expect(ideas[0].endsWith("detallado.")).toBe(true);
  });

  it("devuelve una lista vacía ante respuestas vacías o que no son texto", () => {
    expect(parseDesignIdeas("")).toEqual([]);
    expect(parseDesignIdeas(null)).toEqual([]);
    expect(parseDesignIdeas({ ideas: [] })).toEqual([]);
  });
});
