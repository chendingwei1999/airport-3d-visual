<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ArcGisMapServerImageryProvider,
  Cartesian3,
  FeatureDetection,
  HeadingPitchRange,
  HeadingPitchRoll,
  ImageryLayer,
  Math as CesiumMath,
  Matrix4,
  ScreenSpaceEventType,
  Transforms,
  Viewer,
  type Entity,
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { createAircraftTakeoff } from './aircraftTakeoff'
import { createZhuhaiAirport } from './zhuhaiAirport'

const models = [
  { label: 'Aircraft', path: 'CesiumAir/Cesium_Air.glb', height: 0, minimumPixelSize: 0 },
  { label: 'Drone', path: 'CesiumDrone/CesiumDrone.glb', height: 150 },
  { label: 'Ground Vehicle', path: 'GroundVehicle/GroundVehicle.glb', height: 0 },
  { label: 'Hot Air Balloon', path: 'CesiumBalloon/CesiumBalloon.glb', height: 1000 },
  { label: 'Milk Truck', path: 'CesiumMilkTruck/CesiumMilkTruck.glb', height: 0 },
  { label: 'Skinned Character', path: 'CesiumMan/Cesium_Man.glb', height: 0 },
  { label: 'Unlit Box', path: 'BoxUnlit/BoxUnlit.gltf', height: 10 },
  { label: 'Unlit Box - glTF 2.1', path: 'BoxUnlit/BoxUnlit-21.gltf', height: 10 },
  { label: 'Draco Compressed Model', path: 'DracoCompressed/CesiumMilkTruck.gltf', height: 0 },
  {
    label: 'KTX2 Compressed Balloon',
    path: 'CesiumBalloonKTX2/CesiumBalloonKTX2.glb',
    height: 1000,
    requiresBasis: true,
  },
  { label: 'Instanced Box', path: 'BoxInstanced/BoxInstanced.gltf', height: 15 },
]

const baseUrl = import.meta.env.BASE_URL
// 模型位置和初始视角共用这组经纬度，单位为度。
// The model position and initial camera view share these coordinates in degrees.
const longitude = 113.3761
const latitude = 22.0069
const globe = ref<HTMLDivElement>()
const selectedModel = ref(0)
const supportsBasis = ref(false)
let viewer: Viewer | undefined
let demoModel: Entity | undefined

function showModel(index: number) {
  const model = models[index]
  if (!viewer || !model || (model.requiresBasis && !supportsBasis.value)) return

  // 只替换演示模型，机场粗模由独立的数据源管理。
  // Replace only the demo model. A separate data source holds the airport geometry.
  if (demoModel) viewer.entities.remove(demoModel)
  // Cesium 按经度、纬度、高度的顺序接收参数，高度单位为米。
  // Cesium takes longitude, latitude, and height in that order, with height in meters.
  const position = Cartesian3.fromDegrees(longitude, latitude, model.height)
  const heading = new HeadingPitchRoll(CesiumMath.toRadians(135), 0, 0)
  // 每次选择 Aircraft 都从当前场景时刻重新开始起飞动画。
  // Selecting Aircraft starts a fresh takeoff animation at the current scene time.
  const takeoff = model.label === 'Aircraft' ? createAircraftTakeoff(viewer.clock.currentTime) : undefined

  // 将模型加入场景，让相机保持自由移动，切换模型时也保留当前视角。
  // Add the model to the scene so the camera stays free and keeps its view when models change.
  demoModel = viewer.entities.add({
    name: model.label,
    position: takeoff?.position ?? position,
    orientation: takeoff?.orientation ?? Transforms.headingPitchRollQuaternion(position, heading),
    model: {
      uri: `${baseUrl}models/${model.path}`,
      // Aircraft 的最小像素尺寸为 0，屏幕上的大小随相机距离变化。
      // Aircraft has no minimum pixel size, so its apparent size changes with camera distance.
      minimumPixelSize: model.minimumPixelSize ?? 128,
      maximumScale: 20000,
    },
  })
}

onMounted(() => {
  if (!globe.value) return

  Object.assign(globalThis, { CESIUM_BASE_URL: new URL(`${baseUrl}cesium/`, document.baseURI).href })
  viewer = new Viewer(globe.value, {
    // 使用 Esri 在线卫星影像，Cesium 按当前视野请求所需的瓦片。
    // Use Esri online satellite imagery. Cesium requests tiles for the current view.
    baseLayer: ImageryLayer.fromProviderAsync(
      ArcGisMapServerImageryProvider.fromUrl(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
      ),
    ),
    baseLayerPicker: false,
    geocoder: false,
    infoBox: false,
    selectionIndicator: false,
    shadows: true,
    shouldAnimate: true,
  })

  // 禁用默认的左键双击操作，避免双击模型时锁定相机。
  // Disable the default left-button double-click action so it cannot lock the camera onto a model.
  viewer.screenSpaceEventHandler.removeInputAction(ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
  supportsBasis.value = FeatureDetection.supportsBasis(viewer.scene)
  // 将机场粗模叠加到在线卫星底图上。
  // Overlay the airport geometry on the online satellite imagery.
  void viewer.dataSources.add(createZhuhaiAirport())
  showModel(selectedModel.value)
  // 初始视角斜看机场全景，随后恢复自由相机操作。
  // Start with an oblique airport overview, then restore free camera controls.
  viewer.camera.lookAt(
    Cartesian3.fromDegrees(longitude, latitude),
    new HeadingPitchRange(CesiumMath.toRadians(-25), CesiumMath.toRadians(-55), 5600),
  )
  viewer.camera.lookAtTransform(Matrix4.IDENTITY)
})

watch(selectedModel, showModel)

onBeforeUnmount(() => {
  viewer?.destroy()
})
</script>

<template>
  <main class="demo">
    <div ref="globe" class="globe"></div>
    <label class="model-picker">
      3D 模型
      <select v-model="selectedModel">
        <option
          v-for="(model, index) in models"
          :key="model.path"
          :value="index"
          :disabled="model.requiresBasis && !supportsBasis"
        >
          {{ model.label }}{{ model.requiresBasis && !supportsBasis ? '（浏览器不支持）' : '' }}
        </option>
      </select>
    </label>
  </main>
</template>

<style>
html,
body,
#app {
  height: 100%;
  margin: 0;
}
</style>

<style scoped>
.demo {
  position: relative;
  height: 100%;
}

.globe {
  width: 100%;
  height: 100%;
}

.model-picker {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 85px);
  padding: 6px 10px;
  border: 1px solid #555;
  border-radius: 4px;
  background: #24282d;
  color: white;
  font: 14px system-ui, sans-serif;
}

.model-picker select {
  max-width: 100%;
  font: inherit;
}
</style>
