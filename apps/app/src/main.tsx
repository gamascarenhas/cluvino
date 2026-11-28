/* Por enquanto o app só mostra o configurador na página inicial (fase 2). */
import { createRoot } from "react-dom/client";
import { cssCluvino } from "@cluvino/nucleo";
import { Configurador } from "./configurador/Configurador";
import { ESTILO } from "./configurador/estilo";

const estilo = document.createElement("style");
estilo.textContent = cssCluvino + ESTILO;
document.head.appendChild(estilo);
createRoot(document.getElementById("app")!).render(<Configurador />);
