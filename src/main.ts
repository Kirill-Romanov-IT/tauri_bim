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
    <div class="logo">BIM MVP</div>
    <div class="cards">
      <div class="start-card" id="btnCreate">
        <div class="icon">🏗️</div>
        <div class="title">Новый проект</div>
        <div class="desc">Начать работу в пустом пространстве</div>
      </div>
      <div class="start-card" id="btnOpen">
        <div class="icon">📁</div>
        <div class="title">Открыть проект</div>
        <div class="desc">Загрузить существующий файл .glb, .gltf или .obj</div>
      </div>
    </div>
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
document.getElementById("btnCreate")?.addEventListener("click", () => {
  showEditor();
});

document.getElementById("btnOpen")?.addEventListener("click", () => {
  // Reuse the existing GLB loader logic for "Open"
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
});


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
  viewport.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // Lights
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(5, 10, 7);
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

  // Materials
  const matWall = new THREE.MeshStandardMaterial({ color: 0x7adf9b, roughness: 0.8, metalness: 0.0 });
  const matWindow = new THREE.MeshStandardMaterial({ color: 0x6aa7ff, roughness: 0.3, metalness: 0.0, transparent: true, opacity: 0.75 });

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
    mesh.name = `Wall_${Date.now()}`;
    root.add(mesh);
    setSelected(mesh);
  }

  function addWindow() {
    const geom = new THREE.BoxGeometry(1.2, 1.2, 0.2);
    const mesh = new THREE.Mesh(geom, matWindow);
    mesh.position.set(0, 1.4, 0.35);
    mesh.name = `Window_${Date.now()}`;
    root.add(mesh);
    setSelected(mesh);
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
      const hit = hits[0].object;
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
