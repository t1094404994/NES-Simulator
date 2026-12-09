---
name: validate-change
description: 根据 NES Simulator 修改范围选择最小且足够的验证命令；完成代码修改后使用。
---

# 变更验证

先根据改动选择验证，不默认运行所有测试。

## 常用分流

- Shared/API 类型：`pnpm typecheck`，再检查所有受影响客户端。
- Server/DB：服务端 typecheck，并验证迁移、接口和权限。
- Web：运行相关 Node 测试，再执行 `pnpm --filter nes-web build`。
- Admin：`pnpm --filter nes-admin typecheck` 和 build。
- 小程序：`pnpm --filter nes-miniprogram build:weapp`。
- Flutter：`flutter analyze` 和 `flutter test`。
- NES 行为或 Mapper：相关脚本、NESdev 或真实 ROM 测试。
- C ABI/C++：`pnpm --filter nes-simulator test:native`。
- WASM：重新 build，再运行 `pnpm --filter nes-simulator test:wasm`。
- Worker/存档：Web Worker 测试和 `test:worker-save`。
- Docker/部署：验证目标 stage 和 Compose 配置。

## 必须遵守

1. 修改公共契约时不只运行单模块类型检查。
2. 运行失败后先修正根因，不把失败改成跳过或静默默认。
3. 无法运行的验证要明确说明原因。
4. 最终报告已运行、通过和未运行的命令。

完整矩阵见 `AI 编程工程规范.md` 第 12 节。
