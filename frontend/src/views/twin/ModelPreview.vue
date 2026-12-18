<template>
  <div class="model-preview">
    <canvas ref="cv" width="230" height="170"></canvas>
    <span v-if="!ready" class="mp-hint">模型加载中…</span>
  </div>
</template>

<script setup lang="ts">
// 选中模型的实时 3D 预览：自动旋转展示全貌 + 实时应用旋转/缩放滑条，
// 调参不盲猜。模型按包围盒适配到固定可视尺寸，与配置的 scale 数值无关
//（预览看形态/朝向，实际大小在副通道场景里看）。
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

const props = defineProps<{ url: string; rotDeg: number; scale: number }>();
const cv = ref<HTMLCanvasElement>();
const ready = ref(false);
let raf = 0;
let disposed = false;
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let spinGroup: THREE.Group | null = null; // 自动旋转 + rotDeg 应用处
let model: THREE.Group | null = null; // 模型本体（scale 应用处）
let draco: DRACOLoader | null = null;
let autoSpin = 0;

onMounted(() => {
  const c = cv.value;
  if (!c || disposed) return;
  renderer = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(230, 170, false);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 230 / 170, 0.1, 100);
  camera.position.set(3.2, 2.4, 3.2);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.7));
  const dir = new THREE.DirectionalLight(0xfff2d9, 1.8);
  dir.position.set(4, 6, 3);
  scene.add(dir);
  spinGroup = new THREE.Group();
  scene.add(spinGroup);

  const loop = () => {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    if (spinGroup) {
      autoSpin += 0.01;
      // 自动旋转 + 滑条 rotDeg 叠加：缓慢转动便于观察全貌，滑条调整实时可见
      spinGroup.rotation.y = autoSpin + THREE.MathUtils.degToRad(props.rotDeg || 0);
    }
    renderer!.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);
});

// url 变化（切换选中模型）：清理旧模型并重新加载
watch(
  () => props.url,
  (url) => {
    ready.value = false;
    if (spinGroup) {
      spinGroup.children.forEach((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      spinGroup.clear();
      model = null;
    }
    if (!url || !spinGroup || disposed) return;
    if (!draco) {
      draco = new DRACOLoader();
      draco.setDecoderPath("/draco/");
    }
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    loader.load(url, (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      // 包围盒适配：居中并缩放到固定可视尺寸
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const fit = 2.6 / maxDim;
      model.scale.setScalar(fit);
      model.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(fit));
      spinGroup.add(model);
      ready.value = true;
    });
  },
  { immediate: true },
);

// 缩放滑条实时应用
watch(
  () => props.scale,
  (v) => {
    model?.scale.setScalar(v || 1);
  },
);

onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(raf);
  renderer?.dispose();
  draco?.dispose();
});
</script>

<style scoped lang="scss">
.model-preview {
  position: relative;
  width: 100%;
  border-radius: 6px;
  overflow: hidden;
  background: radial-gradient(
    circle at 50% 60%,
    rgba(53, 198, 255, 0.14),
    rgba(4, 18, 32, 0.65)
  );
  margin-bottom: 10px;
  canvas {
    display: block;
    width: 100%;
    height: auto;
  }
  .mp-hint {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    color: rgba(159, 212, 255, 0.6);
  }
}
</style>
