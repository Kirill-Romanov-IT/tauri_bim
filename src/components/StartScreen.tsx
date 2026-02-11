import React from 'react';

interface StartScreenProps {
    onStart: () => void;
    onOpenFile: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({ onStart, onOpenFile }) => {
    return (
        <div className="start-screen" id="startScreen">
            <aside className="start-sidebar">
                <div className="sidebar-logo"></div>

                <div className="nav-group">
                    <div className="nav-title">МОДЕЛИ</div>
                    <div className="nav-btn-container">
                        <button className="nav-btn-rect" onClick={onOpenFile}>Открыть...</button>
                    </div>
                    <div className="nav-btn-container">
                        <button className="nav-btn-rect" onClick={onStart}>Создать</button>
                    </div>
                </div>

                <div className="nav-group">
                    <div className="nav-title">СЕМЕЙСТВА</div>
                    <div className="nav-btn-container">
                        <button className="nav-btn-rect" onClick={onOpenFile}>Открыть...</button>
                    </div>
                    <div className="nav-btn-container">
                        <button className="nav-btn-rect" onClick={onStart}>Создать</button>
                    </div>
                </div>

                <div className="nav-divider-white">
                    <div className="nav-item-blue">Последние файлы</div>
                </div>
                <div className="nav-divider-grey">
                    <div className="nav-item-black">Моя аналитика</div>
                </div>

                <div className="nav-footer">Онлайн справка</div>
            </aside>

            <main className="start-main">

                <h1>Последние файлы</h1>

                <section className="start-section">
                    <div className="section-header">МОДЕЛИ</div>
                    <div className="start-grid">
                        <div className="start-card" onClick={onStart}>
                            <div className="card-thumb"></div>
                            <div className="card-info"><div className="card-title">АР_здание_1</div></div>
                        </div>
                        <div className="start-card" onClick={onStart}>
                            <div className="card-thumb"></div>
                            <div className="card-info"><div className="card-title">КР_здание_1</div></div>
                        </div>
                        <div className="start-card" onClick={onStart}>
                            <div className="card-thumb"></div>
                            <div className="card-info"><div className="card-title">ЭОМ_здание_1</div></div>
                        </div>
                    </div>
                </section>

                <section className="start-section">
                    <div className="section-header">СЕМЕЙСТВА</div>
                    <div className="start-grid">
                        <div className="start-card" onClick={onStart}>
                            <div className="card-thumb"></div>
                            <div className="card-info"><div className="card-title">Сеймейство_1</div></div>
                        </div>
                        <div className="start-card" onClick={onStart}>
                            <div className="card-thumb"></div>
                            <div className="card-info"><div className="card-title">Семейство_2</div></div>
                        </div>
                        <div className="start-card" onClick={onStart}>
                            <div className="card-thumb"></div>
                            <div className="card-info"><div className="card-title">ЭОМ_здание_1</div></div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};
