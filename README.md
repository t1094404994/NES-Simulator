# NES Simulator

NES 模拟器 Monorepo，包含 TypeScript 核心、C++/WASM 核心、Web、管理后台、微信小程序、Flutter 客户端和 SQLite 后台。

## 项目结构

```text
core/nes/          TypeScript、C++ 和 WASM 模拟器核心
apps/web/          Next.js 主站
apps/admin/        Vite 管理后台
apps/server/       Fastify API
apps/miniprogram/  Taro 微信小程序
apps/app/          Flutter 客户端和 FFI 包
packages/shared/   TypeScript 共享类型和 API 路径
packages/db/       Prisma、SQLite、迁移和媒体存储
source/            后台启动时导入的 ROM 和封面
```

架构、数据流和受保护契约见 [ARCHITECTURE.md](./ARCHITECTURE.md)。AI 修改与审查规则见 [AI 编程工程规范.md](./AI%20编程工程规范.md)。

## 环境要求

- Node.js 24
- pnpm 10.27.0
- Emscripten 4.0.10：仅构建 WASM 时需要
- C/C++17 编译器和 Make：构建原生核心时需要
- Dart/Flutter：运行 Flutter 客户端时需要，Dart SDK 约束见 `apps/app/pubspec.yaml`

安装依赖：

```bash
pnpm install --frozen-lockfile
```

## 本地运行

```bash
pnpm dev      # NES playground
pnpm server   # API：http://127.0.0.1:8787
pnpm web      # Web
pnpm admin    # 管理后台：http://127.0.0.1:5174/admin/
```

分别运行时，先启动后台。管理后台开发模式会代理 `/api` 到本地后台。

使用容器启动全部 Web 服务：

```bash
cp .env.example .env
docker compose up --build
```

访问地址：

- 主站：`http://127.0.0.1:3000/`
- 管理后台：`http://127.0.0.1:3000/admin/`
- API：`http://127.0.0.1:3000/api`

生产环境配置：

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```

仅更新指定的生产服务：

```bash
deploy/update.sh web               # Web
deploy/update.sh server            # Node 后台
deploy/update.sh admin             # 管理后台
deploy/update.sh nginx             # Nginx
deploy/update.sh web server        # 一次更新多个服务
deploy/update.sh all               # 更新全部服务
```

## 数据

后台使用 Prisma 和 SQLite：

- 本地数据库：`apps/server/data/games.db`
- 容器数据库：`/data/games.db`
- ROM 和封面：数据目录下的媒体文件
- 导入源：`source/`

后台启动时会导入 `source/*.nes`，并从 `source/covers/` 更新封面。数据库和运行时媒体不提交到 Git。

## Flutter

```bash
cd apps/app
flutter pub get
flutter run
flutter test
flutter analyze
```

Flutter 默认连接生产 API，可使用构建参数覆盖：

```bash
flutter run --dart-define=API_BASE=http://127.0.0.1:8787
```

## 小程序

```bash
pnpm --filter nes-miniprogram dev:weapp
pnpm --filter nes-miniprogram build:weapp
```

构建时可通过 `API_BASE` 指定 API 地址。

## 常用验证

```bash
pnpm typecheck
pnpm build
pnpm --filter nes-simulator smoke:mappers
pnpm --filter nes-simulator test:nesdev
pnpm --filter nes-simulator test:native
pnpm --filter nes-web test:core-preference
pnpm --filter nes-web test:worker
pnpm --filter nes-web build
```

WASM 构建和测试：

```bash
pnpm --filter nes-simulator build:wasm
pnpm --filter nes-simulator test:wasm
```

Flutter 验证：

```bash
cd apps/app
dart format --output=none --set-exit-if-changed .
flutter analyze
flutter test
```

修改范围与验证命令的对应关系见 [AI 编程工程规范.md](./AI%20编程工程规范.md#12-测试要求)。

## NES 核心

TypeScript 公共入口见 `core/nes/src/index.ts`，原生 C ABI 见 `core/nes/native/include/nes.h`。

Web 默认使用 TypeScript 核心，也可以选择 WASM；WASM 初始化失败不会静默切换。Worker 模式与主线程模式均需保持相同的画面、音频、输入和电池存档语义。

测试不保证所有 NES Mapper 和游戏兼容。Mapper、时序、音频或存档修改应同时考虑 JS、C++ 和 WASM 路径。
