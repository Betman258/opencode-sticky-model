import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

// OpenCode supplies this module at runtime. Load the real entry and switch logic.
register('data:text/javascript,' + encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    if (specifier === '@opencode/plugin/tui') {
      return {
        url: 'data:text/javascript,export const Plugin = { define: (definition) => definition };',
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  }
`), import.meta.url);
const { default: plugin } = await import('./tui.js');

test('TUI entry scopes the shortcut, exposes the palette command, and wires OpenCode operations', () => {
  const layers = [];
  const events = [];
  const original = { providerID: 'provider', modelID: 'original', variant: 'high' };
  let selection = original;
  let route = 'home';
  let commands = [{ id: 'agent.cycle' }];
  let acceptVariant = true;

  assert.equal(plugin.id, 'opencode-sticky-model');
  plugin.setup({
    keymap: {
      layer: (definition) => layers.push(definition()),
      commands() {
        events.push('commands');
        return commands;
      },
      dispatch(id) {
        events.push(id);
        selection = id === 'agent.cycle'
          ? { providerID: 'provider', modelID: 'other' }
          : { ...original, variant: 'low' };
      },
    },
    ui: {
      router: { current: () => ({ type: route }) },
      model: {
        current: () => selection,
        variant: {
          set(value) {
            events.push(value);
            if (!acceptVariant) return false;
            selection = { ...selection, variant: value };
            return true;
          },
        },
      },
      toast: { show: (toast) => events.push(toast) },
    },
  });

  assert.deepEqual(layers.map((layer) => layer.mode), ['base', 'global']);
  assert.ok(layers.every((layer) => !('bindings' in layer)));
  const [shortcut] = layers[0].commands;
  const [palette] = layers[1].commands;
  assert.equal(shortcut.id, 'sticky-model.agent-cycle');
  assert.equal(shortcut.bind, 'shift+tab');
  assert.equal(palette.palette, true);
  assert.equal(palette.bind, false);
  assert.equal(palette.title, shortcut.title);

  assert.equal(shortcut.enabled(), true);
  assert.equal(palette.enabled(), true);
  shortcut.run();
  assert.deepEqual(events.splice(0), ['commands', 'agent.cycle', 'model.cycle_recent', 'high']);
  assert.deepEqual(selection, original);

  route = 'session';
  for (const unavailable of [[], [{ id: 'agent.cycle', enabled: false }], [{ id: 'agent.cycle', enabled: () => false }]]) {
    commands = unavailable;
    palette.run();
    assert.equal(events.length, 2);
    const [check, toast] = events.splice(0);
    assert.equal(check, 'commands');
    assert.equal(toast.variant, 'error');
    assert.match(toast.message, /切换命令当前不可用/);
  }

  commands = [{ id: 'agent.cycle', enabled: () => true }];
  acceptVariant = false;
  palette.run();
  assert.deepEqual(events.splice(0, 4), ['commands', 'agent.cycle', 'model.cycle_recent', 'high']);
  assert.equal(events.length, 1);
  const [toast] = events.splice(0);
  assert.equal(toast.variant, 'error');
  assert.match(toast.message, /模式或模型可能已变更/);

  route = 'settings';
  assert.equal(shortcut.enabled(), false);
  assert.equal(palette.run(), false);
  assert.deepEqual(events, []);
});
