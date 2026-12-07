# opencode-sticky-model

Keep the same model and reasoning variant when switching agents in the OpenCode 2.x terminal UI. | 在 OpenCode 2.x 终端界面切换代理时，保留当前模型和推理档位。

[English](#english) · [简体中文](#简体中文)

## English

Switching agents in OpenCode can replace your current model and reasoning variant with the next agent’s defaults. This TUI plugin keeps your selection while using OpenCode’s built-in agent order. See [anomalyco/opencode#54375](https://github.com/anomalyco/opencode/issues/54375).

### Installation

1. Download or clone the repository and note its absolute path.
2. Add the repository directory to the `plugins` array in `~/.config/opencode/cli.json`, keeping your existing entries.

   ```json
   {
     "plugins": ["/path/to/opencode-sticky-model"]
   }
   ```

3. Restart OpenCode. Choose a model and variant, then press **Shift+Tab** on the home or session screen and check that both stay selected.

Once the package is published to npm, you can use `"opencode-sticky-model"` instead of the local path. OpenCode provides the TUI API at runtime, and the plugin needs no dependency installation or build step. See the [OpenCode CLI plugin docs](https://opencode.ai/docs/cli/plugins).

### Behavior and limitations

- On the home and session screens, press **Shift+Tab** in normal input mode or select **切换模式（保留模型）** (“Switch agent and keep model”) from the command palette. OpenCode handles **Shift+Tab** inside dialogs and pickers.
- The plugin remembers the provider, model, and variant before calling OpenCode’s built-in agent switch. If that command is unavailable, it stops before switching. If the model changes, it searches recently used models by provider and model ID. Restoring a different variant, including the default, updates OpenCode’s shared variant preference for that model.
- The plugin makes one search of at most 16 recent-model steps and stops early if it sees a repeated model. A model missing from the recent list may be impossible to restore. On failure, the plugin stops without attempting rollback and warns that the active agent or model may have changed. The public TUI API can verify the model and variant. The active agent can be checked in the prompt.
- The plugin leaves agent definitions, permissions, and default settings alone. It sends no prompts or generation requests and writes no logs. OpenCode itself may query usage while cycling recent models.

### Manual Verification Checklist

The reference version is OpenCode **2.4.5**, verified by reading its source. When upgrading, run these checks in the live TUI and record the version from `opencode --version`. [OpenCode 2.4.5 source](https://github.com/anomalyco/opencode/tree/v2.4.5/packages/tui)

1. On both the home and session screens, choose a recently used model with a non-default variant. Press **Shift+Tab** and confirm that the next agent is selected and both the model and variant stay the same.
2. Open the command palette and select **切换模式（保留模型）**. Confirm that the palette closes and the same switch takes place.
3. Open the model picker and press **Shift+Tab**. Confirm the picker stays open and the agent stays the same.
4. With the original model set to its default variant and the next agent using a different variant for that same model, switch and confirm the default is restored.
5. With a selected model absent from the recent list and a next agent that uses a different model, switch and confirm that a failure message appears, the search stops, and the plugin leaves the current agent and model as they are.

### Tests

From the repository root, run with Node.js 22 or later.

```sh
node --test
```

The tests use Node’s built-in test runner and simulated OpenCode commands. They run offline and cover model and variant restoration, the search limit, unavailable commands, and TUI registration and notifications.

## 简体中文

OpenCode 切换代理时，可能会用新代理的默认设置替换当前模型和推理档位。这个终端插件会按 OpenCode 原有的顺序切换代理，并保留你选好的模型和档位。相关问题见 [anomalyco/opencode#54375](https://github.com/anomalyco/opencode/issues/54375)。

### 安装

1. 下载或克隆仓库，记下仓库目录的绝对路径。
2. 在 `~/.config/opencode/cli.json` 的 `plugins` 数组中追加仓库目录，保留已有条目。

   ```json
   {
     "plugins": ["/path/to/opencode-sticky-model"]
   }
   ```

3. 重启 OpenCode。选好模型和推理档位，在首页或会话页按 **Shift+Tab**，确认切换后两项都保持原样。

包发布到 npm 后，也可以用 `"opencode-sticky-model"` 替代本地路径。OpenCode 在运行时提供终端界面接口，插件无需安装依赖或编译。详见 [OpenCode 命令行插件文档](https://opencode.ai/docs/cli/plugins)。

### 行为与限制

- 在首页和会话页，可以在普通输入状态下按 **Shift+Tab**，也可以在命令面板里选择 **切换模式（保留模型）**。对话框或选择框打开时，**Shift+Tab** 由 OpenCode 处理。
- 插件在调用 OpenCode 自带的切换命令前，会记住供应商、模型和推理档位。命令不可用时会在切换前停止。如果模型变了，插件会按供应商和模型 ID 在最近使用的模型里查找。恢复不同的档位时，包括恢复默认档位，会更新 OpenCode 对该模型的共享档位偏好。
- 插件只查找一轮，最多 16 步，遇到重复模型就提前结束。原模型如果不在最近列表里，可能无法恢复。失败时插件会立即停止，不尝试回退，并提示当前代理或模型可能已经变更。公开接口可以核对模型和档位，当前代理可在输入区查看。
- 插件不会改动代理定义、权限或默认设置，也不会发送提示词、请求模型生成或写入日志。遍历最近模型时，OpenCode 本身可能会查询用量。

### 手动验证清单

本次对照的是 OpenCode **2.4.5** 的源码。升级后请在真实终端界面执行以下检查，并记录 `opencode --version` 显示的版本。[OpenCode 2.4.5 源码](https://github.com/anomalyco/opencode/tree/v2.4.5/packages/tui)

1. 分别在首页和会话页选一个最近用过的模型和非默认档位，按 **Shift+Tab**，确认切换到了下一个代理，模型和档位都保持原样。
2. 打开命令面板，选择 **切换模式（保留模型）**，确认面板关闭，并完成同样的切换。
3. 打开模型选择框后按 **Shift+Tab**，确认选择框保持打开，代理也保持原样。
4. 原模型使用默认档位、下一个代理对同一模型使用其他档位时，执行切换并确认恢复了默认档位。
5. 当前模型不在最近列表中、下一个代理使用其他模型时，执行切换并确认出现失败提示、查找停止，代理和模型停留在失败时的状态。

### 测试

使用 Node.js 22 或更新版本，在仓库根目录运行：

```sh
node --test
```

测试使用 Node.js 自带的测试工具和模拟命令，离线覆盖模型与档位恢复、查找次数上限、命令不可用、终端界面注册和错误提示。

## License / 许可证

[MIT](LICENSE)
