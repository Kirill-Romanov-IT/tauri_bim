import { useState } from 'react';
import { StartScreen } from './components/StartScreen';
import { EditorLayout } from './components/EditorLayout';
import './style.css';

function App() {
    const [view, setView] = useState<'start' | 'editor'>('start');

    const handleStart = () => setView('editor');

    const handleOpenFile = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".glb,.gltf,.obj";
        input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return;
            // In a real app we would pass this file to EditorLayout
            // For now just switching view, EditorLayout handles its own loading via buttons
            // But to support "Open..." from start screen, we might need a context or prop
            setView('editor');

            // HACK: Start screen creates editor, we need a way to pass the file to be loaded
            // Ideally we use a global store or context. 
            // For this MVP step, let's just let the user re-load in editor or we can implement a simple prop pass
            // But the BimEngine is inside EditorLayout...
            // Let's postpone auto-load feature refactor for next iteration or use a small timeout hack if needed

            // To make it robust:
            // 1. App state holds "fileToLoad"
            // 2. EditorLayout effect checks "fileToLoad"
        };
        input.click();
    };

    return (
        <>
            {view === 'start' && <StartScreen onStart={handleStart} onOpenFile={handleOpenFile} />}
            {view === 'editor' && <EditorLayout />}
        </>
    );
}

export default App;
