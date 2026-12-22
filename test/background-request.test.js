const assert = require('assert');
const { requestFromBackground } = require('../src/js/utils');

const never = () => new Promise(() => {});
const realSetTimeout = global.setTimeout;

async function run(replies, options) {
  let calls = 0;
  global.browserAPI = {
    runtime: { sendMessage: () => replies[Math.min(calls++, replies.length - 1)]() }
  };
  global.setTimeout = (fn) => realSetTimeout(fn, 5);
  try {
    return { response: await requestFromBackground({ type: 'GET_STATE' }, options), calls };
  } catch (error) {
    return { error, calls };
  } finally {
    global.setTimeout = realSetTimeout;
  }
}

(async () => {
  const ok = { state: {} };

  const immediate = await run([async () => ok]);
  assert.strictEqual(immediate.response, ok);
  assert.strictEqual(immediate.calls, 1);

  assert.strictEqual((await run([never, async () => ok])).response, ok);
  assert.strictEqual((await run([async () => undefined, async () => ok])).response, ok);
  assert.strictEqual((await run([() => Promise.reject(new Error('asleep')), async () => ok])).response, ok);

  const silent = await run([never]);
  assert.match(silent.error.message, /did not respond/);
  assert.strictEqual(silent.calls, 4);

  assert.strictEqual((await run([never], { attempts: 1 })).calls, 1);

  const failing = await run([() => Promise.reject(new Error('no receiver'))]);
  assert.strictEqual(failing.error.message, 'no receiver');

  console.log('background-request tests passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
