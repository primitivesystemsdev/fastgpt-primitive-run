import {
  createToolHandler, defineInputSchema, defineOutputSchema, defineSecretSchema, defineTool
} from '@fastgpt-plugin/sdk-factory';
import z from 'zod';
import { checkRun, job, runId, state } from './src/check.ts';

const secretSchema = defineSecretSchema({
  projectKey: {
    type: z.string().regex(/^[!-~]+$/),
    title: { en: 'Project key (read scope only)', 'zh-CN': '项目密钥（仅授予读取权限）' },
    isSecret: true
  },
  job: {
    type: job,
    title: { en: 'Expected job name', 'zh-CN': '指定的任务名称' },
    isSecret: false
  }
});

const inputSchema = defineInputSchema({
  runId: {
    type: runId,
    title: { en: 'Run ID', 'zh-CN': '运行 ID' },
    description: {
      en: 'Bind the run ID saved by your application after checking access.',
      'zh-CN': '绑定应用已验证访问权限的运行 ID。'
    },
    isToolParam: false
  }
});

const handler = createToolHandler({
  secretSchema,
  inputSchema,
  outputSchema: defineOutputSchema({
    state: {
      type: state,
      title: { en: 'Run state', 'zh-CN': '运行状态' },
      description: {
        en: 'Only succeeded confirms a finished and settled success.',
        'zh-CN': '仅 succeeded 表示运行成功且已结算。'
      }
    },
    checkAgain: {
      type: z.boolean(),
      title: { en: 'Check this receipt later', 'zh-CN': '稍后再查询此记录' }
    },
    hasInlineOutput: {
      type: z.boolean(),
      title: { en: 'Non-null output on success', 'zh-CN': '成功后有非 null 输出' }
    },
    artifactCount: {
      type: z.number().int().nonnegative(),
      title: { en: 'Files listed on success', 'zh-CN': '成功后列出的文件数' }
    }
  }),
  handler: async (input, ctx) => {
    const params = inputSchema.safeParse(input);
    const config = secretSchema.safeParse(ctx.secrets);
    if (!params.success) throw new Error('Bind a saved run ID.');
    if (!config.success) throw new Error('Configure the project key and expected job.');
    return checkRun(params.data.runId, config.data.job, config.data.projectKey, ctx.signal);
  }
});

export default defineTool({
  manifest: {
    pluginId: 'primitiveRun',
    version: '0.1.0',
    name: { en: 'Check a Primitive run', 'zh-CN': '查询 Primitive 运行状态' },
    description: {
      en: 'Check one saved run and branch on the result without starting work or returning report data.',
      'zh-CN': '查询一次已有运行记录并按状态分支，不启动任务或返回报告内容。'
    },
    versionDescription: { en: 'Read a saved receipt.', 'zh-CN': '读取已有运行记录。' }
  },
  handler
});
