/* O CSS do núcleo entra como texto: no widget pelo loader "text" do esbuild, no app pelo "?raw" do Vite. */
declare module "*.css" {
  const css: string;
  export default css;
}
