import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { getBuildingHeight, getFileColor } from "./demo-data.js";

const DISTRICT_SIZE = 10;
const DISTRICT_SPACING = 12;
const BUILDING_AREA_WIDTH = DISTRICT_SIZE - 2;
const BUILDING_AREA_DEPTH = DISTRICT_SIZE - 4;
const ROAD_WIDTH = 1.55;
const FLY_MOVEMENT_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "ShiftLeft",
  "ShiftRight",
]);

function createFacadeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 384;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D is not available for building textures.");
  }

  const facade = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  facade.addColorStop(0, "#dce8ed");
  facade.addColorStop(0.48, "#9cb6c5");
  facade.addColorStop(1, "#718da2");
  context.fillStyle = facade;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const columns = 4;
  const rows = 9;
  const cellWidth = canvas.width / columns;
  const cellHeight = canvas.height / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = column * cellWidth + 6;
      const y = row * cellHeight + 5;
      context.fillStyle = "#293d54";
      context.fillRect(x, y, cellWidth - 12, cellHeight - 10);
      const isLit = (row * 7 + column * 11) % 5 !== 0;
      if (isLit) {
        const colors = ["#fff0bd", "#8ce9f3", "#b7f4dd"];
        context.fillStyle = colors[(row + column * 2) % colors.length];
        context.globalAlpha = 0.72 + ((row + column) % 3) * 0.1;
        context.fillRect(x + 3, y + 3, cellWidth - 18, cellHeight - 16);
        context.globalAlpha = 1;
      }
    }
  }

  for (let row = 0; row <= rows; row += 1) {
    context.fillStyle = "rgba(224, 240, 246, 0.44)";
    context.fillRect(0, row * cellHeight, canvas.width, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D is not available for building shadows.");
  }
  const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.42)");
  gradient.addColorStop(0.55, "rgba(0, 0, 0, 0.22)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function getBuildingMaterials(building) {
  return building.userData.buildingMaterials;
}

function getPathStyle(path) {
  let hash = 0;
  for (const character of path) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function getDistricts(files) {
  const districts = new Map();

  for (const file of files) {
    const pathParts = file.path.split("/");
    const folder = pathParts.length > 1 ? pathParts.slice(0, -1).join("/") : "/";
    for (let depth = 1; depth < pathParts.length; depth += 1) {
      const parentFolder = pathParts.slice(0, depth).join("/");
      if (!districts.has(parentFolder)) {
        districts.set(parentFolder, []);
      }
    }

    const districtFiles = districts.get(folder) ?? [];
    districtFiles.push(file);
    districts.set(folder, districtFiles);
  }

  return [...districts.entries()];
}

function getDistrictPlacements(districts, columnCount, rowCount) {
  return districts.map((district, index) => {
    const row = Math.floor(index / columnCount);
    const column = index % columnCount;
    const columnsInRow = Math.min(columnCount, districts.length - row * columnCount);
    return {
      district,
      index,
      row,
      column,
      position: {
        x: (column - (columnsInRow - 1) / 2) * DISTRICT_SPACING,
        z: (row - (rowCount - 1) / 2) * DISTRICT_SPACING,
      },
    };
  });
}

function createDistrictLabel(folder) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D is not available for district labels.");
  }

  context.fillStyle = "rgba(8, 17, 29, 0.96)";
  context.fillRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.strokeStyle = "#39dca2";
  context.lineWidth = 4;
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.fillStyle = "#2876bd";
  context.fillRect(27, 38, 48, 46);
  context.fillStyle = "#59a9f3";
  context.fillRect(36, 29, 25, 16);
  context.fillStyle = "#eef7ff";
  context.font = "600 43px system-ui, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(folder === "/" ? "root district" : folder, 94, canvas.height / 2, 390);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  label.scale.set(6.2, 1.55, 1);
  label.position.set(0, 1.05, DISTRICT_SIZE / 2 + 0.65);
  return label;
}

function createBuilding(file, index, position, layout, changeKind, facadeTexture) {
  const height = getBuildingHeight(file.size) * 1.35;
  const column = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  const style = getPathStyle(file.path);
  const width = Math.min(1.16, layout.spacingX * 0.78, layout.spacingZ * 0.78) *
    (0.9 + (style % 4) * 0.035);
  const isDeleted = changeKind === "deleted";
  const color = new THREE.Color(isDeleted ? 0xf17878 : getFileColor(file.path));
  const facadeMaterial = new THREE.MeshStandardMaterial({
    color,
    map: facadeTexture,
    emissive: color,
    emissiveMap: facadeTexture,
    emissiveIntensity: changeKind === "changed" ? 0.5 : 0.08,
    metalness: 0.22,
    roughness: 0.36,
    transparent: isDeleted,
    opacity: isDeleted ? 0.65 : 1,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    color: color.clone().multiplyScalar(0.68),
    emissive: color,
    emissiveIntensity: changeKind === "changed" ? 0.5 : 0.08,
    metalness: 0.52,
    roughness: 0.3,
    transparent: isDeleted,
    opacity: isDeleted ? 0.65 : 1,
  });
  const materials = [facadeMaterial, facadeMaterial, roofMaterial, roofMaterial, facadeMaterial, facadeMaterial];
  const geometry = new THREE.BoxGeometry(width, height, width);
  if (style % 3 !== 0) {
    const positions = geometry.attributes.position;
    const inset = style % 3 === 1 ? 0.82 : 0.91;
    for (let vertex = 0; vertex < positions.count; vertex += 1) {
      if (positions.getY(vertex) > 0) {
        positions.setX(vertex, positions.getX(vertex) * inset);
        positions.setZ(vertex, positions.getZ(vertex) * inset);
      }
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  const building = new THREE.Mesh(
    geometry,
    materials,
  );

  const initialScale = isDeleted
    ? 1.15
    : changeKind === "added"
      ? 0.08
      : changeKind === "changed"
        ? 0.72
        : 1;
  building.scale.y = initialScale;
  building.position.set(
    position.x - BUILDING_AREA_WIDTH / 2 + layout.spacingX * (column + 0.5),
    height * initialScale / 2 + 0.05,
    position.z - BUILDING_AREA_DEPTH / 2 + layout.spacingZ * (row + 0.5),
  );
  building.userData.file = file;
  building.userData.changeKind = changeKind;
  building.userData.isDeleted = isDeleted;
  building.userData.buildingMaterials = [facadeMaterial, roofMaterial];
  building.userData.defaultMaterials = building.userData.buildingMaterials.map((material) => ({
    color: material.color.getHex(),
    emissive: material.emissive.getHex(),
    emissiveIntensity: material.emissiveIntensity,
  }));
  building.userData.targetY = height / 2 + 0.05;
  return building;
}

function addDistrict(
  scene,
  folder,
  files,
  buildings,
  buildingShadows,
  changeTypes,
  facadeTexture,
  position,
) {
  const group = new THREE.Group();
  group.position.set(position.x, 0, position.z);

  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(DISTRICT_SIZE, 0.3, DISTRICT_SIZE),
    new THREE.MeshStandardMaterial({
      color: 0x28483d,
      emissive: 0x07130e,
      roughness: 0.92,
    }),
  );
  platform.position.y = -0.15;
  group.add(platform);
  const parkSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(DISTRICT_SIZE - 0.22, DISTRICT_SIZE - 0.22),
    new THREE.MeshStandardMaterial({ color: 0x1d4938, roughness: 1 }),
  );
  parkSurface.rotation.x = -Math.PI / 2;
  parkSurface.position.y = 0.006;
  group.add(parkSurface);
  group.add(createDistrictLabel(folder));

  const buildingColumns = Math.ceil(Math.sqrt(files.length));
  const buildingRows = Math.ceil(files.length / buildingColumns);
  const layout = {
    columns: buildingColumns,
    spacingX: BUILDING_AREA_WIDTH / buildingColumns,
    spacingZ: BUILDING_AREA_DEPTH / buildingRows,
  };
  files.forEach((file, fileIndex) => {
    const building = createBuilding(
      file,
      fileIndex,
      { x: 0, z: 0 },
      layout,
      file.isDeleted ? "deleted" : changeTypes.get(file.path),
      facadeTexture,
    );
    buildings.push(building);
    group.add(building);
    buildingShadows.push({
      x: position.x + building.position.x,
      z: position.z + building.position.z,
      width: building.geometry.parameters.width,
    });
  });
  scene.add(group);
}

function addBuildingShadows(scene, shadows, texture) {
  if (shadows.length === 0) {
    return;
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: 0x07121b,
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
    shadows.length,
  );
  const transform = new THREE.Object3D();
  shadows.forEach(({ x, z, width }, index) => {
    transform.position.set(x, 0.018, z);
    transform.rotation.set(-Math.PI / 2, 0, 0);
    transform.scale.set(width * 1.8, width * 1.8, 1);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
}

function addRoadNetwork(scene, placements) {
  const rows = new Map();
  for (const { row, position } of placements) {
    const rowPositions = rows.get(row) ?? [];
    rowPositions.push(position);
    rows.set(row, rowPositions);
  }
  const roadSegments = [];
  const dashPositions = [];
  for (const rowPositions of rows.values()) {
    const sorted = [...rowPositions].sort((first, second) => first.x - second.x);
    const z = sorted[0].z;
    const boundaries = [sorted[0].x - DISTRICT_SPACING / 2];
    for (let index = 0; index < sorted.length - 1; index += 1) {
      boundaries.push((sorted[index].x + sorted[index + 1].x) / 2);
    }
    boundaries.push(sorted[sorted.length - 1].x + DISTRICT_SPACING / 2);
    for (const x of boundaries) {
      roadSegments.push({ x, z, width: ROAD_WIDTH, depth: DISTRICT_SPACING });
      for (let dashZ = z - 5; dashZ <= z + 5; dashZ += 2.2) {
        dashPositions.push({ x, z: dashZ, width: 0.055, depth: 0.72 });
      }
    }
  }

  const rowPositions = [...rows.values()]
    .map((positions) => positions[0].z)
    .sort((first, second) => first - second);
  const minX = Math.min(...placements.map(({ position }) => position.x)) - DISTRICT_SPACING / 2;
  const maxX = Math.max(...placements.map(({ position }) => position.x)) + DISTRICT_SPACING / 2;
  const roadWidth = maxX - minX;
  const roadCenterX = (maxX + minX) / 2;
  const horizontalBoundaries = [rowPositions[0] - DISTRICT_SPACING / 2];
  for (let index = 0; index < rowPositions.length - 1; index += 1) {
    horizontalBoundaries.push((rowPositions[index] + rowPositions[index + 1]) / 2);
  }
  horizontalBoundaries.push(rowPositions[rowPositions.length - 1] + DISTRICT_SPACING / 2);
  for (const z of horizontalBoundaries) {
    roadSegments.push({ x: roadCenterX, z, width: roadWidth, depth: ROAD_WIDTH });
    for (let x = minX + 1; x <= maxX - 1; x += 2.2) {
      dashPositions.push({ x, z, width: 0.72, depth: 0.055 });
    }
  }

  const roadMaterial = new THREE.MeshStandardMaterial({
    color: 0x243442,
    roughness: 0.88,
    metalness: 0.1,
  });
  const roads = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    roadMaterial,
    roadSegments.length,
  );
  const roadTransform = new THREE.Object3D();
  roadSegments.forEach(({ x, z, width, depth }, index) => {
    roadTransform.position.set(x, -0.285, z);
    roadTransform.rotation.set(-Math.PI / 2, 0, 0);
    roadTransform.scale.set(width, depth, 1);
    roadTransform.updateMatrix();
    roads.setMatrixAt(index, roadTransform.matrix);
  });
  roads.instanceMatrix.needsUpdate = true;
  scene.add(roads);

  if (dashPositions.length > 0) {
    const dashes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.055, 0.018, 0.72),
      new THREE.MeshBasicMaterial({ color: 0xb7c0b4 }),
      dashPositions.length,
    );
    const transform = new THREE.Object3D();
    dashPositions.forEach(({ x, z, width, depth }, index) => {
      transform.position.set(x, -0.268, z);
      transform.rotation.set(0, 0, 0);
      transform.scale.set(width / 0.055, 1, depth / 0.72);
      transform.updateMatrix();
      dashes.setMatrixAt(index, transform.matrix);
    });
    scene.add(dashes);
  }
}

function addParkTrees(scene, placements) {
  const positions = [];
  for (const { position } of placements) {
    const { x: centerX, z: centerZ } = position;
    for (const xOffset of [-4.18, 4.18]) {
      for (const zOffset of [-4.18, 4.18]) {
        positions.push({ x: centerX + xOffset, z: centerZ + zOffset });
      }
    }
  }
  if (positions.length === 0) {
    return;
  }

  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.09, 0.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x75563a, roughness: 0.95 }),
    positions.length,
  );
  const canopies = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.44, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
    positions.length,
  );
  const transform = new THREE.Object3D();
  positions.forEach(({ x, z }, index) => {
    const size = 0.82 + ((index * 7) % 5) * 0.08;
    transform.position.set(x, 0.25 * size + 0.02, z);
    transform.scale.setScalar(size);
    transform.updateMatrix();
    trunks.setMatrixAt(index, transform.matrix);

    transform.position.y = 0.68 + size * 0.08;
    transform.scale.set(size, size * 1.15, size);
    transform.rotation.set(0, (index % 4) * 0.45, 0);
    transform.updateMatrix();
    canopies.setMatrixAt(index, transform.matrix);
    canopies.setColorAt(
      index,
      new THREE.Color().setHSL(0.32 + (index % 5) * 0.012, 0.58, 0.28 + (index % 3) * 0.035),
    );
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) {
    canopies.instanceColor.needsUpdate = true;
  }
  scene.add(trunks, canopies);
}

export function createCity(
  container,
  files,
  {
    onSelect,
    tooltip,
    flyControls,
    onFlyChange,
    changedFiles = new Map(),
    deletedFiles = [],
  } = {},
) {
  if (files.length === 0) {
    throw new Error("The demo city needs at least one sample file.");
  }

  const changeTypes = changedFiles instanceof Map
    ? changedFiles
    : new Map(Object.entries(changedFiles));
  const cityFiles = [
    ...files,
    ...deletedFiles.map((file) => ({ ...file, isDeleted: true })),
  ];
  const buildings = [];
  const buildingShadows = [];
  const districts = getDistricts(cityFiles);
  const columnCount = Math.min(
    districts.length,
    Math.ceil(Math.sqrt(districts.length * 2.5)),
  );
  const rowCount = Math.ceil(districts.length / columnCount);
  const placements = getDistrictPlacements(districts, columnCount, rowCount);
  const xCoordinates = placements.map(({ position }) => position.x);
  const zCoordinates = placements.map(({ position }) => position.z);
  const width = Math.max(
    DISTRICT_SIZE,
    Math.max(...xCoordinates) - Math.min(...xCoordinates) + DISTRICT_SIZE,
  );
  const depth = Math.max(
    DISTRICT_SIZE,
    Math.max(...zCoordinates) - Math.min(...zCoordinates) + DISTRICT_SIZE,
  );
  const maxDimension = Math.max(width, depth);
  const facadeTexture = createFacadeTexture();
  const shadowTexture = createShadowTexture();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d1722");
  scene.fog = new THREE.Fog(0x0d1722, maxDimension * 1.5, maxDimension * 4.5);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
  const initialTarget = new THREE.Vector3(0, 0.35, 0);
  const azimuth = Math.atan2(0.38, 0.925);
  const elevation = 0.61;
  const aspect = Math.max(container.clientWidth / Math.max(container.clientHeight, 1), 1);
  const halfFovTangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const shorelineWidth = width + 7;
  const shorelineDepth = depth + 7;
  const projectedWidth =
    shorelineWidth * Math.cos(azimuth) + shorelineDepth * Math.sin(azimuth);
  const projectedHeight =
    (shorelineWidth * Math.sin(azimuth) + shorelineDepth * Math.cos(azimuth)) *
      Math.sin(elevation) +
    4.5 * Math.cos(elevation);
  const cameraDistance = Math.max(
    projectedWidth / (2 * halfFovTangent * aspect * 0.84),
    projectedHeight / (2 * halfFovTangent * 0.84),
  );
  const initialCameraPosition = initialTarget.clone().add(
    new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevation) * cameraDistance,
      Math.sin(elevation) * cameraDistance,
      Math.cos(azimuth) * Math.cos(elevation) * cameraDistance,
    ),
  );
  camera.position.copy(initialCameraPosition);
  camera.lookAt(initialTarget);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  container.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xd8efff, 0x27343c, 2.2));

  const keyLight = new THREE.DirectionalLight(0xffebc4, 3.2);
  keyLight.position.set(-12, 24, 15);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x67c9ff, 1.35);
  rimLight.position.set(maxDimension, 18, -maxDimension);
  scene.add(rimLight);

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 20, depth + 20),
    new THREE.MeshStandardMaterial({
      color: 0x032b3c,
      emissive: 0x01131e,
      emissiveIntensity: 0.3,
      metalness: 0.32,
      roughness: 0.48,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.56;
  scene.add(ocean);

  const shoreline = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 7, depth + 7),
    new THREE.MeshStandardMaterial({ color: 0x53624c, roughness: 0.95 }),
  );
  shoreline.rotation.x = -Math.PI / 2;
  shoreline.position.y = -0.45;
  scene.add(shoreline);

  const cityGround = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 4, depth + 4),
    new THREE.MeshStandardMaterial({ color: 0x17342f, roughness: 1 }),
  );
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -0.34;
  scene.add(cityGround);

  placements.forEach(({ district: [folder, districtFiles], position }) => {
    addDistrict(
      scene,
      folder,
      districtFiles,
      buildings,
      buildingShadows,
      changeTypes,
      facadeTexture,
      position,
    );
  });
  addBuildingShadows(scene, buildingShadows, shadowTexture);
  addRoadNetwork(scene, placements);
  addParkTrees(scene, placements);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.minDistance = Math.max(4, maxDimension * 0.24);
  controls.maxDistance = maxDimension * 4;
  controls.maxPolarAngle = Math.PI / 2 - 0.025;
  controls.target.copy(initialTarget);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const buildingsByPath = new Map(
    buildings
      .filter((building) => !building.userData.isDeleted)
      .map((building) => [building.userData.file.path, building]),
  );
  let pressedPointer = null;
  let lookPointer = null;
  let isFlying = false;
  let previousFlyTime = 0;
  let flyFrame = 0;
  let yaw = 0;
  let pitch = 0;
  const pressedKeys = new Set();
  const viewControls = container.querySelector(".city-view-controls");

  function render() {
    renderer.render(scene, camera);
  }

  function animateFly(now) {
    const delta = Math.min((now - previousFlyTime) / 1000, 0.05);
    previousFlyTime = now;
    const forward = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const movement = new THREE.Vector3();
    if (pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp")) movement.add(forward);
    if (pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown")) movement.sub(forward);
    if (pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) movement.add(right);
    if (pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft")) movement.sub(right);
    if (movement.lengthSq() > 0) {
      movement.normalize().multiplyScalar(12 * delta);
      camera.position.add(movement);
    }
    if (pressedKeys.has("Space")) camera.position.y += 12 * delta;
    if (pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight")) {
      camera.position.y -= 12 * delta;
    }
    camera.position.y = Math.max(0.8, camera.position.y);
    render();
    flyFrame = requestAnimationFrame(animateFly);
  }

  function setFlying(enabled) {
    if (isFlying === enabled) {
      return;
    }
    isFlying = enabled;
    controls.enabled = !enabled;
    container.classList.toggle("is-flying", enabled);
    if (flyControls) {
      flyControls.hidden = !enabled;
    }
    onFlyChange?.(enabled);
    pressedKeys.clear();
    lookPointer = null;
    renderer.domElement.style.cursor = enabled ? "crosshair" : "grab";
    if (enabled) {
      const orientation = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
      yaw = orientation.y;
      pitch = orientation.x;
      camera.rotation.order = "YXZ";
      camera.rotation.set(pitch, yaw, 0);
      renderer.domElement.focus();
      previousFlyTime = performance.now();
      flyFrame = requestAnimationFrame(animateFly);
    } else {
      cancelAnimationFrame(flyFrame);
      flyFrame = 0;
      controls.update();
      render();
    }
  }

  function onViewControlClick(event) {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-city-control]")
        : null;
    if (!button || isFlying) {
      return;
    }

    if (button.dataset.cityControl === "zoom-in") {
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(
        offset.length() * 0.82,
        controls.minDistance,
        controls.maxDistance,
      );
      camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(distance));
    } else if (button.dataset.cityControl === "zoom-out") {
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(
        offset.length() * 1.22,
        controls.minDistance,
        controls.maxDistance,
      );
      camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(distance));
    } else if (button.dataset.cityControl === "background") {
      const blackBackground = button.getAttribute("aria-pressed") !== "true";
      const color = blackBackground ? 0x000000 : 0x0d1722;
      scene.background.setHex(color);
      scene.fog.color.setHex(color);
      button.setAttribute("aria-pressed", String(blackBackground));
      button.setAttribute(
        "aria-label",
        blackBackground ? "Restore 3D background" : "Set black 3D background",
      );
    } else if (button.dataset.cityControl === "reset") {
      controls.target.copy(initialTarget);
      camera.position.copy(initialCameraPosition);
    }
    controls.update();
    render();
  }

  function highlightFiles(paths = []) {
    const selectedPaths = new Set(paths);
    for (const building of buildings) {
      const highlighted =
        !building.userData.isDeleted &&
        selectedPaths.has(building.userData.file.path);
      getBuildingMaterials(building).forEach((material, index) => {
        const defaults = building.userData.defaultMaterials[index];
        material.color.setHex(highlighted ? 0xfff0a3 : defaults.color);
        material.emissive.setHex(highlighted ? 0xfff0a3 : defaults.emissive);
        material.emissiveIntensity = highlighted ? 1.6 : defaults.emissiveIntensity;
      });
    }
    render();
  }

  function focusFile(path) {
    const building = buildingsByPath.get(path);
    if (!building) {
      return false;
    }
    if (isFlying) {
      setFlying(false);
    }
    const target = building.getWorldPosition(new THREE.Vector3());
    target.y = Math.max(0.5, target.y);
    const offset = camera.position.clone().sub(controls.target);
    if (offset.lengthSq() < 1e-6) {
      offset.set(12, 9, 12);
    }
    const distance = Math.max(
      controls.minDistance,
      Math.min(offset.length(), maxDimension * 0.42),
    );
    offset.normalize().multiplyScalar(distance);
    controls.target.copy(target);
    camera.position.copy(target).add(offset);
    controls.update();
    render();
    return true;
  }

  let animationFrame = 0;
  const animatedBuildings = buildings.filter((building) =>
    ["added", "changed", "deleted"].includes(building.userData.changeKind),
  );
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  if (animatedBuildings.length > 0 && !reduceMotion) {
    const startedAt = performance.now();
    const duration = 700;
    function animateChanges(now) {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 3;
      for (const building of animatedBuildings) {
        const changeKind = building.userData.changeKind;
        const startingScale = changeKind === "added" ? 0.08 : changeKind === "deleted" ? 1.15 : 0.72;
        const endingScale = changeKind === "deleted" ? 0.55 : 1;
        building.scale.y = startingScale + (endingScale - startingScale) * eased;
        building.position.y = building.userData.targetY * building.scale.y;
        if (changeKind === "changed") {
          getBuildingMaterials(building).forEach((material) => {
            material.emissiveIntensity = 0.5 * (1 - eased) + 0.08;
          });
        } else if (changeKind === "deleted") {
          getBuildingMaterials(building).forEach((material) => {
            material.opacity = 0.65 * (1 - eased) + 0.18;
          });
        }
      }
      render();
      if (progress < 1) {
        animationFrame = requestAnimationFrame(animateChanges);
      }
    }
    animationFrame = requestAnimationFrame(animateChanges);
  }

  function getBuildingAtPointer(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return (
      raycaster
        .intersectObjects(buildings, false)
        .find((intersection) => intersection.object.visible)?.object ?? null
    );
  }

  function hideTooltip() {
    if (tooltip) {
      tooltip.hidden = true;
    }
    renderer.domElement.style.cursor = isFlying ? "crosshair" : "grab";
  }

  function onPointerMove(event) {
    if (isFlying) {
      if (lookPointer?.id === event.pointerId) {
        yaw -= (event.clientX - lookPointer.x) * 0.004;
        pitch = THREE.MathUtils.clamp(
          pitch - (event.clientY - lookPointer.y) * 0.004,
          -Math.PI / 2 + 0.05,
          Math.PI / 2 - 0.05,
        );
        lookPointer.x = event.clientX;
        lookPointer.y = event.clientY;
        camera.rotation.set(pitch, yaw, 0);
        render();
      }
      return;
    }
    const building = getBuildingAtPointer(event);
    if (!building?.userData.file) {
      hideTooltip();
      return;
    }

    renderer.domElement.style.cursor = "pointer";
    if (!tooltip) {
      return;
    }

    const bounds = container.getBoundingClientRect();
    tooltip.textContent = building.userData.file.path.split("/").at(-1);
    tooltip.title = building.userData.file.path;
    tooltip.hidden = false;
    const left = Math.min(
      event.clientX - bounds.left + 14,
      bounds.width - tooltip.offsetWidth - 8,
    );
    const top = Math.min(
      event.clientY - bounds.top + 14,
      bounds.height - tooltip.offsetHeight - 8,
    );
    tooltip.style.left = `${Math.max(8, left)}px`;
    tooltip.style.top = `${Math.max(8, top)}px`;
  }

  function onPointerDown(event) {
    if (isFlying) {
      if (event.button === 0 || event.pointerType === "touch") {
        lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        renderer.domElement.setPointerCapture(event.pointerId);
        event.preventDefault();
      }
      return;
    }
    if (event.button !== 0) {
      pressedPointer = null;
      return;
    }

    pressedPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (isFlying) {
      if (lookPointer?.id === event.pointerId) {
        lookPointer = null;
        if (renderer.domElement.hasPointerCapture(event.pointerId)) {
          renderer.domElement.releasePointerCapture(event.pointerId);
        }
      }
      return;
    }
    if (!pressedPointer || pressedPointer.id !== event.pointerId) {
      return;
    }
    const moved = Math.hypot(
      event.clientX - pressedPointer.x,
      event.clientY - pressedPointer.y,
    );
    pressedPointer = null;
    if (moved > 5) {
      return;
    }

    const building = getBuildingAtPointer(event);
    if (building?.userData.file && !building.userData.isDeleted) {
      hideTooltip();
      onSelect?.(building.userData.file);
    }
  }

  function onFlyKeyDown(event) {
    if (!isFlying) {
      return;
    }
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (FLY_MOVEMENT_KEYS.has(event.code)) {
      pressedKeys.add(event.code);
      event.preventDefault();
    }
    if (event.code === "Escape") {
      setFlying(false);
    }
  }

  function onFlyKeyUp(event) {
    pressedKeys.delete(event.code);
  }

  function onFlyControlDown(event) {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-fly-key]")
        : null;
    if (!button) {
      return;
    }
    event.preventDefault();
    pressedKeys.add(button.dataset.flyKey);
    button.setPointerCapture(event.pointerId);
  }

  function onFlyControlUp(event) {
    const button =
      event.target instanceof Element
        ? event.target.closest("[data-fly-key]")
        : null;
    if (button) {
      pressedKeys.delete(button.dataset.flyKey);
    }
  }

  function onFlyControlClick(event) {
    if (event.target instanceof Element && event.target.closest("[data-fly-exit]")) {
      setFlying(false);
    }
  }

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (clientWidth === 0 || clientHeight === 0) {
      return;
    }

    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight);
    render();
  }

  renderer.domElement.style.touchAction = "none";
  renderer.domElement.style.cursor = "grab";
  renderer.domElement.tabIndex = 0;
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerleave", hideTooltip);
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  viewControls?.addEventListener("click", onViewControlClick);
  controls.addEventListener("change", render);
  window.addEventListener("keydown", onFlyKeyDown);
  window.addEventListener("keyup", onFlyKeyUp);
  flyControls?.addEventListener("pointerdown", onFlyControlDown);
  flyControls?.addEventListener("pointerup", onFlyControlUp);
  flyControls?.addEventListener("pointercancel", onFlyControlUp);
  flyControls?.addEventListener("lostpointercapture", onFlyControlUp);
  flyControls?.addEventListener("click", onFlyControlClick);
  window.addEventListener("resize", resize);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  controls.update();
  render();

  return {
    districtCount: districts.length,
    buildingCount: files.length,
    focusFile,
    highlightFiles,
    setFlying,
    search(query) {
      const normalizedQuery = query.trim().toLowerCase();
      let matchCount = 0;
      for (const building of buildings) {
        const matches = building.userData.isDeleted
          ? normalizedQuery === ""
          : normalizedQuery === "" ||
            building.userData.file.path.toLowerCase().includes(normalizedQuery);
        building.visible = matches;
        if (matches && !building.userData.isDeleted) {
          matchCount += 1;
        }
      }
      hideTooltip();
      render();
      return matchCount;
    },
    dispose() {
      if (isFlying) {
        setFlying(false);
      }
      if (flyControls) {
        flyControls.hidden = true;
      }
      container.classList.remove("is-flying");
      cancelAnimationFrame(animationFrame);
      cancelAnimationFrame(flyFrame);
      controls.removeEventListener("change", render);
      controls.dispose();
      window.removeEventListener("keydown", onFlyKeyDown);
      window.removeEventListener("keyup", onFlyKeyUp);
      flyControls?.removeEventListener("pointerdown", onFlyControlDown);
      flyControls?.removeEventListener("pointerup", onFlyControlUp);
      flyControls?.removeEventListener("pointercancel", onFlyControlUp);
      flyControls?.removeEventListener("lostpointercapture", onFlyControlUp);
      flyControls?.removeEventListener("click", onFlyControlClick);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerleave", hideTooltip);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      viewControls?.removeEventListener("click", onViewControlClick);
      window.removeEventListener("resize", resize);
      resizeObserver.disconnect();
      const disposedMaterials = new Set();
      const disposedTextures = new Set();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
          object.geometry?.dispose();
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => {
            for (const texture of [material.map, material.emissiveMap]) {
              if (texture && !disposedTextures.has(texture)) {
                texture.dispose();
                disposedTextures.add(texture);
              }
            }
            if (!disposedMaterials.has(material)) {
              material.dispose();
              disposedMaterials.add(material);
            }
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
