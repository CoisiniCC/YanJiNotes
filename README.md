# 机器人手眼标定学习笔记

面向初学者的手眼标定（Hand-Eye Calibration）文档集合。目标不是堆公式，而是让你能：

1. 分清 **眼在手上** 和 **眼在手外**
2. 分清 **2D 相机** 和 **3D 相机** 在标定流程上的差异
3. 知道该选 **棋盘格 / ArUco / ChArUco** 哪一种
4. 按步骤完成一次可用的手眼标定，并知道怎么验收结果

---

## 建议阅读顺序

| 顺序 | 文档 | 你学到什么 |
|------|------|------------|
| 1 | [01-基础概念.md](docs/01-基础概念.md) | 坐标系、变换矩阵、手眼标定到底在求什么 |
| 2 | [02-眼在手上.md](docs/02-眼在手上.md) | Eye-in-Hand：相机装在法兰/夹爪上 |
| 3 | [03-眼在手外.md](docs/03-眼在手外.md) | Eye-to-Hand：相机固定在工作站外侧 |
| 4 | [04-2D相机手眼标定.md](docs/04-2D相机手眼标定.md) | 普通工业相机 / USB 相机怎么做 |
| 5 | [05-3D相机手眼标定.md](docs/05-3D相机手眼标定.md) | 深度相机 / 结构光 / ToF 怎么做 |
| 6 | [06-标定板与ArUco选型.md](docs/06-标定板与ArUco选型.md) | 棋盘格、ArUco、ChArUco 怎么选 |
| 7 | [07-实操流程与常见问题.md](docs/07-实操流程与常见问题.md) | 完整 checklist、验收方法、踩坑清单 |

如果你时间紧，最少读完：**01 → 02/03（按你的安装方式二选一）→ 06 → 07**。

---

## 一句话总览

手眼标定要解决的问题是：

> 相机坐标系里看到的目标点，如何正确变换到机器人基座坐标系，从而让机械臂能抓到它。

关键未知量通常是下面两者之一：

- **眼在手上**：相机相对法兰（gripper）的固定变换 \(^{g}T_{c}\)
- **眼在手外**：相机相对基座（base）的固定变换 \(^{b}T_{c}\)

---

## 快速选型卡

### 相机安装方式

| 场景 | 推荐构型 | 标定板放哪 |
|------|----------|------------|
| 相机跟着臂动，近距离看工件 | 眼在手上 | 板固定在工作台 |
| 相机俯视工位，看整片区域 | 眼在手外 | 板固定在法兰/夹具上 |
| 需要边走边看、动态追踪 | 眼在手上 | 板固定在工作台 |
| 固定工位上料、视觉引导上料 | 眼在手外 | 板固定在法兰 |

### 相机类型

| 相机 | 优点 | 注意点 |
|------|------|--------|
| 2D | 成本低、成熟、依赖 PnP | 必须先做内参标定；深度需额外假设或平面约束 |
| 3D | 可直接得到 3D 点 | 深度噪声、外参/点云坐标系要弄清；仍常配合标定板提高姿态精度 |

### 标定板

| 类型 | 适合场景 | 初学者建议 |
|------|----------|------------|
| 棋盘格 Chessboard | 相机内参标定 | 内参阶段首选 |
| ArUco 单码 / 多码 | 快速位姿估计、眼在手外挂板 | 初学可用，注意字典与边长 |
| ChArUco | 内参 + 外参 + 手眼一体，精度更好 | **最推荐给初学者** |

更细的选型见 [06-标定板与ArUco选型.md](docs/06-标定板与ArUco选型.md)。

---

## 符号约定（全套文档统一）

| 符号 | 含义 |
|------|------|
| \(b\) | base，机器人基座 |
| \(g\) / gripper / flange | 法兰或工具坐标系（OpenCV 称 gripper） |
| \(c\) | camera，相机 |
| \(t\) | target，标定板 / 标定目标 |
| \(^{a}T_{b}\) | 把 \(b\) 系下的点变换到 \(a\) 系：\(p_a = {}^{a}T_{b}\, p_b\) |

OpenCV `calibrateHandEye` 默认输出的是 \(^{g}T_{c}\)（相机到法兰）。眼在手外时，需要按文档改输入/解释输出。

---

## 网页阅读版

`web/` 目录是可浏览的文档站点（Vite + React）。本地启动：

```bash
cd web
npm install
npm run dev
```

默认地址：`http://127.0.0.1:3847`

### Windows 桌面版（离线，不必再发网页）

在 Windows 上打包：

```bat
cd web
npm install
npm run dist:win
```

- 安装包：`web\release\手眼标定笔记-*.exe`
- 免安装 zip：`web\release\手眼标定笔记-*-win-x64.zip`（解压后双击 `手眼标定笔记.exe`）

详见 [web/README.md](web/README.md)。
## GitHub Ship MCP

`mcp/github-ship` 是一个 Cursor MCP，封装了本项目实践过的流程：

- 用 `GH_TOKEN`（classic PAT，`repo` 权限）新建 GitHub 仓库
- 把本地目录推上去

详见：[mcp/github-ship/README.md](mcp/github-ship/README.md)  
配置示例：[.cursor/mcp.json.example](.cursor/mcp.json.example)

## 仓库说明

正文是 Markdown 学习材料；`web/` 用于在线阅读。你读完后，可直接对照 OpenCV：

- `cv2.calibrateCamera`：相机内参
- `cv2.aruco` / ChArUco：检测与位姿
- `cv2.calibrateHandEye`：手眼求解 \(AX=XB\)

参考：[OpenCV Hand-Eye Calibration](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html#gaebfc1c9f7434196a374c382abf43439b)
