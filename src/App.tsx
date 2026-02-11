import React, { useState, useEffect } from "react";
import { StartScreen } from "./components/StartScreen";

export const App: React.FC = () => {
    const [view, setView] = useState<"start" | "editor">("start");

    const handleStart = () => {
        setView("editor");
    };

    const handleOpenFile = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".glb,.gltf,.obj";
        input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return;
            setView("editor");
            // We'll expose a global or use a ref to load the file in Three.js
            setTimeout(() => {
                const win = window as any;
                if (file.name.endsWith(".obj")) {
                    win.loadOBJFromFile?.(file);
                } else {
                    win.loadGLBFromFile?.(file);
                }
            }, 100);
        };
        input.click();
    };

    useEffect(() => {
        if (view === "editor") {
            // @ts-ignore
            window.initBimEditor?.();
        }
    }, [view]);

    return (
        <div id="app-root" style={{ width: '100%', height: '100%' }}>
            {view === "start" ? (
                <StartScreen onStart={handleStart} onOpenFile={handleOpenFile} />
            ) : (
                <div className="layout" id="editorLayout">
                    <aside className="sidebar">
                        <div>
                            <div className="h">BIM MVP</div>
                            <div className="small">Вьюпорт: орбита, виды, добавление “стены/окна”, выделение и перемещение.</div>
                        </div>
                        <div className="pill" id="status">Selected: —</div>
                        <div>
                            <div className="h">View</div>
                            <div className="btnrow">
                                <button id="viewPersp">Perspective</button>
                                <button id="viewTop">Top</button>
                                <button id="viewFront">Front</button>
                                <button id="viewRight">Right</button>
                            </div>
                        </div>
                        <div>
                            <div className="h">Edit</div>
                            <div className="btnrow">
                                <button id="addWall">Add Wall</button>
                                <button id="addWindow">Add Window</button>
                                <button id="modeBuild">Draw Wall (Drag)</button>
                                <button id="modeMove">Move (W)</button>
                                <button id="modeRot">Rotate (E)</button>
                                <button id="modeScale">Scale (R)</button>
                            </div>
                        </div>
                        <div>
                            <div className="h">Model</div>
                            <div className="btnrow">
                                <button id="loadGlb">Load .glb/.gltf</button>
                                <button id="loadObj">Load .obj</button>
                                <button id="clear">Clear</button>
                            </div>
                        </div>
                        <div className="small">
                            Управление:
                            <br />• ЛКМ по объекту — выбрать
                            <br />• Gizmo — двигать/крутить/масштаб
                            <br />• W/E/R — режимы Move/Rotate/Scale
                            <br />• Esc — снять выделение
                        </div>
                    </aside>
                    <main className="viewport" id="viewport"></main>
                </div>
            )}
        </div>
    );
};
