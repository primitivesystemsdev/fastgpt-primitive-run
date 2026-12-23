# Check the same report on two visits

[简体中文](#两次查看同一份报告)

Try the [FastGPT handler](../index.ts) without a FastGPT host, account or project key. From the root of this source checkout, use Node.js 22.18+ or 24 and pnpm 10.28.2. The install may download dependencies. The example runs offline.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node examples/read.mjs
```

[The example](read.mjs) supplies two synthetic responses for one saved run ID. It checks for one GET per visit and prints only the workflow fields.

```jsonl
{"state":"running","checkAgain":true,"hasInlineOutput":false,"artifactCount":0}
{"state":"succeeded","checkAgain":false,"hasInlineOutput":false,"artifactCount":1}
```

1. On the first visit, show progress. Keep the same receipt.
2. On the next visit, one file is listed even though there’s no inline output. Link to the app, where it can verify the owner, file identity and expiry before download.

Keep the example synthetic. To [connect a real workflow](../README.md#connect-the-workflow), build `primitiveRun.pkg` with `pnpm run pack` from the repository root. The sample script stays out of the package. Configure the read-only key in FastGPT and bind the ID after the app checks access.

## 两次查看同一份报告

在源码仓库根目录使用 Node.js 22.18+ 或 24 和 pnpm 10.28.2，运行上面的两条命令。安装依赖可能需要联网。示例离线运行，无需 FastGPT 服务、账号或项目密钥。

[示例](read.mjs)为同一个运行 ID 模拟两次响应，每次访问只执行一次模拟查询。第一次显示进度并保留原记录。第二次查询成功，虽然没有内联输出，但列出了一个文件。请引导用户回到应用，由应用核对访问权限、文件身份和有效期后再提供下载。

请勿在示例中填入真实密钥。要[连接实际工作流](../README.zh-CN.md#连接工作流)，在仓库根目录运行 `pnpm run pack` 生成 `primitiveRun.pkg`。示例脚本不会打包。请在 FastGPT 中配置只读密钥，由应用检查访问权限后绑定运行 ID。
