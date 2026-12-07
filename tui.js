import { Plugin } from '@opencode/plugin/tui';
import { switchKeepingModel } from './memory-switch.js';

const COMMAND_ID = 'sticky-model.agent-cycle';
const TITLE = '切换模式（保留模型）';
const MESSAGES = {
  'no-model': '没有可保留的当前模型，未切换模式。',
  'agent-unavailable': 'OpenCode 的代理切换命令当前不可用，未切换模式。',
  failed: '切换模式或恢复模型失败。当前模式或模型可能已变更，请检查。',
};

export default Plugin.define({
  id: 'opencode-sticky-model',
  setup(context) {
    const enabled = () => {
      const type = context.ui.router.current().type;
      return type === 'home' || type === 'session';
    };

    const run = () => {
      if (!enabled()) return false;
      const result = switchKeepingModel({
        current: () => context.ui.model.current(),
        canDispatch: (id) => {
          const command = context.keymap.commands().find((entry) => entry.id === id);
          if (!command) return false;
          return typeof command.enabled === 'function' ? command.enabled() : command.enabled !== false;
        },
        dispatch: (command) => context.keymap.dispatch(command),
        setVariant: (value) => context.ui.model.variant.set(value),
      });
      const message = MESSAGES[result.status];
      if (message) context.ui.toast.show({ message, variant: 'error' });
    };

    context.keymap.layer(() => ({
      mode: 'base',
      priority: 10,
      commands: [{
        id: COMMAND_ID,
        title: TITLE,
        group: 'Agent',
        bind: 'shift+tab',
        enabled,
        run,
      }],
    }));

    // The palette lists reachable commands in modal mode and closes before running one.
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [{
        id: `${COMMAND_ID}.palette`,
        title: TITLE,
        group: 'Agent',
        bind: false,
        palette: true,
        enabled,
        run,
      }],
    }));
  },
});
