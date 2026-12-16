import * as THREE from "three";
import { getBuildingHeight, getFileColor } from "./demo-data.js";

const DISTRICT_SIZE = 10;
const DISTRICT_SPACING = 12;
const BUILDING_AREA_WIDTH = DISTRICT_SIZE - 2;
const BUILDING_AREA_DEPTH = DISTRICT_SIZE - 4;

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

function createDistrictLabel(folder) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D is not available for district labels.");
  }

  context.fillStyle = "rgba(10, 18, 30, 0.94)";
  context.fillRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.strokeStyle = "#42606a";
  context.lineWidth = 3;
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.fillStyle = "#d9f3ea";
  context.font = "600 50px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(folder === "/" ? "root district" : folder, canvas.width / 2, canvas.height / 2, 460);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  label.scale.set(7.5, 1.9, 1);
  label.position.set(0, 0.75, DISTRICT_SIZE / 2 + 0.6);
  return label;
}

function createBuilding(file, index, position, layout) {
  const height = getBuildingHeight(file.size);
  const column = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  const width = Math.min(0.92, layout.spacingX * 0.72, layout.spacingZ * 0.72);
  const material = new THREE.MeshStandardMaterial({
    color: getFileColor(file.path),
    emissive: getFileColor(file.path),
    emissiveIntensity: 0.08,
    metalness: 0.15,
    roughness: 0.48,
  });
  const building = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, width),
    material,
  );

  building.position.set(
    position.x - BUILDING_AREA_WIDTH / 2 + layout.spacingX * (column + 0.5),
    height / 2 + 0.05,
    position.z - BUILDING_AREA_DEPTH / 2 + layout.spacingZ * (row + 0.5),
  );
  building.userData.file = file;
  return building;
}

function addDistrict(scene, folder, files, index, columnCount, rowCount) {
  const row = Math.floor(index / columnCount);
  const column = index % columnCount;
  const position = {
    x: (column - (columnCount - 1) / 2) * DISTRICT_SPACING,
    z: (row - (rowCount - 1) / 2) * DISTRICT_SPACING,
  };
  const group = new THREE.Group();
  group.position.set(position.x, 0, position.z);

  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(DISTRICT_SIZE, 0.3, DISTRICT_SIZE),
    new THREE.MeshStandardMaterial({
      color: 0x20343b,
      emissive: 0x0b161a,
      roughness: 0.82,
    }),
  );
  platform.position.y = -0.15;
  group.add(platform);
  group.add(createDistrictLabel(folder));

  const buildingColumns = Math.ceil(Math.sqrt(files.length));
  const buildingRows = Math.ceil(files.length / buildingColumns);
  const layout = {
    columns: buildingColumns,
    spacingX: BUILDING_AREA_WIDTH / buildingColumns,
    spacingZ: BUILDING_AREA_DEPTH / buildingRows,
  };
  files.forEach((file, fileIndex) => {
    group.add(createBuilding(file, fileIndex, { x: 0, z: 0 }, layout));
  });
  scene.add(group);
}

export function createCity(container, files) {
  if (files.length === 0) {
    throw new Error("The demo city needs at least one sample file.");
  }

  const districts = getDistricts(files);
  const columnCount = Math.ceil(Math.sqrt(districts.length));
  const rowCount = Math.ceil(districts.length / columnCount);
  const width = Math.max(DISTRICT_SIZE, columnCount * DISTRICT_SPACING);
  const depth = Math.max(DISTRICT_SIZE, rowCount * DISTRICT_SPACING);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0d1722");

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
  const maxDimension = Math.max(width, depth);
  camera.position.set(maxDimension * 0.62, maxDimension * 1.25, maxDimension * 1.05);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xd8efff, 0x27343c, 2.2));

  const keyLight = new THREE.DirectionalLight(0xffebc4, 3.2);
  keyLight.position.set(-12, 24, 15);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const cityGround = new THREE.Mesh(
    new THREE.PlaneGeometry(width + DISTRICT_SPACING, depth + DISTRICT_SPACING),
    new THREE.MeshStandardMaterial({ color: 0x111f28, roughness: 1 }),
  );
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -0.34;
  scene.add(cityGround);

  districts.forEach(([folder, districtFiles], index) => {
    addDistrict(scene, folder, districtFiles, index, columnCount, rowCount);
  });

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (clientWidth === 0 || clientHeight === 0) {
      return;
    }

    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight);
    renderer.render(scene, camera);
  }

  window.addEventListener("resize", resize);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  renderer.render(scene, camera);

  return {
    districtCount: districts.length,
    buildingCount: files.length,
    dispose() {
      window.removeEventListener("resize", resize);
      resizeObserver.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
          object.geometry?.dispose();
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => {
            material.map?.dispose();
            material.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
