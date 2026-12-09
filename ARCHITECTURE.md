# 项目架构

本文只描述当前架构和修改入口，不要求所有模块采用同一种分层。

## 1. 系统边界

```text
Web / Flutter / 小程序
          |
          v
      Fastify API
       /      \
      v        v
  packages/db  source/
      |
      v
 SQLite + ROM/封面文件
```

浏览器运行路径：

```text
Play 页面
   |
   +-- JS NES
   +-- WASM NES
          |
       主线程或 Worker
          |
       Video + Audio + Battery Save
```

Flutter 使用 `apps/app/packages/nes_core` 通过 FFI 调用 `core/nes/native`。

## 2. 模块入口

| 需求 | 先查看 | 通常修改 |
|---|---|---|
| CPU、PPU、APU、总线 | `core/nes/src/` | 对应硬件组件和相关测试 |
| Mapper 或 ROM 兼容 | `core/nes/src/mapper/`、`core/nes/native/` | JS/C++ 实现、差分测试 |
| C ABI | `core/nes/native/include/nes.h` | C++ ABI、Flutter FFI、测试 |
| Web 播放器 | `apps/web/app/`、`apps/web/lib/` | 页面、Worker、渲染和音频 |
| Worker 消息或存档 | `apps/web/lib/`、`apps/web/public/` | 发送端、接收端和 Worker 测试 |
| 游戏 API | `apps/server/src/index.ts` | 路由、鉴权、`packages/db` |
| 数据模型 | `packages/db/prisma/` | Schema、迁移、数据访问 |
| 共享 API 类型 | `packages/shared/src/index.ts` | Shared、Server 和全部客户端调用方 |
| 管理后台 | `apps/admin/src/` | 页面和 API 调用 |
| Flutter | `apps/app/lib/` | Feature、Core、Provider、FFI |
| 小程序 | `apps/miniprogram/src/` | 页面和 Taro 平台适配 |
| 部署 | `Dockerfile`、`docker-compose*.yml`、`deploy/` | 构建参数、服务路由和健康检查 |

## 3. 受保护契约

以下修改需要检查所有调用方和测试：

- `core/nes/src/index.ts` 导出的类型；
- C ABI 的枚举、参数、状态码和缓冲区所有权；
- 画面尺寸、音频采样率和每帧样本数；
- JS、C++、WASM 的可观察行为；
- 电池存档格式和导入/导出语义；
- Worker 消息、帧代际和生命周期；
- `packages/shared` 中的 API 路径和游戏类型；
- Prisma Schema、迁移和已有 SQLite 数据；
- Cookie、登录、权限、上传和媒体 URL。

## 4. 当前关键数据流

### 游戏列表

```text
Server -> packages/db -> Game 数据
       -> packages/shared GameItem
       -> Web / Admin / Flutter / 小程序
```

### 游戏运行

```text
客户端加载 ROM
  -> TypeScript 或 C++/WASM 核心
  -> 帧数据 + 音频 + 电池存档
  -> Web/Flutter 渲染、播放和保存
```

### 管理操作

```text
Admin -> /api/admin/* -> Session/Cookie 校验
      -> GameStore/Prisma + 媒体文件
      -> 可选触发 Web cache revalidation
```

## 5. 修改原则

- NES 核心按硬件组件、总线和状态机组织，不强制套用 Service/Repository。
- 后台可按当前单入口演进，但新增逻辑仍应区分路由、权限、校验和数据访问。
- Shared 只放跨 TypeScript 应用的稳定类型和纯转换。
- JS/C++/WASM 的硬件语义应一致；平台限制可不同。
- Worker 必须同时更新发送端、接收端、生命周期和存档测试。
- 数据库结构、公共 API、C ABI、Worker 协议或存档格式变化必须同步全部调用方。

## 6. 验证入口

验证命令和风险分级见 [AI 编程工程规范.md](./AI%20编程工程规范.md#12-测试要求)。

最小原则：

```text
UI 修改       -> 对应客户端类型检查/构建
API 修改      -> Server + Shared + 全部受影响客户端
数据库修改    -> Prisma 迁移 + 旧数据库升级
NES 行为修改  -> JS + 原生/WASM 差分
Worker 修改   -> Worker + 存档 + 生命周期测试
```
