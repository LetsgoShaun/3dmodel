<script setup>
import { onMounted, ref } from 'vue'
import * as Cesium from 'cesium'

const cesiumContainer = ref(null)
let viewer = null

// 存储光伏板位置信息
const solarPanelPositions = []
let robotEntity = null
let isRobotMoving = false

// 加载光伏板模型到地球表面
const loadSolarPanelModel = () => {
  if (!viewer) return
  
  // 起始位置（经度、纬度、高度）
  const startLongitude = 116.4074  // 经度
  const startLatitude = 39.9042    // 纬度
  const height = 0                 // 高度（贴地）
  
  // 设置模型旋转角度
  const heading = Cesium.Math.toRadians(90)   // 航向角（水平旋转）0-360度
  const pitch = Cesium.Math.toRadians(40)     // 俯仰角（前后倾斜）-90到90度
  const roll = Cesium.Math.toRadians(0)       // 翻滚角（左右倾斜）-180到180度
  
  // 平铺参数
  const count = 10              // 模型数量
  const spacing = 0.0010        // 模型间距（经度/纬度偏移，约80-90米）
  const rows = 1                // 排数
  const cols = 10               // 每排数量
  
  let modelIndex = 0
  
  // 循环创建10个模型 
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (modelIndex >= count) break
      
      // 计算每个模型的位置
      const longitude = startLongitude + (col * spacing)
      const latitude = startLatitude - (row * spacing)
      
      // 保存光伏板位置
      solarPanelPositions.push({ longitude, latitude, height })
      
      // 创建旋转方向
      const orientation = Cesium.Transforms.headingPitchRollQuaternion(
        Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
        new Cesium.HeadingPitchRoll(heading, pitch, roll)
      )
      
      // 添加光伏板模型
      viewer.entities.add({
        name: `光伏板模型 ${modelIndex + 1}`,
        position: Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
        orientation: orientation,  // 设置模型旋转角度
        model: {
          uri: '/model/solar_panel_fbx.glb',
          scale: 50,              // 模型缩放比例
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND  // 贴地
        }
      })
      
      modelIndex++
    }
  }
  
  console.log(`✅ 已加载 ${count} 个光伏板模型到地球表面`)
  console.log(`📍 起始位置：经度 ${startLongitude}°, 纬度 ${startLatitude}°`)
  console.log(`📐 排列方式：${rows}排 x ${cols}列`)
  console.log(`📏 间距：${spacing}度 (约${(spacing * 111).toFixed(0)}米)`)
  console.log(`🔄 旋转角度：航向 ${Cesium.Math.toDegrees(heading)}°, 俯仰 ${Cesium.Math.toDegrees(pitch)}°, 翻滚 ${Cesium.Math.toDegrees(roll)}°`)
  
  // 加载机器人模型
  loadRobotModel()
}

// 加载机器人模型（放在第一块光伏板上）
const loadRobotModel = () => {
  if (!viewer || solarPanelPositions.length === 0) return
  
  // 获取第一块光伏板的位置
  const firstPanel = solarPanelPositions[0]
  
  // 光伏板间距（用于计算偏移）
  const spacing = 0.0010
  
  // 设置机器人旋转角度（与光伏板相同）
  const heading = Cesium.Math.toRadians(0)   // 航向角（水平旋转）0-360度
  const pitch = Cesium.Math.toRadians(0)     // 俯仰角（前后倾斜）-90到90度
  const roll = Cesium.Math.toRadians(9)       // 翻滚角（左右倾斜）-180到180度
  
  const robotLongitude = firstPanel.longitude
  const robotLatitude = firstPanel.latitude + spacing  // 向北（纬度增加）移动一个光伏板宽度
  const robotHeight = firstPanel.height + 12
  
  // 创建旋转方向
  const orientation = Cesium.Transforms.headingPitchRollQuaternion(
    Cesium.Cartesian3.fromDegrees(robotLongitude, robotLatitude, robotHeight),
    new Cesium.HeadingPitchRoll(heading, pitch, roll)
  )
  
  // 创建机器人实体 - 向北移动一个光伏板宽度
  robotEntity = viewer.entities.add({
    name: '扫地机器人',
    position: Cesium.Cartesian3.fromDegrees(
      robotLongitude, 
      robotLatitude,
      robotHeight
    ),
    orientation: orientation,  // 设置模型旋转角度（与光伏板相同）
    model: {
      uri: '/model/firearms_cleaning_kit.glb',  // 机器人模型
      scale: 1000,              // 模型缩放比例
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
    }
  })
  
  console.log('🤖 机器人已加载到第一块光伏板前方')
  console.log('💡 点击机器人，它会自动移动到最后一块光伏板')
}

// 让机器人移动到最后一块光伏板
const moveRobotToLastPanel = () => {
  if (!robotEntity || solarPanelPositions.length === 0 || isRobotMoving) return
  
  isRobotMoving = true
  const lastPanel = solarPanelPositions[solarPanelPositions.length - 1]
  
  console.log('🚀 机器人开始移动...')
  
  // 使用 SampledPositionProperty 创建平滑移动路径
  const startTime = Cesium.JulianDate.now()
  const totalDuration = 40  // 总时长40秒
  const stopTime = Cesium.JulianDate.addSeconds(startTime, totalDuration, new Cesium.JulianDate())
  
  const positionProperty = new Cesium.SampledPositionProperty()
  
  // 设置路径参数
  const firstPanel = solarPanelPositions[0]
  const spacing = 0.0010  // 光伏板间距
  
  // 第1个点：起点（第一块光伏板前方）
  positionProperty.addSample(
    startTime,
    Cesium.Cartesian3.fromDegrees(
      firstPanel.longitude, 
      firstPanel.latitude + spacing,  // 向北偏移一个光伏板宽度
      firstPanel.height + 12
    )
  )
  
  // 第2个点：到达最后一块光伏板的前方（用时1/3）
  const time2 = Cesium.JulianDate.addSeconds(startTime, totalDuration / 3, new Cesium.JulianDate())
  positionProperty.addSample(
    time2,
    Cesium.Cartesian3.fromDegrees(
      lastPanel.longitude, 
      lastPanel.latitude + spacing, 
      lastPanel.height + 12
    )
  )
  
  // 第3个点：向下移动一个光伏板宽度（用时1/2）
  const time3 = Cesium.JulianDate.addSeconds(startTime, totalDuration / 2, new Cesium.JulianDate())
  positionProperty.addSample(
    time3,
    Cesium.Cartesian3.fromDegrees(
      lastPanel.longitude, 
      lastPanel.latitude + 0.2*spacing,  // 回到光伏板中心纬度
      lastPanel.height + 12
    )
  )
  
  // 第4个点：返回到第一块光伏板（用时全部）
  positionProperty.addSample(
    stopTime,
    Cesium.Cartesian3.fromDegrees(
      firstPanel.longitude, 
      firstPanel.latitude + 0.2*spacing,  // 回到第一块光伏板中心位置
      firstPanel.height + 12
    )
  )
  
  // 更新机器人位置
  robotEntity.position = positionProperty
  
  // 设置时钟
  viewer.clock.startTime = startTime.clone()
  viewer.clock.stopTime = stopTime.clone()
  viewer.clock.currentTime = startTime.clone()
  viewer.clock.clockRange = Cesium.ClockRange.CLAMPED
  viewer.clock.shouldAnimate = true
  
  // // 相机跟随机器人
  // viewer.trackedEntity = robotEntity
  
  // // 设置相机偏移量（x, y, z），让相机在机器人后上方
  // viewer.trackedEntityOffset = new Cesium.Cartesian3(
  //   0,      // x轴偏移（东西方向）
  //   0,      // y轴偏移（南北方向）
  //   1000    // z轴偏移（高度）- 在上方
  // )
  
  // 移动完成后的处理
  setTimeout(() => {
    // viewer.trackedEntity = undefined
    // viewer.trackedEntityOffset = undefined
    isRobotMoving = false
    console.log('✅ 机器人已完成清扫并返回起点')
  }, totalDuration * 1000)  // 与总时长一致（毫秒）
}

// Cesium 初始化函数
const initializeCesium = () => {
  // 获取 Cesium Ion 默认的底图列表
  const imageryViewModels = Cesium.createDefaultImageryProviderViewModels()
  
  // 查找 "Bing Maps Aerial with Labels" 或包含 "Labels" 的卫星图层
  const aerialWithLabels = imageryViewModels.find(model => 
    model.name.includes('Satellite with Labels')
  )
  
  // 创建 Cesium Viewer
  viewer = new Cesium.Viewer(cesiumContainer.value, {
    animation: false,           // 隐藏动画控件
    timeline: false,            // 隐藏时间轴
    baseLayerPicker: true,      // 显示底图选择器
    fullscreenButton: true,     // 显示全屏按钮
    geocoder: true,             // 显示地名查找控件
    homeButton: false,          // 隐藏Home按钮
    sceneModePicker: false,     // 隐藏场景模式选择器（2D/3D切换）
    navigationHelpButton: false,// 隐藏导航帮助按钮
    infoBox: false,             // 隐藏信息框
    selectionIndicator: false,  // 隐藏选择指示器
    selectedImageryProviderViewModel: aerialWithLabels || imageryViewModels[0]  // 默认选择带标签的卫星图
  })
  
  console.log('Cesium 地球已加载')
  
  // 设置初始相机位置 - 对准中国
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(104.195397, 35.86166, 11100000),  // 中国中心位置
    orientation: {
      heading: Cesium.Math.toRadians(0),  // 航向角
      pitch: Cesium.Math.toRadians(-90),  // 俯仰角（-90度俯视）
      roll: 0  // 翻滚角
    }
  })
  
  // 禁用 Cesium 默认的双击聚焦行为
  viewer.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
  
  // 事件处理器
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  
  // 双击事件 - 点击机器人触发移动
  handler.setInputAction((click) => {
    const pickedObject = viewer.scene.pick(click.position)
    if (Cesium.defined(pickedObject) && Cesium.defined(pickedObject.id)) {
      const entity = pickedObject.id
      if (entity.name === '扫地机器人') {
        console.log('🖱️ 点击了机器人')
        moveRobotToLastPanel()
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
  
  // 加载光伏板模型到地球表面
  loadSolarPanelModel()
}

onMounted(() => {
  initializeCesium()
})
</script>

<template>
  <div class="big-screen-wrapper">
    <div ref="cesiumContainer" class="cesium-container"></div>
  </div>
</template>

<style scoped>
/* 隐藏 Cesium 底部版权信息 */
:deep(.cesium-widget-credits) {
  display: none !important;
}

.big-screen-wrapper {
  position: relative;
  width: 100vw;
  height: 100vh;
}

.cesium-container {
  width: 100%;
  height: 100%;
}
</style>
