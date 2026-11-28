/* Estilo do configurador. Tudo em linhas únicas que deslizam para o lado, nada quebra em duas linhas. */
export const ESTILO = `
* { box-sizing: border-box; }
body { margin: 0; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1d2330; background: #f4f5f9; }
button, select, input { font: inherit; color: inherit; }

.app { max-width: 1200px; margin: 0 auto; padding: 28px 20px 80px; display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(360px, 460px); gap: 24px; align-items: start; }
.topo { grid-column: 1 / -1; }
.topo h1 { font-size: 26px; margin: 0 0 4px; }
.topo p { margin: 0; color: #5b6475; }
.controles { display: grid; gap: 16px; min-width: 0; }
.lateral { position: sticky; top: 16px; display: grid; gap: 16px; min-width: 0; }

.card { background: #fff; border-radius: 18px; padding: 20px; box-shadow: 0 1px 2px rgba(20,30,60,.06); min-width: 0; }
.card h2 { font-size: 16px; margin: 0 0 14px; }
.campo { margin-bottom: 14px; }
.campo:last-child { margin-bottom: 0; }
.rotulo { display: block; font-size: 13px; color: #5b6475; margin-bottom: 6px; }
.dica { font-size: 13px; color: #5b6475; margin: 8px 0 0; }

.linha { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none;
  margin: 0 -20px; padding: 3px 20px 5px; -webkit-overflow-scrolling: touch; }
.linha::-webkit-scrollbar { display: none; }
.linha > * { flex: none; white-space: nowrap; }

.chip { border: 1px solid #d9dde6; background: #fff; border-radius: 999px; padding: 7px 14px; cursor: pointer;
  transition: background .35s cubic-bezier(.16,1,.3,1), color .35s cubic-bezier(.16,1,.3,1), border-color .35s cubic-bezier(.16,1,.3,1); }
.chip[aria-pressed="true"] { background: #1d2330; color: #fff; border-color: #1d2330; }
.cor { width: 32px; height: 32px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 0 1px #d9dde6; cursor: pointer; padding: 0; }
.cor[aria-pressed="true"] { box-shadow: 0 0 0 2px #1d2330; }
.outra { position: relative; width: 32px; height: 32px; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 1px #d9dde6;
  background: conic-gradient(#f44, #fd4, #4d6, #4cf, #46f, #d4f, #f44); }
.outra input { position: absolute; inset: -8px; opacity: 0; cursor: pointer; }

.forma { width: 96px; padding: 10px 4px 6px; border-radius: 14px; border: 2px solid transparent; background: #f4f5f9; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 13px; color: #5b6475;
  transition: border-color .35s cubic-bezier(.16,1,.3,1), background .35s cubic-bezier(.16,1,.3,1); }
.forma[aria-pressed="true"] { border-color: #1d2330; background: #fff; color: #1d2330; }

.interruptor { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid #eef0f5; }
.interruptor:first-of-type { border-top: 0; }
.chave { width: 44px; height: 26px; border-radius: 999px; border: 0; background: #d9dde6; position: relative; cursor: pointer; flex: none;
  transition: background .4s cubic-bezier(.16,1,.3,1); }
.chave::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 2px rgba(0,0,0,.2); transition: transform .45s cubic-bezier(.16,1,.3,1); }
.chave[aria-checked="true"] { background: #1d2330; }
.chave[aria-checked="true"]::after { transform: translateX(18px); }

.reacoes { display: grid; gap: 8px; }
.reacao { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none;
  margin: 0 -20px; padding: 6px 20px; border-top: 1px solid #eef0f5; }
.reacao::-webkit-scrollbar { display: none; }
.reacao:first-child { border-top: 0; }
.reacao > * { flex: none; }
.reacao .nome { width: 190px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
select { border: 1px solid #d9dde6; border-radius: 10px; padding: 7px 10px; background: #fff; cursor: pointer; }
input[type="url"], input[type="text"] { width: 100%; border: 1px solid #d9dde6; border-radius: 10px; padding: 9px 12px; font-size: 16px; }

.botao { border: 0; border-radius: 10px; padding: 9px 14px; font-weight: 600; cursor: pointer; white-space: nowrap;
  transition: transform .3s cubic-bezier(.16,1,.3,1); }
.botao:active { transform: scale(.96); }
.principal { background: #1d2330; color: #fff; }
.secundario { background: #eef0f5; color: #1d2330; }
.mini { padding: 6px 10px; font-size: 13px; }

.previa-topo { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
.previa-topo h2 { margin: 0; }
.palco { display: grid; place-items: center; }
.previa { position: relative; width: 100%; height: 400px; border-radius: 14px; overflow: hidden; background: #f7f8fb;
  box-shadow: inset 0 0 0 1px #e6e8ef; transition: width .6s cubic-bezier(.16,1,.3,1), height .6s cubic-bezier(.16,1,.3,1); }
.previa.celular { width: 230px; height: 420px; border-radius: 26px; box-shadow: inset 0 0 0 6px #1d2330; }
.falso { padding: 16px; display: grid; gap: 10px; pointer-events: none; }
.falso i { display: block; height: 12px; border-radius: 6px; background: #e6e8ef; }
.falso .barra { height: 28px; background: #eceef4; border-radius: 8px; }
.falso .bloco { height: 90px; border-radius: 10px; background: #eceef4; }
.aviso { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); background: #1d2330; color: #fff; font-size: 13px;
  padding: 7px 12px; border-radius: 999px; white-space: nowrap; z-index: 2; animation: aparece .5s cubic-bezier(.16,1,.3,1); }
@keyframes aparece { from { opacity: 0; transform: translate(-50%, -8px); } }

.abas { display: flex; gap: 6px; margin-bottom: 10px; }
pre { background: #1d2330; color: #e8ecf5; padding: 14px; border-radius: 12px; overflow-x: auto; font-size: 12.5px; margin: 0 0 10px;
  white-space: pre; }
.acoes { display: flex; gap: 8px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }

@media (max-width: 900px) {
  .app { grid-template-columns: minmax(0, 1fr); padding: 16px 14px 60px; gap: 14px; }
  .lateral { display: contents; }
  .card-previa { order: -1; position: sticky; top: 0; z-index: 5; border-radius: 0 0 18px 18px; margin: 0 -14px; padding: 12px 14px; }
  .card-codigo { order: 2; }
  .topo { order: -2; }
  .previa { height: 190px; }
  .previa.celular { width: 130px; height: 200px; border-radius: 18px; box-shadow: inset 0 0 0 4px #1d2330; }
  .card { padding: 16px; }
  .linha, .reacao { margin: 0 -16px; padding-left: 16px; padding-right: 16px; }
  .reacao .nome { width: 150px; }
  .topo h1 { font-size: 22px; }
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
