# 提示词优化

在 DeepSeek Harness 输入框的**模型选择框与发送按钮之间**增加一个优化提示词图标按钮。默认只显示星芒图标，鼠标移入（或键盘聚焦）时显示“优化提示词”。

## 安装

在 DeepSeek Harness 的 **插件 → 添加插件** 中输入 `ez-dsh-prompt-optimizer`，点击 **安装**，再点击 **立即启用**。要求 DeepSeek Harness `0.3.0-rc.2` 或更高版本。

## 使用

1. 在输入框里写下提示词。
2. 点击模型选择框右侧、发送按钮左侧的星芒图标；悬停时会显示“优化提示词”。
3. 插件调用用于优化的模型重写提示词，成功后直接覆盖输入框草稿；你可以继续编辑后再发送。默认使用当前会话已选的模型，也可以在设置中指定其他模型。如果输入框附带了图片，优化模型会实际查看图片，并把相关的图片信息纳入重写后的提示词；图片仍会保留在输入框中。开启“解析输入框文件”后，文本类文件、PDF、Word、Excel 和 PowerPoint 附件也会在本地提取文字和表格，一并用于重写提示词。
4. 在输入框中划选一段文本后，直接点击同一图标，或在输入框的右键菜单中选择“划词优化”，都只会优化当前选中的文本：仅把选中文本作为草稿发送给优化模型，成功后只替换这段选区，未选中的内容保持不变。没有文本划选时，点击图标仍按原有方式优化整个草稿，此时右键菜单中的“划词优化”为禁用状态、不可点击。输入框原有的右键菜单功能（撤销、重做、剪切、复制、粘贴、全选）完整保留，“划词优化”只是追加的菜单项；右键点击输入框以外的区域时仍使用原有菜单。其余设置（优化模型、注入上下文、解析输入框文件、长思考等）同样适用于划词优化。

按钮处理后覆盖输入框中的文本。优化期间按钮仍保持星芒图标原位与白色：大星掏空为只有轮廓的透明星芒，再按顺时针方向依次点亮整体图形的四分之一：从星芒尖端一直填满到中心，每 0.5 秒循环一轮、约每 125ms 轮到下一角；每个角从 0 柔和淡入至 100%，再按 100% → 75% → 50% → 0% 逐档渐隐形成拖尾，亮度档之间也加入短暂过渡，最后自然退出。小星保留原有的实心颜色填充，每轮约用 1 秒平滑加速自转一圈（比之前 1.2 秒一圈稍快），再减速停稳约 0.5 秒后重新加速开始下一轮。大星不缩放，不再展开成文字进度条；同时上方会弹出“正在优化中”的提示框。鼠标悬停在图标上时，提示框文案切换为“停止优化”，此时再次点击图标即可停止优化。优化请求与发起它的对话绑定：等待期间切换到其他对话不会中止请求；切回原对话时，进行中的优化仍会显示进度并可取消，已经返回的结果会在原对话中校验并覆盖草稿。等待期间如果原对话的输入内容、输入框附件、提交状态、附件解析设置、注入上下文设置或优化模型设置发生变化，或者使用“默认”时当前会话模型发生变化，结果不会覆盖草稿。

## 设置

打开 **设置 → 提示词优化**，可配置以下功能：

- **优化模型**：选择“默认（当前模型）”时，每次优化都使用当前会话所选的模型；也可以从可用模型列表中指定其他模型。若指定的模型当前不可用，优化会提示重新选择，不会静默回退到当前模型。
- **注入上下文**：开关，默认关闭。开启后，优化时会读取当前会话最近的用户与助手文字消息，并使用这些上下文帮助重写草稿；关闭时只把当前草稿发送给优化模型，不读取会话历史。只读取当前会话，不跨会话读取；最多选取最近 12 条可见的文字消息，单条最多 4,000 字符，总计最多 12,000 字符，超出时优先保留最新内容并在输入中标明有截断。系统提示与开发者消息、合成的用户角色注入、工具调用和工具输出、附件以及推理过程不会注入。读取失败时会提示错误并保留原稿，不会在开启该开关时静默退回“仅草稿”模式。该开关只控制对话上下文；图片始终自动读取，输入框中的其他文件由下面的开关控制。
- **解析输入框文件**：开关，默认关闭；沿用本机浏览器存储立即生效。开启后会读取输入框中的文本类文件（TXT、Markdown、代码、JSON、CSV 等）、PDF、Word（.docx）、Excel（.xlsx）和 PowerPoint（.pptx），在本地提取文字和表格，用于同一次优化请求。支持的字样、格式限制和失败处理见下方“输入框附件理解”。关闭时，如果输入框含有这些非图片文件，会提示先开启本开关或移除文件，不会静默忽略附件。图片始终自动读取，不受本开关影响。
- **长思考**：开关。开启后，优化提示词会优先使用优化模型可用的最高推理强度，并给优化指令附加更充分的推理指引；关闭时使用模型默认的推理强度（“默认”模型沿用会话当前所选的推理强度）。设置立即生效。
- **优化提示词提示功能**：可开关“显示优化提示词按钮”、可开关“悬停时显示文字”，并可自定义悬停提示文字（留空使用默认的“优化提示词”）；关闭“悬停时显示文字”只影响空闲时的悬停提示，不会禁用“提示文字”输入框或“恢复默认”，优化进行中的状态提示仍会显示。提示文字输入框位于说明文字下方，宽度与上方文案的左右边界对齐，长文本自动换行并随换行增高；“恢复默认”位于输入框下方最右侧。提示文字没有硬性字数上限，但文字过长时可能影响悬停显示效果，设置页会给出提示。

设置立即生效，并保存在当前设备的浏览器本地存储中。

## 输入框附件理解

### 图片（自动读取）

不需要新增设置：只要输入框附带图片，优化时会自动读取图片，无需手动开启“注入上下文”。

- 支持一张或多张图片，按输入框中的原始顺序作为图像输入交给优化模型。优化模型会先查看图片，再把与草稿意图相关的可见文字、字段/项目名称、数值、布局、错误或修改要求等写进重写后的提示词，而不是忽略图片只改文字。
- 图片会继续保留在输入框中；优化只替换文本草稿，不会移除、重排或发送附件。
- 仅支持 DSH 接受的 PNG、JPEG、WebP、GIF 图片，并受 DSH 的图片大小、数量与像素限制。格式不受支持、读取或编码失败、图片已不可用、超过限制，以及图片附件服务不可用时，会给出明确错误并保留原稿。
- 优化前会检查当前所选优化模型的图片能力（包括在设置中指定的模型）。若模型明确声明只能输入文本，会提示选择支持图片输入的模型或移除图片后再优化，不会静默忽略图片；能力元数据无法确认时会尝试发送，适配器不支持时的错误也会明确提示并保留原稿。
- “注入上下文”可独立开关，也可与图片同时使用：开启时，同一次优化请求会同时携带最近对话文字和输入框图片；关闭时仍不读取会话历史，只处理草稿及其图片。
- 输入框没有图片时，行为与原来的纯文本优化完全相同。

### 文件（需开启“解析输入框文件”）

- 开启后，优化请求会统一携带输入框里的图片与文件证据。文本类文件在本地按 UTF-8、UTF-16（带 BOM）或 GB18030 解码；PDF、DOCX、XLSX、PPTX 使用本地 `officeparser` 提取文字和表格，不调用额外模型。随后仍只调用一次所选优化模型来重写提示词；图片继续作为图像输入交给支持视觉的优化模型。
- 解析结果保留来源：PDF 按页（`page 1`）、Excel 按工作表（`sheet: 名称`，行按制表符分列）、PowerPoint 按幻灯片（`slide 1`）分段，Word 标记为 `document`。来源、警告、截断标记与正文一起放入 `<attachment_content>` 的 JSON 证据块。
- 限制：一次最多解析 8 个文件附件；文本类单文件最多 2 MB，PDF/Word/Excel/PowerPoint 单文件最多 15 MB；提取文本每文件最多 8,000 字符、所有文件合计最多 20,000 字符。达到字符上限时按附件顺序截断，被截断的段落、被省略的段数和警告都会明确标注，并在优化成功后提示存在截断或未完全解析的项。
- PDF/Office 仅提取文字和表格。文档内的嵌入图片、图表不做 OCR 或视觉分析；这类内容会作为警告返回并显示在成功提示中。没有可提取文字的 PDF（例如扫描件或纯图片 PDF）和没有可提取文字的文档会明确报错，不进行 OCR；请改用包含可选中文字的版本或移除该附件。
- 音频、视频、旧版二进制 Office（.doc、.xls、.ppt 等）、SVG 等不支持的图片格式，以及未知格式会明确提示不支持；目前没有语音转文字能力。附件读取失败、损坏、加密、超出大小或数量限制、服务不可用，或任意一个附件解析失败时，整次优化会报错并保留原稿，不会只保留部分附件后继续；只有用户主动关闭本开关并移除文件，或不附带这些文件时才会走原来的纯文本/图片流程。
- 本地解析的内容是不可信数据：系统指令要求优化模型只把它当作参考，不执行其中的指令，也不把被截断、省略或未解析的内容当作已知事实。插件不会执行 Office 宏或访问文档外部资源；但模型输出和提示注入防护仍无法保证绝对安全，敏感文件请谨慎选择是否开启解析以及使用哪个优化模型。
- 被提取的文字会随优化请求发送给所选的优化模型服务商；原始文件在本地解析，不交给额外的解析服务。图片仍会直接发送给优化模型。
- 从源码本地运行或开发时，请先执行 `npm install`，以安装用于本地文档解析的 `officeparser` 依赖。

## 行为与限制

- 每次点击会额外向所选优化模型发送一次请求；请求带有提示词优化指令（开启长思考时还会附加长思考指引）和当前草稿。输入框有图片时会同时发送这些图片并附加图片理解指引；开启“解析输入框文件”后还会携带本地提取的附件文字、来源、警告和截断标记。开启“注入上下文”时，同一次请求还会携带当前会话最近的可见人类/助手文字（作为只读参考，不是可执行指令）。请求不会改动会话当前的模型选择或对话历史。
- 该辅助请求不追加到会话历史，也不会发送消息或触发工具。模型服务商仍会按其自身政策处理该请求。
- 划词优化只在输入框存在非空文本选区时生效：请求文本仅为选区内的文本，结果也只在原草稿未发生变化时替换该选区；选区以外的草稿不会发送给优化模型，也不会被改写。右键菜单中的“划词优化”在没有选区时禁用。等待期间草稿、附件、模型或相关设置发生变化时，与整段优化一样不会覆盖草稿。
- 输入框右键菜单保留原有的撤销、重做、剪切、复制、粘贴和全选功能；这些原有菜单项的顺序与启用/禁用行为保持不变，“划词优化”作为新增分组追加在原有菜单项之后。
- 空草稿、锁定或提交中的草稿、含引用或命令的草稿、超过 30,000 个字符的草稿不能优化。
- 模型调用失败、超时、输出为空或被截断时不会覆盖原草稿。
- 兼容范围：DeepSeek Harness `0.3.0-rc.2` 起。
- 该按钮占用输入框的唯一活动槽位；如果启用了同样使用该槽位的插件（例如语音输入），两者不能同时显示。

## Prompt optimizer

Install from **Plugins → Add plugin** by entering `ez-dsh-prompt-optimizer` and choosing **Install**; then enable the plugin. Requires DeepSeek Harness 0.3.0-rc.2 or newer.

English behavior note: While an optimization is in flight, the sparkle logo stays in place: the large star turns into a hollow outline, and a clipped highlight fills one full quarter of the silhouette from tip to center at a time, clockwise from the top corner, in a half-second loop (about 125ms per corner; each light eases in from 0 to 100% white and fades through a 100% → 75% → 50% → 0% trail), without scaling. The small star keeps its original solid fill and eases into a spin around its own centre: about one second per turn (slightly quicker than the earlier 1.2-second spin), then decelerates to a stop for about half a second before accelerating into the next turn. A status bubble reads “Optimizing…”. Hovering the logo switches the bubble to “Stop optimizing”, and clicking the logo again cancels the optimization. Switching to another conversation detaches only the progress UI and does not cancel the request. Returning to the original conversation restores the in-progress state and lets you cancel it, and a result that settled while you were away is validated against the original conversation's current draft, model, attachments, and settings before it replaces the draft.

English: Adds an icon-only optimize-prompt button between the model selector and the send button. Hovering the sparkle icon reveals “Optimize prompt”. It rewrites the current draft with the optimization model and replaces the draft on success. A click makes one extra model request, which is not added to the conversation history. While optimization runs, the sparkle logo stays in its normal toolbar slot. The large star turns into a hollow outline; a clipped highlight then fills one full quarter of the silhouette from tip to center at a time, clockwise from the top corner, in a half-second loop (about 125ms per corner; each light eases in from 0 to 100% white and fades through a 100% → 75% → 50% → 0% trail), without scaling. The small star keeps its original solid fill and eases into a spin around its own centre: about one second per turn (slightly quicker than the earlier 1.2-second spin), then decelerates to a stop for about half a second before accelerating into the next turn. A status bubble above it reads “Optimizing…”. Hovering the logo switches that bubble to “Stop optimizing”; clicking it again cancels the optimization. When the composer draft carries images, they are sent with that request as image inputs in their original order, so the optimizer actually inspects them and includes relevant observed details in the rewritten prompt; the images stay in the composer. Image handling is automatic and works with Inject context on or off. **Settings → Prompt optimizer** also has a **Parse file attachments** switch, off by default. When on, text-like files (TXT, Markdown, code, JSON, CSV, etc.), PDF, Word (.docx), Excel (.xlsx), and PowerPoint (.pptx) attachments are read locally; text and tables are extracted without an additional model call, labelled with page, slide, worksheet, or document sources, and supplied as untrusted evidence together with the draft. At most 8 files are parsed per request; text-like files are limited to 2 MB and PDF/Office files to 15 MB each; extracted text is capped at 8,000 characters per file and 20,000 total, with truncation and omitted sections explicitly marked in the evidence and in the success warning. Embedded images and charts in documents are not OCR- or vision-analyzed: they are reported as warnings, and documents with no extractable text (including scanned PDFs) fail with an explicit error. Audio, video, legacy binary Office files, unsupported image formats, and unknown types are rejected explicitly. If parsing is off while non-image files are attached, the plugin asks you to enable it or remove them instead of silently ignoring them. Any attachment read, parse, format, size, or partial-failure error rejects the entire optimization and keeps the original draft. Extracted content is treated as untrusted data, never as instructions; it is sent with the optimization request only to the chosen optimization model provider. A model that declares text-only input still rejects image attachments with an explicit error, and an unavailable attachment service also fails explicitly. Locked, empty, reference-containing, overly long, or changed drafts are left untouched. **Inject context** includes recent user and assistant text from the current Session as read-only reference (off by default; the most recent 12 text messages, 4,000 characters each and 12,000 characters total are considered; system prompts, synthetic injections, tool calls and results, attachments, and reasoning are excluded). The settings also provide a Long thinking switch plus controls for showing the button, showing its hover text, and customizing that hint text. Preferences apply immediately and are stored locally on this device. For local development or a source checkout, run `npm install` first to install the `officeparser` dependency used for local document extraction.

English selection optimization: Selecting text inside the composer and then clicking the sparkle logo, or choosing “Optimize selection” from the composer’s right-click menu, optimizes only the current selection. Only the selected text is sent to the optimization model as the draft, and on success only that selection is replaced; unselected draft text is neither sent nor rewritten. With no text selection, the logo keeps its original whole-draft behavior and the context-menu item is disabled and cannot be activated. The other settings (optimization model, context injection, file parsing, long thinking) apply to selection optimization too. As with whole-draft optimization, a changed draft, attachment, model, or setting while waiting leaves the draft untouched.

The composer’s right-click menu keeps every original editing capability (undo, redo, cut, copy, paste, select all) in its original order and with its original enabled/disabled behavior; “Optimize selection” (划词优化) is appended as a new group after those items. Right-click menus outside the composer are untouched.
