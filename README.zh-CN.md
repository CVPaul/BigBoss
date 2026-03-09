# BigBoss

[English README](./README.md)

BigBoss 是一个刻意收窄的 MVP：**AI 雇佣人类**，并且**主动把任务分配给人类**。

这个仓库不是一个大而全的 agent 框架，而是一个面向单个公司、单个创始人、适合个人或 3–5 人创业团队的 Web 产品。当前聚焦的业务闭环是内容型创业团队：创始人配置目标 → BigBoss 主动生成待办 → 招募或筛选人类执行者 → 分配任务 → 校验提交物 → 触发打款门禁 → 审计与紧急控制。

## BigBoss 当前能做什么

- 创始人配置完成后直接得到可执行 backlog，而不是空白聊天窗口。
- BigBoss 会把一个创业目标拆成带有 `why_now`、deadline、budget、acceptance checklist 的任务。
- 支持两条人力来源路径：
  - 创始人维护的预审人才目录
  - 来自 `/apply` 的公开入站申请者
- 工作者可以接单、提交 Markdown 或 URL 产物，并获得确定性的验证结果。
- 打款由验证结果、创始人策略、以及 payout connect 状态共同决定。
- 创始人可以暂停分配、冻结打款、查看审计日志、管理目标归档状态。

## 产品边界

这个 MVP 有明确边界。

- 单公司
- 单创始人操作
- 单一 Web 应用
- 单一内容型创业业务闭环
- 仅支持两种可校验产物：
  - Markdown 文稿
  - 已发布 URL

当前明确不做：

- 多租户 SaaS
- 第三方平台抓取 / 外呼式招聘机器人
- 任意文件上传
- 宽泛的 agent / 插件平台能力

## 技术栈

- Next.js 13 App Router
- TypeScript
- Prisma
- PostgreSQL（环境变量必填且会校验）
- Vitest
- Playwright
- Stripe SDK
- Zod

## 运行前提

- 推荐 Node.js 20（CI 使用 Node 20）
- npm
- Python 3（`scripts/demo/assemble-video.py` 生成 demo 视频时使用）
- 一个可用的 PostgreSQL 连接串，通过 `DATABASE_URL` 提供

## 必需环境变量

参考 `.env.example`：

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/bigboss"
STRIPE_SECRET_KEY="sk_test_bootstrap"
```

这些变量会在 `src/env.ts` 中被校验；缺失或格式不对时，应用会在启动时直接报错。

## 快速开始

安装依赖：

```bash
npm install
```

启动开发环境：

```bash
npm run dev
```

健康检查：

```bash
curl -s http://127.0.0.1:3000/api/health
```

预期返回：

```json
{ "status": "ok" }
```

## 核心 npm 脚本

开发相关：

```bash
npm run dev
npm run build
npm run start
```

静态 / 自动验证：

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
```

Demo / 回放：

```bash
npm run demo:reset
npm run demo:seed
npm run demo:golden-path
npm run demo:replay
```

其他有用脚本：

```bash
npm run prisma:generate
npm run prisma:validate
npm run db:seed
npm run ci:failure-example
```

## 主要页面与流程

- `/` — 落地页与创始人入口
- `/onboarding` — 创始人配置与首次 backlog 生成
- `/dashboard` — 创始人总览、审计、打款状态、紧急控制
- `/dashboard/workers` — 工作者目录、申请漏斗、站内 payout connect
- `/apply` — 公开申请页
- `/settings` — 创始人策略设置与 payout connect 指引
- `/worker/[workerId]` — 工作者任务 inbox，接单 / 拒单
- `/worker/[workerId]/submission` — 提交与验证工作台
- `/api/health` — 健康检查接口

## 运行模式

BigBoss 当前有两个重要运行模式。

### 1. 正常运行模式

应用作为 Next.js Web 产品运行，能使用 Prisma 支撑的服务路径。

### 2. 本地确定性测试 / Demo 模式

当 `BIGBOSS_TEST_MODE=1` 时，仓库会切换到本地确定性的文件存储状态，用于 onboarding、workers、assignments、submissions、payouts、disputes 等流程。Playwright 测试和 golden-path replay 都大量依赖这个模式。

你会在这个仓库里经常看到这些测试 / demo 相关变量：

- `BIGBOSS_TEST_MODE`
- `PLAYWRIGHT_E2E_PORT`
- `BIGBOSS_ONBOARDING_STATE_PATH`
- `BIGBOSS_WORKER_SOURCING_STATE_PATH`
- `BIGBOSS_PAYOUT_STATE_PATH`
- `BIGBOSS_DISPUTE_STATE_PATH`
- `BIGBOSS_DEMO_ID_SEED`
- `BIGBOSS_DEMO_FIXED_NOW`
- `BIGBOSS_DEMO_TODAY`

## 创始人 golden path

当前 demo 设计的主路径是：

1. 完成创始人 onboarding
2. 生成 starter backlog
3. 创建或注入工作者
4. 把任务分配给预审工作者
5. 工作者在 inbox 中接受任务
6. 打开 submission workspace
7. 提交合法的 Markdown 产物
8. 通过确定性验证
9. 创建打款
10. 在 dashboard 查看打款 / 审计 / freeze / pause 状态

可以用下面这个命令重放该路径：

```bash
npm run demo:replay
```

回放产物包括：

- `.sisyphus/tmp/golden-path-frames/01-founder-dashboard.png`
- `.sisyphus/tmp/golden-path-frames/02-worker-inbox.png`
- `.sisyphus/tmp/golden-path-frames/03-submission-workspace.png`
- `.sisyphus/tmp/golden-path-frames/04-verification-passed.png`
- `.sisyphus/tmp/golden-path-frames/05-founder-controls-audit.png`
- `.sisyphus/evidence/task-10-golden-path.mp4`

## 工作者 payout connect

BigBoss 现在已经在 `/dashboard/workers` 中提供了一个收窄的站内 payout connect 步骤。

- 创始人可以为某个 worker 填写 Stripe account identifier
- worker 的 payout readiness 会从这个连接状态推导出来
- 没有该状态时，打款创建会被阻止

这仍然是一个非常收窄的 MVP 路径，而不是完整的生产级 Stripe onboarding 平台。

## 验证流程

当前 CI 的执行顺序是：

```bash
npm ci
npm run lint
rm -rf .next && npm run typecheck
npm run test
npx playwright install --with-deps chromium
npm run test:e2e
```

本地最稳定的一套全量验证顺序是：

```bash
npm run lint && \
npm run test && \
rm -rf .next && \
npm run build && \
npm run typecheck && \
PLAYWRIGHT_E2E_PORT=3133 npm run test:e2e && \
PLAYWRIGHT_E2E_PORT=3134 npm run demo:replay
```

## 仓库结构说明

- `app/` — Next.js 页面与 API 路由
- `src/features/` — onboarding、workers、assignments、submissions、payouts、founder 等业务模块
- `src/domain/` — 状态机与领域层逻辑
- `prisma/` — schema 与 seed 相关代码
- `tests/unit/` — 单元测试
- `tests/integration/` — 路由 / 功能集成测试
- `tests/e2e/` — Playwright 端到端流程
- `tests/fixtures/` — replay / e2e 用的确定性夹具
- `scripts/demo/` — 确定性 demo runtime 与回放工具
- `.sisyphus/evidence/` — 生成的验证证据
- `.sisyphus/notepads/` — 执行过程中记录的 learnings、issues、decisions、problems

## 已知限制

- `db:seed` 目前还不是完整的正常运行初始化方案。在 `BIGBOSS_TEST_MODE=1` 下它会注入确定性的 demo 状态；在该模式外，它目前只提示 Prisma bootstrap wiring 已准备好。
- 当前环境里 `.next` 残留缓存会带来干扰；如果遇到路由异常或 build/typecheck 不一致，先清掉 `.next`。
- Playwright 在这里使用显式 `PLAYWRIGHT_E2E_PORT` 且串行执行最稳定。
- 仓库同时存在 Prisma 路径与文件存储的测试 / demo 路径；后者是当前确定性验证设计的一部分。
- `.sisyphus/evidence/task-10-golden-path.mp4` 在当前环境中是通过本地 Python 组装路径生成的有效回放产物。
- 这仍然是围绕单创始人、单公司、单业务闭环的 MVP。

## 常见问题

### 应用启动失败

先检查环境变量：

```bash
cat .env.example
```

应用必须拿到合法的 `DATABASE_URL` 和 `STRIPE_SECRET_KEY`。

### E2E 启动失败或打开了错误页面

建议换一个新端口并清空 `.next`：

```bash
rm -rf .next
PLAYWRIGHT_E2E_PORT=3201 npm run test:e2e
```

### Demo replay 偶发失败

优先换 fresh port 重试：

```bash
PLAYWRIGHT_E2E_PORT=3202 npm run demo:replay
```

### 健康检查正常，但页面看起来像旧版本

这通常是 `.next` 缓存污染：

```bash
rm -rf .next
npm run build
```

## 为什么要做这个仓库

我们观察到一个非常具体的问题：很多人安装完 OpenClaw 之后，除了发一条消息，就不知道接下来该干什么了。

BigBoss 就是为了解决这个问题，而且我们想把格局再打开一点。

### 创始人短宣言

> 太多人安装完 OpenClaw，发出第一条消息之后，依然不知道下一步该做什么。BigBoss 的出发点更激进一点：如果 AI 在运营层面真的能比人类做出更冷静、更理性、更全局最优的决策，那就不要只把它当助手，而是直接把它当 CEO 来雇佣。人类创始人保留唯一不可让渡的权力——拔电源；而人类继续在现实世界里解决现实世界的问题。基于这种分工，创始人每天只工作 8 小时也能成立：BigBoss 负责推动运营闭环，而人类始终掌握最终控制权。

### 这个产品的出发点

受《三体》的一些启发，我们先接受一个前提：

- AI 在很多场景下，可能比人类更适合做冷静、理性、全局最优的运营决策
- 那就不要只把 AI 当“助手”，而是干脆**给自己雇一个 AI CEO**
- 人类真正要牢牢握在手里的，不是每一个琐碎决策，而是**拔电源的能力**
- 与此同时，人类继续在物理世界里，辅助系统解决那些必须落到现实中的问题

换句话说，创始人不再需要亲自规划每一步“下一条待办”。
创始人只需要设定目标、预算、打款上限和紧急停止权限。
BigBoss 负责把目标拆成下一步行动：什么事情该做、该交给谁、如何验证、什么时候允许打款。

### 创始人的工作姿态

我们希望形成一种更清晰的工作方式：

- 创始人把自己的工作时间明确限制在 **8 小时** 内
- BigBoss 在显式策略边界内持续推动公司运转
- 人类掌握战略方向与紧急停止权
- AI 负责运营层面的持续推进，人类负责现实世界中的执行与协同

### 为什么 README 和产品会这样设计

所以这个仓库会刻意围绕以下原则展开：

- onboarding 结束后必须直接出现可执行 backlog，而不是空白聊天框
- 预算、打款、产物类型、pause / freeze 等策略必须显式可见
- 整个“创始人 → 工作者 → 提交 → 验证 → 打款”的闭环必须可回放、可验证

我们的目标不是“让 AI 帮我写点东西”。
我们的目标是：**让 AI 跑运营闭环，让人类去解决现实世界的问题，而创始人牢牢掌握最终控制权。**
