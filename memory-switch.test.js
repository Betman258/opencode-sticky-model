import test from 'node:test';
import assert from 'node:assert/strict';
import { switchKeepingModel } from './memory-switch.js';

const A = { providerID: 'provider-a', modelID: 'model-a', variant: 'high' };
const B = { providerID: 'provider-b', modelID: 'model-b' };

function fixture(options = {}) {
  let selection = options.initial === undefined ? { ...A } : options.initial;
  let agent = 0;
  let recentIndex = -1;
  const calls = [];
  const variants = [];
  const recent = options.recent ?? [{ providerID: 'provider-c', modelID: 'model-c' }, A, B];
  const dependencies = {
    canDispatch(command) {
      assert.equal(command, 'agent.cycle');
      return options.agentAvailable ?? true;
    },
    current() {
      if (options.current) return options.current(selection, calls);
      return selection;
    },
    dispatch(command) {
      calls.push(command);
      options.beforeDispatch?.(command);
      if (command === 'agent.cycle') {
        agent += 1;
        selection = options.forward === undefined ? { ...B } : options.forward;
      } else if (command === 'model.cycle_recent') {
        recentIndex += 1;
        selection = options.cycle
          ? options.cycle(recentIndex)
          : { ...recent[recentIndex % recent.length] };
      } else {
        assert.fail(`Unexpected command: ${command}`);
      }
      options.afterDispatch?.(command);
    },
    setVariant(value) {
      variants.push(value);
      if (options.rejectVariant) return false;
      selection.variant = value;
      return true;
    },
  };
  return {
    dependencies, calls, variants,
    run: () => switchKeepingModel(dependencies),
    selection: () => selection,
    agent: () => agent,
  };
}

test('same model and variant do not traverse recent models or write variant', () => {
  const f = fixture({ forward: { ...A } });
  assert.deepEqual(f.run(), { status: 'restored' });
  assert.deepEqual(f.calls, ['agent.cycle']);
  assert.deepEqual(f.variants, []);
  assert.equal(f.agent(), 1);
});

test('finds a different model in the recent ring', () => {
  const f = fixture();
  assert.equal(f.run().status, 'restored');
  assert.deepEqual(f.selection(), A);
  assert.equal(f.calls.filter((c) => c === 'model.cycle_recent').length, 2);
});

test('equal model IDs from different providers are distinct', () => {
  const impostor = { providerID: 'other', modelID: A.modelID };
  const f = fixture({ forward: impostor, recent: [A] });
  assert.equal(f.run().status, 'restored');
  assert.equal(f.calls.filter((c) => c === 'model.cycle_recent').length, 1);
  assert.deepEqual(f.selection(), A);
});

test('restores variant without traversing when model already matches', () => {
  const f = fixture({ forward: { ...A, variant: 'low' } });
  assert.equal(f.run().status, 'restored');
  assert.deepEqual(f.variants, ['high']);
  assert.deepEqual(f.calls, ['agent.cycle']);
});

test('undefined variant clears a newly selected variant', () => {
  const f = fixture({ initial: { ...A, variant: undefined }, forward: { ...A } });
  assert.equal(f.run().status, 'restored');
  assert.deepEqual(f.variants, [undefined]);
  assert.equal(f.selection().variant, undefined);
});

test('captures a copy rather than retaining a mutable selection reference', () => {
  const initial = { ...A };
  const f = fixture({
    initial,
    forward: { ...A, variant: 'low' },
    beforeDispatch(command) {
      if (command === 'agent.cycle') initial.variant = 'changed';
    },
  });
  assert.equal(f.run().status, 'restored');
  assert.deepEqual(f.variants, ['high']);
});

test('missing target stops on a repeated ring', () => {
  const C = { providerID: 'provider-c', modelID: 'model-c' };
  const f = fixture({ recent: [C, B] });
  assert.equal(f.run().status, 'failed');
  assert.equal(f.agent(), 1);
  assert.deepEqual(f.selection(), B);
  assert.deepEqual(f.calls, ['agent.cycle', 'model.cycle_recent', 'model.cycle_recent']);
});

test('unchanged recent model ends the search immediately', () => {
  const f = fixture({ recent: [B] });
  assert.equal(f.run().status, 'failed');
  assert.deepEqual(f.calls, ['agent.cycle', 'model.cycle_recent']);
});

test('absent current model leaves the agent untouched', () => {
  const f = fixture({ initial: null });
  assert.deepEqual(f.run(), { status: 'no-model' });
  assert.deepEqual(f.calls, []);
  assert.equal(f.agent(), 0);
});

test('unavailable agent command leaves the agent untouched', () => {
  const f = fixture({ agentAvailable: false });
  assert.deepEqual(f.run(), { status: 'agent-unavailable' });
  assert.deepEqual(f.calls, []);
  assert.equal(f.agent(), 0);
});

test('the search has a hard limit of sixteen recent commands', () => {
  const f = fixture({ cycle: (i) => ({ providerID: 'unique', modelID: String(i) }) });
  assert.equal(f.run().status, 'failed');
  assert.deepEqual(f.calls, ['agent.cycle', ...Array(16).fill('model.cycle_recent')]);
});

test('rejected variant restoration stops after one attempt', () => {
  const f = fixture({ forward: { ...A, variant: 'low' }, rejectVariant: true });
  assert.equal(f.run().status, 'failed');
  assert.deepEqual(f.variants, ['high']);
  assert.deepEqual(f.calls, ['agent.cycle']);
});

test('invalid model after switching stops the search', () => {
  const f = fixture({ forward: null });
  assert.equal(f.run().status, 'failed');
  assert.deepEqual(f.calls, ['agent.cycle']);
});

test('a getter failure before agent dispatch stops the switch', () => {
  const f = fixture({ current() { throw new Error('private details'); } });
  assert.deepEqual(f.run(), { status: 'failed' });
  assert.deepEqual(f.calls, []);
  assert.equal(f.agent(), 0);
});

test('an agent dispatch error stops the switch', () => {
  const f = fixture({ beforeDispatch(command) {
    if (command === 'agent.cycle') throw new Error('private details');
  } });
  assert.deepEqual(f.run(), { status: 'failed' });
  assert.deepEqual(f.calls, ['agent.cycle']);
  assert.equal(f.agent(), 0);
});

test('agent dispatch throwing after possible side effects reports unconfirmed failure', () => {
  const f = fixture({ afterDispatch(command) {
    if (command === 'agent.cycle') throw new Error('private details');
  } });
  assert.deepEqual(f.run(), { status: 'failed' });
  assert.deepEqual(f.calls, ['agent.cycle']);
  assert.equal(f.agent(), 1);
});

test('a recent-model dispatch error stops immediately', () => {
  const f = fixture({ beforeDispatch(command) {
    if (command === 'model.cycle_recent') throw new Error('private details');
  } });
  assert.deepEqual(f.run(), { status: 'failed' });
  assert.deepEqual(f.calls, ['agent.cycle', 'model.cycle_recent']);
});

test('finding the model also restores its original variant', () => {
  const f = fixture({ recent: [{ ...A, variant: 'low' }] });
  assert.equal(f.run().status, 'restored');
  assert.deepEqual(f.variants, ['high']);
  assert.deepEqual(f.selection(), A);
});

test('verifies selection even when the variant setter claims success', () => {
  const f = fixture({ forward: { ...A, variant: 'low' } });
  f.dependencies.setVariant = () => true;
  assert.equal(f.run().status, 'failed');
  assert.deepEqual(f.calls, ['agent.cycle']);
});

test('a target reached on the sixteenth cycle is still accepted', () => {
  const f = fixture({
    cycle: (i) => i === 15 ? { ...A } : { providerID: 'unique', modelID: String(i) },
  });
  assert.equal(f.run().status, 'restored');
  assert.equal(f.calls.filter((c) => c === 'model.cycle_recent').length, 16);
});
