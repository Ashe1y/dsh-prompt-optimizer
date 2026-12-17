window.__ModuleLoader__.load({
  id: '@ashe1y/dsh-prompt-optimizer',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const { useCallback, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore } = React

    const NS = 'promptOptimizer'
    const MAX_PROMPT_CHARS = 30000
    const PREFERENCES_KEY = 'dsh.prompt-optimizer.preferences.v1'
    const HINT_TEXTAREA_MIN_HEIGHT = 40
    const HINT_TEXTAREA_MAX_HEIGHT = 200
    const FEEDBACK_FADE_IN_MS = 240
    const FEEDBACK_FADE_OUT_MS = 480
    const FEEDBACK_EXIT_FALLBACK_MS = FEEDBACK_FADE_OUT_MS + 120
    const IMAGE_MEDIA_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
    const DRAFT_ATTACHMENT_ERROR_CODES = new Set([
      'image-invalid', 'image-unavailable', 'image-unsupported',
      'attachment-invalid', 'attachment-unavailable', 'attachment-unsupported', 'attachment-too-large', 'attachment-disabled',
    ])
    const FAILURE_CODES = new Set([
      'empty-input', 'too-long', 'session-unavailable', 'model-unavailable', 'model-not-found', 'context-unavailable',
      'image-invalid', 'image-unavailable', 'image-unsupported', 'model-unsupported-images', 'image-capability-unavailable',
      'attachment-invalid', 'attachment-unavailable', 'attachment-unsupported', 'attachment-too-large',
      'timeout', 'truncated', 'empty-result', 'incomplete', 'failed',
    ])

    const zh = {
      action: '优化提示词',
      busy: '正在优化中',
      stop: '停止优化',
      hintReady: '重写并覆盖草稿（会额外调用一次模型）',
      hintEmpty: '先输入要优化的提示词',
      hintBusy: '请等待当前输入提交完成',
      hintLocked: '当前输入框已锁定',
      hintReferences: '含引用或命令的草稿暂不支持优化',
      hintTooLong: '提示词过长（最多 {max} 个字符）',
      success: '已优化并替换提示词',
      successContext: '已结合上下文优化并替换提示词',
      successContextTruncated: '已结合近期上下文优化并替换提示词（上下文超出上限，已截取最近部分）',
      successImages: '已结合图片优化并替换提示词',
      successContextImages: '已结合上下文和图片优化并替换提示词',
      successFiles: '已结合输入框附件优化并替换提示词',
      successFileWarnings: '有 {count} 项附件内容被截断或未完全解析，请核对附件后使用优化结果。',
      selectionAction: '划词优化',
      successSelection: '已优化选中文本并替换',
      menuUndo: '撤销',
      menuRedo: '重做',
      menuCut: '剪切',
      menuCopy: '复制',
      menuPaste: '粘贴',
      menuSelectAll: '全选',
      'error.empty-input': '输入框是空的，先写点内容吧。',
      'error.too-long': '提示词过长（最多 {max} 个字符），请缩短后再试。',
      'error.session-unavailable': '当前会话暂不可用，无法优化。',
      'error.model-unavailable': '当前会话没有已选模型，请先选择模型。',
      'error.model-not-found': '已选的优化模型当前不可用，请在设置中重新选择，或改用“默认”。',
      'error.context-unavailable': '无法读取当前会话的上下文，未覆盖原提示词。请稍后重试，或在设置中关闭“注入上下文”后仅基于草稿优化。',
      'error.image-invalid': '无法读取输入框中的图片，未覆盖原提示词：{message}',
      'error.image-unavailable': '图片附件服务暂不可用，无法读取输入框中的图片，未覆盖原提示词：{message}',
      'error.image-unsupported': '输入框中的图片格式不受支持，未覆盖原提示词。仅支持 PNG、JPEG、WebP 和 GIF，请移除或更换该图片后再试。',
      'error.model-unsupported-images': '当前优化模型不支持图片输入，未覆盖原提示词。请在“优化模型”中选择支持图片输入的模型，或移除图片后再优化。',
      'error.image-capability-unavailable': '无法确认当前优化模型是否支持图片输入，未覆盖原提示词：{message}',
      'error.attachment-disabled': '输入框含有未解析的文件附件。请在设置中开启“解析输入框文件”，或移除这些附件后再优化。',
      'error.attachment-invalid': '无法读取或解析输入框中的附件，未覆盖原提示词：{message}',
      'error.attachment-unavailable': '附件服务暂不可用，无法读取输入框中的附件，未覆盖原提示词：{message}',
      'error.attachment-unsupported': '输入框中有暂不支持的附件类型，未覆盖原提示词：{message}',
      'error.attachment-too-large': '输入框中的附件超出大小或数量限制，未覆盖原提示词：{message}',
      'error.timeout': '优化超时，请稍后重试。',
      'error.truncated': '模型输出达到长度上限，未覆盖原提示词。',
      'error.empty-result': '模型没有返回可用的优化结果，未覆盖原提示词。',
      'error.incomplete': '模型返回了非文本内容，未覆盖原提示词。',
      'error.failed': '模型调用失败：{message}',
      'error.unknown': '优化失败，请稍后重试。',
      'error.transport': '无法调用优化服务：{message}',
      'error.stale': '输入内容已变化，优化结果未覆盖。请再次点击优化最新内容。',
      'error.busy': '输入框当前不可编辑，未覆盖原提示词。',
      'error.references': '草稿包含引用或命令，未替换。',
      'error.model-changed': '模型选择已变化，优化结果未覆盖。请再次点击以使用当前模型优化。',
      'error.settings-changed': '优化设置已变化，优化结果未覆盖。请再次点击以按新设置优化。',
      'error.attachments-changed': '输入框附件已变化，优化结果未覆盖。请再次点击以按当前附件重新优化。',
      'settings.nav': '提示词优化',
      'settings.title': '提示词优化',
      'settings.lead': '以下设置会立即生效，并保存在此设备。',
      'settings.longThinking.group': '长思考',
      'settings.longThinking.label': '开启长思考',
      'settings.longThinking.description': '开启后，优化提示词会优先使用优化模型的最高推理强度，并附加更充分的推理指引；可能提高质量，但可能耗时更久。',
      'settings.model.group': '优化模型',
      'settings.model.label': '用于优化提示词的模型',
      'settings.model.description': '选择“默认”时，每次优化都使用当前会话所选的模型；也可以指定其他可用模型。',
      'settings.model.defaultOption': '默认（当前模型）',
      'settings.model.loading': '正在加载可用模型…',
      'settings.model.loadFailed': '无法加载模型列表：{message}',
      'settings.model.retry': '重试',
      'settings.model.partial': '{count} 个提供方的模型列表未能加载。',
      'settings.model.notListed': '{provider} / {model}（当前不可用）',
      'settings.model.missing': '当前选择的模型不在可用列表中，请重新选择。',
      'settings.context.group': '上下文',
      'settings.context.label': '注入上下文',
      'settings.context.description': '开启后，优化会读取当前会话最近的用户与助手文字消息，并结合这些上下文重写草稿；关闭时仅基于草稿本身优化。不包含系统提示、工具输出、附件或推理过程。',
      'settings.files.group': '附件',
      'settings.files.label': '解析输入框文件',
      'settings.files.description': '默认关闭。开启后，优化会在本地读取输入框中的文本类文件（TXT、Markdown、代码、JSON、CSV 等）、PDF、Word（.docx）、Excel（.xlsx）和 PowerPoint（.pptx）附件，提取文字和表格后用于重写提示词。图片始终自动读取，不受此开关影响。关闭时如果输入框含有这些文件，会提示先开启或移除，不会静默忽略。PDF/Office 仅提取文字和表格，扫描件、嵌入图片和图表不做 OCR 或视觉解析；音频、视频、旧版二进制 Office 和其他格式不支持。',
      'settings.hint.group': '优化提示词提示功能',
      'settings.hint.showButton': '显示优化提示词按钮',
      'settings.hint.showButtonDescription': '在模型选择框与发送按钮之间显示星芒图标。关闭后输入框不再显示该入口，可随时在此重新开启。',
      'settings.hint.showHint': '悬停时显示文字',
      'settings.hint.showHintDescription': '鼠标移入图标时显示提示文字；关闭后空闲时只保留图标，优化进行中的状态提示仍会显示。',
      'settings.hint.text': '提示文字',
      'settings.hint.textDescription': '自定义悬停时显示的文字；留空时使用默认的“优化提示词”。',
      'settings.hint.lengthWarning': '文字过长可能影响显示效果，建议保持简洁。',
      'settings.hint.reset': '恢复默认',
      'settings.hint.requiresButton': '请先开启“显示优化提示词按钮”。',
      'settings.hint.requiresHover': '请先开启“悬停时显示文字”。',
    }

    const en = {
      action: 'Optimize prompt',
      busy: 'Optimizing…',
      stop: 'Stop optimizing',
      hintReady: 'Rewrite and replace the draft (one extra model request)',
      hintEmpty: 'Enter a prompt to optimize first',
      hintBusy: 'Wait for the current message to finish',
      hintLocked: 'The composer is locked',
      hintReferences: 'Drafts with references or commands are not supported yet',
      hintTooLong: 'Prompt is too long (maximum {max} characters)',
      success: 'Prompt optimized and draft replaced',
      successContext: 'Prompt optimized with conversation context and draft replaced',
      successContextTruncated: 'Prompt optimized with recent conversation context and draft replaced (context was trimmed to fit the limit)',
      successImages: 'Prompt optimized with the attached image(s) and draft replaced',
      successContextImages: 'Prompt optimized with conversation context and the attached image(s) and draft replaced',
      successFiles: 'Prompt optimized with the attached files and draft replaced',
      successFileWarnings: '{count} attachment detail(s) were truncated or not fully parsed. Check the attachments before using the optimized prompt.',
      selectionAction: 'Optimize selection',
      successSelection: 'Selected text optimized and replaced',
      menuUndo: 'Undo',
      menuRedo: 'Redo',
      menuCut: 'Cut',
      menuCopy: 'Copy',
      menuPaste: 'Paste',
      menuSelectAll: 'Select all',
      'error.empty-input': 'The prompt is empty. Enter something first.',
      'error.too-long': 'The prompt is too long (maximum {max} characters). Shorten it and try again.',
      'error.session-unavailable': 'The current session is unavailable, so the prompt cannot be optimized.',
      'error.model-unavailable': 'No model is selected for this session. Choose a model first.',
      'error.model-not-found': 'The selected optimization model is unavailable. Choose another model in Settings or switch back to Default.',
      'error.context-unavailable': 'Could not read the current session context, so the original prompt was kept. Try again shortly, or turn off “Inject context” in Settings to optimize from the draft alone.',
      'error.image-invalid': 'Could not read the attached image(s), so the original prompt was kept: {message}',
      'error.image-unavailable': 'The image attachment service is unavailable, so the attached image(s) could not be read and the original prompt was kept: {message}',
      'error.image-unsupported': 'An attached image has an unsupported format, so the original prompt was kept. Only PNG, JPEG, WebP, and GIF are supported. Remove or replace the image and try again.',
      'error.model-unsupported-images': 'The selected optimization model does not support image input, so the original prompt was kept. Choose an image-capable model under Optimization model, or remove the images and try again.',
      'error.image-capability-unavailable': 'Could not check whether the selected optimization model supports images, so the original prompt was kept: {message}',
      'error.attachment-disabled': 'The composer contains file attachments that are not being parsed. Turn on “Parse file attachments” in Settings, or remove these attachments before optimizing.',
      'error.attachment-invalid': 'Could not read or parse the attachments in the composer, so the original prompt was kept: {message}',
      'error.attachment-unavailable': 'The attachment service is unavailable, so the composer attachments could not be read and the original prompt was kept: {message}',
      'error.attachment-unsupported': 'The composer contains an unsupported attachment type, so the original prompt was kept: {message}',
      'error.attachment-too-large': 'The attachments exceed the size or count limit, so the original prompt was kept: {message}',
      'error.timeout': 'Optimization timed out. Try again shortly.',
      'error.truncated': 'The model response reached its length limit, so the original prompt was kept.',
      'error.empty-result': 'The model returned no usable optimized prompt, so the original was kept.',
      'error.incomplete': 'The model returned a non-text response, so the original prompt was kept.',
      'error.failed': 'Model request failed: {message}',
      'error.unknown': 'Optimization failed. Try again shortly.',
      'error.transport': 'The optimization service is unavailable: {message}',
      'error.stale': 'The draft changed, so the optimized text was not applied. Click again to optimize the latest draft.',
      'error.busy': 'The composer is not editable right now, so the draft was kept.',
      'error.references': 'The draft contains references or commands, so it was not replaced.',
      'error.model-changed': 'The model selection changed, so the optimized text was not applied. Click again to optimize with the current model.',
      'error.settings-changed': 'The optimization settings changed, so the optimized text was not applied. Click again to optimize with the new setting.',
      'error.attachments-changed': 'The draft attachments changed, so the optimized text was not applied. Click again to optimize with the current attachments.',
      'settings.nav': 'Prompt optimizer',
      'settings.title': 'Prompt optimizer',
      'settings.lead': 'Changes apply immediately and are saved on this device.',
      'settings.longThinking.group': 'Long thinking',
      'settings.longThinking.label': 'Enable long thinking',
      'settings.longThinking.description': 'Uses the optimization model\'s highest supported reasoning effort and adds stronger reasoning guidance when optimizing. Quality may improve, but responses can take longer.',
      'settings.model.group': 'Optimization model',
      'settings.model.label': 'Model for optimizing prompts',
      'settings.model.description': 'When “Default” is selected, each optimization uses the model currently selected in the session. You can also choose another available model.',
      'settings.model.defaultOption': 'Default (current model)',
      'settings.model.loading': 'Loading available models…',
      'settings.model.loadFailed': 'Could not load the model list: {message}',
      'settings.model.retry': 'Retry',
      'settings.model.partial': 'The model list could not be loaded for {count} provider(s).',
      'settings.model.notListed': '{provider} / {model} (currently unavailable)',
      'settings.model.missing': 'The selected model is not in the available list. Choose another model.',
      'settings.context.group': 'Context',
      'settings.context.label': 'Inject context',
      'settings.context.description': 'When on, optimization reads the most recent user and assistant text messages from this session as reference and uses them when rewriting the draft. When off, it uses only the draft. System prompts, tool output, attachments, and reasoning are not included.',
      'settings.files.group': 'Attachments',
      'settings.files.label': 'Parse file attachments',
      'settings.files.description': 'Off by default. When on, optimization reads text-like files (TXT, Markdown, code, JSON, CSV, etc.), PDF, Word (.docx), Excel (.xlsx), and PowerPoint (.pptx) attachments in the composer locally, extracts text and tables, and uses them to rewrite the prompt. Images are always read automatically, regardless of this switch. When off, the composer containing these files prompts you to enable parsing or remove them instead of silently ignoring them. PDF/Office extraction is text-only: scanned pages, embedded images, and charts are not OCR- or vision-analyzed. Audio, video, legacy binary Office files, and other formats are unsupported.',
      'settings.hint.group': 'Optimize-prompt hint',
      'settings.hint.showButton': 'Show the optimize-prompt button',
      'settings.hint.showButtonDescription': 'Shows the sparkle icon between the model selector and the send button. Turn it off to hide the entry; you can turn it back on here at any time.',
      'settings.hint.showHint': 'Show text on hover',
      'settings.hint.showHintDescription': 'Shows a text hint when the pointer moves over the icon. When off, only the icon remains while idle; in-progress optimization status still appears.',
      'settings.hint.text': 'Hint text',
      'settings.hint.textDescription': 'Customize the text shown on hover. Leave it empty to use the default “Optimize prompt”.',
      'settings.hint.lengthWarning': 'Very long text may display poorly. Keep it concise.',
      'settings.hint.reset': 'Reset to default',
      'settings.hint.requiresButton': 'Turn on “Show the optimize-prompt button” first.',
      'settings.hint.requiresHover': 'Turn on “Show text on hover” first.',
    }

    // A direct, strict-shaped descriptor: the Host Gateway supplies SRC method
    // metadata, so the browser bundle needs no generated schema or extra import.
    const contribution = {
      package: '@ashe1y/dsh-prompt-optimizer',
      descriptors: [{
        id: '@ashe1y/dsh-prompt-optimizer#promptOptimizer/optimize',
        service: 'promptOptimizer',
        namespace: 'promptOptimizer',
        method: 'optimize',
        description: 'Rewrite one prompt draft with the Session\'s selected model.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: {
            mode: 'strict',
            typeSymbol: 'PromptOptimizationRequest',
            create: () => ({ parse: value => value }),
          },
        }],
        cancellation: { parameter: 'signal' },
        result: {
          mode: 'strict',
          typeSymbol: 'PromptOptimizationResult',
          create: () => ({ parse: value => value }),
        },
      }],
    }

    const MAIN_STAR_PATH = 'M6.35 1.9c.22-.55 1-.55 1.22 0l.88 2.2c.09.23.27.41.5.5l2.2.88c.55.22.55 1 0 1.22l-2.2.88a.9.9 0 0 0-.5.5l-.88 2.2c-.22.55-1 .55-1.22 0l-.88-2.2a.9.9 0 0 0-.5-.5l-2.2-.88c-.55-.22-.55-1 0-1.22l2.2-.88a.9.9 0 0 0 .5-.5l.88-2.2Z'
    const SMALL_STAR_PATH = 'M11.65 9.3c.16-.4.73-.4.89 0l.4 1a.6.6 0 0 0 .32.32l1 .4c.4.16.4.73 0 .89l-1 .4a.6.6 0 0 0-.32.32l-.4 1c-.16.4-.73.4-.89 0l-.4-1a.6.6 0 0 0-.32-.32l-1-.4c-.4-.16-.4-.73 0-.89l1-.4a.6.6 0 0 0 .32-.32l.4-1Z'
    const STAR_QUARTER_CLIP_ID = 'dsh-prompt-optimizer-quarter-clip'
    /*
     * The main star is centred on (6.96, 6.09). Its four concave notches sit
     * on the diagonals through that centre, so oversized 90 degree wedges cut
     * the silhouette into four equal lobes (one per corner), clockwise from
     * the top one. The wedges are clipped to the star outline before painting,
     * which lights a full quarter of the shape rather than a dot on its tip.
     */
    const STAR_QUARTERS = [
      ['top', '6.96,6.09 18.96,-5.91 -5.04,-5.91'],
      ['right', '6.96,6.09 18.96,18.09 18.96,-5.91'],
      ['bottom', '6.96,6.09 -5.04,18.09 18.96,18.09'],
      ['left', '6.96,6.09 -5.04,-5.91 -5.04,18.09'],
    ]

    function SparkleIcon({ size = 16, loading = false }) {
      const mainShapeProps = loading
        ? { fill: 'none', stroke: 'currentColor', strokeWidth: 1.1, strokeLinejoin: 'round' }
        : { fill: 'currentColor' }
      return h('svg', {
        className: 'dsh-prompt-optimizer-icon',
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        style: { display: 'block', flex: 'none' },
        'aria-hidden': true,
        focusable: false,
      },
      loading ? h('defs', null,
        h('clipPath', { id: STAR_QUARTER_CLIP_ID },
          h('path', { d: MAIN_STAR_PATH }))) : null,
      h('path', {
        className: 'dsh-prompt-optimizer-star-main',
        d: MAIN_STAR_PATH,
        ...mainShapeProps,
      }),
      h('path', {
        className: 'dsh-prompt-optimizer-star-small',
        d: SMALL_STAR_PATH,
        fill: 'currentColor',
        opacity: '0.72',
      }),
      loading ? h('g', {
        className: 'dsh-prompt-optimizer-quarter-layer',
        clipPath: `url(#${STAR_QUARTER_CLIP_ID})`,
      },
        STAR_QUARTERS.map(([corner, points]) => h('polygon', {
          key: corner,
          className: 'dsh-prompt-optimizer-quarter',
          'data-corner': corner,
          points,
          fill: 'currentColor',
        }))) : null)
    }

    function ChevronIcon() {
      return h('svg', {
        className: 'dsh-po-select-chevron',
        width: 14,
        height: 14,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
        focusable: false,
      }, h('path', {
        d: 'm4 6 4 4 4-4',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function CheckIcon() {
      return h('svg', {
        className: 'dsh-po-model-check',
        width: 14,
        height: 14,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
        focusable: false,
      }, h('path', {
        d: 'm3.2 8.2 3 3 6.6-6.8',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function unsupportedDraft(input) {
      return input.occurrences.length > 0 || input.draft.trimStart().startsWith('/')
    }

    /*
     * Selection optimization: the composer keeps its live selection in Lexical
     * (read through InputActions.captureInsertion) while the browser keeps a
     * DOM selection that proves the selection is actually visible in this
     * composer. Both are consulted so a stale Lexical range cannot be applied
     * after the user moves the selection elsewhere.
     */
    const SELECTION_MENU_TARGET = 'promptOptimizer.selection'

    function selectionTextComparable(text) {
      return text.replace(/\r\n?/gu, '\n').replace(/\n+/gu, '\n').trim()
    }

    function isNodeInComposer(node) {
      if (node === null || node === undefined) return false
      let element = node
      if (typeof element.closest !== 'function') element = element.parentElement
      if (element === null || element === undefined || typeof element.closest !== 'function') return false
      return element.closest('[data-composer-input]') !== null
    }

    function readDomComposerSelection() {
      try {
        if (typeof window === 'undefined' || typeof window.getSelection !== 'function') return null
        const selection = window.getSelection()
        if (selection === null || selection === undefined) return { active: false, inComposer: false, text: '' }
        const text = typeof selection.toString === 'function' ? selection.toString() : ''
        if (selection.isCollapsed === true || selection.rangeCount === 0 || text === '') {
          return { active: false, inComposer: false, text: '' }
        }
        const hasAnchor = selection.anchorNode !== null && selection.anchorNode !== undefined
        const hasFocus = selection.focusNode !== null && selection.focusNode !== undefined
        const inComposer = !hasAnchor
          ? true
          : isNodeInComposer(selection.anchorNode) && (!hasFocus || isNodeInComposer(selection.focusNode))
        return { active: true, inComposer, text }
      } catch (_error) {
        return null
      }
    }

    /** Read the selection currently visible in the composer, or null when none exists. */
    function captureComposerSelection(inputActions, input) {
      if (input === null || typeof input !== 'object' || input.phase !== 'plain') return null
      const dom = readDomComposerSelection()
      if (dom !== null && (!dom.active || !dom.inComposer || dom.text.trim() === '')) return null
      let captured = null
      if (inputActions !== null && inputActions !== undefined && typeof inputActions.captureInsertion === 'function') {
        try { captured = inputActions.captureInsertion() } catch (_error) { captured = null }
      }
      if (captured !== null && typeof captured === 'object') {
        const { start, end, draftRev } = captured
        if (Number.isInteger(start) && Number.isInteger(end)
          && start >= 0 && end > start && end <= input.draft.length
          && (draftRev === undefined || draftRev === input.draftRev)) {
          let text = input.draft.slice(start, end)
          if (dom !== null && dom.text !== '' && selectionTextComparable(dom.text) !== selectionTextComparable(text)) {
            // Atomic quote nodes occupy one detect offset but several clipboard
            // characters; the visible DOM text is the text the user selected.
            text = dom.text
          }
          if (text.trim() !== '') return { start, end, text, draftRev: input.draftRev, detect: true }
        }
      }
      if (dom === null || dom.text.trim() === '') return null
      const candidates = [dom.text, dom.text.replace(/\r\n?/gu, '\n')]
      for (const candidate of candidates) {
        if (candidate.trim() === '') continue
        const index = input.draft.indexOf(candidate)
        if (index === -1) continue
        return { start: index, end: index + candidate.length, text: candidate, draftRev: input.draftRev, detect: false }
      }
      return null
    }

    /** Revalidate a selection captured when a context menu opened against the live draft. */
    function normalizeRequestedSelection(selection, input) {
      if (selection === null || selection === undefined || typeof selection !== 'object') return null
      const { start, end, text, draftRev } = selection
      if (!Number.isInteger(start) || !Number.isInteger(end)) return null
      if (start < 0 || end <= start || end > input.draft.length) return null
      if (draftRev !== input.draftRev) return null
      if (typeof text !== 'string' || text.trim() === '') return null
      return { start, end, text, draftRev: input.draftRev, detect: selection.detect !== false }
    }

    /** Replace only the captured editor selection, leaving the rest of the draft untouched. */
    function applySelectionReplacement(inputActions, input, selection, replacement) {
      const combined = input.draft.slice(0, selection.start) + replacement + input.draft.slice(selection.end)
      if (selection.detect !== false && typeof inputActions.insertText === 'function') {
        let applied = false
        try {
          applied = inputActions.insertText(replacement, {
            start: selection.start,
            end: selection.end,
            draftRev: input.draftRev,
          }) === true
        } catch (_error) {
          applied = false
        }
        if (applied) return
      }
      inputActions.setDraft(combined)
    }

    function attachmentSignature(input) {
      return Array.isArray(input.attachmentIds) ? input.attachmentIds.join('\u0000') : ''
    }

    function draftAttachmentError(code, message) {
      const error = new Error(message)
      error.draftAttachmentCode = code
      return error
    }

    function isUnsupportedImageAttachment(attachment) {
      if (attachment === null || typeof attachment !== 'object' || attachment.kind !== 'file') return false
      const file = attachment.file
      if (file === null || typeof file !== 'object') return false
      const type = typeof file.type === 'string' ? file.type.toLowerCase() : ''
      if (type.startsWith('image/')) return true
      const name = typeof file.name === 'string' ? file.name.toLowerCase() : ''
      return /\.(?:avif|bmp|heic|heif|ico|svgz?|tiff?)$/u.test(name)
    }

    function modelSignature(projection) {
      const selected = projection?.next
      return selected === null || selected === undefined
        ? ''
        : `${selected.provider}\n${selected.model}\n${selected.reasoningEffort ?? ''}`
    }

    function normalizeOptimizerModel(value) {
      if (value === null || typeof value !== 'object') return null
      const { provider, model } = value
      if (typeof provider !== 'string' || provider.trim() === '' || typeof model !== 'string' || model.trim() === '') return null
      return { provider, model }
    }

    function sameOptimizerModel(left, right) {
      return left === right || (left != null && right != null
        && left.provider === right.provider && left.model === right.model)
    }

    function normalizePreferences(value) {
      const input = value !== null && typeof value === 'object' ? value : {}
      return {
        longThinking: input.longThinking === true,
        injectContext: input.injectContext === true,
        parseFiles: input.parseFiles === true,
        showButton: input.showButton !== false,
        showHint: input.showHint !== false,
        optimizerModel: normalizeOptimizerModel(input.optimizerModel),
        hintText: typeof input.hintText === 'string'
          ? input.hintText.replace(/\r\n?/g, '\n')
          : '',
      }
    }

    function readPreferences() {
      try {
        const raw = window.localStorage.getItem(PREFERENCES_KEY)
        return normalizePreferences(raw === null ? null : JSON.parse(raw))
      } catch (_error) {
        return normalizePreferences(null)
      }
    }

    const preferences = (() => {
      let snapshot = readPreferences()
      const listeners = new Set()
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        update(patch) {
          const next = normalizePreferences({ ...snapshot, ...patch })
          if (next.longThinking === snapshot.longThinking
            && next.injectContext === snapshot.injectContext
            && next.parseFiles === snapshot.parseFiles
            && next.showButton === snapshot.showButton
            && next.showHint === snapshot.showHint
            && sameOptimizerModel(next.optimizerModel, snapshot.optimizerModel)
            && next.hintText === snapshot.hintText) return
          snapshot = next
          try {
            window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(snapshot))
          } catch (_error) {
            // Keep the in-memory preference if browser storage is unavailable.
          }
          for (const listener of [...listeners]) listener()
        },
      }
    })()

    /*
     * Conversation slots are session-scoped and remount when the user switches
     * conversations. Keep the in-flight request and its result outside that
     * component lifetime, keyed by the session that started it, so an unmount
     * only detaches the progress UI. A mounted button for the same session
     * validates and applies the settled result; otherwise it waits in the map
     * until that conversation is shown again.
     */
    const optimizeJobs = new Map()
    const optimizeJobSubscribers = new Map()

    function subscribeOptimizeJob(sessionId, listener) {
      let listeners = optimizeJobSubscribers.get(sessionId)
      if (listeners === undefined) {
        listeners = new Set()
        optimizeJobSubscribers.set(sessionId, listeners)
      }
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && optimizeJobSubscribers.get(sessionId) === listeners) {
          optimizeJobSubscribers.delete(sessionId)
        }
      }
    }

    function notifyOptimizeJob(sessionId) {
      const listeners = optimizeJobSubscribers.get(sessionId)
      if (listeners === undefined) return
      for (const listener of [...listeners]) {
        try {
          listener()
        } catch (error) {
          console.error('prompt-optimizer: optimization job listener failed:', error)
        }
      }
    }

    function cancelAllOptimizeJobs() {
      const jobs = [...optimizeJobs.values()]
      optimizeJobs.clear()
      optimizeJobSubscribers.clear()
      for (const job of jobs) job.controller.abort()
    }

    /*
     * The shared context menu resolves its action outside the composer slot's
     * render tree. The mounted OptimizePromptButton for a session publishes a
     * dispatcher here so both entries start the exact same selection job.
     */
    const selectionOptimizeRequests = new Map()

    function requestSelectionOptimize(sessionId, selection) {
      const request = selectionOptimizeRequests.get(sessionId)
      if (request === undefined) return false
      try {
        request(selection)
        return true
      } catch (error) {
        console.error('prompt-optimizer: selection optimization request failed:', error)
        return false
      }
    }

    const styles = `
      .dsh-prompt-optimizer-root { position: relative; display: inline-flex; align-items: center; flex: none; }
      .dsh-prompt-optimizer-button {
        display: inline-flex; align-items: center; justify-content: center;
        width: 28px; height: 28px; padding: 0; box-sizing: border-box;
        border: 1px solid transparent; border-radius: 999px;
        background: transparent; color: var(--dsw-alias-label-secondary);
        font: inherit; font-size: 12px; font-weight: 500; line-height: 1; white-space: nowrap;
        cursor: pointer; transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      @media (hover: hover) {
        .dsh-prompt-optimizer-button:hover:not([aria-disabled='true']) {
          color: var(--dsw-alias-label-primary);
          background: var(--dsw-alias-bg-layer-2);
          border-color: var(--dsw-alias-border-l2);
        }
      }
      .dsh-prompt-optimizer-button:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px;
      }
      .dsh-prompt-optimizer-button[aria-disabled='true'] { opacity: 0.46; cursor: default; }
      .dsh-prompt-optimizer-button[data-loading='true'] {
        opacity: 1; cursor: pointer;
        color: var(--dsw-alias-label-primary);
        background: var(--dsw-alias-bg-layer-2);
        border-color: var(--dsw-alias-border-l2);
      }
      .dsh-prompt-optimizer-icon { display: block; flex: none; }
      .dsh-prompt-optimizer-star-small { transform-box: fill-box; transform-origin: center; }
      .dsh-prompt-optimizer-button[data-loading='true'] .dsh-prompt-optimizer-star-small {
        animation: dsh-prompt-optimizer-star-spin 1500ms linear infinite;
      }
      @keyframes dsh-prompt-optimizer-star-spin {
        0% { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
        66.667%, 100% { transform: rotate(360deg); }
      }
      .dsh-prompt-optimizer-quarter-layer {
        --dsh-po-quarter-duration: 500ms;
        pointer-events: none;
      }
      .dsh-prompt-optimizer-quarter {
        opacity: 0;
        animation: dsh-prompt-optimizer-quarter-light var(--dsh-po-quarter-duration) linear infinite;
      }
      .dsh-prompt-optimizer-quarter[data-corner='right'] {
        animation-delay: calc(var(--dsh-po-quarter-duration) * 0.25);
      }
      .dsh-prompt-optimizer-quarter[data-corner='bottom'] {
        animation-delay: calc(var(--dsh-po-quarter-duration) * 0.5);
      }
      .dsh-prompt-optimizer-quarter[data-corner='left'] {
        animation-delay: calc(var(--dsh-po-quarter-duration) * 0.75);
      }
      /*
       * Each light eases in from transparent and eases back out after its
       * 100% -> 75% -> 50% trail. The short ramps soften the hand-off from
       * one corner to the next without changing the 500ms clockwise loop.
       */
      @keyframes dsh-prompt-optimizer-quarter-light {
        0% { opacity: 0; }
        5% { opacity: 1; }
        20% { opacity: 1; }
        25% { opacity: 0.75; }
        45% { opacity: 0.75; }
        50% { opacity: 0.5; }
        70% { opacity: 0.5; }
        80% { opacity: 0; }
        100% { opacity: 0; }
      }
      .dsh-prompt-optimizer-feedback {
        position: absolute; right: 0; bottom: calc(100% + 8px); z-index: 20;
        box-sizing: border-box; width: max-content; max-width: min(320px, 72vw); padding: 7px 10px;
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px;
        background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary);
        font-size: 12px; font-weight: 400; line-height: 17px; white-space: normal; overflow-wrap: anywhere;
        text-align: left; opacity: 1;
        animation: dsh-prompt-optimizer-feedback-in ${FEEDBACK_FADE_IN_MS}ms ease-out both;
      }
      .dsh-prompt-optimizer-feedback[data-closing='true'] {
        opacity: 0; pointer-events: none;
        animation: dsh-prompt-optimizer-feedback-out ${FEEDBACK_FADE_OUT_MS}ms ease both;
      }
      @keyframes dsh-prompt-optimizer-feedback-in { from { opacity: 0; } to { opacity: 1; } }
      @keyframes dsh-prompt-optimizer-feedback-out { from { opacity: 1; } to { opacity: 0; } }
      .dsh-prompt-optimizer-feedback[data-level='error'] { color: var(--dsw-alias-state-error-primary); }
      .dsh-prompt-optimizer-hint {
        position: absolute; right: 0; bottom: calc(100% + 8px); z-index: 19;
        box-sizing: border-box; display: flex; flex-direction: column; align-items: flex-start; gap: 3px;
        width: max-content; max-width: min(260px, 72vw); padding: 6px 9px;
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px;
        background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary);
        font-size: 12px; font-weight: 500; line-height: 17px; white-space: pre-wrap;
        text-align: left; pointer-events: none;
        opacity: 0; visibility: hidden; transform: translateY(3px);
        transition: opacity 110ms ease, transform 110ms ease, visibility 0s linear 110ms;
      }
      .dsh-prompt-optimizer-hint-reason {
        color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 400; line-height: 15px;
      }
      .dsh-prompt-optimizer-root:hover .dsh-prompt-optimizer-hint,
      .dsh-prompt-optimizer-button:focus-visible + .dsh-prompt-optimizer-hint,
      .dsh-prompt-optimizer-hint[data-loading='true'] {
        opacity: 1; visibility: visible; transform: none; transition-delay: 0s;
      }
      .dsh-prompt-optimizer-hint[data-loading='true'] { transition: none; }
      @media (prefers-reduced-motion: reduce) {
        .dsh-prompt-optimizer-hint { transition: none; }
        .dsh-prompt-optimizer-quarter-layer { --dsh-po-quarter-duration: 1000ms; }
        .dsh-prompt-optimizer-button[data-loading='true'] .dsh-prompt-optimizer-star-small { animation-duration: 2400ms; }
        .dsh-prompt-optimizer-feedback,
        .dsh-prompt-optimizer-feedback[data-closing='true'] { animation: none; }
      }
    `

    function feedbackReducer(state, action) {
      switch (action.type) {
        case 'show':
          return {
            phase: 'visible',
            level: action.level,
            text: action.text,
            dismissAfter: action.dismissAfter,
            revision: state.revision + 1,
          }
        case 'hide':
          return state.phase === 'visible' ? { ...state, phase: 'closing' } : state
        case 'remove':
          return state.phase === 'closing' ? { ...state, phase: 'hidden' } : state
        case 'reset':
          return state.phase === 'hidden' ? state : { ...state, phase: 'hidden' }
        default:
          return state
      }
    }

    function OptimizePromptButton({
      sessionId, inputActions, locked, onActiveChange, useInput, useProjection, optimizePrompt, readDraftAttachments, contextMenus, t,
    }) {
      const input = useInput(state => state)
      const modelSelection = useProjection('modelSelection')
      const prefs = useSyncExternalStore(preferences.subscribe, preferences.getSnapshot, preferences.getSnapshot)
      const [loading, setLoading] = useState(() => {
        const job = optimizeJobs.get(sessionId)
        return job !== undefined && job.state === 'running'
      })
      const [hovering, setHovering] = useState(false)
      const [feedback, dispatchFeedback] = useReducer(feedbackReducer, {
        phase: 'hidden', level: 'success', text: '', dismissAfter: 0, revision: 0,
      })
      const latest = useRef({ input, locked, sessionId, inputActions, modelSelection, prefs })
      const feedbackSessionRef = useRef(sessionId)
      const selectionRequestRef = useRef(null)
      latest.current = { input, locked, sessionId, inputActions, modelSelection, prefs }
      useLayoutEffect(() => {
        // Keep the logo in its usual toolbar slot while loading. Reporting the
        // slot as active makes the host replace the composer toolbar with an
        // expanded activity layout, which moves the status to the far left.
        onActiveChange(false)
        return () => { onActiveChange(false) }
      }, [onActiveChange])

      const clearFeedback = useCallback(() => {
        dispatchFeedback({ type: 'hide' })
      }, [])
      const resetFeedback = useCallback(() => {
        dispatchFeedback({ type: 'reset' })
      }, [])
      const showFeedback = useCallback((level, text, autoDismissMs) => {
        const delay = autoDismissMs ?? (level === 'error' ? 9000 : 4200)
        dispatchFeedback({ type: 'show', level, text, dismissAfter: delay })
      }, [])

      useEffect(() => {
        if (feedback.phase !== 'visible') return
        const timer = setTimeout(() => { dispatchFeedback({ type: 'hide' }) }, feedback.dismissAfter)
        return () => { clearTimeout(timer) }
      }, [feedback.phase, feedback.dismissAfter, feedback.revision])

      useEffect(() => {
        if (feedback.phase !== 'closing') return
        const timer = setTimeout(() => { dispatchFeedback({ type: 'remove' }) }, FEEDBACK_EXIT_FALLBACK_MS)
        return () => { clearTimeout(timer) }
      }, [feedback.phase, feedback.revision])

      const handleFeedbackAnimationEnd = useCallback((event) => {
        if (event.target !== event.currentTarget) return
        if (event.animationName !== 'dsh-prompt-optimizer-feedback-out') return
        dispatchFeedback({ type: 'remove' })
      }, [])

      /*
       * Process a job only in the mounted component for its own session. Using
       * the current props here is important: when the user returns, the draft,
       * model, settings, and inputActions must be read from that fresh mount.
       */
      const syncJob = useCallback((forSessionId) => {
        if (latest.current.sessionId !== forSessionId) return
        const job = optimizeJobs.get(forSessionId)
        if (job === undefined) {
          setLoading(false)
          return
        }
        if (job.state === 'running') {
          setLoading(true)
          return
        }

        // Claim the settled job before validation so it is handled exactly once.
        optimizeJobs.delete(forSessionId)
        setLoading(false)
        const now = latest.current
        // A selection optimization can be started from the context menu while
        // the toolbar button is hidden, so only the button-owned whole-draft
        // flow depends on the button still being enabled.
        if (!now.prefs.showButton && job.source.selection === null) return
        const outcome = job.outcome
        if (outcome === undefined) return
        if (outcome.type === 'error') {
          const error = outcome.error
          const message = error instanceof Error ? error.message : String(error)
          if (typeof error?.draftAttachmentCode === 'string' && DRAFT_ATTACHMENT_ERROR_CODES.has(error.draftAttachmentCode)) {
            showFeedback('error', t(`error.${error.draftAttachmentCode}`, { message }), 9000)
            return
          }
          showFeedback('error', t('error.transport', { message }), 9000)
          return
        }

        const result = outcome.result
        if (!result.ok) {
          if (result.error?.code === 'gateway/cancelled') return
          showFeedback('error', t('error.transport', { message: result.error?.message ?? '' }), 9000)
          return
        }
        const value = result.value
        if (!value.ok) {
          const code = typeof value.code === 'string' && FAILURE_CODES.has(value.code) ? value.code : 'unknown'
          const message = value.message || ''
          const text = code === 'failed'
            ? t('error.failed', { message })
            : code === 'too-long' || code === 'empty-input'
              ? t(`error.${code}`, { max: MAX_PROMPT_CHARS })
              : code === 'image-invalid' || code === 'image-unavailable' || code === 'image-capability-unavailable'
                || code === 'attachment-invalid' || code === 'attachment-unavailable'
                || code === 'attachment-unsupported' || code === 'attachment-too-large'
                ? t(`error.${code}`, { message })
                : t(`error.${code}`)
          showFeedback('error', text)
          return
        }
        const source = job.source
        if (now.input.phase !== 'plain' || now.locked) {
          showFeedback('error', t('error.busy'), 9000)
          return
        }
        if ((source.usesCurrentModel && source.modelKnown && modelSignature(now.modelSelection) !== source.model)
          || !sameOptimizerModel(now.prefs.optimizerModel, source.optimizerModel)) {
          showFeedback('error', t('error.model-changed'))
          return
        }
        if (now.prefs.injectContext !== source.injectContext || now.prefs.parseFiles !== source.parseFiles) {
          showFeedback('error', t('error.settings-changed'))
          return
        }
        if (attachmentSignature(now.input) !== source.attachmentSignature) {
          showFeedback('error', t('error.attachments-changed'), 9000)
          return
        }
        // A remounted session may have a fresh input shell whose draftRev starts
        // over. In that case the unchanged draft text and attachments are the
        // available identity; within one live shell, draftRev still detects edits.
        const sameInputShell = now.inputActions === source.inputActions
        const sourceDraft = typeof source.draft === 'string' ? source.draft : source.text
        if (now.input.draft !== sourceDraft || (sameInputShell && now.input.draftRev !== source.draftRev)) {
          showFeedback('error', t('error.stale'), 9000)
          return
        }
        if (unsupportedDraft(now.input)) {
          showFeedback('error', t('error.references'), 9000)
          return
        }
        const selection = source.selection ?? null
        if (selection === null) {
          now.inputActions.setDraft(value.text)
        } else {
          applySelectionReplacement(now.inputActions, now.input, selection, value.text)
        }
        const usedContext = value.context?.messages > 0
        const usedImages = value.images?.count > 0
        const usedFiles = value.files?.count > 0
        const fileWarnings = usedFiles && typeof value.files.warnings === 'number' ? value.files.warnings : 0
        let successText
        if (selection !== null) {
          successText = t('successSelection')
          if (fileWarnings > 0) successText += ` ${t('successFileWarnings', { count: fileWarnings })}`
        } else if (usedFiles) {
          successText = t('successFiles')
          if (fileWarnings > 0) successText += ` ${t('successFileWarnings', { count: fileWarnings })}`
        } else if (usedImages) {
          successText = t(usedContext ? 'successContextImages' : 'successImages')
        } else {
          successText = usedContext
            ? t(value.context.truncated ? 'successContextTruncated' : 'successContext')
            : t('success')
        }
        showFeedback('success', successText, fileWarnings > 0 ? 9000 : undefined)
      }, [showFeedback, t])

      useEffect(() => {
        // A real session switch remounts this component. The identity check also
        // covers a reused component and keeps feedback belonging to the old session.
        if (feedbackSessionRef.current !== sessionId) {
          feedbackSessionRef.current = sessionId
          setHovering(false)
          clearFeedback()
        }
        const unsubscribe = subscribeOptimizeJob(sessionId, () => { syncJob(sessionId) })
        syncJob(sessionId)
        return unsubscribe
      }, [sessionId, syncJob, clearFeedback])

      const hasDraft = input.draft.trim() !== ''
      const hasUnsupported = unsupportedDraft(input)
      const tooLong = input.draft.length > MAX_PROMPT_CHARS
      const phaseBusy = input.phase !== 'plain'
      const blocked = locked || phaseBusy || !hasDraft || hasUnsupported || tooLong
      const hintText = prefs.hintText.trim() || t('action')
      let disabledHint = ''
      if (locked) disabledHint = t('hintLocked')
      else if (phaseBusy) disabledHint = t('hintBusy')
      else if (!hasDraft) disabledHint = t('hintEmpty')
      else if (hasUnsupported) disabledHint = t('hintReferences')
      else if (tooLong) disabledHint = t('hintTooLong', { max: MAX_PROMPT_CHARS })
      const accessibleLabel = loading ? t('stop') : blocked ? `${hintText}：${disabledHint}` : hintText

      /*
       * Start one optimization. A null requestedSelection reads the live
       * composer selection for the logo entry; the context menu passes the
       * selection it captured when it opened. No usable selection keeps the
       * original whole-draft behavior.
       */
      const launchOptimization = useCallback((requestedSelection) => {
        const before = latest.current
        const activeSessionId = before.sessionId
        if (optimizeJobs.has(activeSessionId)) return false
        if (before.locked || before.input.phase !== 'plain' || before.input.draft.trim() === ''
          || unsupportedDraft(before.input) || before.input.draft.length > MAX_PROMPT_CHARS) return false
        let selection = null
        if (requestedSelection === null || requestedSelection === undefined) {
          selection = captureComposerSelection(before.inputActions, before.input)
        } else {
          selection = normalizeRequestedSelection(requestedSelection, before.input)
          if (selection === null) return false
        }
        const source = {
          text: selection === null ? before.input.draft : selection.text,
          draft: before.input.draft,
          draftRev: before.input.draftRev,
          selection,
          inputActions: before.inputActions,
          attachmentIds: [...before.input.attachmentIds],
          modelKnown: before.modelSelection !== undefined,
          model: modelSignature(before.modelSelection),
          optimizerModel: before.prefs.optimizerModel,
          usesCurrentModel: before.prefs.optimizerModel === null,
          injectContext: before.prefs.injectContext,
          parseFiles: before.prefs.parseFiles,
          attachmentSignature: attachmentSignature(before.input),
        }
        const job = {
          sessionId: activeSessionId,
          controller: new AbortController(),
          state: 'running',
          outcome: undefined,
          source,
        }
        optimizeJobs.set(activeSessionId, job)
        resetFeedback()
        notifyOptimizeJob(activeSessionId)
        void (async () => {
          let outcome
          try {
            const sourceAttachments = await readDraftAttachments(
              source.attachmentIds,
              source.parseFiles,
              job.controller.signal,
            )
            if (optimizeJobs.get(activeSessionId) !== job) return
            const result = await optimizePrompt({
              sessionId: activeSessionId,
              text: source.text,
              longThinking: before.prefs.longThinking,
              modelOverride: source.optimizerModel === null ? null : { ...source.optimizerModel },
              injectContext: source.injectContext,
              images: sourceAttachments.images,
              files: sourceAttachments.files,
            }, job.controller.signal)
            if (optimizeJobs.get(activeSessionId) !== job) return
            outcome = { type: 'result', result }
          } catch (error) {
            if (optimizeJobs.get(activeSessionId) !== job) return
            outcome = { type: 'error', error }
          }
          if (optimizeJobs.get(activeSessionId) !== job) return
          job.outcome = outcome
          job.state = 'settled'
          notifyOptimizeJob(activeSessionId)
        })()
        return true
      }, [optimizePrompt, readDraftAttachments, resetFeedback])

      const onClick = useCallback(async () => {
        const before = latest.current
        const activeSessionId = before.sessionId
        const currentJob = optimizeJobs.get(activeSessionId)
        if (loading || currentJob?.state === 'running') {
          if (currentJob !== undefined) {
            // Cancel removes ownership first so a rejected request cannot
            // settle the job after the user has explicitly cancelled it.
            optimizeJobs.delete(activeSessionId)
            currentJob.controller.abort()
            notifyOptimizeJob(activeSessionId)
            resetFeedback()
          } else {
            setLoading(false)
          }
          return
        }
        if (currentJob?.state === 'settled') {
          syncJob(activeSessionId)
          return
        }
        if (!before.prefs.showButton) return
        launchOptimization(null)
      }, [loading, launchOptimization, resetFeedback, syncJob])

      selectionRequestRef.current = (selection) => { launchOptimization(selection) }

      useEffect(() => {
        const handler = (selection) => { selectionRequestRef.current?.(selection) }
        selectionOptimizeRequests.set(sessionId, handler)
        return () => {
          if (selectionOptimizeRequests.get(sessionId) === handler) selectionOptimizeRequests.delete(sessionId)
        }
      }, [sessionId])

      /*
       * The composer is a contenteditable Lexical surface, so its native
       * context menu cannot host plugin entries. Open the shared DSH context
       * menu for the composer and let the contribution below reproduce every
       * original editing row (undo, redo, cut, copy, paste, select all) plus
       * the 划词优化 row; only 划词优化 depends on a text selection.
       */
      useEffect(() => {
        if (contextMenus === undefined || contextMenus === null || typeof contextMenus.open !== 'function') return undefined
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined
        const handleContextMenu = (event) => {
          if (event === null || typeof event !== 'object' || event.defaultPrevented === true) return
          let composer = event.target
          if (composer !== null && composer !== undefined && typeof composer.closest !== 'function') {
            composer = composer.parentElement
          }
          if (composer === null || composer === undefined || typeof composer.closest !== 'function') return
          if (composer.closest('[data-composer-input]') === null) return
          const now = latest.current
          const selection = captureComposerSelection(now.inputActions, now.input)
          const dom = readDomComposerSelection()
          const hasDomSelection = dom === null
            ? selection !== null
            : dom.active && dom.inComposer && dom.text !== ''
          const editable = composer.isContentEditable === true
          let canUndo = false
          let canRedo = false
          if (editable && typeof document.queryCommandEnabled === 'function') {
            try { canUndo = document.queryCommandEnabled('undo') === true } catch (_error) { canUndo = false }
            try { canRedo = document.queryCommandEnabled('redo') === true } catch (_error) { canRedo = false }
          }
          const value = {
            sessionId: now.sessionId,
            hasSelection: selection !== null,
            selection: selection === null ? null : {
              start: selection.start,
              end: selection.end,
              text: selection.text,
              draftRev: selection.draftRev,
              detect: selection.detect !== false,
            },
            editable,
            editFlags: {
              undo: editable && canUndo,
              redo: editable && canRedo,
              cut: editable && hasDomSelection,
              copy: hasDomSelection,
              paste: editable,
              selectAll: editable,
            },
          }
          let x = Number.isFinite(event.clientX) ? event.clientX : 0
          let y = Number.isFinite(event.clientY) ? event.clientY : 0
          if (x === 0 && y === 0 && typeof composer.getBoundingClientRect === 'function') {
            const rect = composer.getBoundingClientRect()
            x = rect.left + 16
            y = rect.bottom
          }
          event.preventDefault()
          contextMenus.open({ kind: SELECTION_MENU_TARGET, value }, { x, y })
        }
        document.addEventListener('contextmenu', handleContextMenu, true)
        return () => { document.removeEventListener('contextmenu', handleContextMenu, true) }
      }, [contextMenus])

      if (!prefs.showButton) return null

      return h('div', {
        className: 'dsh-prompt-optimizer-root',
        'data-prompt-optimizer': '',
        'data-loading': loading ? 'true' : 'false',
        onMouseEnter: () => { setHovering(true) },
        onMouseLeave: () => { setHovering(false) },
      },
        h('style', null, styles),
        feedback.phase === 'hidden' ? null : h('div', {
          className: 'dsh-prompt-optimizer-feedback',
          'data-level': feedback.level,
          'data-closing': feedback.phase === 'closing' ? 'true' : undefined,
          role: feedback.level === 'error' ? 'alert' : 'status',
          'aria-live': feedback.level === 'error' ? 'assertive' : 'polite',
          'aria-hidden': feedback.phase === 'closing' ? 'true' : undefined,
          onAnimationEnd: handleFeedbackAnimationEnd,
        }, feedback.text),
        h('button', {
          type: 'button',
          className: 'dsh-prompt-optimizer-button',
          'aria-label': accessibleLabel,
          'aria-description': loading ? t('busy') : !blocked ? t('hintReady') : undefined,
          'aria-busy': loading ? 'true' : undefined,
          'aria-disabled': !loading && blocked ? 'true' : undefined,
          'data-loading': loading ? 'true' : 'false',
          onMouseDown: event => event.preventDefault(),
          onClick,
        },
        h(SparkleIcon, { loading })),
        loading ? h('span', {
          className: 'dsh-prompt-optimizer-hint',
          'data-loading': 'true',
          'aria-hidden': 'true',
        }, hovering ? t('stop') : t('busy')) : null,
        !loading && prefs.showHint && feedback.phase === 'hidden' ? h('span', {
          className: 'dsh-prompt-optimizer-hint',
          'aria-hidden': 'true',
        },
        h('span', null, hintText),
        blocked ? h('span', { className: 'dsh-prompt-optimizer-hint-reason' }, disabledHint) : null) : null)
    }

    const settingsStyles = `
      .dsh-po-settings { display: flex; flex-direction: column; gap: 28px; width: 100%; min-width: 0; padding: 8px 0; color: var(--dsw-alias-label-primary); }
      .dsh-po-settings-header { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
      .dsh-po-settings-title { margin: 0; font-size: 18px; line-height: 28px; font-weight: 500; }
      .dsh-po-settings-lead { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dsh-po-settings-group { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
      .dsh-po-settings-group-title { margin: 0; font-size: 13px; line-height: 22px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .dsh-po-settings-card { min-width: 0; padding: 0 16px; border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l1)); border-radius: var(--dsw-radius-xl, 14px); background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1)); }
      .dsh-po-settings-row { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 16px 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
      .dsh-po-settings-row:last-child { border-bottom: 0; }
      .dsh-po-settings-row-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
      label.dsh-po-settings-row-text { cursor: pointer; }
      .dsh-po-settings-row-title { font-size: 14px; line-height: 22px; font-weight: 400; color: var(--dsw-alias-label-primary); }
      .dsh-po-settings-row-desc { font-size: 12px; line-height: 18px; font-weight: 400; color: var(--dsw-alias-label-tertiary); }
      .dsh-po-switch { box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; corner-shape: round; background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); cursor: pointer; }
      .dsh-po-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
      .dsh-po-switch:disabled { cursor: default; opacity: 0.5; }
      .dsh-po-switch:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
      .dsh-po-switch-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-switch-thumb, var(--dsw-alias-label-primary)); transition: transform 120ms ease; }
      .dsh-po-switch[aria-checked='true'] .dsh-po-switch-thumb { transform: translateX(16px); background: var(--dsw-alias-label-primary-foreground, #fff); }
      .dsh-po-settings-row--stacked { align-items: stretch; flex-direction: column; gap: 12px; }
      .dsh-po-settings-row--stacked .dsh-po-settings-row-text { flex: none; width: 100%; }
      .dsh-po-hint-controls { display: flex; flex-direction: column; align-items: stretch; gap: 8px; width: 100%; min-width: 0; }
      .dsh-po-hint-input { box-sizing: border-box; display: block; width: 100%; min-height: 40px; max-height: 200px; padding: 8px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 22px; resize: none; outline: none; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; overflow-y: auto; }
      .dsh-po-hint-input::placeholder { color: var(--dsw-alias-label-tertiary); }
      .dsh-po-hint-input:disabled { opacity: 0.5; cursor: default; }
      .dsh-po-hint-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .dsh-po-hint-footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-width: 0; }
      .dsh-po-hint-note { flex: 1; min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
      .dsh-po-reset { flex: none; height: 28px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; white-space: nowrap; }
      .dsh-po-reset:hover:not(:disabled) { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); }
      .dsh-po-reset:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .dsh-po-reset:disabled { opacity: 0.45; cursor: default; }
      .dsh-po-model-picker { position: relative; display: flex; align-items: center; flex: 0 1 240px; min-width: 170px; max-width: 55%; }
      .dsh-po-model-trigger { box-sizing: border-box; width: 100%; height: 36px; padding: 0 32px 0 12px; border: 1px solid transparent; border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 22px; text-align: left; cursor: pointer; }
      .dsh-po-model-trigger-label { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      @media (hover: hover) {
        .dsh-po-model-trigger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      }
      .dsh-po-model-trigger[aria-expanded='true'] { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-po-model-trigger:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
      .dsh-po-model-trigger:disabled { opacity: 0.5; cursor: default; }
      .dsh-po-select-chevron { position: absolute; right: 10px; top: 50%; display: block; flex: none; color: var(--dsw-alias-label-secondary); transform: translateY(-50%); pointer-events: none; transition: transform 120ms ease; }
      .dsh-po-model-trigger[aria-expanded='true'] + .dsh-po-select-chevron { transform: translateY(-50%) rotate(180deg); }
      .dsh-po-model-menu { box-sizing: border-box; position: fixed; z-index: 1100; display: flex; flex-direction: column; gap: 2px; padding: 4px; overflow-y: auto; overscroll-behavior: contain; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-lg, 12px); background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-overlay)); backdrop-filter: var(--dsw-menu-backdrop-filter, none); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-prominent, 0 8px 28px rgba(0, 0, 0, 0.32)); --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2); --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2); }
      .dsh-po-model-menu::-webkit-scrollbar { width: 8px; height: 8px; }
      .dsh-po-model-menu::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2); }
      .dsh-po-model-group { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .dsh-po-model-group + .dsh-po-model-group { margin-top: 2px; padding-top: 4px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
      .dsh-po-model-group-label { padding: 6px 10px 4px; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; font-weight: 500; }
      .dsh-po-model-option { box-sizing: border-box; width: 100%; min-height: 34px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 10px; border: 0; border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; font-weight: 400; text-align: left; cursor: pointer; }
      .dsh-po-model-option:hover, .dsh-po-model-option[data-active='true'] { background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-po-model-option[aria-selected='true'] { font-weight: 500; }
      .dsh-po-model-option:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
      .dsh-po-model-option-label { flex: 1; min-width: 0; overflow-wrap: anywhere; }
      .dsh-po-model-check { display: block; flex: none; color: var(--dsw-alias-brand-primary); }
      .dsh-po-model-note { margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
      .dsh-po-model-note--error { color: var(--dsw-alias-state-error-primary); }
      .dsh-po-model-retry { margin-left: 4px; padding: 0 2px; border: 0; background: transparent; color: var(--dsw-alias-link, var(--dsw-alias-brand-primary)); font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; text-decoration: underline; }
      .dsh-po-model-retry:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      @media (max-width: 767px) {
        .dsh-po-settings-row { flex-wrap: wrap; gap: 12px; }
        .dsh-po-model-picker { flex: 1 1 100%; width: 100%; max-width: none; }
      }
      @media (prefers-reduced-motion: reduce) {
        .dsh-po-switch-thumb { transition: none; }
        .dsh-po-select-chevron { transition: none; }
      }
    `

    function SettingsSwitch({ checked, onChange, label, disabled = false }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        className: 'dsh-po-switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        disabled,
        onClick: () => { onChange(!checked) },
      }, h('span', { className: 'dsh-po-switch-thumb' }))
    }

    function SettingsSwitchRow({ title, description, checked, onChange, disabled = false }) {
      return h('div', { className: 'dsh-po-settings-row' },
        h('div', { className: 'dsh-po-settings-row-text' },
          h('div', { className: 'dsh-po-settings-row-title' }, title),
          h('div', { className: 'dsh-po-settings-row-desc' }, description)),
        h(SettingsSwitch, { checked, onChange, label: title, disabled }))
    }

    function OptimizerModelRow({ t, value, onChange, loadModelCatalog }) {
      const id = useId()
      const listId = `${id}-model-list`
      const descriptionId = `${id}-model-desc`
      const labelId = `${id}-model-label`
      const triggerId = `${id}-model`
      const [catalog, setCatalog] = useState({ status: 'loading', groups: [], failureCount: 0, error: null })
      const [attempt, setAttempt] = useState(0)
      const [open, setOpen] = useState(false)
      const [activeIndex, setActiveIndex] = useState(0)
      const [menuPosition, setMenuPosition] = useState(null)
      const triggerRef = useRef(null)
      const menuRef = useRef(null)

      useEffect(() => {
        let active = true
        setCatalog(state => ({ ...state, status: 'loading', error: null }))
        Promise.resolve()
          .then(loadModelCatalog)
          .then((next) => {
            if (active) setCatalog({ status: 'ready', groups: next.groups, failureCount: next.failureCount, error: null })
          }, (error) => {
            if (active) {
              setCatalog(state => ({
                ...state,
                status: 'error',
                error: error instanceof Error ? error.message : String(error),
              }))
            }
          })
        return () => { active = false }
      }, [attempt, loadModelCatalog])

      const listedGroup = value === null ? undefined : catalog.groups.find(group => group.id === value.provider)
      const listedModel = listedGroup?.models.find(model => model.id === value.model) ?? null
      const listed = listedModel !== null
      const selectedLabel = value === null
        ? t('settings.model.defaultOption')
        : listedModel !== null
          ? listedModel.name
          : catalog.status === 'ready'
            ? t('settings.model.notListed', { provider: value.provider, model: value.model })
            : `${value.provider} / ${value.model}`

      const flatOptions = []
      const sections = []
      let nextIndex = 0
      const topOptions = [{ choice: null, label: t('settings.model.defaultOption'), index: nextIndex++ }]
      if (value !== null && !listed) {
        topOptions.push({
          choice: value,
          label: catalog.status === 'ready'
            ? t('settings.model.notListed', { provider: value.provider, model: value.model })
            : `${value.provider} / ${value.model}`,
          index: nextIndex++,
        })
      }
      flatOptions.push(...topOptions)
      for (const group of catalog.groups) {
        const options = group.models.map(model => ({
          choice: { provider: group.id, model: model.id },
          label: model.name,
          index: nextIndex++,
        }))
        if (options.length === 0) continue
        flatOptions.push(...options)
        sections.push({ key: group.id, label: group.name, options })
      }
      const selectedIndex = flatOptions.findIndex(option => sameOptimizerModel(option.choice, value))
      const safeActiveIndex = Math.min(Math.max(activeIndex, 0), Math.max(flatOptions.length - 1, 0))
      const activeOption = flatOptions[safeActiveIndex]
      const busy = catalog.status === 'loading' && catalog.groups.length === 0
      const positioned = menuPosition !== null

      const positionMenu = useCallback(() => {
        const trigger = triggerRef.current
        if (trigger === null) return
        const rect = trigger.getBoundingClientRect()
        const gap = 6
        const edge = 12
        const width = Math.min(Math.max(rect.width, 320), Math.max(160, window.innerWidth - edge * 2))
        const left = Math.min(
          Math.max(rect.right - width, edge),
          Math.max(edge, window.innerWidth - edge - width),
        )
        const spaceBelow = window.innerHeight - rect.bottom - gap - edge
        const spaceAbove = rect.top - gap - edge
        const below = spaceBelow >= 220 || spaceBelow >= spaceAbove
        const maxHeight = Math.max(120, Math.min(340, below ? spaceBelow : spaceAbove))
        const next = below
          ? { left, top: rect.bottom + gap, width, maxHeight }
          : { left, bottom: window.innerHeight - rect.top + gap, width, maxHeight }
        setMenuPosition((previous) => {
          if (previous !== null && previous.left === next.left && previous.top === next.top
            && previous.bottom === next.bottom && previous.width === next.width
            && previous.maxHeight === next.maxHeight) return previous
          return next
        })
      }, [])

      useLayoutEffect(() => {
        if (!open) return
        positionMenu()
        window.addEventListener('resize', positionMenu)
        window.addEventListener('scroll', positionMenu, true)
        return () => {
          window.removeEventListener('resize', positionMenu)
          window.removeEventListener('scroll', positionMenu, true)
        }
      }, [open, positionMenu])

      useEffect(() => {
        if (!open) return
        const closeOnOutsidePress = (event) => {
          const target = event.target
          if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
          setOpen(false)
          setMenuPosition(null)
        }
        const closeOnEscape = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          setMenuPosition(null)
        }
        const closeOnWindowBlur = () => {
          setOpen(false)
          setMenuPosition(null)
        }
        window.addEventListener('mousedown', closeOnOutsidePress, true)
        document.addEventListener('keydown', closeOnEscape, true)
        window.addEventListener('blur', closeOnWindowBlur)
        return () => {
          window.removeEventListener('mousedown', closeOnOutsidePress, true)
          document.removeEventListener('keydown', closeOnEscape, true)
          window.removeEventListener('blur', closeOnWindowBlur)
        }
      }, [open])

      useEffect(() => {
        if (!open || !positioned || activeOption === undefined) return
        const item = document.getElementById(`${listId}-option-${activeOption.index}`)
        if (item !== null && typeof item.scrollIntoView === 'function') item.scrollIntoView({ block: 'nearest' })
      }, [open, positioned, activeOption?.index, listId])

      const closeMenu = (restoreFocus = false) => {
        setOpen(false)
        setMenuPosition(null)
        if (restoreFocus) triggerRef.current?.focus()
      }
      const chooseOption = (option) => {
        closeMenu(true)
        onChange(option.choice)
      }
      const toggleMenu = () => {
        if (busy) return
        if (open) {
          closeMenu()
          return
        }
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
        setMenuPosition(null)
        setOpen(true)
      }
      const handleTriggerKeyDown = (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return
        if (!open) {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          setActiveIndex(event.key === 'ArrowDown'
            ? (selectedIndex >= 0 ? selectedIndex : 0)
            : (selectedIndex >= 0 ? selectedIndex : flatOptions.length - 1))
          setMenuPosition(null)
          setOpen(true)
          return
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          setActiveIndex(Math.min(safeActiveIndex + 1, flatOptions.length - 1))
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          setActiveIndex(Math.max(safeActiveIndex - 1, 0))
        } else if (event.key === 'Home') {
          event.preventDefault()
          setActiveIndex(0)
        } else if (event.key === 'End') {
          event.preventDefault()
          setActiveIndex(flatOptions.length - 1)
        } else if (event.key === 'Enter' || event.key === ' ') {
          if (activeOption !== undefined) {
            event.preventDefault()
            chooseOption(activeOption)
          }
        } else if (event.key === 'Tab') {
          closeMenu()
        }
      }

      const renderOption = option => h('button', {
        key: `option:${option.choice === null ? 'default' : `${option.choice.provider}:${option.choice.model}`}`,
        id: `${listId}-option-${option.index}`,
        type: 'button',
        role: 'option',
        tabIndex: -1,
        className: 'dsh-po-model-option',
        'aria-selected': sameOptimizerModel(option.choice, value) ? 'true' : 'false',
        'data-active': option.index === safeActiveIndex ? 'true' : 'false',
        onMouseEnter: () => { setActiveIndex(option.index) },
        onMouseDown: event => { event.preventDefault() },
        onClick: () => { chooseOption(option) },
      },
      h('span', { className: 'dsh-po-model-option-label' }, option.label),
      sameOptimizerModel(option.choice, value) ? h(CheckIcon) : null)

      return h('div', { className: 'dsh-po-settings-row dsh-po-model-row' },
        h('div', { className: 'dsh-po-settings-row-text' },
          h('label', { id: labelId, className: 'dsh-po-settings-row-title', htmlFor: triggerId }, t('settings.model.label')),
          h('div', { className: 'dsh-po-settings-row-desc', id: descriptionId }, t('settings.model.description')),
          catalog.status === 'loading'
            ? h('div', { className: 'dsh-po-model-note', role: 'status' }, t('settings.model.loading'))
            : null,
          catalog.status === 'error'
            ? h('div', { className: 'dsh-po-model-note dsh-po-model-note--error', role: 'alert' },
              t('settings.model.loadFailed', { message: catalog.error }),
              ' ',
              h('button', {
                type: 'button',
                className: 'dsh-po-model-retry',
                onClick: () => { setAttempt(n => n + 1) },
              }, t('settings.model.retry')))
            : null,
          catalog.status === 'ready' && catalog.failureCount > 0
            ? h('div', { className: 'dsh-po-model-note', role: 'status' },
              t('settings.model.partial', { count: catalog.failureCount }))
            : null,
          catalog.status === 'ready' && value !== null && !listed
            ? h('div', { className: 'dsh-po-model-note dsh-po-model-note--error', role: 'alert' }, t('settings.model.missing'))
            : null),
        h('div', { className: 'dsh-po-model-picker' },
          h('button', {
            ref: triggerRef,
            id: triggerId,
            type: 'button',
            role: 'combobox',
            className: 'dsh-po-model-trigger',
            disabled: busy,
            'aria-haspopup': 'listbox',
            'aria-autocomplete': 'none',
            'aria-expanded': open ? 'true' : 'false',
            'aria-controls': open && positioned ? listId : undefined,
            'aria-activedescendant': open && positioned && activeOption !== undefined
              ? `${listId}-option-${activeOption.index}`
              : undefined,
            'aria-describedby': descriptionId,
            onClick: toggleMenu,
            onKeyDown: handleTriggerKeyDown,
          }, h('span', { className: 'dsh-po-model-trigger-label' }, selectedLabel)),
          h(ChevronIcon),
          open && positioned ? createPortal(h('div', {
            ref: menuRef,
            id: listId,
            role: 'listbox',
            tabIndex: -1,
            className: 'dsh-po-model-menu',
            'aria-labelledby': labelId,
            style: menuPosition,
          },
          h(React.Fragment, { key: 'default-options' }, topOptions.map(renderOption)),
          sections.map(section => h('div', {
            key: `provider:${section.key}`,
            className: 'dsh-po-model-group',
            role: 'group',
            'aria-label': section.label,
          },
          h('div', { className: 'dsh-po-model-group-label' }, section.label),
          section.options.map(renderOption)))), document.body) : null))
    }

    function PromptOptimizerSettings({ t, loadModelCatalog }) {
      const prefs = useSyncExternalStore(preferences.subscribe, preferences.getSnapshot, preferences.getSnapshot)
      const id = useId()
      const hintInputRef = useRef(null)
      const hintInputId = `${id}-hint`
      const hintTextEnabled = prefs.showButton && prefs.showHint
      const hintButtonNote = prefs.showButton ? '' : ` ${t('settings.hint.requiresButton')}`
      const hintTextNote = prefs.showButton
        ? (prefs.showHint ? '' : ` ${t('settings.hint.requiresHover')}`)
        : ` ${t('settings.hint.requiresButton')}`
      const resizeHintInput = useCallback(() => {
        const field = hintInputRef.current
        if (field === null) return
        field.style.height = 'auto'
        const border = field.offsetHeight - field.clientHeight
        const nextHeight = Math.min(
          Math.max(field.scrollHeight + border, HINT_TEXTAREA_MIN_HEIGHT),
          HINT_TEXTAREA_MAX_HEIGHT,
        )
        field.style.height = `${nextHeight}px`
      }, [])
      useLayoutEffect(() => {
        resizeHintInput()
        const field = hintInputRef.current
        if (field === null || typeof ResizeObserver === 'undefined') return
        let width = field.clientWidth
        const observer = new ResizeObserver(() => {
          if (field.clientWidth === width) return
          width = field.clientWidth
          resizeHintInput()
        })
        observer.observe(field)
        return () => { observer.disconnect() }
      }, [prefs.hintText, hintTextEnabled, resizeHintInput])
      return h('div', { className: 'dsh-po-settings' },
        h('style', null, settingsStyles),
        h('header', { className: 'dsh-po-settings-header' },
          h('h2', { className: 'dsh-po-settings-title' }, t('settings.title')),
          h('p', { className: 'dsh-po-settings-lead' }, t('settings.lead'))),
        h('section', { className: 'dsh-po-settings-group', 'aria-labelledby': `${id}-model-group` },
          h('h3', { id: `${id}-model-group`, className: 'dsh-po-settings-group-title' }, t('settings.model.group')),
          h('div', { className: 'dsh-po-settings-card' },
            h(OptimizerModelRow, {
              t,
              value: prefs.optimizerModel,
              onChange: next => preferences.update({ optimizerModel: next }),
              loadModelCatalog,
            }))),
        h('section', { className: 'dsh-po-settings-group', 'aria-labelledby': `${id}-context` },
          h('h3', { id: `${id}-context`, className: 'dsh-po-settings-group-title' }, t('settings.context.group')),
          h('div', { className: 'dsh-po-settings-card' },
            h(SettingsSwitchRow, {
              title: t('settings.context.label'),
              description: t('settings.context.description'),
              checked: prefs.injectContext,
              onChange: next => preferences.update({ injectContext: next }),
            }))),
        h('section', { className: 'dsh-po-settings-group', 'aria-labelledby': `${id}-files` },
          h('h3', { id: `${id}-files`, className: 'dsh-po-settings-group-title' }, t('settings.files.group')),
          h('div', { className: 'dsh-po-settings-card' },
            h(SettingsSwitchRow, {
              title: t('settings.files.label'),
              description: t('settings.files.description'),
              checked: prefs.parseFiles,
              onChange: next => preferences.update({ parseFiles: next }),
            }))),
        h('section', { className: 'dsh-po-settings-group', 'aria-labelledby': `${id}-long` },
          h('h3', { id: `${id}-long`, className: 'dsh-po-settings-group-title' }, t('settings.longThinking.group')),
          h('div', { className: 'dsh-po-settings-card' },
            h(SettingsSwitchRow, {
              title: t('settings.longThinking.label'),
              description: t('settings.longThinking.description'),
              checked: prefs.longThinking,
              onChange: next => preferences.update({ longThinking: next }),
            }))),
        h('section', { className: 'dsh-po-settings-group', 'aria-labelledby': `${id}-hint-group` },
          h('h3', { id: `${id}-hint-group`, className: 'dsh-po-settings-group-title' }, t('settings.hint.group')),
          h('div', { className: 'dsh-po-settings-card' },
            h(SettingsSwitchRow, {
              title: t('settings.hint.showButton'),
              description: t('settings.hint.showButtonDescription'),
              checked: prefs.showButton,
              onChange: next => preferences.update({ showButton: next }),
            }),
            h(SettingsSwitchRow, {
              title: t('settings.hint.showHint'),
              description: `${t('settings.hint.showHintDescription')}${hintButtonNote}`,
              checked: prefs.showHint,
              onChange: next => preferences.update({ showHint: next }),
              disabled: !prefs.showButton,
            }),
            h('div', { className: 'dsh-po-settings-row dsh-po-settings-row--stacked' },
              h('div', { className: 'dsh-po-settings-row-text' },
                h('label', { className: 'dsh-po-settings-row-title', htmlFor: hintInputId }, t('settings.hint.text')),
                h('div', { className: 'dsh-po-settings-row-desc', id: `${id}-hint-desc` },
                  `${t('settings.hint.textDescription')}${hintTextNote}`)),
              h('div', { className: 'dsh-po-hint-controls' },
                h('textarea', {
                  ref: hintInputRef,
                  id: hintInputId,
                  className: 'dsh-po-hint-input',
                  rows: 1,
                  value: prefs.hintText,
                  placeholder: t('action'),
                  disabled: !hintTextEnabled,
                  'aria-describedby': `${id}-hint-desc ${id}-hint-note`,
                  onChange: event => preferences.update({ hintText: event.target.value }),
                }),
                h('div', { className: 'dsh-po-hint-footer' },
                  h('span', { className: 'dsh-po-hint-note', id: `${id}-hint-note` }, t('settings.hint.lengthWarning')),
                  h('button', {
                    type: 'button',
                    className: 'dsh-po-reset',
                    disabled: prefs.hintText === '' || !hintTextEnabled,
                    onClick: () => preferences.update({ hintText: '' }),
                  }, t('settings.hint.reset'))))))))
    }

    function SettingsSectionIcon({ size = 16 }) {
      return h(SparkleIcon, { size })
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      async apply(ctx) {
        const disposeRemote = await ctx.remote.$mount(contribution)
        const ui = ctx.inject(['remote.promptOptimizer', 'slots', 'locale'], (scope) => {
          scope.effect(() => scope.locale.register(NS, { zh, en }))
          scope.effect(() => () => { cancelAllOptimizeJobs() })
          const optimizePrompt = (request, signal) => scope.remote.promptOptimizer.optimize(request, signal)
          const readDraftAttachments = async (attachmentIds, parseFiles, signal) => {
            if (!Array.isArray(attachmentIds) || attachmentIds.length === 0) return { images: [], files: [] }
            if (signal?.aborted) throw signal.reason ?? new Error('Optimization cancelled')
            const conversation = scope.get('conversation')
            if (conversation === undefined || conversation === null
              || typeof conversation.resolveDraftAttachments !== 'function'
              || typeof conversation.serializeDraftAttachments !== 'function') {
              throw draftAttachmentError('attachment-unavailable', 'The client attachment service is unavailable.')
            }
            let descriptors
            try {
              descriptors = conversation.resolveDraftAttachments(attachmentIds)
            } catch (error) {
              throw draftAttachmentError('attachment-invalid', error instanceof Error ? error.message : String(error))
            }
            if (!Array.isArray(descriptors) || descriptors.length !== attachmentIds.length) {
              throw draftAttachmentError('attachment-invalid', 'One or more draft attachments are no longer available.')
            }
            const imageDescriptors = []
            const fileDescriptors = []
            for (const descriptor of descriptors) {
              if (descriptor?.kind === 'image') imageDescriptors.push(descriptor)
              else if (descriptor?.kind === 'file') {
                if (isUnsupportedImageAttachment(descriptor)) {
                  throw draftAttachmentError('image-unsupported', 'The draft contains an image whose format is not supported.')
                }
                fileDescriptors.push(descriptor)
              }
              else if (isUnsupportedImageAttachment(descriptor)) {
                throw draftAttachmentError('image-unsupported', 'The draft contains an image whose format is not supported.')
              } else {
                throw draftAttachmentError('attachment-invalid', 'The draft contains an unknown attachment kind.')
              }
            }
            if (fileDescriptors.length > 0 && parseFiles !== true) {
              throw draftAttachmentError(
                'attachment-disabled',
                `The draft has ${fileDescriptors.length} file attachment(s) that are not enabled for parsing.`,
              )
            }
            let images = []
            if (imageDescriptors.length > 0) {
              let serialized
              try {
                serialized = await conversation.serializeDraftAttachments(imageDescriptors.map(image => image.id))
              } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                throw draftAttachmentError(
                  error?.name === 'UnsupportedImageMediaTypeError' ? 'image-unsupported' : 'image-invalid',
                  message,
                )
              }
              if (signal?.aborted) throw signal.reason ?? new Error('Optimization cancelled')
              const payloads = Array.isArray(serialized?.attachments) ? serialized.attachments : []
              if (payloads.length !== imageDescriptors.length) {
                throw draftAttachmentError('image-invalid', 'The client could not encode every attached image.')
              }
              images = payloads.map((attachment) => {
                if (attachment === null || typeof attachment !== 'object' || attachment.type !== 'image'
                  || typeof attachment.mediaType !== 'string' || typeof attachment.data !== 'string'
                  || attachment.data === '') {
                  throw draftAttachmentError('image-invalid', 'The client returned an invalid image payload.')
                }
                if (!IMAGE_MEDIA_TYPES.has(attachment.mediaType)) {
                  throw draftAttachmentError('image-unsupported', 'The attachment has an unsupported image format.')
                }
                return {
                  mediaType: attachment.mediaType,
                  data: attachment.data,
                  ...(typeof attachment.name === 'string' && attachment.name !== '' ? { name: attachment.name } : {}),
                }
              })
            }
            const files = []
            if (fileDescriptors.length > 0) {
              const uploadsStore = conversation.fileUploads
              if (uploadsStore === undefined || uploadsStore === null || typeof uploadsStore.getSnapshot !== 'function') {
                throw draftAttachmentError('attachment-unavailable', 'The client file upload state is unavailable.')
              }
              const snapshotUploads = () => {
                const value = uploadsStore.getSnapshot()
                if (value === null || typeof value !== 'object') {
                  throw draftAttachmentError('attachment-unavailable', 'The client file upload state is unavailable.')
                }
                return value
              }
              let uploads = snapshotUploads()
              const waitUntil = Date.now() + 15000
              while (fileDescriptors.some(descriptor => uploads[descriptor.id]?.status === 'uploading')) {
                if (signal?.aborted) throw signal.reason ?? new Error('Optimization cancelled')
                if (Date.now() >= waitUntil) {
                  throw draftAttachmentError('attachment-invalid', 'One or more file attachments are still uploading. Wait for the upload to finish and try again.')
                }
                await new Promise((resolve) => { setTimeout(resolve, 150) })
                uploads = snapshotUploads()
              }
              if (signal?.aborted) throw signal.reason ?? new Error('Optimization cancelled')
              for (const descriptor of fileDescriptors) {
                const upload = uploads[descriptor.id]
                const name = typeof descriptor.file?.name === 'string' && descriptor.file.name !== ''
                  ? descriptor.file.name
                  : 'attachment'
                if (upload === undefined) {
                  throw draftAttachmentError('attachment-invalid', `File attachment "${name}" is not available for upload.`)
                }
                if (upload.status === 'error') {
                  throw draftAttachmentError('attachment-invalid', `File attachment "${name}" could not be uploaded: ${upload.message || upload.reason || 'unknown error'}`)
                }
                if (upload.status !== 'ready' || typeof upload.receiptId !== 'string' || upload.receiptId === '') {
                  throw draftAttachmentError('attachment-invalid', `File attachment "${name}" is not ready for parsing.`)
                }
                files.push({ receiptId: upload.receiptId })
              }
            }
            return { images, files }
          }
          const loadModelCatalog = async () => {
            const api = scope.get('remote.models') ?? scope.remote.models
            if (api === undefined || api === null || typeof api.catalog !== 'function') {
              throw new Error('The model catalog is unavailable in this client.')
            }
            const response = await api.catalog()
            if (response?.ok !== true) {
              throw new Error(response?.error?.message ?? response?.error?.code ?? 'Failed to load the model list.')
            }
            const catalog = response.value !== null && typeof response.value === 'object' ? response.value : {}
            const groups = []
            for (const group of Array.isArray(catalog.groups) ? catalog.groups : []) {
              if (group === null || typeof group !== 'object' || typeof group.id !== 'string' || group.id === '') continue
              const models = []
              for (const model of Array.isArray(group.models) ? group.models : []) {
                if (model === null || typeof model !== 'object' || typeof model.id !== 'string' || model.id === '') continue
                models.push({
                  id: model.id,
                  name: typeof model.name === 'string' && model.name.trim() !== '' ? model.name : model.id,
                })
              }
              if (models.length > 0) {
                groups.push({
                  id: group.id,
                  name: typeof group.name === 'string' && group.name.trim() !== '' ? group.name : group.id,
                  models,
                })
              }
            }
            return {
              groups,
              failureCount: Array.isArray(catalog.failures) ? catalog.failures.length : 0,
            }
          }
          const contextMenus = scope.get('contextMenus')
          if (contextMenus !== undefined && contextMenus !== null && typeof contextMenus.register === 'function') {
            const sessionInputFor = (sessionId) => {
              try {
                const sessions = scope.get('sessions')
                const conversation = scope.get('conversation')
                if (sessions === undefined || sessions === null || typeof sessions.binding !== 'function'
                  || conversation === undefined || conversation === null || conversation.input === undefined
                  || typeof conversation.input.for !== 'function') return null
                const binding = sessions.binding(sessionId)
                if (binding === undefined || binding === null || binding.ctx === undefined) return null
                return conversation.input.for(binding.ctx)
              } catch (_error) {
                return null
              }
            }
            const focusComposer = (sessionId) => {
              let input = null
              try { input = sessionInputFor(sessionId) } catch (_error) { input = null }
              try {
                if (input !== null && typeof input.focus === 'function') input.focus()
              } catch (_error) { /* DOM focus below */ }
              try {
                if (typeof document !== 'undefined') {
                  const composer = document.querySelector('[data-composer-input]')
                  if (composer !== null && typeof composer.focus === 'function'
                    && (document.activeElement === null || !composer.contains(document.activeElement))) {
                    composer.focus({ preventScroll: true })
                  }
                }
              } catch (_error) { /* DOM focus is best-effort */ }
              return input
            }
            /*
             * The shared menu replaces Chromium's native editing menu inside the
             * composer. Re-run the same editing commands the native menu used so
             * undo, redo, cut, copy, paste and select all keep working, with only
             * the 划词优化 row appended.
             */
            const copySelectionText = async (target) => {
              try {
                focusComposer(target.sessionId)
                if (typeof document !== 'undefined' && typeof document.execCommand === 'function'
                  && document.execCommand('copy') === true) return
              } catch (_error) { /* fall back to the clipboard API */ }
              const text = target.selection !== null && typeof target.selection === 'object'
                ? target.selection.text
                : null
              if (typeof text !== 'string') return
              if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined
                && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(text)
              }
            }
            const cutSelection = async (target) => {
              try {
                focusComposer(target.sessionId)
                if (typeof document !== 'undefined' && typeof document.execCommand === 'function'
                  && document.execCommand('cut') === true) return
              } catch (_error) { /* fall back to copying and a guarded replacement */ }
              const selection = target.selection
              if (selection === null || typeof selection !== 'object') return
              if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined
                && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(selection.text)
              }
              const input = sessionInputFor(target.sessionId)
              if (input !== null && input.actions !== undefined && typeof input.actions.insertText === 'function') {
                input.actions.insertText('', {
                  start: selection.start,
                  end: selection.end,
                  draftRev: selection.draftRev,
                })
              }
            }
            const pasteIntoComposer = async (target) => {
              try {
                focusComposer(target.sessionId)
                if (typeof document !== 'undefined' && typeof document.execCommand === 'function'
                  && document.execCommand('paste') === true) return
              } catch (_error) { /* use the async clipboard API below */ }
              if (typeof navigator === 'undefined' || navigator.clipboard === undefined
                || typeof navigator.clipboard.readText !== 'function') return
              const text = await navigator.clipboard.readText()
              if (typeof text !== 'string' || text === '') return
              const input = sessionInputFor(target.sessionId) ?? focusComposer(target.sessionId)
              if (input === null || input.actions === undefined || typeof input.actions.insertText !== 'function') return
              const span = typeof input.actions.captureInsertion === 'function' ? input.actions.captureInsertion() : null
              if (span !== null) input.actions.insertText(text, span)
            }
            const selectAllInComposer = (target) => {
              focusComposer(target.sessionId)
              try {
                if (typeof window === 'undefined' || typeof window.getSelection !== 'function'
                  || typeof document === 'undefined') return
                const composer = document.querySelector('[data-composer-input]')
                if (composer === null) return
                const range = document.createRange()
                range.selectNodeContents(composer)
                const selection = window.getSelection()
                selection.removeAllRanges()
                selection.addRange(range)
              } catch (_error) { /* no selection target */ }
            }
            const runEditCommand = (target, command) => {
              if (target === null || typeof target !== 'object') return
              if (command === 'selectAll') { selectAllInComposer(target); return }
              if (command === 'copy') { void copySelectionText(target); return }
              if (command === 'cut') { void cutSelection(target); return }
              if (command === 'paste') { void pasteIntoComposer(target); return }
              focusComposer(target.sessionId)
              try {
                if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
                  let ran = false
                  try { ran = document.execCommand(command) === true } catch (_error) { ran = false }
                  if (!ran && (command === 'undo' || command === 'redo') && typeof KeyboardEvent === 'function') {
                    const composer = document.querySelector('[data-composer-input]')
                    if (composer !== null) {
                      composer.dispatchEvent(new KeyboardEvent('keydown', {
                        key: 'z',
                        code: 'KeyZ',
                        ctrlKey: true,
                        shiftKey: command === 'redo',
                        bubbles: true,
                        cancelable: true,
                      }))
                    }
                  }
                }
              } catch (_error) { /* editing command unavailable */ }
            }
            scope.effect(() => contextMenus.register({
              id: 'promptOptimizer.selection',
              target: SELECTION_MENU_TARGET,
              order: 40,
              resolve: (target) => {
                const value = target !== null && typeof target === 'object' ? target : {}
                const selection = value.selection !== null && typeof value.selection === 'object'
                  ? value.selection
                  : null
                const hasSelection = value.hasSelection === true && selection !== null
                const flags = value.editFlags !== null && typeof value.editFlags === 'object' ? value.editFlags : {}
                const translate = scope.locale.bind(NS)
                const editAction = (id, labelKey, flag, command, extra = {}) => ({
                  id,
                  label: translate(labelKey),
                  disabled: flags[flag] !== true,
                  ...extra,
                  run: () => { runEditCommand(value, command) },
                })
                return [
                  editAction('undo', 'menuUndo', 'undo', 'undo'),
                  editAction('redo', 'menuRedo', 'redo', 'redo'),
                  editAction('cut', 'menuCut', 'cut', 'cut', { separatorBefore: true }),
                  editAction('copy', 'menuCopy', 'copy', 'copy'),
                  editAction('paste', 'menuPaste', 'paste', 'paste'),
                  editAction('selectAll', 'menuSelectAll', 'selectAll', 'selectAll', { separatorBefore: true }),
                  {
                    id: 'optimizeSelection',
                    label: translate('selectionAction'),
                    disabled: !hasSelection,
                    separatorBefore: true,
                    run: () => {
                      if (!hasSelection) return
                      requestSelectionOptimize(value.sessionId, selection)
                    },
                  },
                ]
              },
            }), 'prompt optimizer: selection context menu')
          }
          scope.slots.inject('conversation.input.activity', () => scope.slots.register({
            name: 'conversation.input.activity',
            locale: NS,
            inject: () => ({ optimizePrompt, readDraftAttachments, contextMenus: scope.get('contextMenus') }),
          }, OptimizePromptButton))
          scope.slots.inject('settings.section', () => scope.slots.register({
            name: 'settings.section',
            id: 'prompt-optimizer',
            order: 30,
            label: () => scope.locale.bind(NS)('settings.nav'),
            locale: NS,
            inject: () => ({ loadModelCatalog }),
          }, PromptOptimizerSettings))
          scope.slots.inject('settings.section.icon', () => scope.slots.register({
            name: 'settings.section.icon',
            id: 'prompt-optimizer',
            order: 30,
          }, SettingsSectionIcon))
        })
        try {
          await ui
        } catch (error) {
          await ui.dispose()
          await disposeRemote()
          throw error
        }
        return async () => {
          await ui.dispose()
          await disposeRemote()
        }
      },
    }
  },
})
