import {
  Cartesian3,
  Color,
  CustomDataSource,
  Math as CesiumMath,
  Matrix4,
  PolygonHierarchy,
  Transforms,
} from 'cesium'

// 跑道和飞机动画共用同一坐标系，沿跑道移动的距离以米为单位。
// The runway and aircraft animation share a local frame, with distances measured in meters.
export const runwayBearing = CesiumMath.toRadians(44.6)
const origin = Transforms.eastNorthUpToFixedFrame(Cartesian3.fromDegrees(113.37833, 22.00833))
const east = Math.sin(runwayBearing)
const north = Math.cos(runwayBearing)

export function runwayPosition(along: number, across: number, height: number, result = new Cartesian3()) {
  return Matrix4.multiplyByPoint(
    origin,
    new Cartesian3(along * east + across * north, along * north - across * east, height),
    result,
  )
}

export function createZhuhaiAirport() {
  const airport = new CustomDataSource('珠海金湾机场粗模')

  // 将相对跑道的轮廓顶点转换为地球坐标，并按需要拉伸出建筑体量。
  // Convert runway-relative footprint vertices to globe coordinates and extrude buildings as needed.
  function addPolygon(
    name: string,
    corners: readonly (readonly [number, number])[],
    color: string,
    base: number,
    top = base,
  ) {
    const positions = corners.map(([along, across]) => runwayPosition(along, across, 0))

    airport.entities.add({
      name,
      polygon: {
        hierarchy: new PolygonHierarchy(positions),
        height: top,
        extrudedHeight: top > base ? base : undefined,
        material: Color.fromCssColorString(color),
      },
    })
  }

  // 直线铺面沿跑道方向布置，长度和宽度都以米为单位。
  // Align rectangular pavement with the runway, using meters for length and width.
  function addFootprint(
    name: string,
    along: number,
    across: number,
    length: number,
    width: number,
    color: string,
    base: number,
    top = base,
  ) {
    addPolygon(name, [
      [along - length / 2, across - width / 2],
      [along + length / 2, across - width / 2],
      [along + length / 2, across + width / 2],
      [along - length / 2, across + width / 2],
    ], color, base, top)
  }

  // 按截图中的铺面校准跑道端点，并沿可见的滑行道连接处布置联络道。
  // Align the runway ends with the screenshot and place connectors at visible taxiway junctions.
  const runwayCenter = -165
  addFootprint('05/23 跑道', runwayCenter, 0, 4120, 45, '#454b50', 1)
  addFootprint('平行滑行道', -290, -208, 4380, 24, '#70767b', 1)
  for (const along of [-2180, -2050, 1640, 1770]) {
    addFootprint('端部联络滑行道', along, -104, 23, 208, '#70767b', 1.1)
  }
  const angledConnections = [[-1450, -1270], [-750, -520], [20, -180], [650, 440]] as const
  for (const [taxiwayJoin, runwayJoin] of angledConnections) {
    addPolygon('斜向联络滑行道', [
      [taxiwayJoin - 16, -208], [taxiwayJoin + 16, -208],
      [runwayJoin + 16, 0], [runwayJoin - 16, 0],
    ], '#70767b', 1.1)
  }

  // 参考截图沿航站楼空侧铺面勾画机坪，保留卫星影像的纹理。
  // Trace the visible airside apron and keep the satellite texture visible underneath.
  addPolygon('T1 机坪', [
    [110, -605], [350, -640], [1510, -575], [1510, -270], [130, -280], [110, -430],
  ], 'rgba(136, 145, 152, 0.42)', 1)

  // 依照截图里 T1 屋顶的收窄轮廓布置主楼、两翼和伸向机坪的指廊。
  // Follow the taper of the T1 roof and model its wings and apron-facing pier.
  const terminal = [[62, -795], [365, -795], [365, -700], [248, -615], [183, -615], [62, -700]] as const
  addPolygon('T1 航站楼主楼', terminal, '#466574', 1, 22)
  addPolygon('T1 主楼屋顶', terminal, '#aebfc9', 22, 27)

  // 用较深的立面和浅色屋面表现层次。屋面比墙体略宽，形成出檐。
  // Pair darker walls with a lighter roof, extending the roof slightly to form an overhang.
  function addRoofedBlock(name: string, along: number, across: number, length: number, width: number, wallHeight: number, roofColor: string) {
    addFootprint(`${name}墙体`, along, across, length, width, '#54717f', 1, wallHeight)
    addFootprint(`${name}屋顶`, along, across, length + 4, width + 4, roofColor, wallHeight, wallHeight + 2)
  }

  addRoofedBlock('T1 西南翼', -9, -763, 142, 48, 13, '#bacbd2')
  addRoofedBlock('T1 东北翼', 477, -763, 224, 48, 13, '#bacbd2')
  addRoofedBlock('T1 指廊', 215, -545, 55, 146, 12, '#bacbd2')

  // 屋脊条沿屋顶深度伸展，靠近收窄的两边时逐渐缩短。
  // Roof ribs run along the roof depth and shorten near its tapering edges.
  for (const offset of [-108, -81, -54, -27, 0, 27, 54, 81, 108]) {
    const depth = 149 - Math.max(0, Math.abs(offset) - 27)
    addFootprint('T1 屋脊条', 215 + offset, -783 + depth / 2, 4, depth, '#d4e0e6', 27, 28)
  }

  // 红框内的坐标由截图估算。沿跑道坐标为负表示在参考点西南侧，横向为负表示在航站区一侧。
  // The boxed area's coordinates are estimated from the screenshot. Negative along is southwest of the origin, and negative across is toward the terminals.
  addRoofedBlock('蓝顶建筑', -273, -695, 70, 66, 12, '#386aab')
  addFootprint('蓝顶建筑采光带', -273, -695, 12, 48, '#8db8dd', 14, 15)
  addRoofedBlock('西侧低层建筑', -531, -785, 78, 39, 7, '#c7cac6')
  addRoofedBlock('西侧附属建筑', -567, -693, 67, 31, 6, '#aeb9bb')
  addRoofedBlock('东侧低层建筑', -122, -687, 70, 34, 7, '#c9c8bf')
  addRoofedBlock('机坪西侧细长结构', -393, -544, 24, 185, 6, '#aab7bb')
  addRoofedBlock('机坪东侧细长结构', -123, -532, 25, 169, 6, '#aab7bb')
  addRoofedBlock('机坪横向连接段', -252, -628, 258, 22, 6, '#aab7bb')

  // 标线略高于跑道表面，避免两层图形重叠闪烁。
  // Place the markings slightly above the runway to keep coplanar surfaces from flickering.
  for (let along = -1740; along <= 1740; along += 60) {
    addFootprint('跑道中心线', runwayCenter + along, 0, 28, 1.2, '#f4f5f2', 1.3)
  }

  return airport
}
