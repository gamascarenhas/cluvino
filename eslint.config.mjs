// Análise estática (S6 e S11). O lint falha o build.
import tseslint from "typescript-eslint";
import security from "eslint-plugin-security";

// POR QUE: um script nosso roda com todos os poderes na página de cada cliente; uma falha de XSS nele vira falha
// em todos os clientes de uma vez. Nada de executar texto como código nem de montar HTML a partir de texto.
// A checagem é no código-fonte, não no cluvino.js gerado: o Preact tem innerHTML para o dangerouslySetInnerHTML.
const SEM_HTML_NEM_EVAL = {
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
  "no-restricted-properties": ["error",
    { property: "innerHTML", message: "Use textContent ou JSX." },
    { property: "outerHTML", message: "Use textContent ou JSX." },
    { property: "insertAdjacentHTML", message: "Crie elementos com createElement." },
    { object: "document", property: "write", message: "Não escreva HTML na página." },
    { object: "document", property: "writeln", message: "Não escreva HTML na página." },
  ],
  "no-restricted-syntax": ["error",
    { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: "Sem dangerouslySetInnerHTML." },
    { selector: "Property[key.name='dangerouslySetInnerHTML']", message: "Sem dangerouslySetInnerHTML." },
    { selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]", message: "Use textContent ou JSX." },
    { selector: "CallExpression[callee.name=/^(setTimeout|setInterval)$/][arguments.0.type='Literal']", message: "setTimeout com texto executa código." },
    { selector: "CallExpression[callee.property.name=/^(setTimeout|setInterval)$/][arguments.0.type='Literal']", message: "setTimeout com texto executa código." },
  ],
};

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/.astro/**", "_original/**", "graphify-out/**", "test-results/**"] },
  {
    files: ["**/*.{ts,tsx,mjs,js}"],
    languageOptions: { parser: tseslint.parser, ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } },
    linterOptions: { reportUnusedDisableDirectives: "error" },
  },
  // o código que roda no site dos clientes e o que valida a configuração
  { files: ["packages/nucleo/src/**", "packages/config/src/**", "apps/widget/src/**"], rules: SEM_HTML_NEM_EVAL },
  // o app, o site e a docs também nunca montam HTML a partir de texto (S7)
  { files: ["apps/app/src/**", "apps/site/src/**", "apps/docs/src/**"], rules: SEM_HTML_NEM_EVAL },
  // eslint-plugin-security no servidor, no widget e nos scripts
  {
    files: ["apps/api/src/**", "apps/widget/src/**", "packages/**/src/**", "scripts/**", "apps/*/scripts/**"],
    plugins: { security },
    rules: {
      ...security.configs.recommended.rules,
      // falsos positivos conhecidos: acesso a objeto por chave validada e regex fixas, revisados à mão
      "security/detect-object-injection": "off",
    },
  },
  // scripts de build e de testes: leem e escrevem só arquivos do próprio repositório
  { files: ["scripts/**", "apps/*/scripts/**"], rules: { "security/detect-non-literal-fs-filename": "off" } },
);
