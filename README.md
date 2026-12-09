# NES-Simulator

NES 模拟器。模拟器在 `core/nes`，网页和小程序在 `apps`，游戏列表的类型和数据库分别在 `packages/shared`、`packages/db`。

## Scripts

- `pnpm dev` — playground
- `pnpm build` — 打包模拟器库
- `pnpm typecheck` — 各包类型检查
- `pnpm server` — 游戏列表后台（默认 `http://127.0.0.1:8787`）
- `pnpm web` — Next.js 网页壳
- `pnpm admin` — 管理后台（默认 `http://127.0.0.1:5174/admin/`）。开发时把 `/api` 代理到 `127.0.0.1:8787`。
- `docker compose up --build` — 同时启动后台、网页、管理后台和 nginx。游戏数据在卷 `server-data`。只绑定 `http://127.0.0.1:3000`：页面在 `/`，接口在 `/api`，管理后台在 `/admin/`。
- `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build` — 正式环境。域名是 `https://www.nes-simulator.com`，对外只开 HTTP 和 HTTPS。nginx 把页面转到本机网页，把 `/api` 转到本机后台，把 `/admin/` 转到管理后台。别的机器上的服务也写在 `deploy/nginx/www.nes-simulator.com.conf` 里转发，不要另开端口。

管理后台地址是 `/admin/`。主站不需要登录。

后台用 Prisma 和 SQLite，库文件在 `apps/server/data/games.db`（容器里是 `/data/games.db`）。启动时会把仓库 `source` 目录中的 `.nes` 写入数据库。已经导入过的 ROM 会保留，封面按 `source/covers` 里的同名图片更新，没有专属封面时用 `default.png`。

## Library

```ts
import { Nes } from "nes-simulator";

const nes = new Nes();
nes.onFrame = (frame) => {
  // frame.rgba 为 256×240
};
nes.onAudio = (audio) => {
  // audio.samples 为 44100Hz 单声道
};
```

浏览器演示仍可用 `Main`，playground 在 `core/nes/playground/`。

## C++ 核心迁移

迁移尚未完成：C++ 核心已连接 CPU、PPU、APU、总线和手柄，C ABI 支持加载 iNES
Mapper 0、1、2、3、4、7、9、11、16、23、25、33、34、66、69、71、74、75、87、
118、140 ROM、逐帧输出画面和音频、设置按键及支持电池存储的 Mapper 存档导入/导出，
接口见 `core/nes/native/include/nes.h`。Web 默认使用 TypeScript 核心，也可显式启用
Emscripten WASM 核心：

1. 安装并激活 Emscripten SDK（已验证 4.0.10），运行 `pnpm --filter nes-simulator build:wasm`。
   生成的模块放在 `apps/web/public/nes/`，不提交到 Git；Docker Web 构建会自动生成。
   支持原生 WASM 异常指令的浏览器使用 `nes-core-eh`，其他浏览器使用 `nes-core`；
   两者都保留 C++ 异常诊断，不会在加载失败时静默切换核心。
2. 运行 `pnpm web`，在游戏设置中选择 JavaScript 或 WebAssembly 核心；选择保存在浏览器中，
   重新打开游戏后生效（本地 ROM 需重新选择）。首次默认使用 JS。
   URL 的 `?core=wasm` 或 `?core=js` 可临时覆盖保存的选择；在设置中切换会移除该参数。
   WASM 初始化失败会显示错误，不会静默切换核心。
   游戏设置中的“运行线程”可选择主线程或 Worker，默认主线程；更改后重新打开游戏生效，
   两种核心均可使用 Worker。Worker 模拟与主线程绘制和音频分离，不依赖 SharedArrayBuffer。
   高倍速下 WASM 每批最多执行两帧并保留逐帧音频；批次间处理输入及时间预算。
   Worker 内部自主推进并只在主线程呈现最新画面，输入消息不等待 RAF 请求。
   游戏菜单可关闭声音：关闭后仍推进全部 APU、DMC 读取和 IRQ，只跳过混音与音频传输。
   Worker 每轮最多导出一次变更的电池档，退出和页面隐藏时仍会请求最新快照；
   存档格式不变。MMC3（Mapper 4、74、118）的 PRG/CHR 映射在 bank 切换时缓存。
3. 运行 `pnpm --filter nes-simulator test:wasm`，比较两种 WASM 构建与 JS 在 21 款现有 ROM
   各 180 帧的完整画面和音频，并测试增量帧、异常诊断及存档往返。
   批量 C ABI 为 `nes_step_frames`：最多 16 帧，输出逐帧音频和已完成帧数，存档变更合并；
   `nes_step_frames_no_video` 可保留逐帧音频但只计算最后一帧画面；批次内输入保持不变，
   单帧接口保持可用。完整缓冲区和错误语义见头文件。

性能对比：运行 `pnpm dev` 后打开 playground 的 `/benchmark.html`，选择本地 ROM。
两种核心交替测试，各预热 64 帧，再测 192 帧，重复 5 次取中位数；包括帧拷贝和
音频回调，分别测试每帧提交整帧、每 4 或 16 帧提交增量；不包括渲染、播放、加载和编译，
测试期间不输入按键。WASM 和 JS 均默认按上一次提交画面生成瓦片增量，高倍速时 WASM
仅在提交画面时读取并拷贝最终帧。追帧时中间模拟帧仍保留 PPU/Mapper/APU 时序和 Sprite 0 hit，
但跳过颜色合成；帧编码先判定变化规模，再决定整帧或瓦片增量，GPU 会合并连续脏瓦片。
输出的模拟帧率是无实时调度、无画面渲染的吞吐量，不代表实际显示帧率。
测试 WASM 前须重新构建 WASM，也可在基准页面选择仅测试 JS。浏览器内文件不会上传。也可运行
`pnpm --filter nes-simulator bench:wasm` 测试 Node.js（预热期间发送固定按键，并比较两种 WASM 构建及两帧批处理），
结果不能直接当作浏览器性能。`pnpm --filter nes-simulator test:no-video` 验证 JS 实验路径的
音画一致性；`pnpm --filter nes-simulator exec tsx scripts/test-no-video.ts --benchmark`
可在 Node.js 测试该原型的吞吐；`pnpm --filter nes-simulator test:worker-save`
验证 Worker 合并存档与快照。
本机 Apple M4 / Node 24.12、超级马里奥 3、每 16 个模拟帧提交一次画面时，
MMC3 映射优化前后正常输出像素的 192 帧中位耗时分别为 820.9 ms 和 367.9 ms
（各测 5 次，不包括实际渲染和音频播放）。该结果不能代表手机或 WASM 的表现。
WASM 使用 `-O3 -flto`。本机 Apple M4、Node 24.12 的 180 帧 WASM 中位耗时，
相比原 `-O2` 构建分别为：SuperMarioBros 430.7→359.6 ms、Jackal 363.0→272.1 ms、
super-mario-bros-3 440.2→355.6 ms；同次优化后 JS 分别为 293.0、152.1、719.2 ms。
同机 Electron 43 / Chromium 150 中，分别预热 120 帧、测量 360 帧、交替运行 7 次取中位数，
WASM `-O2` / `-O3 -flto` 分别为 1405.9/1172.6、1218.6/944.2、1416.4/1170.3 ms。
使用当时的 playground 测试方法，优化后 JS / WASM 的 180 帧分别为
279.8/592.6、155.1/493.0、320.1/591.3 ms。
结果取决于设备、运行环境和游戏，不能代表实际呈现帧率。
`pnpm --filter nes-simulator test:no-video` 验证中间帧、静音恢复和增量上传边界。
运行 `pnpm --filter nes-simulator test:native` 可执行全部 21 款现有游戏各 180 帧的
C ABI 音画差分、电池存档测试、CPU/PPU/APU 差分和使用替身 APU 的 NESdev ROM 测试；
JS PPU 在无事件的垂直消隐点使用三点快进，该测试也覆盖消隐边界及延迟 NMI。
Mapper 16、23、25、69 暂无现有游戏 ROM，仅通过合成 ROM 和寄存器测试。
测试不能保证所有游戏兼容。Mapper 16 新增 24C02 当前地址、随机和连续读取，
与 TypeScript 核心的仅写入实现不同；24C01、写入页边界及写周期时序尚未模拟。
Mapper 69 尚未模拟 Sunsoft 5B 扩展音源。
使用 `make -C core/nes/native` 构建静态库，需要 C++17 编译器。

待办：

- 扩大现有 Mapper 的真实 ROM、电池存档和完整音画测试覆盖，补全硬件行为。
- 在更多浏览器和设备验证 WASM 性能。
- 创建 Flutter 工程，通过 FFI 接入原生核心并验证音画同步。
