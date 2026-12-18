<template>
  <div class="model-thumb">
    <canvas ref="cv" width="140" height="92"></canvas>
    <span v-if="!ready" class="mt-hint">加载中…</span>
  </div>
</template>

<script setup lang="ts">
// 模型缩略预览：小尺寸 three 视图，模型自动旋转展示。
// 每个实例独立的小 renderer（编辑器模型库条目数量少，WebGL 上下文数量可控）。
import { onBeforeUnmount, onMounted, ref } from "vue";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

const props = defineProps<{ url: string }>();
const cv = ref<HTMLCanvasElement>();
const ready = ref(false);
let raf = 0;
let disposed = false;
let renderer: THREE.WebGLRenderer | null = null;
let draco: DRACOLoader | null = null;

onMounted(async () => {
  const c = cv.value;
  if (!c || disposed) return;
  renderer = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(140, 92, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 140 / 92, 0.1, 100);
  camera.position.set(3.2, 2.4, 3.2);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.7));
  const dir = new THREE.DirectionalLight(0xfff2d9, 1.8);
  dir.position.set(4, 6, 3);
  scene.add(dir);
  const group = new THREE.Group();
  scene.add(group);

  draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    props.url,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      // 包围盒适配：居中并缩放到固定可视尺寸（与模型原始大小无关）
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const fit = 2.6 / maxDim;
      model.scale.setScalar(fit);
      model.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(fit));
      group.add(model);
      ready.value = true;
      const spin = () => {
        if (disposed) return;
        raf = requestAnimationFrame(spin);
        group.rotation.y += 0.012; // 自动旋转展示
        renderer!.render(scene, camera);
      };
      spin();
    },
    undefined,
    () => {
      /* 加载失败保持占位提示 */
    },
  );
});

onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(raf);
  renderer?.dispose();
  draco?.dispose();
});
</script>

<style scoped lang="scss">
.model-thumb {
  position: relative;
  width: 140px;
  height: 92px;
  border-radius: 6px;
  overflow: hidden;
  background: radial-gradient(
    circle at 50% 60%,
    rgba(53, 198, 255, 0.14),
    rgba(4, 18, 32, 0.65)
  );
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .mt-hint {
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
