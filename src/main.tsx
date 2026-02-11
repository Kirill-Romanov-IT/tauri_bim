import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import "./style.css";
import { BimEngine } from "./bim/BimEngine";

// Expose BIM Engine to global window for React App compatibility
let engine: BimEngine | null = null;

(window as any).initBimEditor = () => {
    const viewport = document.getElementById("viewport");
    if (viewport && !engine) {
        engine = new BimEngine(viewport);

        // Link UI buttons to engine
        const bind = (id: string, fn: () => void) => {
            const el = document.getElementById(id);
            if (el) el.onclick = fn;
        };

        bind("viewPersp", () => engine?.setView("persp"));
        bind("viewTop", () => engine?.setView("top"));
        bind("viewFront", () => engine?.setView("front"));
        bind("viewRight", () => engine?.setView("right"));

        bind("addWall", () => engine?.addWall());
        bind("addWindow", () => engine?.addWindow());
        bind("modeMove", () => engine?.setXformMode("translate"));
        bind("modeRot", () => engine?.setXformMode("rotate"));
        bind("modeScale", () => engine?.setXformMode("scale"));
        bind("modeBuild", () => engine?.setXformMode("build"));

        bind("clear", () => engine?.clearAll());

        bind("loadGlb", () => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".glb,.gltf";
            input.onchange = () => {
                const file = input.files?.[0];
                if (file) engine?.loadFile(file);
            };
            input.click();
        });

        bind("loadObj", () => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".obj";
            input.onchange = () => {
                const file = input.files?.[0];
                if (file) engine?.loadFile(file);
            };
            input.click();
        });
    }
};

(window as any).loadGLBFromFile = (file: File) => engine?.loadFile(file);
(window as any).loadOBJFromFile = (file: File) => engine?.loadFile(file);

ReactDOM.createRoot(document.getElementById("app") as HTMLElement).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
