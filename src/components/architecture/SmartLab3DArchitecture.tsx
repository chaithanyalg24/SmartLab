import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useApp } from '../../context/AppContext';
import {
  Activity,
  Cpu,
  Database,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Server,
  ShieldCheck,
  Terminal,
  Users,
  X,
} from 'lucide-react';

interface SystemNodeSpec {
  id: string;
  title: string;
  category: 'Lab Hardware' | 'Security Gate' | 'Backend Engine' | 'Storage & Analytics';
  stageRange: string;
  position: [number, number, number];
  cameraOffset: [number, number, number];
  accentHex: string;
  summary: string;
  details: string[];
}

const WORKFLOW_STAGES = [
  '1. Student USN Login',
  '2. Attendance & Session Gate',
  '3. Coding Terminal & Paste Guard',
  '4. Sandbox / Judge0 Execution',
  '5. Multi-Test-Case Runner',
  '6. 5-Component Auto-Evaluation',
  '7. Transparent Deduction Engine',
  '8. SQLite Persistence',
  '9. Faculty Review & Student Marks',
];

const SYSTEM_NODES: SystemNodeSpec[] = [
  {
    id: 'student-stations',
    title: 'Student Workstations',
    category: 'Lab Hardware',
    stageRange: 'Stage 1 & 3',
    position: [-8.5, 0, 4.2],
    cameraOffset: [-4, 5.5, 11],
    accentHex: '#2563eb',
    summary: 'Physical laboratory terminals where authenticated students log in using their USN and write code.',
    details: [
      'Individual USN verification per workstation',
      'Live active typing, idle, and compiling heartbeat',
      'Direct integration with batch & experiment sessions',
    ],
  },
  {
    id: 'auth-gate',
    title: 'Attendance & Auth Gate',
    category: 'Security Gate',
    stageRange: 'Stage 2',
    position: [-5.2, 0, -0.5],
    cameraOffset: [-2, 4.5, 6],
    accentHex: '#0ea5e9',
    summary: 'Enforces HTTP 403 strict absent student lock, batch isolation, and individual program assignments.',
    details: [
      'Prevents proxy execution for Absent students',
      'Checks LabSession.allowedStudentIds targeted grants',
      'Unlocks make-up lab sessions only upon faculty approval',
    ],
  },
  {
    id: 'coding-terminals',
    title: 'Monaco Coding & Paste Guard',
    category: 'Lab Hardware',
    stageRange: 'Stage 3',
    position: [-1.5, 0, 4.2],
    cameraOffset: [1, 5, 11],
    accentHex: '#4f46e5',
    summary: 'Browser IDE capturing clipboard attempts, bulk paste similarity, and compilation telemetry.',
    details: [
      'Configurable copy-paste lock & warning threshold',
      'Logs timestamped clipboard events to backend',
      'Captures Python, C (GCC), and Java (OpenJDK) submissions',
    ],
  },
  {
    id: 'faculty-console',
    title: 'Faculty Master Console',
    category: 'Lab Hardware',
    stageRange: 'Stage 2 & 9',
    position: [-8.2, 0, -5.2],
    cameraOffset: [-4, 5.5, 1.5],
    accentHex: '#059669',
    summary: 'Faculty control desk managing VTU schemes, live batch sessions, attendance sheets, and mark overrides.',
    details: [
      'Dynamic VTU Scheme activation preserving past records',
      'Live student proctoring & integrity review queue',
      'Waive deductions or override 5-part rubric with audit trail',
    ],
  },
  {
    id: 'server-rack',
    title: 'Express API Server Rack',
    category: 'Backend Engine',
    stageRange: 'Stage 1–9 Hub',
    position: [2.2, 0, -1.2],
    cameraOffset: [6, 5.5, 6.5],
    accentHex: '#0284c7',
    summary: 'Node.js + Express backend orchestrating authentication, CSRF checks, attendance locks, and grading.',
    details: [
      'Role-based access control (Student / Faculty / Admin)',
      'Atomic server-side telemetry & marks recalculation',
      'Preserves historical scheme snapshots on every record',
    ],
  },
  {
    id: 'compiler-cluster',
    title: 'Multi-Language Compilers',
    category: 'Backend Engine',
    stageRange: 'Stage 4',
    position: [6.8, 0, 3.6],
    cameraOffset: [11, 5, 9.5],
    accentHex: '#ea580c',
    summary: 'Isolated compilation & execution nodes supporting GCC (C), Python 3.11, OpenJDK 17, and Judge0.',
    details: [
      'Tracks compilation attempts transparently (0 retry penalty by default)',
      'Separates compile diagnostics from runtime stderr',
      'Executes inside strict process timeouts',
    ],
  },
  {
    id: 'execution-engine',
    title: 'Test-Case Execution Runner',
    category: 'Backend Engine',
    stageRange: 'Stage 5',
    position: [8.4, 0, -1.0],
    cameraOffset: [12.5, 5, 5.5],
    accentHex: '#d97706',
    summary: 'Runs student code sequentially across visible and hidden normal, boundary, and edge test cases.',
    details: [
      'Compares normalized STDOUT against expected outputs',
      'Records per-case pass/fail status, timing, and memory',
      'Supports dynamic multi-test-case sets per scheme program',
    ],
  },
  {
    id: 'evaluation-engine',
    title: '5-Part Auto-Evaluation Core',
    category: 'Backend Engine',
    stageRange: 'Stage 6 & 7',
    position: [5.4, 0, -5.2],
    cameraOffset: [9.5, 5.5, 1.5],
    accentHex: '#7c3aed',
    summary: 'Computes 5-component conduction marks, applies capped deduction rules, and merges Record + Viva/Quiz.',
    details: [
      'Compilation (3M) + Tests (5M) + Logic (6M) + Completeness (2M) + Originality (2M)',
      'Produces explicit deductionReasons for every penalty',
      'Combines Conduction + Record (/7) + Viva/Quiz (/5)',
    ],
  },
  {
    id: 'database-bank',
    title: 'SQLite Persistent Storage',
    category: 'Storage & Analytics',
    stageRange: 'Stage 8',
    position: [1.5, 0, -6.2],
    cameraOffset: [5, 5, 0.5],
    accentHex: '#0d9488',
    summary: 'Persistent SQLite relational tables storing schemes, subjects, sessions, submissions, and audit trails.',
    details: [
      'Zero data loss across refreshes or restarts',
      'Stores immutable snapshots of applied scheme weights',
      'Tracks full faculty override & attendance audit logs',
    ],
  },
  {
    id: 'dashboards-hub',
    title: 'Student & Faculty Dashboards',
    category: 'Storage & Analytics',
    stageRange: 'Stage 9',
    position: [-2.8, 0, -5.8],
    cameraOffset: [0, 5.5, 1.0],
    accentHex: '#2563eb',
    summary: 'Real-time dashboards displaying transparent marking rubrics, test breakdowns, and CSV internal reports.',
    details: [
      'Pre-lab Evaluation Criteria & Deduction Policy card',
      'Experiment-wise (/30) breakdown inspection drawer',
      'Faculty CSV exports & cohort progress analytics',
    ],
  },
];

const WORKFLOW_LINKS: Array<[string, string]> = [
  ['student-stations', 'auth-gate'],
  ['auth-gate', 'coding-terminals'],
  ['coding-terminals', 'server-rack'],
  ['server-rack', 'compiler-cluster'],
  ['compiler-cluster', 'execution-engine'],
  ['execution-engine', 'evaluation-engine'],
  ['evaluation-engine', 'database-bank'],
  ['database-bank', 'dashboards-hub'],
  ['dashboards-hub', 'faculty-console'],
];

export const SmartLab3DArchitecture: React.FC = () => {
  const {
    users,
    academicSchemes,
    activeScheme,
    subjects,
    experiments,
    labSessions,
    submissions,
    experimentEvaluations,
    quizzes,
  } = useApp();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const flowEnabledRef = useRef<boolean>(true);
  const selectedIdRef = useRef<string | null>('server-rack');

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('server-rack');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [flowPlaying, setFlowPlaying] = useState<boolean>(true);
  const [activeStageIndex, setActiveStageIndex] = useState<number>(0);
  const [is2DFallback, setIs2DFallback] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);

  useEffect(() => {
    flowEnabledRef.current = flowPlaying;
  }, [flowPlaying]);

  useEffect(() => {
    selectedIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  useEffect(() => {
    if (!flowPlaying) return;
    const id = window.setInterval(() => {
      setActiveStageIndex((prev) => (prev + 1) % WORKFLOW_STAGES.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [flowPlaying]);

  const liveCounts = useMemo(
    () => ({
      students: users.filter((u) => u.role === 'student').length,
      faculty: users.filter((u) => u.role === 'teacher').length,
      schemes: academicSchemes.length,
      activeSchemeName: activeScheme?.name || '2025 Scheme',
      subjects: subjects.length,
      programs: experiments.length,
      sessions: labSessions.length,
      submissions: submissions.length,
      evaluations: experimentEvaluations.length,
      quizzes: quizzes.length,
    }),
    [
      users,
      academicSchemes.length,
      activeScheme?.name,
      subjects.length,
      experiments.length,
      labSessions.length,
      submissions.length,
      experimentEvaluations.length,
      quizzes.length,
    ]
  );

  const selectedNode = useMemo(
    () => SYSTEM_NODES.find((n) => n.id === selectedNodeId) || null,
    [selectedNodeId]
  );

  const focusCameraOn = (pos: [number, number, number], target: [number, number, number]) => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(pos[0], pos[1], pos[2]);
    controlsRef.current.target.set(target[0], target[1], target[2]);
    controlsRef.current.update();
  };

  useEffect(() => {
    if (is2DFallback) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL context unavailable — switched to interactive 2D system diagram.');
      setIs2DFallback(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGL = /swiftshader|llvmpipe|basic render driver/i.test(glRenderer);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGL ? 1 : 2));
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 600);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGL;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef4ff');
    scene.fog = new THREE.Fog('#eef4ff', 22, 44);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 960) / Math.max(1, container.clientHeight || 600),
      0.1,
      100
    );
    camera.position.set(0, 12.5, 16.5);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 6;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.target.set(0, 0.7, -0.8);
    controls.update();
    controlsRef.current = controls;

    // Lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.8);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight('#fffaf0', 1.35);
    dirLight.position.set(10, 16, 9);
    dirLight.castShadow = !isSoftwareGL;
    dirLight.shadow.mapSize.set(isSoftwareGL ? 512 : 1024, isSoftwareGL ? 512 : 1024);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 42;
    dirLight.shadow.camera.left = -16;
    dirLight.shadow.camera.right = 16;
    dirLight.shadow.camera.top = 14;
    dirLight.shadow.camera.bottom = -14;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight('#dbeafe', 0.45);
    fillLight.position.set(-10, 7, -8);
    scene.add(fillLight);

    // Lab Floor Plane + Grid
    const floorGeo = new THREE.PlaneGeometry(34, 26);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.78,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(32, 32, '#93c5fd', '#dbeafe');
    grid.position.y = 0.01;
    scene.add(grid);

    // Zone dividing strip on floor between Lab Room (left) & Backend Core (right)
    const dividerMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 });
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 18), dividerMat);
    divider.position.set(0.2, 0.015, -0.8);
    scene.add(divider);

    const disposables: Array<{ dispose: () => void }> = [
      floorGeo,
      floorMat,
      divider.geometry,
      dividerMat,
      envTarget,
      roomEnv,
      pmrem,
    ];

    // Helper: create floating canvas label sprite above each subsystem
    const makeLabelSprite = (text: string, colorHex: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 112;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(255,255,255,0.94)';
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(14, 14, 484, 84, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 56);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(3.2, 0.7, 1);
      disposables.push(tex, mat);
      return sprite;
    };

    const nodeGroups = new Map<string, THREE.Group>();
    const interactiveMeshes: THREE.Object3D[] = [];
    const ringMap = new Map<string, THREE.Mesh>();

    const buildStationDesk = (group: THREE.Group, accent: string) => {
      const legMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
      const topMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 });
      const screenMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: accent,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      });
      disposables.push(legMat, topMat, screenMat);

      for (const dx of [-0.75, 0.75]) {
        const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.75), topMat);
        deskTop.position.set(dx, 0.78, 0);
        deskTop.castShadow = true;
        group.add(deskTop);
        disposables.push(deskTop.geometry);

        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.6), legMat);
        legL.position.set(dx - 0.45, 0.38, 0);
        const legR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.6), legMat);
        legR.position.set(dx + 0.45, 0.38, 0);
        group.add(legL, legR);
        disposables.push(legL.geometry, legR.geometry);

        const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.04), screenMat);
        monitor.position.set(dx, 1.12, -0.15);
        monitor.castShadow = true;
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.18, 12), legMat);
        stand.position.set(dx, 0.87, -0.15);
        group.add(monitor, stand);
        disposables.push(monitor.geometry, stand.geometry);
      }
    };

    const buildGateModel = (group: THREE.Group, accent: string) => {
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.3 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      });
      disposables.push(bodyMat, glowMat);

      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.7, 0.4), bodyMat);
      postL.position.set(-0.75, 0.85, 0);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.7, 0.4), bodyMat);
      postR.position.set(0.75, 0.85, 0);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.42), bodyMat);
      lintel.position.set(0, 1.75, 0);
      const scannerStrip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.44), glowMat);
      scannerStrip.position.set(0, 1.62, 0);
      postL.castShadow = true;
      postR.castShadow = true;
      lintel.castShadow = true;
      group.add(postL, postR, lintel, scannerStrip);
      disposables.push(postL.geometry, postR.geometry, lintel.geometry, scannerStrip.geometry);
    };

    const buildServerRackModel = (group: THREE.Group, accent: string, height = 2.4) => {
      const chassisMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.25 });
      const bladeMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
      const ledMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.9,
      });
      disposables.push(chassisMat, bladeMat, ledMat);

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.35, height, 1.15), chassisMat);
      cabinet.position.set(0, height / 2, 0);
      cabinet.castShadow = true;
      group.add(cabinet);
      disposables.push(cabinet.geometry);

      const slots = Math.floor(height / 0.42);
      for (let i = 0; i < slots; i++) {
        const y = 0.35 + i * 0.4;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.18), bladeMat);
        blade.position.set(0, y, 0.01);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 1.2), ledMat);
        led.position.set(-0.34, y, 0.02);
        group.add(blade, led);
        disposables.push(blade.geometry, led.geometry);
      }
    };

    const buildDatabaseCylinder = (group: THREE.Group, accent: string) => {
      const metalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.28 });
      const ringGlow = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.7,
      });
      disposables.push(metalMat, ringGlow);

      for (let i = 0; i < 3; i++) {
        const y = 0.34 + i * 0.62;
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.42, 28), metalMat);
        disc.position.set(0, y, 0);
        disc.castShadow = true;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.77, 0.77, 0.08, 28), ringGlow);
        band.position.set(0, y + 0.12, 0);
        group.add(disc, band);
        disposables.push(disc.geometry, band.geometry);
      }
    };

    const buildEvalCore = (group: THREE.Group, accent: string) => {
      const baseMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.3 });
      const coreMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.2,
      });
      disposables.push(baseMat, coreMat);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.5, 24), baseMat);
      pedestal.position.set(0, 0.25, 0);
      pedestal.castShadow = true;
      const octa = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), coreMat);
      octa.position.set(0, 1.35, 0);
      octa.castShadow = true;
      group.add(pedestal, octa);
      disposables.push(pedestal.geometry, octa.geometry);
    };

    for (const node of SYSTEM_NODES) {
      const group = new THREE.Group();
      group.position.set(node.position[0], node.position[1], node.position[2]);
      group.userData = { nodeId: node.id };

      // Ground selection ring
      const ringGeo = new THREE.RingGeometry(1.15, 1.32, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: node.accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: node.id === selectedIdRef.current ? 0.95 : 0.25,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.025;
      group.add(ring);
      ringMap.set(node.id, ring);
      disposables.push(ringGeo, ringMat);

      if (node.id === 'student-stations' || node.id === 'coding-terminals' || node.id === 'faculty-console') {
        buildStationDesk(group, node.accentHex);
      } else if (node.id === 'auth-gate') {
        buildGateModel(group, node.accentHex);
      } else if (node.id === 'database-bank') {
        buildDatabaseCylinder(group, node.accentHex);
      } else if (node.id === 'evaluation-engine') {
        buildEvalCore(group, node.accentHex);
      } else if (node.id === 'dashboards-hub') {
        buildStationDesk(group, node.accentHex);
      } else {
        buildServerRackModel(group, node.accentHex, node.id === 'server-rack' ? 2.6 : 2.1);
      }

      const label = makeLabelSprite(node.title, node.accentHex);
      label.position.set(0, node.id === 'server-rack' ? 3.25 : 2.65, 0);
      group.add(label);

      group.traverse((obj) => {
        obj.userData.nodeId = node.id;
        if ((obj as THREE.Mesh).isMesh) {
          interactiveMeshes.push(obj);
        }
      });

      scene.add(group);
      nodeGroups.set(node.id, group);
    }

    // Build curved TubeGeometry paths & animated workflow packets
    const packetTracks: Array<{ curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; offset: number }> = [];
    const tubeMat = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#3b82f6',
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.55,
      roughness: 0.3,
    });
    const packetMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 1.1,
    });
    const packetGeo = new THREE.SphereGeometry(0.14, 14, 14);
    disposables.push(tubeMat, packetMat, packetGeo);

    WORKFLOW_LINKS.forEach(([fromId, toId], idx) => {
      const fromNode = SYSTEM_NODES.find((n) => n.id === fromId);
      const toNode = SYSTEM_NODES.find((n) => n.id === toId);
      if (!fromNode || !toNode) return;
      const start = new THREE.Vector3(fromNode.position[0], 0.85, fromNode.position[2]);
      const end = new THREE.Vector3(toNode.position[0], 0.85, toNode.position[2]);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 1.25;
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.045, 8, false);
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tube);
      disposables.push(tubeGeo);

      const packet = new THREE.Mesh(packetGeo, packetMat);
      scene.add(packet);
      packetTracks.push({ curve, mesh: packet, offset: idx * 0.11 });
    });

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitNodeId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0 && hits[0].object.userData?.nodeId) {
        return String(hits[0].object.userData.nodeId);
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      const hitId = getHitNodeId(e.clientX, e.clientY);
      setHoveredNodeId(hitId);
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist < 6) {
        const hitId = getHitNodeId(e.clientX, e.clientY);
        if (hitId) {
          setSelectedNodeId(hitId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 960;
      const h = Math.max(1, container.clientHeight || 600);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let animId = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      animId = window.requestAnimationFrame(tick);
      const elapsed = clock.getElapsedTime();

      if (flowEnabledRef.current) {
        for (const tr of packetTracks) {
          const t = (elapsed * 0.28 + tr.offset) % 1;
          const pt = tr.curve.getPointAt(t);
          tr.mesh.position.copy(pt);
          tr.mesh.visible = true;
        }
      } else {
        for (const tr of packetTracks) {
          tr.mesh.visible = false;
        }
      }

      ringMap.forEach((ring, id) => {
        const mat = ring.material as THREE.MeshBasicMaterial;
        const isSel = id === selectedIdRef.current;
        mat.opacity = isSel ? 0.95 : 0.22;
        const scale = isSel ? 1 + Math.sin(elapsed * 3) * 0.05 : 1;
        ring.scale.set(scale, scale, 1);
      });

      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [is2DFallback]);

  return (
    <div className="relative w-full h-[calc(100vh-3.5rem)] min-h-[620px] bg-[#eef4ff] overflow-hidden select-none">
      {/* 3D WebGL Canvas OR Interactive 2D System Diagram Fallback */}
      {!is2DFallback ? (
        <div ref={mountRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full p-6 overflow-auto flex flex-col items-center justify-center bg-[#f4f8ff]">
          <div className="max-w-5xl w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  SmartLab 2D System Architecture Diagram
                </h2>
                <p className="text-xs text-slate-600">
                  {webglError || 'Interactive node view — click any subsystem below to inspect live telemetry.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWebglError(null);
                  setIs2DFallback(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Switch to 3D Lab View
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {SYSTEM_NODES.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`p-3.5 rounded-xl border text-left transition-colors space-y-1.5 ${
                    selectedNodeId === node.id
                      ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-300'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-[10px] font-mono font-bold uppercase text-blue-700">
                    {node.stageRange}
                  </div>
                  <div className="text-xs font-bold text-slate-900">{node.title}</div>
                  <div className="text-[11px] text-slate-600 line-clamp-2">{node.summary}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Compact Header & View Mode Strip (solid crisp surface, no backdrop-blur) */}
      <div className="absolute top-4 left-4 z-10 flex flex-wrap items-center gap-2">
        <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-sm flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-blue-600 shrink-0" />
          <div>
            <div className="text-xs font-bold text-slate-900 leading-tight">
              3D Smart Lab System Architecture
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {liveCounts.activeSchemeName} · Drag to orbit · Click any node to inspect
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIs2DFallback((prev) => !prev)}
          className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 shadow-sm cursor-pointer"
        >
          {is2DFallback ? 'Switch to 3D Scene' : '2D Diagram'}
        </button>

        {hoveredNodeId && (
          <div className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-sm">
            {SYSTEM_NODES.find((n) => n.id === hoveredNodeId)?.title}
          </div>
        )}
      </div>

      {/* Right Inspector Drawer */}
      {selectedNode && (
        <aside className="absolute top-4 right-4 z-10 w-80 max-h-[calc(100%-6.5rem)] bg-white border border-slate-200 rounded-2xl shadow-lg flex flex-col overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-blue-700 block">
                {selectedNode.category} · {selectedNode.stageRange}
              </span>
              <h3 className="text-sm font-bold text-slate-900">{selectedNode.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              className="p-1 rounded-lg hover:bg-slate-200 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 overflow-y-auto space-y-3.5">
            <p className="text-slate-700 leading-relaxed">{selectedNode.summary}</p>

            <div className="space-y-1">
              <div className="text-[10px] font-mono font-bold uppercase text-slate-500">
                Architectural Responsibilities
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700">
                {selectedNode.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>

            <div className="p-3 rounded-xl bg-[#f4f8ff] border border-blue-100 space-y-1.5 font-mono text-[11px]">
              <div className="font-bold text-slate-900">Live Platform Metrics</div>
              <div className="grid grid-cols-2 gap-1.5 text-slate-700 tabular-nums">
                <span>Students: {liveCounts.students}</span>
                <span>Faculty: {liveCounts.faculty}</span>
                <span>Schemes: {liveCounts.schemes}</span>
                <span>Subjects: {liveCounts.subjects}</span>
                <span>Programs: {liveCounts.programs}</span>
                <span>Sessions: {liveCounts.sessions}</span>
                <span>Submissions: {liveCounts.submissions}</span>
                <span>Evaluations: {liveCounts.evaluations}</span>
              </div>
            </div>

            {!is2DFallback && (
              <button
                type="button"
                onClick={() => {
                  const [cx, cy, cz] = selectedNode.cameraOffset;
                  focusCameraOn([cx, cy, cz], selectedNode.position);
                }}
                className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Focus Camera on Node</span>
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Single Collapsible Bottom HUD Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[95vw]">
        {hudCollapsed ? (
          <button
            type="button"
            onClick={() => setHudCollapsed(false)}
            className="px-4 py-2 rounded-full bg-white border border-slate-200 shadow-md text-xs font-semibold text-slate-800 flex items-center gap-2 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 text-blue-600" />
            <span>Expand Architecture Controls</span>
          </button>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2 shadow-lg flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200 font-mono text-[11px] text-slate-800">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="font-semibold whitespace-nowrap">
                {WORKFLOW_STAGES[activeStageIndex]}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFlowPlaying((p) => !p)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {flowPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{flowPlaying ? 'Pause Flow' : 'Play Flow'}</span>
            </button>

            {!is2DFallback && (
              <>
                <button
                  type="button"
                  onClick={() => focusCameraOn([0, 12.5, 16.5], [0, 0.7, -0.8])}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusCameraOn([-5.5, 6.5, 10.5], [-5.2, 0.7, 1.5])}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-3 h-3" />
                  <span>Lab Floor</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusCameraOn([9.5, 6.5, 6.5], [5.2, 0.9, -1.2])}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Server className="w-3 h-3" />
                  <span>Backend Core</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusCameraOn([5.2, 5.5, 1.5], [1.5, 0.8, -5.5])}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-3 h-3" />
                  <span>Eval &amp; DB</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setHudCollapsed(true)}
              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-500 text-[11px] font-mono cursor-pointer"
              title="Minimize control bar"
            >
              Hide
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
