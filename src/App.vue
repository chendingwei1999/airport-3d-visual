<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Cartesian3,
  FeatureDetection,
  HeadingPitchRoll,
  ImageryLayer,
  Math as CesiumMath,
  TileMapServiceImageryProvider,
  Transforms,
  Viewer,
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'

const models = [
  { label: 'Aircraft', path: 'CesiumAir/Cesium_Air.glb', height: 5000 },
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
const globe = ref<HTMLDivElement>()
const selectedModel = ref(0)
const supportsBasis = ref(false)
let viewer: Viewer | undefined

function showModel(index: number) {
  const model = models[index]
  if (!viewer || !model || (model.requiresBasis && !supportsBasis.value)) return

  viewer.entities.removeAll()
  const position = Cartesian3.fromDegrees(-123.0744619, 44.0503706, model.height)
  const heading = new HeadingPitchRoll(CesiumMath.toRadians(135), 0, 0)

  viewer.trackedEntity = viewer.entities.add({
    name: model.label,
    position,
    orientation: Transforms.headingPitchRollQuaternion(position, heading),
    model: {
      uri: `${baseUrl}models/${model.path}`,
      minimumPixelSize: 128,
      maximumScale: 20000,
    },
  })
}

onMounted(() => {
  if (!globe.value) return

  Object.assign(globalThis, { CESIUM_BASE_URL: new URL(`${baseUrl}cesium/`, document.baseURI).href })
  viewer = new Viewer(globe.value, {
    baseLayer: ImageryLayer.fromProviderAsync(
      TileMapServiceImageryProvider.fromUrl(`${baseUrl}cesium/Assets/Textures/NaturalEarthII/`),
    ),
    baseLayerPicker: false,
    geocoder: false,
    infoBox: false,
    selectionIndicator: false,
    shadows: true,
    shouldAnimate: true,
  })

  supportsBasis.value = FeatureDetection.supportsBasis(viewer.scene)
  showModel(selectedModel.value)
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
