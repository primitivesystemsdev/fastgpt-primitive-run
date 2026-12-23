# 在 FastGPT 中查询 Primitive 运行状态

用户关闭应用时，季度报告可能仍在生成。下次访问时，可以用保存的运行 ID 判断是显示进度、引导用户回到应用下载报告，还是请运维人员排查。工具只查询一次，不提交或重试任务，也不下载文件。

## 离线查看一份报告

在[源码仓库](https://github.com/primitivesystemsdev/fastgpt-primitive-run)根目录使用 Node.js 22.18+ 或 24 和 pnpm 10.28.2。安装依赖可能需要联网。[示例](https://github.com/primitivesystemsdev/fastgpt-primitive-run/tree/main/examples)无需 FastGPT 服务或密钥。

```sh
pnpm install --frozen-lockfile --ignore-scripts
node examples/read.mjs
```

同一份模拟报告先显示 `running`，再次查看时显示 `succeeded` 并列出一个文件。如需在自部署环境中使用，在仓库根目录运行 `pnpm run pack`，将生成的 `primitiveRun.pkg` 交给管理员安装。

## 连接工作流

1. 支持自定义插件的自部署环境可由系统管理员通过 **系统工具 → 安装工具 → 从本地安装** 安装 `primitiveRun.pkg`。云端用户需等插件在应用市场上架后再安装。在工作流中添加 **查询 Primitive 运行状态** 节点。
2. 在插件的密钥设置中填写只有 `read` 权限的项目密钥。将 **指定的任务名称** 设为应用提交时使用的名称，例如 `quarterly-report`。这两项由工作流搭建者配置。
3. 应用先验证当前用户对该记录的访问权限，再通过可信工作流变量将已保存的 `id` 绑定到 **运行 ID**。项目密钥还可读取同一项目的其他记录，请勿从聊天内容中获取 ID。若用户可以修改变量或直接调用工具，请勿对外开放此工作流。
4. 按返回字段分支。例如，当 `state` 为 `succeeded` 且 `artifactCount` 大于零时，展示应用下载页链接。应用仍须核对授权、文件身份和有效期。

| 条件 | 处理方式 |
| --- | --- |
| `checkAgain` 为真 | 展示进度，下次访问时查询同一 ID。包括 `retry_wait`、`cancel_requested` 和结束或结算尚未确认的 `unsettled`。 |
| `succeeded` | `hasInlineOutput` 表示有非 null 的 JSON 输出，包含 `false` 和 `0`。`artifactCount` 为列出的文件数量。即使运行成功，也可能没有输出或文件。 |
| `failed`、`timed_out` 或 `cancelled` | 在应用中查看详情。开始新任务前先核实之前的执行结果。 |
| `missing` | 查询返回 404，请核对 ID 和项目。 |
| 工具报错 | 核对任务名和密钥。如遇超时、限流或服务异常，稍后查询同一 ID。 |

[查询请求](https://primitivesystems.dev/openapi.json) 将 ID 和项目密钥发送到 `https://primitivesystems.dev/v1/runs/{id}`。插件运行环境会接收完整响应，包括报告输出，但处理函数只返回上述四个字段。FastGPT 可能记录工作流输入和输出。请在应用内处理报告，避免把标识符传给模型。

## 本地验证

使用 Node.js 22.18+ 或 24 及 pnpm 10.28.2。测试使用模拟响应，无需密钥。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm run type-check
pnpm run build
pnpm run check
pnpm run pack
```

生成的文件为 `primitiveRun.pkg`。原创插件代码采用 MIT 许可证。包内依赖的声明见 [NOTICES](assets/NOTICES.txt)。运行时 SDK 由 FastGPT 提供。
