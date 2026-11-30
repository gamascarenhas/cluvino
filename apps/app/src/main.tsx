/* Entrada do app do cliente. */
import { createRoot } from "react-dom/client";
import { cssCluvino } from "@cluvino/nucleo";
import "@cluvino/ui/ui.css";
import "./app/app.css";
import { App } from "./app/App";
import { ESTILO } from "./configurador/estilo";

const estilo = document.createElement("style");
estilo.textContent = cssCluvino + ESTILO;
document.head.appendChild(estilo);
document.body.classList.add("cv-pagina", "cv-cor-azul");
createRoot(document.getElementById("app")!).render(<App />);
