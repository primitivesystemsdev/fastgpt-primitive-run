import z from 'zod';

export const runId = z.string().regex(/^run_[a-f0-9]{32}$/);
export const job = z.string().regex(/^[a-z][a-z0-9_-]{0,62}$/);
const open = ['queued', 'starting', 'running', 'retry_wait', 'cancel_requested'] as const;
const pending = new Set<string>(open);
const status = z.enum([...open, 'succeeded', 'cancelled', 'failed', 'timed_out']);
export const state = z.enum([...status.options, 'missing', 'unsettled']);

const timestamp = z.iso.datetime({ offset: true }).nullable();
const receipt = z.object({
  id: runId,
  job,
  status,
  finishedAt: timestamp,
  usage: z.object({ settledAt: timestamp }),
  output: z.unknown(),
  artifacts: z.array(z.object({ id: z.string().regex(/^[a-z]+_[a-f0-9]{32}$/) }))
});

const empty = { hasInlineOutput: false, artifactCount: 0 };

export async function checkRun(id: string, expectedJob: string, key: string, signal?: AbortSignal): Promise<{
  state: z.infer<typeof state>;
  checkAgain: boolean;
  hasInlineOutput: boolean;
  artifactCount: number;
}> {
  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch('https://primitivesystems.dev/v1/runs/' + id, {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
    redirect: 'error',
    cache: 'no-store',
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout
  }).catch(() => {
    throw new Error('Unable to check this run. Check the same receipt later.');
  });

  if (response.status !== 200) {
    await response.body?.cancel().catch(() => {});
    if (response.status === 404) return { state: 'missing', checkAgain: false, ...empty };
    if (response.status === 401 || response.status === 403) {
      throw new Error('Check the project key and its read scope.');
    }
    if (response.status === 429 || response.status >= 500) {
      throw new Error('Service busy. Check the same receipt later.');
    }
    throw new Error('Cannot read this run. Check the saved receipt.');
  }

  const parsed = receipt.safeParse(await response.json().catch(() => null));
  if (!parsed.success || parsed.data.id !== id || parsed.data.job !== expectedJob) {
    throw new Error('Expected a matching run for the configured job.');
  }

  // A retry can have a finished attempt. Only the parent run determines the branch.
  const run = parsed.data;
  if (pending.has(run.status) && !run.finishedAt) {
    return { state: run.status, checkAgain: true, ...empty };
  }
  if (!run.finishedAt || !run.usage.settledAt || pending.has(run.status)) {
    return { state: 'unsettled', checkAgain: true, ...empty };
  }
  if (run.status !== 'succeeded') return { state: run.status, checkAgain: false, ...empty };

  return {
    state: run.status,
    checkAgain: false,
    hasInlineOutput: run.output != null,
    artifactCount: run.artifacts.length
  };
}
