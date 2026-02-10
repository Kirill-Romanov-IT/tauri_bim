import React, { useEffect, useRef, useState } from 'react';
import { BimEngine, ViewMode, XformMode } from '../bim/BimEngine';

export const EditorLayout: React.FC = () => {
    const viewportRef = useRef<HTMLDivElement>(null);
    const [engine, setEngine] = useState<BimEngine | null>(null);
    const [selectedName, setSelectedName] = useState<string>("—");

    useEffect(() => {
        if (!viewportRef.current) return;

        // Init Engine
        const bim = new BimEngine(viewportRef.current);

        // Bind selection event
        bim.onSelectionChanged = (obj) => {
            setSelectedName(obj ? (obj.name || obj.type) : "—");
        };

        setEngine(bim);

        // Cleanup
        return () => {
            bim.dispose();
        };
    }, []);

    // Handlers
    const handleView = (mode: ViewMode) => engine?.setView(mode);
    const handleAddWall = () => engine?.addWall();
    const handleAddWindow = () => engine?.addWindow();
    const handleMode = (mode: XformMode) => engine?.setXformMode(mode);
    const handleClear = () => engine?.clearAll();

    const handleLoadGlb = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".glb,.gltf";
        input.onchange = () => {
            const file = input.files?.[0];
            if (file && engine) engine.loadFile(file);
        };
        input.click();
    };

    const handleLoadObj = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".obj";
        input.onchange = () => {
            const file = input.files?.[0];
            if (file && engine) engine.loadFile(file);
        };
        input.click();
    };

    return (
        <div className="layout" id="editorLayout">
            <aside className="sidebar">
                <div>
                    <div className="h">BIM MVP</div>
                    <div className="small">Вьюпорт: орбита, виды, добавление “стены/окна”, выделение и перемещение.</div>
                </div>

                <div className="pill" id="status">Selected: {selectedName}</div>

                <div>
                    <div className="h">View</div>
                    <div className="btnrow">
                        <button onClick={() => handleView('persp')}>Perspective</button>
                        <button onClick={() => handleView('top')}>Top</button>
                        <button onClick={() => handleView('front')}>Front</button>
                        <button onClick={() => handleView('right')}>Right</button>
                    </div>
                </div>

                <div>
                    <div className="h">Edit</div>
                    <div className="btnrow">
                        <button onClick={handleAddWall}>Add Wall</button>
                        <button onClick={handleAddWindow}>Add Window</button>
                        <button onClick={() => handleMode('build')}>Draw Wall (Drag)</button>
                        <button onClick={() => handleMode('translate')}>Move (W)</button>
                        <button onClick={() => handleMode('rotate')}>Rotate (E)</button>
                        <button onClick={() => handleMode('scale')}>Scale (R)</button>
                    </div>
                </div>

                <div>
                    <div className="h">Model</div>
                    <div className="btnrow">
                        <button onClick={handleLoadGlb}>Load .glb/.gltf</button>
                        <button onClick={handleLoadObj}>Load .obj</button>
                        <button onClick={handleClear}>Clear</button>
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

            <main className="viewport" id="viewport" ref={viewportRef}></main>
        </div>
    );
};
