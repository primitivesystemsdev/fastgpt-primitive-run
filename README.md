# Check a Primitive run in FastGPT

[简体中文](README.zh-CN.md)

A quarterly report is still running when its owner closes the app. When they return, use the saved receipt to decide whether to show progress, point them to the app’s download page, or ask an operator to investigate. The tool makes one read. It cannot submit work, retry a job or download a file.

## Try a saved report offline

From the [source checkout](https://github.com/primitivesystemsdev/fastgpt-primitive-run), use Node.js 22.18+ or 24 and pnpm 10.28.2. The install can download dependencies. The [example](https://github.com/primitivesystemsdev/fastgpt-primitive-run/tree/main/examples) needs no FastGPT host or key.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node examples/read.mjs
```

The same synthetic report goes from `running` to `succeeded` with one listed file. For self-hosting, run `pnpm run pack` at the repository root. This creates the `primitiveRun.pkg` file for the administrator to install.

## Connect the workflow

1. On a self-hosted installation with custom plugins enabled, have an administrator install `primitiveRun.pkg` from **System Tools → Install Tool → Install from Local**. Cloud users need the plugin to be available through Marketplace. Add **Check a Primitive run** as a workflow node.
2. Set **Project key** in the plugin’s secret settings to a project key with only `read` scope. Set **Expected job name** to `quarterly-report` or the name your application submitted. Keep both settings under the builder’s control.
3. Check ownership in your app and bind **Run ID** to the `id` from that user’s saved receipt. Use a trusted workflow variable. The key can read other runs in its project, so never accept an ID chosen in chat. If users can change the variable or invoke the tool directly, keep this workflow private.
4. Branch on the returned fields. For example, show a link to your app when `state` equals `succeeded` and `artifactCount` is positive. The app must still check access, file identity and expiry before serving the download.

| When | Next step |
| --- | --- |
| `checkAgain` is true | Show progress. Check the same ID on a later visit. This includes `retry_wait`, `cancel_requested` and `unsettled`, when finish and usage settlement do not yet confirm a final state. |
| `state` is `succeeded` | Check `hasInlineOutput` for non-null JSON, including `false` and `0`. `artifactCount` counts listed files. Both can be empty after a successful run. |
| `failed`, `timed_out` or `cancelled` | Inspect the failure in the app. Review prior effects before starting any new work. |
| `missing` | The read returned 404. Check the saved ID and project. |
| Tool error | Check the configured job and key. After a timeout, rate limit or service error, check the same receipt later. |

A [run read](https://primitivesystems.dev/openapi.json) sends the ID and project key to `https://primitivesystems.dev/v1/runs/{id}`. The plugin runtime receives the full response, including any output. Only the four fields above leave the handler. FastGPT may record workflow inputs and outputs. Keep reports in the app and avoid forwarding identifiers to a model.

## Check locally

Use Node.js 22.18+ or 24 and pnpm 10.28.2. The tests use synthetic replies and need no key.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm run type-check
pnpm run build
pnpm run check
pnpm run pack
```

The package is `primitiveRun.pkg`. The MIT license covers the original plugin. See [notices](assets/NOTICES.txt) for bundled code. FastGPT supplies its SDK at runtime.
