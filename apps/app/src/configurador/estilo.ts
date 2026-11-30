/* Estilo do configurador. Tudo em linhas únicas que deslizam para o lado, nada quebra em duas linhas. */
export const ESTILO = `

.app { max-width: 1200px; margin: 0 auto; padding: 28px 20px 80px; display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(360px, 460px); gap: 24px; align-items: start; }
.topo { grid-column: 1 / -1; }
.topo h1 { font-size: 26px; margin: 0 0 4px; }
.topo p { margin: 0; color: var(--texto-secundario); }
.controles { display: grid; gap: 16px; min-width: 0; }
.lateral { position: sticky; top: 16px; display: grid; gap: 16px; min-width: 0; }

.card { background: var(--fundo); border-radius: 18px; padding: 20px; border: 1px solid var(--borda); min-width: 0; }
.card h2 { font-size: 16px; margin: 0 0 14px; }
.campo { margin-bottom: 14px; }
.campo:last-child { margin-bottom: 0; }
.rotulo { display: block; font-size: 13px; color: var(--texto-secundario); margin-bottom: 6px; }
.dica { font-size: 13px; color: var(--texto-secundario); margin: 8px 0 0; }

.linha { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none;
  margin: 0 -20px; padding: 3px 20px 5px; -webkit-overflow-scrolling: touch; }
.linha::-webkit-scrollbar { display: none; }
.linha > * { flex: none; white-space: nowrap; }

.chip { border: 1px solid var(--borda); background: var(--fundo); border-radius: 999px; padding: 7px 14px; cursor: pointer;
  transition: background .35s var(--ease-expo-out), color .35s var(--ease-expo-out), border-color .35s var(--ease-expo-out); }
.chip[aria-pressed="true"] { background: color-mix(in srgb, var(--ctx) 15%, transparent); color: var(--ctx-link); border-color: transparent; font-weight: 600; }
.cor { width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--fundo); box-shadow: 0 0 0 1px var(--borda); cursor: pointer; padding: 0; }
.cor[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--ctx-escuro); }
.outra { position: relative; width: 32px; height: 32px; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 1px var(--borda);
  background: conic-gradient(#f44, #fd4, #4d6, #4cf, #46f, #d4f, #f44); }
.outra input { position: absolute; inset: -8px; opacity: 0; cursor: pointer; }

.forma { width: 96px; padding: 10px 4px 6px; border-radius: 14px; border: 2px solid transparent; background: var(--superficie); cursor: pointer;
  display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 13px; color: var(--texto-secundario);
  transition: border-color .35s var(--ease-expo-out), background .35s var(--ease-expo-out); }
.forma[aria-pressed="true"] { border-color: var(--ctx); background: var(--fundo); color: var(--ctx-link); }

.interruptor { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--borda); }
.interruptor:first-of-type { border-top: 0; }
.chave { width: 44px; height: 26px; border-radius: 999px; border: 0; background: var(--borda); position: relative; cursor: pointer; flex: none;
  transition: background .4s var(--ease-expo-out); }
.chave::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--branco);
  box-shadow: 0 1px 2px rgba(0,0,0,.2); transition: transform .45s var(--ease-expo-out); }
.chave[aria-checked="true"] { background: var(--ctx); }
.chave[aria-checked="true"]::after { transform: translateX(18px); }

.reacoes { display: grid; gap: 8px; }
.reacao { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none;
  margin: 0 -20px; padding: 6px 20px; border-top: 1px solid var(--borda); }
.reacao::-webkit-scrollbar { display: none; }
.reacao:first-child { border-top: 0; }
.reacao > * { flex: none; }
.reacao .nome { width: 190px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
select { border: 1px solid var(--borda); border-radius: 10px; padding: 7px 10px; background: var(--fundo); cursor: pointer; }
input[type="url"], input[type="text"] { width: 100%; border: 1px solid var(--borda); border-radius: 10px; padding: 9px 12px; font-size: 16px; }

.botao { border: 0; border-radius: 10px; padding: 9px 14px; font-weight: 600; cursor: pointer; white-space: nowrap;
  transition: transform .3s var(--ease-expo-out); }
.botao:active { transform: scale(.96); }
.principal { background: var(--ctx); color: var(--ctx-profundo); }
.secundario { background: var(--borda); color: var(--texto); }
.mini { padding: 6px 10px; font-size: 13px; }

.previa-topo { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
.previa-topo h2 { margin: 0; }
.palco { display: grid; place-items: center; }
.previa { position: relative; width: 100%; height: 400px; border-radius: 14px; overflow: hidden; background: var(--superficie);
  box-shadow: inset 0 0 0 1px var(--borda); transition: width .6s var(--ease-expo-out), height .6s var(--ease-expo-out); }
.previa.celular { width: 230px; height: 420px; border-radius: 26px; box-shadow: inset 0 0 0 6px var(--texto); }
.falso { padding: 16px; display: grid; gap: 10px; pointer-events: none; }
.falso i { display: block; height: 12px; border-radius: 6px; background: var(--borda); }
.falso .barra { height: 28px; background: var(--borda); border-radius: 8px; }
.falso .bloco { height: 90px; border-radius: 10px; background: var(--borda); }
.aviso { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); background: var(--preto); color: var(--branco); font-size: 13px;
  padding: 7px 12px; border-radius: 999px; white-space: nowrap; z-index: 2; animation: aparece .5s var(--ease-expo-out); }
@keyframes aparece { from { opacity: 0; transform: translate(-50%, -8px); } }

.abas { display: flex; gap: 6px; margin-bottom: 10px; }
.cv-codigo { margin: 0 0 10px; }
.acoes { display: flex; gap: 8px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }

@media (max-width: 900px) {
  .app { grid-template-columns: minmax(0, 1fr); padding: 16px 14px 60px; gap: 14px; }
  .lateral { display: contents; }
  .card-previa { order: -1; position: sticky; top: 0; z-index: 5; border-radius: 0 0 18px 18px; margin: 0 -14px; padding: 12px 14px; }
  .card-codigo { order: 2; }
  .topo { order: -2; }
  .previa { height: 190px; }
  .previa.celular { width: 130px; height: 200px; border-radius: 18px; box-shadow: inset 0 0 0 4px var(--texto); }
  .card { padding: 16px; }
  .linha, .reacao { margin: 0 -16px; padding-left: 16px; padding-right: 16px; }
  .reacao .nome { width: 150px; }
  .topo h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
