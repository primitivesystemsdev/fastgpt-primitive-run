import assert from 'node:assert/strict';
import test from 'node:test';
import plugin from './index.ts';

const tool = plugin.getToolHandler();
const runId = 'run_' + '1'.repeat(32);
const settings = { job: 'quarterly-report', projectKey: 'fixture-key' };
const finishedAt = '2026-01-01T10:00:00Z';
const success = {
  id: runId, job: settings.job, status: 'succeeded', finishedAt,
  usage: { settledAt: finishedAt }, output: { confidential: 'report contents' },
  artifacts: [{ id: 'art_' + 'a'.repeat(32), name: 'private.csv' }]
};

function fixture(t) {
  const replies = [];
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    const response = replies.shift();
    if (response instanceof Error) throw response;
    assert.ok(response, 'unexpected request');
    return response;
  });
  const check = (id = runId, secrets = settings, signal) =>
    tool.handler({ runId: id }, { secrets, signal });
  const read = async (patch) => {
    replies.push(Response.json({ ...success, ...patch }));
    return tool.outputSchema.parse(await check());
  };
  return { fetch, replies, check, read };
}

test('one scoped GET with cancellation, no report data in the response', async t => {
  const { fetch, replies, check } = fixture(t);
  const stop = new AbortController();
  replies.push(Response.json(success));
  assert.deepEqual(await check(runId, settings, stop.signal), {
    state: 'succeeded', checkAgain: false, hasInlineOutput: true, artifactCount: 1
  });
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://primitivesystems.dev/v1/runs/' + runId);
  assert.equal(options.method, 'GET');
  assert.equal(options.headers.Authorization, 'Bearer ' + settings.projectKey);
  assert.equal(options.redirect, 'error');
  assert.equal(options.body, undefined);
  stop.abort();
  assert.equal(options.signal.aborted, true);
});

test('only the parent state counts, even with an earlier finished attempt', async t => {
  const { read } = fixture(t);
  for (const state of ['queued', 'starting', 'running', 'retry_wait', 'cancel_requested']) {
    const result = await read({
      status: state, finishedAt: null, usage: { settledAt: null }, attempts: [{ finishedAt }]
    });
    assert.deepEqual(result, { state, checkAgain: true, hasInlineOutput: false, artifactCount: 0 });
  }
  for (const state of ['failed', 'cancelled', 'timed_out']) {
    assert.deepEqual(await read({ status: state }), {
      state, checkAgain: false, hasInlineOutput: false, artifactCount: 0
    });
  }
});

test('withhold terminal results until finish and settlement agree', async t => {
  const { read } = fixture(t);
  for (const change of [{ finishedAt: null }, { usage: { settledAt: null } },
    { status: 'failed', finishedAt: null }, { status: 'running' }]) {
    assert.deepEqual(await read(change), {
      state: 'unsettled', checkAgain: true, hasInlineOutput: false, artifactCount: 0
    });
  }
  for (const output of [null, false, 0, '']) {
    assert.deepEqual(await read({ output, artifacts: [] }), {
      state: 'succeeded', checkAgain: false, hasInlineOutput: output !== null, artifactCount: 0
    });
  }
});

test('require trusted configuration and the exact saved run', async t => {
  const { check, fetch, read } = fixture(t);
  await assert.rejects(check(runId + '/logs'), /run ID/);
  await assert.rejects(check(runId, null), /project key/);
  await assert.rejects(check(runId, { ...settings, job: ' ' }), /project key/);
  assert.equal(fetch.mock.callCount(), 0);
  for (const bad of [{ id: 'run_' + '2'.repeat(32) }, { job: 'different' },
    { status: 'complete' }, { finishedAt: 'yesterday' }, { output: undefined }, { artifacts: {} }]) {
    await assert.rejects(read(bad), /matching run/);
  }
});

test('missing is a branch, errors stay generic and never trigger retries', async t => {
  const { check, fetch, replies } = fixture(t);
  replies.push(new Response('private', { status: 404 }));
  assert.deepEqual(await check(), {
    state: 'missing', checkAgain: false, hasInlineOutput: false, artifactCount: 0
  });
  for (const status of [200, 302, 401, 403, 410, 429, 503, 0]) {
    replies.push(status ? new Response('private', { status }) : new Error('private'));
    await assert.rejects(check(), error => {
      assert.doesNotMatch(error.message, /private|fixture-key/);
      if (status === 429 || status === 503 || !status) assert.match(error.message, /same receipt/);
      return true;
    });
  }
  assert.equal(fetch.mock.callCount(), 9);
});
