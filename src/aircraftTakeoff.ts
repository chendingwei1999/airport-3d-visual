import {
  CallbackPositionProperty,
  CallbackProperty,
  Cartesian3,
  HeadingPitchRoll,
  JulianDate,
  Math as CesiumMath,
  Quaternion,
  Transforms,
} from 'cesium'
import { runwayBearing, runwayPosition } from './zhuhaiAirport'

export function createAircraftTakeoff(startTime: JulianDate) {
  const start = JulianDate.clone(startTime)
  const rollSeconds = 26
  const climbSeconds = 22
  const cycleSeconds = rollSeconds + climbSeconds + 2
  const startDistance = -2050
  const rollDistance = 1040
  const liftOffSpeed = (2 * rollDistance) / rollSeconds
  const groundHeight = 4
  const positionScratch = new Cartesian3()
  // 模型的前向轴是局部 +X，航向角需从以北为零转换为以东为零。
  // The model points along local +X, so convert the north-based bearing to an east-based heading.
  const attitude = new HeadingPitchRoll(runwayBearing - CesiumMath.PI_OVER_TWO, 0, 0)

  function elapsed(time = start) {
    return Math.min(
      Math.max(0, JulianDate.secondsDifference(time, start)) % cycleSeconds,
      rollSeconds + climbSeconds,
    )
  }

  function positionAt(seconds: number, result?: Cartesian3) {
    const rollProgress = Math.min(seconds / rollSeconds, 1)
    const climbTime = Math.max(seconds - rollSeconds, 0)
    // 滑跑距离与时间平方成正比，离地后沿用离地瞬间的水平速度。
    // Roll distance grows quadratically, then the aircraft keeps its lift-off horizontal speed.
    const distance = startDistance + rollDistance * rollProgress ** 2 + liftOffSpeed * climbTime
    // 平滑增加垂直速度，避免离地时高度突然跳变。
    // Ease into the climb so the altitude does not jump at lift-off.
    const height = groundHeight + 13 * (climbTime - 3 * (1 - Math.exp(-climbTime / 3)))
    return runwayPosition(distance, 0, height, result)
  }

  return {
    // Cesium 根据场景时钟读取位置与姿态，用同一个时间轴保持两者同步。
    // Cesium reads position and attitude from the scene clock, keeping them in sync.
    position: new CallbackPositionProperty((time, result) => positionAt(elapsed(time), result), false),
    orientation: new CallbackProperty((time, result?: Quaternion) => {
      const seconds = elapsed(time)
      // 离地前两秒开始抬头，随后平滑过渡到爬升姿态。
      // Raise the nose two seconds before lift-off and ease into the climb attitude.
      const rotation = CesiumMath.clamp((seconds - rollSeconds + 2) / 6, 0, 1)
      attitude.pitch = CesiumMath.toRadians(10) * rotation ** 2 * (3 - 2 * rotation)
      return Transforms.headingPitchRollQuaternion(positionAt(seconds, positionScratch), attitude, undefined, undefined, result)
    }, false),
  }
}
