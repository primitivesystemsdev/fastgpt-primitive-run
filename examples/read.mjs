// Two visits to the same synthetic report. No FastGPT host or real key.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import plugin from '../index.ts';

const tool = plugin.getToolHandler();
const receipt = { id: 'run_' + '1'.repeat(32), job: 'quarterly-report' };
const input = tool.inputSchema.parse({ runId: receipt.id });
const secrets = tool.secretSchema.parse({ job: 'quarterly-report', projectKey: 'offline-only' });

async function visit(snapshot) {
  const read = mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...receipt, output: null, ...snapshot })
  );
  try {
    const result = await tool.handler(input, { secrets });
    assert.equal(read.mock.callCount(), 1);
    const [url, options] = read.mock.calls[0].arguments;
    assert.equal(options.method, 'GET');
    assert.equal(url, 'https://primitivesystems.dev/v1/runs/' + receipt.id);
    console.log(JSON.stringify(tool.outputSchema.parse(result)));
  } finally {
    read.mock.restore();
  }
}

await visit({ status: 'running', finishedAt: null, usage: { settledAt: null }, artifacts: [] });
const finishedAt = '2026-01-01T10:00:00Z';
await visit({
  status: 'succeeded', finishedAt, usage: { settledAt: finishedAt },
  artifacts: [{ id: 'art_' + '2'.repeat(32) }]
});
