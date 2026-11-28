import { defineConfig } from "vitest/config";

// Testes de unidade (Vitest): normalizar e o que não precisa do navegador.
export default defineConfig({ test: { include: ["packages/**/teste/**/*.test.ts", "apps/**/teste/**/*.test.ts"] } });
