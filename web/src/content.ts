export type DocMeta = {
  id: string
  file: string
  title: string
  subtitle: string
}

export const DOCS: DocMeta[] = [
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
