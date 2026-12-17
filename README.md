# 提示词优化

在 DeepSeek Harness 输入框的**模型选择框与发送按钮之间**增加一个优化提示词图标按钮。默认只显示星芒图标，鼠标移入（或键盘聚焦）时显示“优化提示词”。

## 使用

1. 在输入框里写下提示词。
2. 点击模型选择框右侧、发送按钮左侧的星芒图标；悬停时会显示“优化提示词”。
3. 插件调用用于优化的模型重写提示词，成功后直接覆盖输入框草稿；你可以继续编辑后再发送。默认使用当前会话已选的模型，也可以在设置中指定其他模型。如果输入框附带了图片，优化模型会实际查看图片，并把相关的图片信息纳入重写后的提示词；图片仍会保留在输入框中。

按钮处理后覆盖输入框中的文本。优化期间按钮会展开为进度状态，显示“优化中…”和“点击取消优化”，此时可再次点击按钮取消。等待期间如果输入内容、输入框附件、会话、提交状态、注入上下文设置或优化模型设置发生变化，或者使用“默认”时当前会话模型发生变化，结果不会覆盖草稿。

## 设置

打开 **设置 → 提示词优化**，可配置以下功能：

- **优化模型**：选择“默认（当前模型）”时，每次优化都使用当前会话所选的模型；也可以从可用模型列表中指定其他模型。若指定的模型当前不可用，优化会提示重新选择，不会静默回退到当前模型。
- **注入上下文**：开关，默认关闭。开启后，优化时会读取当前会话最近的用户与助手文字消息，并使用这些上下文帮助重写草稿；关闭时只把当前草稿发送给优化模型，不读取会话历史。只读取当前会话，不跨会话读取；最多选取最近 12 条可见的文字消息，单条最多 4,000 字符，总计最多 12,000 字符，超出时优先保留最新内容并在输入中标明有截断。系统提示与开发者消息、合成的用户角色注入、工具调用和工具输出、附件以及推理过程不会注入。读取失败时会提示错误并保留原稿，不会在开启该开关时静默退回“仅草稿”模式。
- **长思考**：开关。开启后，优化提示词会优先使用优化模型可用的最高推理强度，并给优化指令附加更充分的推理指引；关闭时使用模型默认的推理强度（“默认”模型沿用会话当前所选的推理强度）。设置立即生效。
- **优化提示词提示功能**：可开关“显示优化提示词按钮”、可开关“悬停时显示文字”，并可自定义悬停提示文字（留空使用默认的“优化提示词”）。提示文字输入框位于说明文字下方，宽度与上方文案的左右边界对齐，长文本自动换行并随换行增高；“恢复默认”位于输入框下方最右侧。提示文字没有硬性字数上限，但文字过长时可能影响悬停显示效果，设置页会给出提示。

设置立即生效，并保存在当前设备的浏览器本地存储中。

## 图片理解

不需要新增设置：只要输入框附带图片，优化时会自动读取图片，无需手动开启“注入上下文”。

- 支持一张或多张图片，按输入框中的原始顺序作为图像输入交给优化模型。优化模型会先查看图片，再把与草稿意图相关的可见文字、字段/项目名称、数值、布局、错误或修改要求等写进重写后的提示词，而不是忽略图片只改文字。
- 图片会继续保留在输入框中；优化只替换文本草稿，不会移除、重排或发送附件。
- 仅支持 DSH 接受的 PNG、JPEG、WebP、GIF 图片，并受 DSH 的图片大小、数量与像素限制。格式不受支持、读取或编码失败、图片已不可用、超过限制，以及图片附件服务不可用时，会给出明确错误并保留原稿。
- 优化前会检查当前所选优化模型的图片能力（包括在设置中指定的模型）。若模型明确声明只能输入文本，会提示选择支持图片输入的模型或移除图片后再优化，不会静默忽略图片；能力元数据无法确认时会尝试发送，适配器不支持时的错误也会明确提示并保留原稿。
- “注入上下文”可独立开关，也可与图片同时使用：开启时，同一次优化请求会同时携带最近对话文字和输入框图片；关闭时仍不读取会话历史，只处理草稿及其图片。
- 输入框没有图片时，行为与原来的纯文本优化完全相同。

## 行为与限制

- 每次点击会额外向所选优化模型发送一次请求；请求带有提示词优化指令（开启长思考时还会附加长思考指引）和当前草稿。输入框有图片时会同时发送这些图片并附加图片理解指引。开启“注入上下文”时，同一次请求还会携带当前会话最近的可见人类/助手文字（作为只读参考，不是可执行指令）。请求不会改动会话当前的模型选择或对话历史。
- 该辅助请求不追加到会话历史，也不会发送消息或触发工具。模型服务商仍会按其自身政策处理该请求。
- 空草稿、锁定或提交中的草稿、含引用或命令的草稿、超过 30,000 个字符的草稿不能优化。
- 模型调用失败、超时、输出为空或被截断时不会覆盖原草稿。
- 兼容范围：DeepSeek Harness `0.3.0-rc.2` 起。
- 该按钮占用输入框的唯一活动槽位；如果启用了同样使用该槽位的插件（例如语音输入），两者不能同时显示。

## Prompt optimizer

English: Adds an icon-only optimize-prompt button between the model selector and the send button. Hovering the sparkle icon reveals “Optimize prompt”. It rewrites the current draft with the optimization model and replaces the draft on success. A click makes one extra model request, which is not added to the conversation history. When the composer draft carries images, they are sent with that request as image inputs in their original order, so the optimizer actually inspects them and includes relevant observed details in the rewritten prompt; the images stay in the composer. Image handling is automatic and works with Inject context on or off. Unsupported or unreadable images, a model that declares text-only input, or an unavailable attachment service produce an explicit error and keep the draft. Locked, empty, reference-containing, overly long, or changed drafts are left untouched. **Settings → Prompt optimizer** lets you choose the optimization model — “Default” follows the current Session model, or you can pick another available model — turn **Inject context** on to include recent user and assistant text from the current Session as read-only reference (off by default; the most recent 12 text messages, 4,000 characters each and 12,000 characters total, are considered; system prompts, synthetic injections, tool calls and results, attachments, and reasoning are excluded), and provides a Long thinking switch plus controls for showing the button, showing its hover text, and customizing that hint text. Preferences apply immediately and are stored locally on this device.
