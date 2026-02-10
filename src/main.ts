import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";


type ViewMode = "persp" | "top" | "front" | "right";
type XformMode = "translate" | "rotate" | "scale" | "build";


const app = document.querySelector<HTMLDivElement>("#app")!;

// ---- HTML Templates
const START_SCREEN_HTML = `
  <div class="start-screen" id="startScreen">
    <aside class="start-sidebar">
      <div class="sidebar-logo"></div>
      <div class="nav-group">
        <div class="nav-title">МОДЕЛИ</div>
        <button class="nav-btn" id="btnOpenModel">Открыть...</button>
        <button class="nav-btn" id="btnCreateModel">Создать</button>
      </div>
      <div class="nav-group">
        <div class="nav-title">СЕМЕЙСТВА</div>
        <button class="nav-btn" id="btnOpenFamily">Открыть...</button>
        <button class="nav-btn" id="btnCreateFamily">Создать</button>
      </div>
      <div class="nav-footer">Онлайн справка</div>
    </aside>
    <main class="start-main">
      <h1 class="main-title">Последние файлы</h1>
      <section class="start-section">
        <div class="section-header">МОДЕЛИ</div>
        <div class="start-grid">
          <div class="start-card"><div class="card-thumb"></div><div class="card-info"><div class="card-title">АР_здание_1</div></div></div>
          <div class="start-card"><div class="card-thumb"></div><div class="card-info"><div class="card-title">КР_здание_1</div></div></div>
          <div class="start-card"><div class="card-thumb"></div><div class="card-info"><div class="card-title">ЭОМ_здание_1</div></div></div>
        </div>
      </section>
      <section class="start-section">
        <div class="section-header">СЕМЕЙСТВА</div>
        <div class="start-grid">
          <div class="start-card"><div class="card-thumb"></div><div class="card-info"><div class="card-title">Сеймейство_1</div></div></div>
          <div class="start-card"><div class="card-thumb"></div><div class="card-info"><div class="card-title">Семейство_2</div></div></div>
          <div class="start-card"><div class="card-thumb"></div><div class="card-info"><div class="card-title">ЭОМ_здание_1</div></div></div>
        </div>
      </section>
    </main>
  </div>
`;

const EDITOR_HTML = `
  <div class="layout hidden" id="editorLayout">
    <aside class="sidebar">
      <div>
        <div class="h">BIM MVP</div>
        <div class="small">Вьюпорт: орбита, виды, добавление “стены/окна”, выделение и перемещение.</div>
      </div>

      <div class="pill" id="status">Selected: —</div>

      <div>
        <div class="h">View</div>
        <div class="btnrow">
          <button id="viewPersp">Perspective</button>
          <button id="viewTop">Top</button>
          <button id="viewFront">Front</button>
          <button id="viewRight">Right</button>
        </div>
      </div>

      <div>
        <div class="h">Edit</div>
        <div class="btnrow">
          <button id="addWall">Add Wall</button>
          <button id="addWindow">Add Window</button>
          <button id="modeBuild">Draw Wall (Drag)</button>
          <button id="modeMove">Move (W)</button>
          <button id="modeRot">Rotate (E)</button>
          <button id="modeScale">Scale (R)</button>
        </div>
      </div>

      <div>
        <div class="h">Model</div>
        <div class="btnrow">
          <button id="loadGlb">Load .glb/.gltf</button>
          <button id="loadObj">Load .obj</button>
          <button id="clear">Clear</button>
        </div>
      </div>

      <div class="small">
        Управление:
        <br/>• ЛКМ по объекту — выбрать
        <br/>• Gizmo — двигать/крутить/масштаб
        <br/>• W/E/R — режимы Move/Rotate/Scale
        <br/>• Esc — снять выделение
      </div>
    </aside>

    <main class="viewport" id="viewport"></main>
  </div>
`;

app.innerHTML = START_SCREEN_HTML + EDITOR_HTML;

// ---- State Management
function showEditor() {
  document.getElementById("startScreen")?.classList.add("hidden");
  document.getElementById("editorLayout")?.classList.remove("hidden");
  initBimEditor();
}

// Start screen events
document.getElementById("btnCreateModel")?.addEventListener("click", () => {
  showEditor();
});
document.getElementById("btnCreateFamily")?.addEventListener("click", () => {
  showEditor();
});

const handleOpenFile = () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".glb,.gltf,.obj";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;

    showEditor();

    // Tiny delay to ensure editor is rendered before loading
    setTimeout(() => {
      if (file.name.endsWith(".obj")) {
        loadOBJFromFile(file);
      } else {
        loadGLBFromFile(file);
      }
    }, 100);
  };
  input.click();
};

document.getElementById("btnOpenModel")?.addEventListener("click", handleOpenFile);
document.getElementById("btnOpenFamily")?.addEventListener("click", handleOpenFile);


// ---- BIM Editor Initialization
let isEditorInited = false;
function initBimEditor() {
  if (isEditorInited) return;
  isEditorInited = true;

  const viewport = document.querySelector<HTMLDivElement>("#viewport")!;
  const statusEl = document.querySelector<HTMLDivElement>("#status")!;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(viewport.clientWidth, viewport.clientHeight);
  renderer.setClearColor(new THREE.Color("#0b0d12"));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  viewport.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // ---- Textures
  const texLoader = new THREE.TextureLoader();
  const loadTexture = (path: string, repeatX = 1, repeatY = 1) => {
    const tex = texLoader.load(path);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const wallColorTex = loadTexture("/textures/wall_color.png", 0.5, 0.5);
  const wallRoughTex = loadTexture("/textures/wall_roughness.png", 0.5, 0.5);
  const windowFrameTex = loadTexture("/textures/window_frame.png", 1, 1);
  const windowGlassTex = loadTexture("/textures/window_glass.png", 1, 1);

  // Lights
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(10, 20, 15);
  dir.castShadow = true;
  // Shadows need proper bounds
  dir.shadow.camera.left = -20;
  dir.shadow.camera.right = 20;
  dir.shadow.camera.top = 20;
  dir.shadow.camera.bottom = -20;
  scene.add(dir);

  // Helpers
  const grid = new THREE.GridHelper(50, 50, 0x223344, 0x223344);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.6;
  scene.add(grid);
  scene.add(new THREE.AxesHelper(2));

  // Cameras: perspective + orthographic
  const persp = new THREE.PerspectiveCamera(55, viewport.clientWidth / viewport.clientHeight, 0.1, 2000);
  persp.position.set(10, 8, 10);

  const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 2000);
  ortho.position.set(0, 20, 0);
  ortho.lookAt(0, 0, 0);

  let viewMode: ViewMode = "persp";
  let activeCam: THREE.Camera = persp;

  // Controls
  const orbit = new OrbitControls(activeCam, renderer.domElement);
  orbit.enableDamping = true;
  orbit.target.set(0, 1, 0);

  const xform = new TransformControls(activeCam, renderer.domElement);
  xform.addEventListener("dragging-changed", (e) => {
    orbit.enabled = !e.value;
  });
  scene.add(xform);

  // Selection
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let selected: THREE.Object3D | null = null;
  let editMode: XformMode = "translate";

  // Materials
  const matWall = new THREE.MeshStandardMaterial({
    map: wallColorTex,
    roughnessMap: wallRoughTex,
    roughness: 1.0,
    metalness: 0.1,
    side: THREE.DoubleSide,
    color: 0xffffff
  });

  const matWindowFrame = new THREE.MeshStandardMaterial({
    map: windowFrameTex,
    roughness: 0.4,
    metalness: 0.8,
    side: THREE.DoubleSide,
    color: 0x333333
  });

  const matWindowGlass = new THREE.MeshStandardMaterial({
    map: windowGlassTex,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    color: 0x88ccff
  });

  // Wall building state
  const ghostWall = new THREE.Mesh(
    new THREE.BoxGeometry(1, 3, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x7adf9b, transparent: true, opacity: 0.5 })
  );
  ghostWall.visible = false;
  scene.add(ghostWall);

  let buildStart: THREE.Vector3 | null = null;
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);


  // Root for imported + created objects
  const root = new THREE.Group();
  scene.add(root);

  function setSelected(obj: THREE.Object3D | null) {
    selected = obj;
    if (selected) {
      xform.attach(selected);
      statusEl.textContent = `Selected: ${selected.name || selected.type}`;
    } else {
      xform.detach();
      statusEl.textContent = `Selected: —`;
    }
  }

  function setXformMode(mode: XformMode) {
    editMode = mode;
    if (mode === "build") {
      setSelected(null);
      xform.detach();
    } else {
      xform.setMode(mode as any);
    }
  }


  function fitOrthoToView() {
    const aspect = viewport.clientWidth / viewport.clientHeight;
    const size = 12;
    ortho.left = -size * aspect;
    ortho.right = size * aspect;
    ortho.top = size;
    ortho.bottom = -size;
    ortho.updateProjectionMatrix();
  }

  function setView(mode: ViewMode) {
    viewMode = mode;

    if (mode === "persp") {
      activeCam = persp;
      persp.aspect = viewport.clientWidth / viewport.clientHeight;
      persp.updateProjectionMatrix();
    } else {
      activeCam = ortho;
      fitOrthoToView();
      if (mode === "top") {
        ortho.position.set(0, 25, 0);
        ortho.up.set(0, 0, -1);
        ortho.lookAt(0, 0, 0);
      }
      if (mode === "front") {
        ortho.position.set(0, 8, 25);
        ortho.up.set(0, 1, 0);
        ortho.lookAt(0, 3, 0);
      }
      if (mode === "right") {
        ortho.position.set(25, 8, 0);
        ortho.up.set(0, 1, 0);
        ortho.lookAt(0, 3, 0);
      }
    }

    orbit.object = activeCam;
    orbit.update();
    xform.camera = activeCam as any;

    if (mode !== "top" && editMode === "build") {
      setXformMode("translate");
    }
  }

  function addWall() {
    const geom = new THREE.BoxGeometry(4, 3, 0.2);
    const mesh = new THREE.Mesh(geom, matWall);
    mesh.position.set(0, 1.5, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `Wall_${Date.now()}`;
    root.add(mesh);
    setSelected(mesh);
  }

  function addWindow() {
    const winGroup = new THREE.Group();
    winGroup.name = `Window_${Date.now()}`;

    // Frame (outer)
    const frameGeom = new THREE.BoxGeometry(1.4, 1.4, 0.25);
    const frameMesh = new THREE.Mesh(frameGeom, matWindowFrame);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    winGroup.add(frameMesh);

    // Glass (inner)
    const glassGeom = new THREE.BoxGeometry(1.2, 1.2, 0.1);
    const glassMesh = new THREE.Mesh(glassGeom, matWindowGlass);
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;
    winGroup.add(glassMesh);

    winGroup.position.set(0, 1.4, 0.35);
    root.add(winGroup);
    setSelected(winGroup);
  }

  function clearAll() {
    setSelected(null);
    while (root.children.length) root.remove(root.children[0]);
  }

  // Exposed loaders for global use (needed for Open Project)
  (window as any).loadGLBFromFile = (file: File) => {
    const url = URL.createObjectURL(file);
    new GLTFLoader().load(url, (gltf) => {
      URL.revokeObjectURL(url);
      const obj = gltf.scene;
      obj.name = `Model_${file.name}`;
      root.add(obj);
      setSelected(obj);
    });
  };

  (window as any).loadOBJFromFile = (file: File) => {
    const url = URL.createObjectURL(file);
    new OBJLoader().load(url, (obj) => {
      URL.revokeObjectURL(url);
      obj.name = `Model_${file.name}`;
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (!child.material || (Array.isArray(child.material) && child.material.length === 0)) {
            child.material = new THREE.MeshStandardMaterial({ color: 0xcccccc });
          }
        }
      });
      root.add(obj);
      setSelected(obj);
    });
  };

  // Interactions
  function getMouseIntersection() {
    raycaster.setFromCamera(mouse, activeCam as any);
    const target = new THREE.Vector3();
    return raycaster.ray.intersectPlane(floorPlane, target);
  }

  renderer.domElement.addEventListener("pointerdown", (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

    if (editMode === "build" && viewMode === "top") {
      const pt = getMouseIntersection();
      if (pt) {
        buildStart = pt.clone();
        ghostWall.position.copy(buildStart);
        ghostWall.position.y = 1.5;
        ghostWall.scale.set(0.001, 1, 1);
        ghostWall.visible = true;
      }
      return;
    }

    if ((xform as any).dragging) return;

    raycaster.setFromCamera(mouse, activeCam as any);
    const hits = raycaster.intersectObjects(root.children, true);

    if (hits.length > 0) {
      // Find the top-level parent in root
      let hit = hits[0].object;
      while (hit.parent && hit.parent !== root) {
        hit = hit.parent;
      }
      setSelected(hit);
    } else {
      setSelected(null);
    }
  });

  renderer.domElement.addEventListener("pointermove", (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

    if (editMode === "build" && buildStart) {
      const pt = getMouseIntersection();
      if (pt) {
        const diff = pt.clone().sub(buildStart);
        const len = diff.length();
        if (len > 0.01) {
          ghostWall.scale.set(len, 1, 1);
          ghostWall.position.copy(buildStart.clone().add(pt).multiplyScalar(0.5));
          ghostWall.position.y = 1.5;
          const angle = Math.atan2(-diff.z, diff.x);
          ghostWall.rotation.y = angle;
        }
      }
    }
  });

  renderer.domElement.addEventListener("pointerup", () => {
    if (editMode === "build" && buildStart) {
      const pt = getMouseIntersection();
      if (pt) {
        const diff = pt.clone().sub(buildStart);
        const len = diff.length();
        if (len > 0.1) {
          const geom = new THREE.BoxGeometry(len, 3, 0.2);
          const mesh = new THREE.Mesh(geom, matWall);
          mesh.position.copy(ghostWall.position);
          mesh.rotation.copy(ghostWall.rotation);
          mesh.name = `Wall_${Date.now()}`;
          root.add(mesh);
        }
      }
      buildStart = null;
      ghostWall.visible = false;
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setSelected(null);
    if (e.key.toLowerCase() === "w") setXformMode("translate");
    if (e.key.toLowerCase() === "e") setXformMode("rotate");
    if (e.key.toLowerCase() === "r") setXformMode("scale");
  });

  (document.querySelector("#viewPersp") as HTMLButtonElement).onclick = () => setView("persp");
  (document.querySelector("#viewTop") as HTMLButtonElement).onclick = () => setView("top");
  (document.querySelector("#viewFront") as HTMLButtonElement).onclick = () => setView("front");
  (document.querySelector("#viewRight") as HTMLButtonElement).onclick = () => setView("right");
  (document.querySelector("#addWall") as HTMLButtonElement).onclick = () => addWall();
  (document.querySelector("#addWindow") as HTMLButtonElement).onclick = () => addWindow();
  (document.querySelector("#modeMove") as HTMLButtonElement).onclick = () => setXformMode("translate");
  (document.querySelector("#modeRot") as HTMLButtonElement).onclick = () => setXformMode("rotate");
  (document.querySelector("#modeScale") as HTMLButtonElement).onclick = () => setXformMode("scale");
  (document.querySelector("#modeBuild") as HTMLButtonElement).onclick = () => {
    setView("top");
    setXformMode("build");
  };

  (document.querySelector("#loadGlb") as HTMLButtonElement).onclick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".glb,.gltf";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) (window as any).loadGLBFromFile(file);
    };
    input.click();
  };
  (document.querySelector("#loadObj") as HTMLButtonElement).onclick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".obj";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) (window as any).loadOBJFromFile(file);
    };
    input.click();
  };
  (document.querySelector("#clear") as HTMLButtonElement).onclick = () => clearAll();

  function resize() {
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    renderer.setSize(w, h);
    persp.aspect = w / h;
    persp.updateProjectionMatrix();
    fitOrthoToView();
    orbit.update();
  }
  window.addEventListener("resize", resize);

  function tick() {
    orbit.update();
    renderer.render(scene, activeCam);
    requestAnimationFrame(tick);
  }
  setView("persp");
  setXformMode("translate");
  tick();
}

// Internal loaders used by the start screen
function loadGLBFromFile(file: File) {
  (window as any).loadGLBFromFile(file);
}
function loadOBJFromFile(file: File) {
  (window as any).loadOBJFromFile(file);
}
