---
name: project-context
description: 提供 NES Simulator 的模块边界、公共契约和修改入口；修改本仓库代码前使用。
---

# 项目上下文

开始修改前：

1. 读取 `AI 编程工程规范.md`。
2. 读取 `ARCHITECTURE.md`。
3. 检查 `git status`，保留用户已有修改。
4. 搜索相似实现和所有公共契约调用方。

## 快速边界

- NES 硬件行为：`core/nes/src/` 和 `core/nes/native/`
- Web 运行与 Worker：`apps/web/`
- API、上传、权限：`apps/server/`
- 数据库和媒体：`packages/db/`
- 共享 API 类型：`packages/shared/`
- 管理后台：`apps/admin/`
- Flutter：`apps/app/`
- 小程序：`apps/miniprogram/`

## 受保护契约

始终检查 JS/C++/WASM 行为、C ABI、Worker 消息、音视频帧、电池存档、Shared API、Prisma 迁移和全部客户端调用方。

不要为小改引入新的分层、依赖或兼容分支。必须扩大范围时先说明原因。
