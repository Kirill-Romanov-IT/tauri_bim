import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";

export type ViewMode = "persp" | "top" | "front" | "right";
export type XformMode = "translate" | "rotate" | "scale" | "build";

export class BimEngine {
    private container: HTMLElement;
    private renderer: THREE.WebGLRenderer;
    private scene: THREE.Scene;
    private persp: THREE.PerspectiveCamera;
    private ortho: THREE.OrthographicCamera;
    private activeCam: THREE.Camera;
    private orbit: OrbitControls;
    private xform: TransformControls;
    private raycaster = new THREE.Raycaster();
    private mouse = new THREE.Vector2();
    private root: THREE.Group;
    private floorPlane: THREE.Plane;
    private ghostWall: THREE.Mesh;

    // State
    private viewMode: ViewMode = "persp";
    private editMode: XformMode = "translate";
    private selected: THREE.Object3D | null = null;
    private buildStart: THREE.Vector3 | null = null;
    private isDispose = false;

    // Events
    public onSelectionChanged?: (selected: THREE.Object3D | null) => void;

    constructor(container: HTMLElement) {
        this.container = container;

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.renderer.setSize(container.clientWidth, container.clientHeight);
        this.renderer.setClearColor(new THREE.Color("#0b0d12"));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);

        // Scene
        this.scene = new THREE.Scene();

        // Lighting
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        const dir = new THREE.DirectionalLight(0xffffff, 1.2);
        dir.position.set(10, 20, 15);
        dir.castShadow = true;
        dir.shadow.camera.left = -20;
        dir.shadow.camera.right = 20;
        dir.shadow.camera.top = 20;
        dir.shadow.camera.bottom = -20;
        this.scene.add(dir);

        // Helpers
        const grid = new THREE.GridHelper(50, 50, 0x223344, 0x223344);
        (grid.material as THREE.Material).transparent = true;
        (grid.material as THREE.Material).opacity = 0.6;
        this.scene.add(grid);
        this.scene.add(new THREE.AxesHelper(2));

        // Cameras
        this.persp = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 2000);
        this.persp.position.set(10, 8, 10);

        this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 2000);
        this.ortho.position.set(0, 20, 0);
        this.ortho.lookAt(0, 0, 0);

        this.activeCam = this.persp;

        // Controls
        this.orbit = new OrbitControls(this.activeCam, this.renderer.domElement);
        this.orbit.enableDamping = true;
        this.orbit.target.set(0, 1, 0);

        this.xform = new TransformControls(this.activeCam, this.renderer.domElement);
        this.xform.addEventListener("dragging-changed", (e) => {
            this.orbit.enabled = !e.value;
        });
        this.scene.add(this.xform as any);

        // Root
        this.root = new THREE.Group();
        this.scene.add(this.root);

        // Wall building utils
        this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.ghostWall = new THREE.Mesh(
            new THREE.BoxGeometry(1, 3, 0.2),
            new THREE.MeshStandardMaterial({ color: 0x7adf9b, transparent: true, opacity: 0.5 })
        );
        this.ghostWall.visible = false;
        this.scene.add(this.ghostWall);

        // Bind events
        this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
        this.renderer.domElement.addEventListener("pointermove", this.onPointerMove);
        this.renderer.domElement.addEventListener("pointerup", this.onPointerUp);
        window.addEventListener("resize", this.onResize);
        window.addEventListener("keydown", this.onKeyDown);

        // Start loop
        this.tick();
    }

    private tick = () => {
        if (this.isDispose) return;
        this.orbit.update();
        this.renderer.render(this.scene, this.activeCam);
        requestAnimationFrame(this.tick);
    };

    private loadTexture = (path: string, repeatX = 1, repeatY = 1) => {
        const texLoader = new THREE.TextureLoader();
        const tex = texLoader.load(path);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    };

    private getMatWall() {
        return new THREE.MeshStandardMaterial({
            map: this.loadTexture("/textures/wall_color.png", 0.5, 0.5),
            roughnessMap: this.loadTexture("/textures/wall_roughness.png", 0.5, 0.5),
            roughness: 1.0,
            metalness: 0.1,
            side: THREE.DoubleSide,
            color: 0xffffff
        });
    }

    private getMatWindowFrame() {
        return new THREE.MeshStandardMaterial({
            map: this.loadTexture("/textures/window_frame.png", 1, 1),
            roughness: 0.4,
            metalness: 0.8,
            side: THREE.DoubleSide,
            color: 0x333333
        });
    }

    private getMatWindowGlass() {
        return new THREE.MeshStandardMaterial({
            map: this.loadTexture("/textures/window_glass.png", 1, 1),
            roughness: 0.1,
            metalness: 0.1,
            transparent: true,
            opacity: 0.4,
            side: THREE.DoubleSide,
            color: 0x88ccff
        });
    }

    // --- Public API ---

    public dispose() {
        this.isDispose = true;
        this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
        this.renderer.domElement.removeEventListener("pointermove", this.onPointerMove);
        this.renderer.domElement.removeEventListener("pointerup", this.onPointerUp);
        window.removeEventListener("resize", this.onResize);
        window.removeEventListener("keydown", this.onKeyDown);
        this.renderer.dispose();
    }

    public setView(mode: ViewMode) {
        this.viewMode = mode;

        if (mode === "persp") {
            this.activeCam = this.persp;
            this.persp.aspect = this.container.clientWidth / this.container.clientHeight;
            this.persp.updateProjectionMatrix();
        } else {
            this.activeCam = this.ortho;
            this.fitOrthoToView();
            if (mode === "top") {
                this.ortho.position.set(0, 25, 0);
                this.ortho.up.set(0, 0, -1);
                this.ortho.lookAt(0, 0, 0);
            } else if (mode === "front") {
                this.ortho.position.set(0, 8, 25);
                this.ortho.up.set(0, 1, 0);
                this.ortho.lookAt(0, 3, 0);
            } else if (mode === "right") {
                this.ortho.position.set(25, 8, 0);
                this.ortho.up.set(0, 1, 0);
                this.ortho.lookAt(0, 3, 0);
            }
        }

        this.orbit.object = this.activeCam;
        this.orbit.update();
        this.xform.camera = this.activeCam as any;

        if (mode !== "top" && this.editMode === "build") {
            this.setXformMode("translate");
        }
    }

    public setXformMode(mode: XformMode) {
        this.editMode = mode;
        if (mode === "build") {
            this.setSelected(null);
            this.xform.detach();
            // Auto-switch to top view for easier building
            this.setView("top");
        } else {
            // If we are in build mode and switching out, hide ghost
            if (this.buildStart) {
                this.buildStart = null;
                this.ghostWall.visible = false;
            }
            this.xform.setMode(mode as any);
        }
    }

    public resize() {
        this.onResize();
    }

    public addWall() {
        const geom = new THREE.BoxGeometry(4, 3, 0.2);
        const mesh = new THREE.Mesh(geom, this.getMatWall());
        mesh.position.set(0, 1.5, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = `Wall_${Date.now()}`;
        this.root.add(mesh);
        this.setSelected(mesh);
    }

    public addWindow() {
        const winGroup = new THREE.Group();
        winGroup.name = `Window_${Date.now()}`;

        // Frame
        const frameGeom = new THREE.BoxGeometry(1.4, 1.4, 0.25);
        const frameMesh = new THREE.Mesh(frameGeom, this.getMatWindowFrame());
        frameMesh.castShadow = true;
        frameMesh.receiveShadow = true;
        winGroup.add(frameMesh);

        // Glass
        const glassGeom = new THREE.BoxGeometry(1.2, 1.2, 0.1);
        const glassMesh = new THREE.Mesh(glassGeom, this.getMatWindowGlass());
        glassMesh.castShadow = true;
        glassMesh.receiveShadow = true;
        winGroup.add(glassMesh);

        winGroup.position.set(0, 1.4, 0.35);
        this.root.add(winGroup);
        this.setSelected(winGroup);
    }

    public clearAll() {
        this.setSelected(null);
        while (this.root.children.length) {
            this.root.remove(this.root.children[0]);
        }
    }

    public loadGLB(buffer: ArrayBuffer, name: string) {
        const loader = new GLTFLoader();
        loader.parse(buffer, "", (gltf) => {
            const obj = gltf.scene;
            obj.name = `Model_${name}`;
            this.root.add(obj);
            this.setSelected(obj);
        });
    }

    // Allow loading from URL (for internal use) or File object
    public loadGLBFromUrl(url: string, name: string) {
        const loader = new GLTFLoader();
        loader.load(url, (gltf) => {
            const obj = gltf.scene;
            obj.name = `Model_${name}`;
            this.root.add(obj);
            this.setSelected(obj);
        });
    }

    // New helper for direct file loading
    public async loadFile(file: File) {
        const url = URL.createObjectURL(file);
        if (file.name.endsWith(".obj")) {
            new OBJLoader().load(url, (obj) => {
                URL.revokeObjectURL(url);
                obj.name = `Model_${file.name}`;
                // Add default material if missing
                obj.traverse((child) => {
                    if (child instanceof THREE.Mesh) {
                        if (!child.material || (Array.isArray(child.material) && child.material.length === 0)) {
                            child.material = new THREE.MeshStandardMaterial({ color: 0xcccccc });
                        }
                    }
                });
                this.root.add(obj);
                this.setSelected(obj);
            });
        } else {
            new GLTFLoader().load(url, (gltf) => {
                URL.revokeObjectURL(url);
                const obj = gltf.scene;
                obj.name = `Model_${file.name}`;
                this.root.add(obj);
                this.setSelected(obj);
            });
        }
    }

    // --- Internal Utils ---

    private setSelected(obj: THREE.Object3D | null) {
        this.selected = obj;
        if (this.selected) {
            this.xform.attach(this.selected);
        } else {
            this.xform.detach();
        }
        if (this.onSelectionChanged) this.onSelectionChanged(this.selected);
    }

    private fitOrthoToView() {
        const aspect = this.container.clientWidth / this.container.clientHeight;
        const size = 12;
        this.ortho.left = -size * aspect;
        this.ortho.right = size * aspect;
        this.ortho.top = size;
        this.ortho.bottom = -size;
        this.ortho.updateProjectionMatrix();
    }

    private getMouseIntersection() {
        this.raycaster.setFromCamera(this.mouse, this.activeCam);
        const target = new THREE.Vector3();
        return this.raycaster.ray.intersectPlane(this.floorPlane, target);
    }

    // --- Event Handlers ---

    private onResize = () => {
        if (!this.container) return;
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        this.renderer.setSize(w, h);
        this.persp.aspect = w / h;
        this.persp.updateProjectionMatrix();
        this.fitOrthoToView();
    };

    private onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") this.setSelected(null);
        if (e.key.toLowerCase() === "w") this.setXformMode("translate");
        if (e.key.toLowerCase() === "e") this.setXformMode("rotate");
        if (e.key.toLowerCase() === "r") this.setXformMode("scale");
    };

    private onPointerDown = (e: PointerEvent) => {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

        if (this.editMode === "build" && this.viewMode === "top") {
            const pt = this.getMouseIntersection();
            if (pt) {
                this.buildStart = pt.clone();
                this.ghostWall.position.copy(this.buildStart);
                this.ghostWall.position.y = 1.5;
                this.ghostWall.scale.set(0.001, 1, 1);
                this.ghostWall.visible = true;
            }
            return;
        }

        if ((this.xform as any).dragging) return;

        this.raycaster.setFromCamera(this.mouse, this.activeCam);
        const hits = this.raycaster.intersectObjects(this.root.children, true);

        if (hits.length > 0) {
            let hit = hits[0].object;
            while (hit.parent && hit.parent !== this.root) {
                hit = hit.parent;
            }
            this.setSelected(hit);
        } else {
            this.setSelected(null);
        }
    };

    private onPointerMove = (e: PointerEvent) => {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

        if (this.editMode === "build" && this.buildStart) {
            const pt = this.getMouseIntersection();
            if (pt) {
                const diff = pt.clone().sub(this.buildStart);
                const len = diff.length();
                if (len > 0.01) {
                    this.ghostWall.scale.set(len, 1, 1);
                    this.ghostWall.position.copy(this.buildStart.clone().add(pt).multiplyScalar(0.5));
                    this.ghostWall.position.y = 1.5;
                    const angle = Math.atan2(-diff.z, diff.x);
                    this.ghostWall.rotation.y = angle;
                }
            }
        }
    };

    private onPointerUp = () => {
        if (this.editMode === "build" && this.buildStart) {
            const pt = this.getMouseIntersection();
            if (pt) {
                const diff = pt.clone().sub(this.buildStart);
                const len = diff.length();
                if (len > 0.1) {
                    const geom = new THREE.BoxGeometry(len, 3, 0.2);
                    const mesh = new THREE.Mesh(geom, this.getMatWall());
                    mesh.position.copy(this.ghostWall.position);
                    mesh.rotation.copy(this.ghostWall.rotation);
                    mesh.name = `Wall_${Date.now()}`;
                    this.root.add(mesh);
                    this.setSelected(mesh);
                }
            }
            this.buildStart = null;
            this.ghostWall.visible = false;
        }
    };
}
