# Flutter 项目架构、基础建设与 AI 开发趋势指南

> 适用于中小型到中大型 Flutter 项目的技术选型和工程化建设。

## 一、总体架构

推荐采用：

> **Feature-first + 分层架构 + 响应式状态管理 + 统一基础设施**

目录示例：

```text
lib/
├── app/
│   ├── app.dart
│   ├── router/
│   ├── theme/
│   └── config/
├── core/
│   ├── network/
│   ├── storage/
│   ├── logger/
│   ├── analytics/
│   ├── error/
│   ├── permissions/
│   └── utils/
├── features/
│   ├── auth/
│   │   ├── data/
│   │   ├── domain/
│   │   └── presentation/
│   ├── home/
│   └── profile/
├── shared/
│   ├── widgets/
│   ├── models/
│   └── extensions/
└── main.dart
```

### 分层建议

```text
feature/
├── data/
│   ├── datasources/
│   ├── models/
│   └── repositories/
├── domain/
│   ├── entities/
│   ├── repositories/
│   └── usecases/
└── presentation/
    ├── pages/
    ├── widgets/
    └── providers/
```

不要一开始就建立过度复杂的 Clean Architecture。建议根据项目规模选择：

| 项目规模 | 推荐架构 |
|---|---|
| 小型项目、原型 | Feature-first + Provider |
| 中型业务项目 | Feature-first + data/domain/presentation |
| 大型团队项目 | 分层架构 + 明确领域边界 |
| 强业务规则项目 | DDD/模块化架构 |

## 二、状态管理选型

### 1. Riverpod：新项目首选

推荐组合：

```text
Riverpod
+ riverpod_generator
+ Freezed
+ json_serializable
+ go_router
```

优势：

- 编译期安全，减少字符串 key
- Provider 依赖关系清晰
- 支持异步状态
- 方便测试
- 不依赖 `BuildContext`
- 适合模块化和大型项目

示例：

```dart
@riverpod
class UserController extends _$UserController {
  @override
  Future<User> build() async {
    return ref.read(userRepositoryProvider).getCurrentUser();
  }

  Future<void> updateName(String name) async {
    state = const AsyncLoading();

    state = await AsyncValue.guard(() {
      return ref.read(userRepositoryProvider).updateName(name);
    });
  }
}
```

### 2. GetX

GetX 适合：

- 快速开发
- 中小型项目
- 已经熟悉 GetX 的团队
- 需要快速使用路由、依赖注入和响应式状态

大型项目中需要注意：

- 全局依赖容易失控
- Controller 生命周期容易被误用
- 业务逻辑和 UI 容易耦合
- 运行时行为较多

如果使用 GetX，建议限制其职责：

```text
GetX：
- 页面状态
- 路由
- 生命周期

业务核心逻辑：
- 放在 Service / Repository / UseCase
- 不要全部堆到 Controller
```

### 3. Bloc / Cubit

适合：

- 状态流转复杂
- 强调事件驱动
- 企业团队已有 Bloc 规范
- 需要完整追踪状态变化

缺点是代码量相对较大。

### 4. Provider / ChangeNotifier

适合：

- 简单页面
- 主题和配置
- 表单状态
- 轻量组件状态

不建议将 `ChangeNotifier` 作为大型项目的核心状态管理方案。

### 推荐结论

| 场景 | 推荐 |
|---|---|
| 新项目 | Riverpod + go_router + Freezed |
| 已有 GetX 项目 | 保持 GetX，逐步拆分和治理 |
| 强事件流项目 | Bloc/Cubit + go_router |

## 三、路由、依赖注入和数据模型

### 路由

推荐使用 `go_router`，支持：

- 声明式路由
- 登录态重定向
- 深链接
- Web/桌面端
- `ShellRoute` 和嵌套路由

建议统一处理：

```text
未登录 -> 登录页
已登录 -> 主页面
权限不足 -> 无权限页
异常链接 -> 404 页面
```

### 依赖注入

优先使用 Riverpod 自身的 Provider 体系：

```dart
final dioProvider = Provider<Dio>((ref) {
  return Dio();
});

final userRepositoryProvider = Provider<UserRepository>((ref) {
  return UserRepository(ref.read(dioProvider));
});
```

不建议同时引入多个依赖注入体系，例如：

```text
GetIt + GetX DI + Riverpod Provider
```

如果项目已经使用 GetIt，也可以让：

```text
GetIt 负责基础依赖注册
Riverpod 负责状态和生命周期
```

但必须明确边界。

### 数据模型

推荐：

```text
Freezed + json_serializable
```

收益：

- 不可变对象
- Union/Sealed State
- 自动生成 `copyWith`
- JSON 转换
- 更好的类型安全

## 四、网络层建设

推荐组合：

```text
Dio
+ Retrofit 或手写 API Client
+ 统一 ApiResponse
+ 统一异常模型
+ Token 刷新
+ 请求日志
+ 重试策略
```

建议定义统一错误类型：

```dart
sealed class AppFailure {
  const AppFailure();
}

class NetworkFailure extends AppFailure {
  final String message;
  const NetworkFailure(this.message);
}

class UnauthorizedFailure extends AppFailure {
  const UnauthorizedFailure();
}

class BusinessFailure extends AppFailure {
  final String code;
  final String message;

  const BusinessFailure({
    required this.code,
    required this.message,
  });
}
```

不要在页面里直接判断：

```dart
if (e.toString().contains('timeout')) {
  // 不推荐
}
```

应在网络层将异常转换为业务可识别的类型。

## 五、错误上报和可观测性

基础建设至少包含：

```text
日志
错误
性能
用户行为
```

### 1. 错误上报

可选方案：

- Sentry
- Firebase Crashlytics
- 国内云厂商错误监控
- 自建 OpenTelemetry/Sentry 服务

需要覆盖：

- Flutter 未捕获异常
- Dart Isolate 异常
- Platform Channel 异常
- 网络错误
- 关键业务异常
- Native Crash
- 设备和版本信息

入口示例：

```dart
FlutterError.onError = (details) {
  FlutterError.presentError(details);
  errorReporter.recordFlutterError(details);
};

PlatformDispatcher.instance.onError = (error, stack) {
  errorReporter.recordError(error, stack);
  return true;
};
```

不要使用无声失败：

```dart
try {
  // ...
} catch (_) {
  // 不推荐：既不记录，也不通知上层
}
```

所有异常都应根据场景进行记录、转换、通知上层，必要时重新抛出。

### 2. 日志系统

建议分级：

```text
debug
info
warning
error
fatal
```

日志必须脱敏，不要记录：

- Token
- 密码
- 身份证号
- 完整手机号
- 用户隐私数据
- 完整 `Authorization` Header

推荐字段：

```text
时间
版本
设备
用户 ID hash
页面
业务模块
traceId
事件类型
错误码
耗时
```

### 3. 埋点系统

不要让埋点调用散落在页面中：

```dart
analytics.logEvent('click_submit');
```

建议集中定义：

```dart
enum AnalyticsEvent {
  loginSuccess,
  orderCreated,
  paymentFailed,
}
```

或者按业务封装：

```dart
abstract interface class AnalyticsService {
  void trackLoginSuccess();
  void trackOrderCreated(String orderId);
}
```

埋点类型建议分为：

```text
页面曝光
按钮点击
流程开始
流程成功
流程失败
性能指标
```

重点指标：

- 启动耗时
- 首屏耗时
- 页面加载耗时
- 接口耗时
- 崩溃率
- ANR/卡顿
- 登录成功率
- 支付成功率
- 核心漏斗转化率

### 4. 性能监控

关注：

- 首帧时间
- 首屏加载时间
- 页面切换耗时
- 帧率和卡顿
- 内存峰值
- 图片加载耗时
- 网络请求耗时
- 启动阶段耗时

常见性能问题：

- 在 `build` 中执行复杂计算
- 大列表没有使用 `ListView.builder`
- 图片没有限制尺寸
- 频繁触发全局状态刷新
- 滥用 `Opacity`、`Clip` 和阴影
- 在主 isolate 中执行大量 JSON 解析
- 页面销毁后异步回调仍然更新状态

## 六、本地存储和安全

| 用途 | 推荐方案 |
|---|---|
| 简单配置 | SharedPreferences/SharedPreferencesAsync |
| 安全凭证 | flutter_secure_storage |
| 本地数据库 | Drift / Isar / SQLite |
| 缓存 | Dio Cache 或自定义缓存 |
| 大文件 | 文件系统 |

安全建议：

- Token 不放普通 SharedPreferences
- 敏感数据使用 Keychain/Keystore
- 不在日志中打印 Token
- 使用 HTTPS
- 必要时使用证书锁定
- 防止调试包连接生产环境
- 区分 dev、staging、production 配置

## 七、测试体系

推荐分层：

```text
单元测试：Repository、UseCase、状态逻辑
Widget 测试：组件和页面交互
集成测试：登录、支付、核心业务链路
Golden 测试：视觉回归
```

优先覆盖：

1. 登录态判断
2. Token 刷新
3. 网络异常
4. 空数据和分页
5. 权限拒绝
6. 重复点击
7. 页面退出后的异步操作
8. 核心业务成功/失败流程

不要只测试 Widget 渲染，也要测试业务状态转换。

## 八、工程化和 CI/CD

建议配置：

```text
analysis_options.yaml
dart format
dart analyze
flutter test
build_runner
Melos 或类似 Monorepo 工具
Fastlane / Codemagic / GitHub Actions
```

CI 至少执行：

```bash
dart format --output=none --set-exit-if-changed .
dart analyze
flutter test
flutter build apk --debug
```

生产发布建议包含：

- 自动版本号
- 自动构建
- 自动上传测试分发平台
- 自动生成变更日志
- 崩溃率门禁
- 依赖漏洞扫描
- 环境配置检查
- 发布后健康检查

## 九、Flutter 模块化与 Monorepo

项目规模扩大后，可以拆分为 packages：

```text
packages/
├── app_core/
├── app_network/
├── app_storage/
├── app_design_system/
├── feature_auth/
├── feature_order/
└── feature_profile/
```

适合以下情况：

- 多 App 共用代码
- 多团队开发
- 业务模块边界清晰
- 需要独立测试和发布
- 设计系统独立维护

模块拆分应基于：

- 变化频率
- 业务边界
- 团队边界
- 复用价值

不要为了使用 Monorepo 而使用 Monorepo。

## 十、AI 开发趋势

### 1. AI 辅助编码成为默认工具

推荐工作流：

```text
需求描述
 -> AI 生成页面骨架
 -> AI 生成模型和 API
 -> AI 生成测试
 -> 人工审查架构和边界
 -> CI 验证
```

AI 适合生成：

- DTO 和 JSON 模型
- Repository 模板
- Widget 初稿
- 表单和校验
- 测试用例
- 重构建议
- 文档和注释
- 日志分析

AI 不应直接决定：

- 核心领域模型
- 支付和权限设计
- 数据安全策略
- 线程和生命周期方案
- 关键性能方案
- 错误恢复策略

### 2. AI Agent 开发方式

比单纯聊天更先进的模式是：

```text
Agent 读取项目
 -> 搜索相关代码
 -> 修改多个文件
 -> 运行测试
 -> 根据错误自动修复
```

团队可以建立：

```text
AGENTS.md
CONTRIBUTING.md
架构约束
代码生成规范
测试命令
目录职责
```

让 AI 遵循项目规则，而不是每次从零理解项目。

### 3. 设计稿到代码

AI 可以辅助：

- Figma 转 Flutter
- 图片转页面
- 组件识别
- 响应式布局生成
- Design Token 提取
- 自动生成多主题页面

自动生成结果仍需人工修正：

- 组件复用
- 可访问性
- 屏幕适配
- 动画性能
- 状态逻辑
- 设计系统一致性

### 4. 移动端端侧 AI

主要方向：

- 本地小模型
- 语音识别
- 文本摘要
- OCR
- 图片分类
- 智能搜索
- 端侧隐私处理
- 离线 AI 能力

技术路线：

```text
云端大模型：能力强，依赖网络，成本高
端侧小模型：低延迟、保护隐私，但能力有限
混合方案：端侧预处理 + 云端推理
```

实际项目通常推荐混合方案：

```text
敏感信息预处理在本地
简单任务本地执行
复杂任务调用云端
关键结果由服务端校验
```

### 5. AI 功能工程化

如果 App 内集成 AI，建议建立：

```text
AI Gateway
Prompt 管理
模型路由
Token 统计
成本控制
内容安全
输出结构化
Fallback 策略
会话记录
评测集
```

不要把 API Key 直接放进 Flutter 客户端。推荐：

```text
Flutter App -> 自家服务端 -> AI 服务商
```

结构化输出优于纯文本：

```json
{
  "intent": "refund",
  "confidence": 0.94,
  "answer": "..."
}
```

同时需要处理：

- 幻觉
- 敏感内容
- Prompt Injection
- 重复请求
- 超时
- 限流
- 成本爆炸
- 模型版本变化

## 十一、推荐技术栈

对于新建的中大型 Flutter 项目，推荐：

```text
Flutter
Dart
Riverpod
riverpod_generator
Freezed
json_serializable
Dio
go_router
Drift 或 Isar
flutter_secure_storage
Sentry 或 Crashlytics
自建 Analytics 抽象层
Melos
GitHub Actions
Fastlane/Codemagic
```

架构：

```text
Feature-first
+ 轻量 Clean Architecture
+ Repository
+ 明确错误模型
+ 统一日志和埋点
+ 自动化测试
```

状态层：

```text
页面状态：Riverpod
组件局部状态：StatefulWidget / ValueNotifier
复杂业务状态：Notifier / AsyncNotifier
```

## 十二、落地顺序

### 第一阶段：项目骨架

- 环境配置
- 路由
- 主题
- 网络层
- 状态管理
- 数据模型
- 基础错误处理

### 第二阶段：可观测性

- 日志
- 崩溃上报
- 页面曝光
- 核心业务埋点
- 网络耗时
- 启动耗时

### 第三阶段：质量保障

- 单元测试
- Widget 测试
- 集成测试
- CI
- 自动构建
- 灰度发布

### 第四阶段：智能化

- AI 辅助编码规范
- 自动生成模型和测试
- AI Code Review
- 文档问答
- AI 客服或智能搜索
- 端侧 AI 能力

## 最终建议

新 Flutter 项目可以采用：

```text
Riverpod + Freezed + Dio + go_router
+ Feature-first
+ 轻量分层架构
+ Sentry/Crashlytics
+ 统一日志、埋点、错误模型
+ CI/CD
+ AI Agent 辅助开发
```

核心原则：

> **架构要能约束复杂度，基础设施要能定位问题，AI 要提高效率但不能替代工程判断。**
