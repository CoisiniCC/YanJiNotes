export type DocMeta = {
  id: string
  file: string
  title: string
  subtitle: string
}

export const HAND_EYE_DOCS: DocMeta[] = [
  {
    id: 'overview',
    file: '00-总览.md',
    title: '总览',
    subtitle: '阅读顺序与选型卡',
  },
  {
    id: 'basics',
    file: '01-基础概念.md',
    title: '基础概念',
    subtitle: '坐标系、变换与 AX=XB',
  },
  {
    id: 'eye-in-hand',
    file: '02-眼在手上.md',
    title: '眼在手上',
    subtitle: 'Eye-in-Hand',
  },
  {
    id: 'eye-to-hand',
    file: '03-眼在手外.md',
    title: '眼在手外',
    subtitle: 'Eye-to-Hand',
  },
  {
    id: 'camera-2d',
    file: '04-2D相机手眼标定.md',
    title: '2D 相机',
    subtitle: '内参、PnP 与手眼',
  },
  {
    id: 'camera-3d',
    file: '05-3D相机手眼标定.md',
    title: '3D 相机',
    subtitle: 'RGB-D 与点云路线',
  },
  {
    id: 'aruco',
    file: '06-标定板与ArUco选型.md',
    title: '标定板与 ArUco',
    subtitle: '棋盘格 / ArUco / ChArUco',
  },
  {
    id: 'faq',
    file: '07-实操流程与常见问题.md',
    title: '实操与 FAQ',
    subtitle: '清单、验收与踩坑',
  },
]

export const VISION_DOCS: DocMeta[] = [
  {
    id: 'vision-overview',
    file: 'v00-工业视觉路线总览.md',
    title: '工业视觉路线总览',
    subtitle: '从零到工位',
  },
  {
    id: 'vision-s1',
    file: 'v01-阶段一-最小闭环.md',
    title: '阶段一 · 最小闭环',
    subtitle: 'Python 与 OpenCV',
  },
  {
    id: 'vision-s2',
    file: 'v02-阶段二-成像系统.md',
    title: '阶段二 · 成像系统',
    subtitle: '相机、镜头、光源',
  },
  {
    id: 'vision-s3',
    file: 'v03-阶段三-传统算法.md',
    title: '阶段三 · 传统算法',
    subtitle: '阈值、轮廓、匹配',
  },
  {
    id: 'vision-s4',
    file: 'v04-阶段四-测量定位与标定.md',
    title: '阶段四 · 测量定位与标定',
    subtitle: '像素当量与平面引导',
  },
  {
    id: 'vision-s5',
    file: 'v05-阶段五-深度学习边界.md',
    title: '阶段五 · 深度学习边界',
    subtitle: '何时上模型',
  },
  {
    id: 'vision-s6',
    file: 'v06-阶段六-工业现场.md',
    title: '阶段六 · 工业现场',
    subtitle: '节拍、触发、通信',
  },
  {
    id: 'vision-projects',
    file: 'v07-实战项目与验收.md',
    title: '实战项目与验收',
    subtitle: '三条项目与自检',
  },
]

export const DOCS: DocMeta[] = [...HAND_EYE_DOCS, ...VISION_DOCS]
