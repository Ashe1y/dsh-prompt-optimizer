import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const clientSource = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function sameDeps(left, right) {
  return Array.isArray(left) && Array.isArray(right)
    && left.length === right.length && left.every((value, index) => Object.is(value, right[index]))
}

function createFakeReact() {
  let instance = null
  let currentTree = null
  let scheduled = false

  const render = (target) => {
    target.cursor = 0
    target.pendingEffects = []
    target.tree = target.component(target.props)
    currentTree = target.tree
    for (const entry of target.pendingEffects) {
      const previous = target.hooks[entry.index]
      if (previous?.cleanup !== undefined) previous.cleanup()
      const cleanup = entry.effect()
      target.hooks[entry.index] = {
        deps: entry.deps,
        cleanup: typeof cleanup === 'function' ? cleanup : undefined,
      }
    }
  }

  const scheduleRender = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      if (instance !== null) render(instance)
    })
  }

  const hookIndex = () => instance.cursor++

  const useEffect = (effect, deps) => {
    const index = hookIndex()
    const previous = instance.hooks[index]
    if (previous === undefined || !sameDeps(previous.deps, deps)) {
      instance.pendingEffects.push({ index, effect, deps })
    }
  }

  const React = {
    Fragment: Symbol.for('react.fragment'),
    createElement(type, props, ...children) {
      const nextProps = { ...(props ?? {}) }
      if (children.length === 1) nextProps.children = children[0]
      else if (children.length > 1) nextProps.children = children
      return { type, props: nextProps }
    },
    useCallback(callback, deps) {
      const index = hookIndex()
      const previous = instance.hooks[index]
      if (previous === undefined || !sameDeps(previous.deps, deps)) instance.hooks[index] = { callback, deps }
      return instance.hooks[index].callback
    },
    useEffect,
    useLayoutEffect: useEffect,
    useId() {
      return 'test-id'
    },
    useReducer(reducer, initialArg) {
      const index = hookIndex()
      if (instance.hooks[index] === undefined) instance.hooks[index] = { value: initialArg }
      const dispatch = (action) => {
        const previous = instance.hooks[index].value
        const next = reducer(previous, action)
        if (Object.is(next, previous)) return
        instance.hooks[index].value = next
        scheduleRender()
      }
      return [instance.hooks[index].value, dispatch]
    },
    useRef(initialValue) {
      const index = hookIndex()
      if (instance.hooks[index] === undefined) instance.hooks[index] = { current: initialValue }
      return instance.hooks[index]
    },
    useState(initialValue) {
      const index = hookIndex()
      if (instance.hooks[index] === undefined) {
        instance.hooks[index] = { value: typeof initialValue === 'function' ? initialValue() : initialValue }
      }
      const setState = (update) => {
        const previous = instance.hooks[index].value
        const next = typeof update === 'function' ? update(previous) : update
        if (Object.is(next, previous)) return
        instance.hooks[index].value = next
        scheduleRender()
      }
      return [instance.hooks[index].value, setState]
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      const value = getSnapshot()
      useEffect(() => subscribe(() => { scheduleRender() }), [subscribe])
      return value
    },
  }

  return {
    React,
    mount(component, props) {
      instance = {
        component: targetProps => component(targetProps),
        props,
        hooks: [],
        cursor: 0,
        pendingEffects: [],
        tree: null,
      }
      render(instance)
      return currentTree
    },
    unmount() {
      if (instance === null) return
      for (const hook of instance.hooks) hook?.cleanup?.()
      instance = null
      currentTree = null
    },
    getTree() {
      return currentTree
    },
  }
}

function findElement(node, predicate) {
  if (node === null || node === undefined || typeof node !== 'object') return undefined
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate)
      if (found !== undefined) return found
    }
    return undefined
  }
  if (predicate(node)) return node
  return findElement(node.props?.children, predicate)
}

function byClass(name) {
  return node => node.props?.className === name
}

function findSettingsSwitch(tree, title) {
  return findElement(tree, node => typeof node.type === 'function'
    && node.type.name === 'SettingsSwitchRow'
    && node.props?.title === title)
}

async function settle() {
  for (let turn = 0; turn < 8; turn += 1) await Promise.resolve()
}

async function createClientHarness(options = {}) {
  const react = createFakeReact()
  const timers = new Map()
  let nextTimerId = 1
  let now = 0
  const storage = new Map()
  const menuRegistrations = []
  const openedMenus = []
  const slotRegistrations = []
  for (const [key, value] of Object.entries(options.storage ?? {})) storage.set(key, value)
  const contextMenus = options.contextMenus ?? {
    register(contribution) {
      menuRegistrations.push(contribution)
      return () => {}
    },
    open(target, point) {
      openedMenus.push({ target, point })
    },
    close() {},
  }
  const services = { contextMenus, ...(options.services ?? {}) }
  const windowBase = {
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null },
      setItem(key, value) { storage.set(key, String(value)) },
    },
    __ModuleLoader__: { load(definition) { sandbox.plugin = definition.factory(require) } },
  }
  const sandbox = {
    AbortController,
    AbortSignal,
    console,
    Date,
    clearTimeout(id) { timers.delete(id) },
    performance,
    queueMicrotask,
    setTimeout(callback, delay = 0) {
      const id = nextTimerId++
      timers.set(id, { at: now + Number(delay), callback })
      return id
    },
    window: Object.assign(windowBase, options.window ?? {}),
  }
  if (options.document !== undefined) sandbox.document = options.document
  const require = (name) => {
    if (name === 'react') return react.React
    if (name === 'react-dom') return { createPortal: value => value }
    throw new Error(`Unexpected client dependency: ${name}`)
  }
  vm.createContext(sandbox)
  vm.runInContext(clientSource, sandbox)

  let OptimizePromptButton
  let PromptOptimizerSettings
  const scope = {
    effect(effect) { effect() },
    get(name) { return services[name] },
    locale: { register() {}, bind() { return key => key } },
    remote: { promptOptimizer: { optimize: async () => assert.fail('unexpected remote call') } },
    slots: {
      inject(_name, callback) { callback() },
      register(entry, component) {
        slotRegistrations.push({ entry, component })
        if (entry.name === 'conversation.input.activity') OptimizePromptButton = component
        if (entry.name === 'settings.section') PromptOptimizerSettings = component
        return () => {}
      },
    },
  }
  await sandbox.plugin.apply({
    remote: { async $mount() { return async () => {} } },
    async inject(_names, callback) { callback(scope) },
  })
  assert.equal(typeof OptimizePromptButton, 'function')
  assert.equal(typeof PromptOptimizerSettings, 'function')

  return {
    mount(props) {
      return react.mount(OptimizePromptButton, props)
    },
    mountSettings(props) {
      return react.mount(PromptOptimizerSettings, props)
    },
    unmount: react.unmount,
    getTree: react.getTree,
    scope,
    storage,
    services,
    contextMenus,
    menuRegistrations,
    openedMenus,
    slotRegistrations,
    tick(ms) {
      const target = now + ms
      while (true) {
        const sorted = [...timers.entries()].sort((left, right) => left[1].at - right[1].at || left[0] - right[0])
        if (sorted.length === 0 || sorted[0][1].at > target) break
        const [id, timer] = sorted[0]
        timers.delete(id)
        now = timer.at
        timer.callback()
      }
      now = target
    },
  }
}

function createProps(optimize) {
  const state = {
    draft: '帮我写一个更好的提示词',
    draftRev: 1,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
  }
  return {
    sessionId: 'session-1',
    inputActions: { setDraft(value) { state.draft = value; state.draftRev += 1 } },
    locked: false,
    onActiveChange() {},
    useInput(selector) { return selector(state) },
    useProjection() { return { next: { provider: 'provider', model: 'model', reasoningEffort: 'high' } } },
    optimizePrompt(request, signal) { return optimize(request, signal) },
    readDraftAttachments: async () => ({ images: [], files: [] }),
    t: key => key,
  }
}

function createSettingsProps() {
  return {
    t: key => key,
    loadModelCatalog: async () => ({ groups: [], failureCount: 0 }),
  }
}

function createSessionProps(optimize, options = {}) {
  const sessionId = options.sessionId ?? 'session-1'
  const useFreshBinding = options.freshBinding === true
  const state = options.state ?? {
    draft: '帮我写一个更好的提示词',
    draftRev: useFreshBinding ? 1 : 7,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
  }
  const inputActions = {
    setDraft(value) {
      state.draft = value
      state.draftRev += 1
    },
  }
  return {
    state,
    inputActions,
    props: {
      ...createProps(optimize),
      sessionId,
      inputActions,
      useInput(selector) { return selector(state) },
    },
  }
}

test('optimizer feedback fades in on mount and fades out before unmounting', async () => {
  const harness = await createClientHarness()
  const optimize = async () => ({ ok: true, value: { ok: true, text: '优化后的提示词' } })
  const tree = harness.mount(createProps(optimize))
  assert.equal(findElement(tree, byClass('dsh-prompt-optimizer-feedback')), undefined)

  const button = findElement(tree, byClass('dsh-prompt-optimizer-button'))
  await button.props.onClick()
  await settle()

  const feedback = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(feedback, 'the success popup should be rendered')
  assert.equal(feedback.props['data-level'], 'success')
  assert.equal(feedback.props['data-closing'], undefined)
  assert.equal(feedback.props.children, 'success')

  const style = findElement(harness.getTree(), node => node.type === 'style')
  assert.match(style.props.children, /\.dsh-prompt-optimizer-feedback\s*\{[^}]*animation: dsh-prompt-optimizer-feedback-in 240ms ease-out both;/)
  assert.match(style.props.children, /\.dsh-prompt-optimizer-feedback\[data-closing='true'\]\s*\{[^}]*animation: dsh-prompt-optimizer-feedback-out 480ms ease both;/)
  assert.match(style.props.children, /@keyframes dsh-prompt-optimizer-feedback-in\s*\{\s*from\s*\{\s*opacity:\s*0;\s*\}\s*to\s*\{\s*opacity:\s*1;\s*\}\s*\}/)
  assert.match(style.props.children, /@keyframes dsh-prompt-optimizer-feedback-out\s*\{\s*from\s*\{\s*opacity:\s*1;\s*\}\s*to\s*\{\s*opacity:\s*0;\s*\}\s*\}/)
  assert.match(style.props.children, /\.dsh-prompt-optimizer-feedback,\s*\.dsh-prompt-optimizer-feedback\[data-closing='true'\]\s*\{\s*animation: none;\s*\}/)

  feedback.props.onAnimationEnd({
    target: feedback, currentTarget: feedback, animationName: 'dsh-prompt-optimizer-feedback-in',
  })
  await settle()
  const afterFadeIn = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(afterFadeIn, 'the end of the fade-in animation must not unmount the popup')
  assert.equal(afterFadeIn.props['data-closing'], undefined)

  harness.tick(4199)
  await settle()
  const stillOpen = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(stillOpen)
  assert.equal(stillOpen.props['data-closing'], undefined)

  harness.tick(1)
  await settle()
  const closing = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(closing, 'the popup should remain mounted while it fades out')
  assert.equal(closing.props['data-closing'], 'true')
  assert.equal(closing.props['aria-hidden'], 'true')
  assert.equal(closing.props.children, 'success')

  closing.props.onAnimationEnd({
    target: closing, currentTarget: closing, animationName: 'dsh-prompt-optimizer-feedback-out',
  })
  await settle()
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')), undefined)
})

test('the optimize logo hollows the large star into fading clockwise quarters while the filled small star spins in eased one-second bursts', async () => {
  const harness = await createClientHarness()
  let capturedSignal
  let resolveOptimization
  const optimize = (_request, signal) => {
    capturedSignal = signal
    return new Promise((resolve) => { resolveOptimization = resolve })
  }
  const activeChanges = []
  const props = {
    ...createProps(optimize),
    onActiveChange(active) { activeChanges.push(active) },
  }
  const initial = harness.mount(props)
  assert.equal(findElement(initial, byClass('dsh-prompt-optimizer-button')).props['data-loading'], 'false')
  const initialHint = findElement(initial, byClass('dsh-prompt-optimizer-hint'))
  assert.ok(initialHint)
  assert.equal(initialHint.props['data-loading'], undefined)

  await findElement(initial, byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  const loadingTree = harness.getTree()
  const root = findElement(loadingTree, byClass('dsh-prompt-optimizer-root'))
  const button = findElement(loadingTree, byClass('dsh-prompt-optimizer-button'))
  assert.equal(root.props['data-loading'], 'true')
  assert.equal(button.props['data-loading'], 'true')
  assert.equal(button.props['aria-busy'], 'true')
  assert.equal(button.props['aria-label'], 'stop')
  assert.equal(button.props['aria-description'], 'busy')
  assert.equal(activeChanges.includes(true), false, 'loading must keep the inline toolbar slot instead of switching the host to an expanded activity layout')
  const logo = button.props.children
  assert.equal(typeof logo.type, 'function')
  assert.equal(logo.type.name, 'SparkleIcon', 'loading must keep the optimize-prompt logo')
  assert.equal(logo.props.loading, true)
  const logoSvg = logo.type(logo.props)
  const starPaths = logoSvg.props.children.filter(child => child?.type === 'path')
  assert.equal(starPaths.length, 2)
  const mainStar = starPaths[0]
  const smallStar = starPaths[1]
  assert.equal(mainStar.props.className, 'dsh-prompt-optimizer-star-main')
  assert.equal(mainStar.props.fill, 'none', 'the large star is hollowed out during optimization')
  assert.equal(mainStar.props.stroke, 'currentColor')
  assert.equal(mainStar.props.strokeWidth, 1.1)
  assert.equal(smallStar.props.className, 'dsh-prompt-optimizer-star-small')
  assert.equal(smallStar.props.fill, 'currentColor', 'the small star keeps its original solid fill')
  assert.equal(smallStar.props.stroke, undefined)
  assert.equal(smallStar.props.strokeWidth, undefined)
  assert.equal(smallStar.props.opacity, '0.72')
  const idleSvg = logo.type({ ...logo.props, loading: false })
  const idleStarPaths = idleSvg.props.children.filter(child => child?.type === 'path')
  assert.equal(idleStarPaths[0].props.fill, 'currentColor')
  assert.equal(idleStarPaths[0].props.stroke, undefined)
  assert.equal(idleStarPaths[0].props.d, mainStar.props.d)
  assert.equal(idleStarPaths[0].props.className, 'dsh-prompt-optimizer-star-main')
  assert.equal(idleStarPaths[1].props.fill, 'currentColor')
  assert.equal(idleStarPaths[1].props.opacity, '0.72')
  assert.equal(idleStarPaths[1].props.d, smallStar.props.d)

  const quarterLayer = findElement(logoSvg, byClass('dsh-prompt-optimizer-quarter-layer'))
  assert.ok(quarterLayer, 'the quarter highlights are clipped to the star silhouette')
  assert.equal(quarterLayer.props.clipPath, 'url(#dsh-prompt-optimizer-quarter-clip)')
  const clip = findElement(logoSvg, node => node.type === 'clipPath' && node.props.id === 'dsh-prompt-optimizer-quarter-clip')
  assert.ok(clip)
  assert.equal(findElement(clip, node => node.type === 'path').props.d, starPaths[0].props.d)
  const quarters = quarterLayer.props.children
  assert.equal(quarters.length, 4)
  assert.deepEqual(Array.from(quarters, quarter => quarter.props['data-corner']), ['top', 'right', 'bottom', 'left'])
  assert.deepEqual(Array.from(quarters, quarter => quarter.props.points), [
    '6.96,6.09 18.96,-5.91 -5.04,-5.91',
    '6.96,6.09 18.96,18.09 18.96,-5.91',
    '6.96,6.09 -5.04,18.09 18.96,18.09',
    '6.96,6.09 -5.04,-5.91 -5.04,18.09',
  ])
  for (const quarter of quarters) {
    assert.equal(quarter.type, 'polygon')
    assert.equal(quarter.props.fill, 'currentColor')
  }
  assert.equal(findElement(logoSvg, byClass('dsh-prompt-optimizer-glint-layer')), undefined)
  assert.equal(
    findElement(idleSvg, byClass('dsh-prompt-optimizer-quarter-layer')),
    undefined,
    'the quarter overlay only renders while optimization is running',
  )
  assert.equal(findElement(loadingTree, byClass('dsh-prompt-optimizer-label')), undefined)
  assert.equal(findElement(loadingTree, byClass('dsh-prompt-optimizer-cancel-hint')), undefined)

  const style = findElement(loadingTree, node => node.type === 'style').props.children
  assert.match(style, /\.dsh-prompt-optimizer-icon \{ display: block; flex: none; \}/)
  assert.doesNotMatch(
    style,
    /scale\(|dsh-prompt-optimizer-logo-spin|dsh-prompt-optimizer-logo-twinkle/,
    'the loading logo must not scale or bring back the old whole-logo spin',
  )
  assert.doesNotMatch(
    style,
    /\.dsh-prompt-optimizer-icon[^{]*\{[^}]*animation:/,
    'the whole logo stays steady so the four corners do not flash together',
  )
  assert.doesNotMatch(style, /glint/i, 'the tip-based glint overlay has been removed')
  assert.match(style, /\.dsh-prompt-optimizer-star-small \{ transform-box: fill-box; transform-origin: center; \}/)
  assert.match(style, /\.dsh-prompt-optimizer-button\[data-loading='true'\] \.dsh-prompt-optimizer-star-small \{\s*animation: dsh-prompt-optimizer-star-spin 1500ms linear infinite;\s*\}/)
  assert.match(style, /@keyframes dsh-prompt-optimizer-star-spin \{\s*0% \{ transform: rotate\(0deg\); animation-timing-function: cubic-bezier\(0\.45, 0, 0\.55, 1\); \}\s*66\.667%, 100% \{ transform: rotate\(360deg\); \}\s*\}/)
  assert.doesNotMatch(style, /\.dsh-prompt-optimizer-star-main[^{}]*\{[^}]*animation:/, 'only the small star spins on its own')
  assert.match(style, /\.dsh-prompt-optimizer-quarter-layer \{\s*--dsh-po-quarter-duration: 500ms;\s*pointer-events: none;\s*\}/)
  assert.match(style, /\.dsh-prompt-optimizer-quarter \{\s*opacity: 0;\s*animation: dsh-prompt-optimizer-quarter-light var\(--dsh-po-quarter-duration\) linear infinite;\s*\}/)
  assert.match(style, /\.dsh-prompt-optimizer-quarter\[data-corner='right'\] \{\s*animation-delay: calc\(var\(--dsh-po-quarter-duration\) \* 0\.25\);\s*\}/)
  assert.match(style, /\.dsh-prompt-optimizer-quarter\[data-corner='bottom'\] \{\s*animation-delay: calc\(var\(--dsh-po-quarter-duration\) \* 0\.5\);\s*\}/)
  assert.match(style, /\.dsh-prompt-optimizer-quarter\[data-corner='left'\] \{\s*animation-delay: calc\(var\(--dsh-po-quarter-duration\) \* 0\.75\);\s*\}/)
  assert.match(style, /@keyframes dsh-prompt-optimizer-quarter-light \{\s*0% \{ opacity: 0; \}\s*5% \{ opacity: 1; \}\s*20% \{ opacity: 1; \}\s*25% \{ opacity: 0\.75; \}\s*45% \{ opacity: 0\.75; \}\s*50% \{ opacity: 0\.5; \}\s*70% \{ opacity: 0\.5; \}\s*80% \{ opacity: 0; \}\s*100% \{ opacity: 0; \}\s*\}/)
  assert.match(style, /\.dsh-prompt-optimizer-quarter-layer \{ --dsh-po-quarter-duration: 1000ms; \}/)
  assert.match(style, /\.dsh-prompt-optimizer-button\[data-loading='true'\] \.dsh-prompt-optimizer-star-small \{ animation-duration: 2400ms; \}/)
  assert.match(style, /\.dsh-prompt-optimizer-hint\[data-loading='true'\]\s*\{[^}]*opacity:\s*1;\s*visibility:\s*visible;/)
  assert.doesNotMatch(style, /dsh-prompt-optimizer-cancel-hint|dsh-prompt-optimizer-label/)
  assert.doesNotMatch(style, /\.dsh-prompt-optimizer-root\[data-loading='true'\]/)

  let hint = findElement(loadingTree, byClass('dsh-prompt-optimizer-hint'))
  assert.ok(hint, 'the status tooltip should appear as soon as optimization starts')
  assert.equal(hint.props['data-loading'], 'true')
  assert.equal(hint.props.children, 'busy')
  assert.equal(hint.props['aria-hidden'], 'true')
  assert.equal(capturedSignal.aborted, false)

  root.props.onMouseEnter()
  await settle()
  hint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.equal(hint.props.children, 'stop')
  assert.equal(capturedSignal.aborted, false, 'hovering alone must not cancel the optimization')

  findElement(harness.getTree(), byClass('dsh-prompt-optimizer-root')).props.onMouseLeave()
  await settle()
  hint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.equal(hint.props.children, 'busy')

  findElement(harness.getTree(), byClass('dsh-prompt-optimizer-root')).props.onMouseEnter()
  await settle()
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint')).props.children, 'stop')
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  assert.equal(capturedSignal.aborted, true, 'clicking the hovered logo should stop optimization')
  const stoppedTree = harness.getTree()
  assert.equal(findElement(stoppedTree, byClass('dsh-prompt-optimizer-root')).props['data-loading'], 'false')
  assert.equal(findElement(stoppedTree, byClass('dsh-prompt-optimizer-button')).props['data-loading'], 'false')
  const idleHint = findElement(stoppedTree, byClass('dsh-prompt-optimizer-hint'))
  assert.ok(idleHint)
  assert.equal(idleHint.props['data-loading'], undefined)
  assert.equal(idleHint.props.children[0].props.children, 'action')

  resolveOptimization({ ok: true, value: { ok: true, text: '不应被应用' } })
  await settle()
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')), undefined)
})

test('loading status stays visible when the idle hover hint is turned off', async () => {
  const harness = await createClientHarness({
    storage: { 'dsh.prompt-optimizer.preferences.v1': JSON.stringify({ showHint: false }) },
  })
  let capturedSignal
  const optimize = (_request, signal) => {
    capturedSignal = signal
    return new Promise(() => {})
  }
  harness.mount(createProps(optimize))
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()

  let hint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.ok(hint, 'the loading status is feedback, not the optional idle hint')
  assert.equal(hint.props['data-loading'], 'true')
  assert.equal(hint.props.children, 'busy')

  findElement(harness.getTree(), byClass('dsh-prompt-optimizer-root')).props.onMouseEnter()
  await settle()
  hint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.equal(hint.props.children, 'stop')

  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  assert.equal(capturedSignal.aborted, true)
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint')), undefined)
})

test('hint text stays editable when the hover hint is off and its edits persist', async () => {
  const key = 'dsh.prompt-optimizer.preferences.v1'
  const harness = await createClientHarness({
    storage: { [key]: JSON.stringify({ showHint: false, hintText: '旧提示' }) },
  })
  harness.mountSettings(createSettingsProps())
  await settle()

  const hintSwitch = () => findSettingsSwitch(harness.getTree(), 'settings.hint.showHint')
  assert.equal(hintSwitch().props.checked, false)
  assert.equal(hintSwitch().props.disabled, false)
  let textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.ok(textarea)
  assert.equal(textarea.props.value, '旧提示')
  assert.equal(textarea.props.disabled, false, 'turning off the hover hint must not lock its text input')
  let reset = findElement(harness.getTree(), byClass('dsh-po-reset'))
  assert.equal(reset.props.disabled, false, 'the saved text can still be reset while the hover hint is off')

  textarea.props.onChange({ target: { value: '帮我优化' } })
  await settle()
  textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.equal(textarea.props.value, '帮我优化')
  assert.equal(textarea.props.disabled, false)
  assert.equal(hintSwitch().props.checked, false, 'editing the text must not enable the hover hint')
  assert.deepEqual(
    { showHint: JSON.parse(harness.storage.get(key)).showHint, hintText: JSON.parse(harness.storage.get(key)).hintText },
    { showHint: false, hintText: '帮我优化' },
  )
  assert.equal(findElement(harness.getTree(), byClass('dsh-po-reset')).props.disabled, false)

  findElement(harness.getTree(), byClass('dsh-po-reset')).props.onClick()
  await settle()
  textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.equal(textarea.props.value, '')
  assert.equal(textarea.props.disabled, false)
  reset = findElement(harness.getTree(), byClass('dsh-po-reset'))
  assert.equal(reset.props.disabled, true)
  assert.equal(JSON.parse(harness.storage.get(key)).hintText, '')
  assert.equal(JSON.parse(harness.storage.get(key)).showHint, false)

  textarea.props.onChange({ target: { value: '恢复自定义' } })
  await settle()
  assert.equal(JSON.parse(harness.storage.get(key)).hintText, '恢复自定义')
})

test('toggling the hover hint leaves the hint text editable and only changes idle hover display', async () => {
  const key = 'dsh.prompt-optimizer.preferences.v1'
  const harness = await createClientHarness({
    storage: { [key]: JSON.stringify({ showHint: true, hintText: '我的提示' }) },
  })
  harness.mountSettings(createSettingsProps())
  await settle()

  const hintSwitch = () => findSettingsSwitch(harness.getTree(), 'settings.hint.showHint')
  assert.equal(hintSwitch().props.checked, true)
  let textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.equal(textarea.props.disabled, false)

  hintSwitch().props.onChange(false)
  await settle()
  assert.equal(hintSwitch().props.checked, false)
  assert.equal(JSON.parse(harness.storage.get(key)).showHint, false)
  textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.equal(textarea.props.disabled, false, 'switching the hover hint off must not lock its text input')
  assert.equal(textarea.props.value, '我的提示')
  assert.equal(findElement(harness.getTree(), byClass('dsh-po-reset')).props.disabled, false)

  textarea.props.onChange({ target: { value: '关闭时也能改' } })
  await settle()
  assert.equal(JSON.parse(harness.storage.get(key)).hintText, '关闭时也能改')
  assert.equal(JSON.parse(harness.storage.get(key)).showHint, false)
  textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.equal(textarea.props.disabled, false)
  assert.equal(textarea.props.value, '关闭时也能改')

  harness.unmount()
  harness.mount(createProps(async () => ({ ok: true, value: { ok: true, text: '不会用到' } })))
  await settle()
  assert.equal(
    findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint')),
    undefined,
    'the idle hover hint stays hidden while the switch is off',
  )

  harness.unmount()
  harness.mountSettings(createSettingsProps())
  await settle()
  assert.equal(hintSwitch().props.checked, false)
  textarea = findElement(harness.getTree(), byClass('dsh-po-hint-input'))
  assert.equal(textarea.props.value, '关闭时也能改')
  assert.equal(textarea.props.disabled, false)

  hintSwitch().props.onChange(true)
  await settle()
  assert.equal(hintSwitch().props.checked, true)
  assert.equal(JSON.parse(harness.storage.get(key)).hintText, '关闭时也能改')
  assert.equal(findElement(harness.getTree(), byClass('dsh-po-hint-input')).props.disabled, false)

  harness.unmount()
  harness.mount(createProps(async () => ({ ok: true, value: { ok: true, text: '不会用到' } })))
  await settle()
  const idleHint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.ok(idleHint, 'the idle hover hint returns when its switch is turned back on')
  assert.equal(idleHint.props['data-loading'], undefined)
  assert.equal(idleHint.props.children[0].props.children, '关闭时也能改')
})

test('a new optimization replaces a result bubble and the next result starts a fresh dismissal cycle', async () => {
  const harness = await createClientHarness()
  let resolveOptimization
  let requestCount = 0
  const optimize = () => {
    requestCount += 1
    if (requestCount === 1) return Promise.resolve({ ok: true, value: { ok: true, text: 'first' } })
    return new Promise((resolve) => { resolveOptimization = resolve })
  }
  harness.mount(createProps(optimize))
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  assert.ok(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')))

  const pendingClick = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')), undefined)
  let loadingHint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.equal(loadingHint.props['data-loading'], 'true')
  assert.equal(loadingHint.props.children, 'busy')

  harness.tick(50)
  resolveOptimization({ ok: true, value: { ok: true, text: 'second' } })
  await pendingClick
  await settle()
  const reopened = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(reopened)
  assert.equal(reopened.props['data-closing'], undefined)
  assert.equal(reopened.props.children, 'success')
  loadingHint = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-hint'))
  assert.equal(loadingHint, undefined)

  harness.tick(300)
  await settle()
  assert.ok(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')), 'stale exit timer must not remove the reopened popup')

  harness.tick(3899)
  await settle()
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')).props['data-closing'], undefined)
  harness.tick(1)
  await settle()
  const closing = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.equal(closing.props['data-closing'], 'true')
  harness.tick(599)
  await settle()
  assert.ok(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')))
  harness.tick(1)
  await settle()
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')), undefined)
})

test('switching conversations keeps the request alive and applies its result on return', async () => {
  const harness = await createClientHarness()
  let capturedSignal
  let resolveOptimization
  let calls = 0
  const optimize = (_request, signal) => {
    calls += 1
    capturedSignal = signal
    return new Promise((resolve) => { resolveOptimization = resolve })
  }
  const original = createSessionProps(optimize)
  const other = createSessionProps(optimize, { sessionId: 'session-2', state: {
    draft: '另一个对话的草稿',
    draftRev: 3,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
  } })
  const { state, props } = original
  harness.mount(props)
  const pending = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  assert.ok(capturedSignal, 'the optimizer should have started its request')
  assert.equal(capturedSignal.aborted, false)
  assert.equal(calls, 1)

  harness.unmount()
  assert.equal(capturedSignal.aborted, false, 'leaving the conversation must not abort the optimizer')
  harness.mount(other.props)
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props['data-loading'], 'false')
  assert.equal(other.state.draft, '另一个对话的草稿')

  resolveOptimization({ ok: true, value: { ok: true, text: '优化后的提示词' } })
  await pending
  await settle()
  harness.unmount()
  harness.mount(props)
  await settle()
  assert.equal(state.draft, '优化后的提示词')
  assert.equal(calls, 1)
  const feedback = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(feedback, 'returning to the conversation should show the completion result')
  assert.equal(feedback.props['data-level'], 'success')
  assert.equal(feedback.props.children, 'success')
})

test('a recreated session input binding still accepts the settled optimization result', async () => {
  const harness = await createClientHarness()
  let resolveOptimization
  const original = createSessionProps((_request, signal) => {
    assert.equal(signal.aborted, false)
    return new Promise((resolve) => { resolveOptimization = resolve })
  }, { freshBinding: true })
  original.state.draftRev = 7
  harness.mount(original.props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  harness.unmount()

  resolveOptimization({ ok: true, value: { ok: true, text: '重绑后的优化结果' } })
  await settle()

  const recreated = createSessionProps(async () => assert.fail('must not start a second optimization'), {
    state: {
      draft: '帮我写一个更好的提示词',
      draftRev: 1,
      phase: 'plain',
      attachmentIds: [],
      occurrences: [],
    },
  })
  assert.notEqual(recreated.inputActions, original.inputActions)
  harness.mount(recreated.props)
  await settle()
  assert.equal(recreated.state.draft, '重绑后的优化结果')
})

test('returning while the optimization is pending restores progress and can cancel it', async () => {
  const harness = await createClientHarness()
  let capturedSignal
  let resolveOptimization
  const original = createSessionProps((_request, signal) => {
    capturedSignal = signal
    return new Promise((resolve) => { resolveOptimization = resolve })
  })
  harness.mount(original.props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  harness.unmount()
  assert.equal(capturedSignal.aborted, false)

  harness.mount(original.props)
  const returnedButton = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button'))
  assert.equal(returnedButton.props['data-loading'], 'true')
  assert.equal(returnedButton.props['aria-busy'], 'true')
  await returnedButton.props.onClick()
  await settle()
  assert.equal(capturedSignal.aborted, true, 'the cancel action should still abort the original request')
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props['data-loading'], 'false')

  resolveOptimization({ ok: true, value: { ok: true, text: '不应被应用' } })
  await settle()
  assert.equal(original.state.draft, '帮我写一个更好的提示词')
})

test('a draft changed while away is protected when the settled result returns', async () => {
  const harness = await createClientHarness()
  let resolveOptimization
  const original = createSessionProps((_request, signal) => {
    assert.equal(signal.aborted, false)
    return new Promise((resolve) => { resolveOptimization = resolve })
  })
  harness.mount(original.props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  harness.unmount()
  original.state.draft = '切换期间修改过的草稿'
  original.state.draftRev += 1

  resolveOptimization({ ok: true, value: { ok: true, text: '不应覆盖新草稿' } })
  await settle()
  harness.mount(original.props)
  await settle()
  assert.equal(original.state.draft, '切换期间修改过的草稿')
  const feedback = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.ok(feedback)
  assert.equal(feedback.props['data-level'], 'error')
  assert.equal(feedback.props.children, 'error.stale')
})

test('optimizations in different conversations stay isolated and both finish', async () => {
  const harness = await createClientHarness()
  const requests = new Map()
  const optimize = (request, signal) => new Promise((resolve) => {
    requests.set(request.text, { signal, resolve })
  })
  const first = createSessionProps(optimize, { sessionId: 'session-1', state: {
    draft: '第一个对话的草稿',
    draftRev: 3,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
  } })
  const second = createSessionProps(optimize, { sessionId: 'session-2', state: {
    draft: '第二个对话的草稿',
    draftRev: 4,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
  } })

  harness.mount(first.props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  harness.unmount()
  assert.equal(requests.get('第一个对话的草稿').signal.aborted, false)

  harness.mount(second.props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  const firstRequest = requests.get('第一个对话的草稿')
  const secondRequest = requests.get('第二个对话的草稿')
  assert.equal(firstRequest.signal.aborted, false)
  assert.equal(secondRequest.signal.aborted, false)

  firstRequest.resolve({ ok: true, value: { ok: true, text: '第一个优化结果' } })
  await settle()
  assert.equal(first.state.draft, '第一个对话的草稿')
  assert.equal(second.state.draft, '第二个对话的草稿')

  secondRequest.resolve({ ok: true, value: { ok: true, text: '第二个优化结果' } })
  await settle()
  assert.equal(second.state.draft, '第二个优化结果')
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')).props.children, 'success')

  harness.unmount()
  harness.mount(first.props)
  await settle()
  assert.equal(first.state.draft, '第一个优化结果')
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')).props['data-level'], 'success')
})

function createSelectionSession(optimize, options = {}) {
  const draft = options.draft ?? '请帮我写一份周报，并列出下周计划。'
  const state = {
    draft,
    draftRev: options.draftRev ?? 7,
    phase: 'plain',
    attachmentIds: [],
    occurrences: [],
  }
  let selection = options.selection ?? null
  const calls = { insertText: [], setDraft: [] }
  const inputActions = {
    captureInsertion() {
      if (selection === null) return { start: state.draft.length, end: state.draft.length, draftRev: state.draftRev }
      return { start: selection.start, end: selection.end, draftRev: state.draftRev }
    },
    insertText(text, span) {
      calls.insertText.push({ text, span })
      if (span.draftRev !== state.draftRev) return false
      state.draft = state.draft.slice(0, span.start) + text + state.draft.slice(span.end)
      state.draftRev += 1
      return true
    },
    setDraft(value) {
      calls.setDraft.push(value)
      state.draft = value
      state.draftRev += 1
    },
  }
  return {
    state,
    calls,
    inputActions,
    setSelection(start, end) { selection = { start, end } },
    clearSelection() { selection = null },
    props: {
      ...createProps(optimize),
      sessionId: options.sessionId ?? 'session-1',
      inputActions,
      useInput: selector => selector(state),
    },
  }
}

function selectionTarget(session, overrides = {}) {
  const { state } = session
  const selection = session.inputActions.captureInsertion()
  return {
    sessionId: 'session-1',
    hasSelection: selection.end > selection.start,
    selection: selection.end > selection.start
      ? {
        start: selection.start,
        end: selection.end,
        text: state.draft.slice(selection.start, selection.end),
        draftRev: selection.draftRev,
        detect: true,
      }
      : null,
    ...overrides,
  }
}

test('clicking the logo with a composer selection optimizes and replaces only the selected text', async () => {
  const harness = await createClientHarness()
  const draft = '请帮我写一份周报，并列出下周计划。'
  const selected = '写一份周报'
  const start = draft.indexOf(selected)
  const end = start + selected.length
  const requests = []
  const session = createSelectionSession(async (request) => {
    requests.push(request)
    return { ok: true, value: { ok: true, text: '写一份条理清晰的周报' } }
  }, { draft, selection: { start, end } })
  harness.mount(session.props)

  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()

  assert.equal(requests.length, 1)
  assert.equal(requests[0].text, selected, 'only the selected text is sent to the optimization model')
  assert.equal(session.calls.insertText.length, 1)
  assert.deepEqual({ ...session.calls.insertText[0].span }, { start, end, draftRev: 7 })
  assert.equal(session.state.draft, '请帮我写一份条理清晰的周报，并列出下周计划。')
  assert.equal(session.calls.setDraft.length, 0, 'the rest of the draft must be left untouched')
  const feedback = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.equal(feedback.props.children, 'successSelection')
})

test('clicking the logo without a selection keeps the original whole-draft behavior', async () => {
  const harness = await createClientHarness()
  const draft = '请帮我写一份周报，并列出下周计划。'
  const requests = []
  const session = createSelectionSession(async (request) => {
    requests.push(request)
    return { ok: true, value: { ok: true, text: '整段优化后的提示词' } }
  }, { draft })
  harness.mount(session.props)

  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()

  assert.equal(requests.length, 1)
  assert.equal(requests[0].text, draft)
  assert.equal(session.state.draft, '整段优化后的提示词')
  assert.equal(session.calls.setDraft.length, 1)
  assert.equal(session.calls.insertText.length, 0)
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')).props.children, 'success')
})

test('the selection context-menu contribution is disabled without a selection and runs the selection entry with one', async () => {
  const harness = await createClientHarness()
  const contribution = harness.menuRegistrations.find(entry => entry.target === 'promptOptimizer.selection')
  assert.ok(contribution, 'the 划词优化 contribution is registered for composer selections')

  const disabledActions = contribution.resolve({ sessionId: 'session-1', hasSelection: false, selection: null }, new AbortController().signal)
  const disabledOptimize = disabledActions.find(action => action.id === 'optimizeSelection')
  assert.ok(disabledOptimize)
  assert.equal(disabledOptimize.label, 'selectionAction')
  assert.equal(disabledOptimize.disabled, true, 'the menu item must be disabled without a text selection')

  const draft = '请帮我写一份周报，并列出下周计划。'
  const selected = '写一份周报'
  const start = draft.indexOf(selected)
  const end = start + selected.length
  const requests = []
  const session = createSelectionSession(async (request) => {
    requests.push(request)
    return { ok: true, value: { ok: true, text: '写一份条理清晰的周报' } }
  }, { draft, selection: { start, end } })
  harness.mount(session.props)

  const target = selectionTarget(session)
  const enabledActions = contribution.resolve(target, new AbortController().signal)
  const enabledOptimize = enabledActions.find(action => action.id === 'optimizeSelection')
  assert.equal(enabledOptimize.disabled, false)
  enabledOptimize.run()
  await settle()

  assert.equal(requests.length, 1)
  assert.equal(requests[0].text, selected)
  assert.equal(session.state.draft, '请帮我写一份条理清晰的周报，并列出下周计划。')
  assert.equal(findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback')).props.children, 'successSelection')
  harness.unmount()
})

test('right-clicking the composer opens the selection menu with enabled and disabled states', async () => {
  const listeners = new Map()
  const fakeDocument = {
    addEventListener(type, listener, capture) {
      const key = `${type}:${capture === true ? 'capture' : 'bubble'}`
      if (!listeners.has(key)) listeners.set(key, [])
      listeners.get(key).push(listener)
    },
    removeEventListener(type, listener, capture) {
      const key = `${type}:${capture === true ? 'capture' : 'bubble'}`
      const list = listeners.get(key) ?? []
      const index = list.indexOf(listener)
      if (index !== -1) list.splice(index, 1)
    },
    dispatch(type, event) {
      for (const listener of [...(listeners.get(`${type}:capture`) ?? [])]) listener(event)
    },
    queryCommandEnabled() { return true },
  }
  const harness = await createClientHarness({ document: fakeDocument })
  const draft = '请帮我写一份周报，并列出下周计划。'
  const selected = '写一份周报'
  const start = draft.indexOf(selected)
  const end = start + selected.length
  const session = createSelectionSession(async () => ({ ok: true, value: { ok: true, text: 'better' } }), {
    draft, selection: { start, end },
  })
  harness.mount({ ...session.props, contextMenus: harness.contextMenus })

  const composer = {
    closest(selector) { return selector === '[data-composer-input]' ? composer : null },
    getBoundingClientRect() { return { left: 100, top: 200, right: 500, bottom: 240, width: 400, height: 40 } },
    isContentEditable: true,
  }
  const makeEvent = (target) => ({
    target, clientX: 180, clientY: 220, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true },
  })

  const outside = makeEvent({ closest() { return null } })
  fakeDocument.dispatch('contextmenu', outside)
  assert.equal(outside.defaultPrevented, false, 'context menus outside the composer are left alone')
  assert.equal(harness.openedMenus.length, 0)

  const event = makeEvent(composer)
  fakeDocument.dispatch('contextmenu', event)
  assert.equal(event.defaultPrevented, true, 'the native composer menu is replaced by the shared one')
  assert.equal(harness.openedMenus.length, 1)
  assert.equal(harness.openedMenus[0].target.kind, 'promptOptimizer.selection')
  assert.equal(harness.openedMenus[0].target.value.sessionId, 'session-1')
  assert.equal(harness.openedMenus[0].target.value.hasSelection, true)
  assert.equal(harness.openedMenus[0].target.value.selection.text, selected)
  assert.equal(harness.openedMenus[0].target.value.editable, true)
  assert.deepEqual({ ...harness.openedMenus[0].target.value.editFlags }, {
    undo: true, redo: true, cut: true, copy: true, paste: true, selectAll: true,
  })
  assert.deepEqual({ ...harness.openedMenus[0].point }, { x: 180, y: 220 })

  session.clearSelection()
  const noSelectionEvent = makeEvent(composer)
  fakeDocument.dispatch('contextmenu', noSelectionEvent)
  assert.equal(noSelectionEvent.defaultPrevented, true)
  assert.equal(harness.openedMenus.length, 2)
  assert.equal(harness.openedMenus[1].target.value.hasSelection, false)
  assert.equal(harness.openedMenus[1].target.value.selection, null)
  assert.deepEqual({ ...harness.openedMenus[1].target.value.editFlags }, {
    undo: true, redo: true, cut: false, copy: false, paste: true, selectAll: true,
  })

  const contribution = harness.menuRegistrations.find(entry => entry.target === 'promptOptimizer.selection')
  const actions = contribution.resolve(harness.openedMenus[1].target.value, new AbortController().signal)
  assert.equal(actions.find(action => action.id === 'optimizeSelection').disabled, true)
})

test('the composer context menu keeps every original editing item before 划词优化', async () => {
  const harness = await createClientHarness()
  const contribution = harness.menuRegistrations.find(entry => entry.target === 'promptOptimizer.selection')
  const actions = contribution.resolve({
    sessionId: 'session-1',
    hasSelection: true,
    selection: { start: 0, end: 2, text: '文本', draftRev: 1, detect: true },
    editable: true,
    editFlags: { undo: true, redo: false, cut: true, copy: true, paste: true, selectAll: true },
  }, new AbortController().signal)
  assert.equal(actions.map(action => action.id).join(','), [
    'undo', 'redo', 'cut', 'copy', 'paste', 'selectAll', 'optimizeSelection',
  ].join(','))
  assert.equal(actions.map(action => action.label).join(','), [
    'menuUndo', 'menuRedo', 'menuCut', 'menuCopy', 'menuPaste', 'menuSelectAll', 'selectionAction',
  ].join(','))
  assert.equal(actions.map(action => action.disabled).join(','), 'false,true,false,false,false,false,false')
  assert.equal(actions[2].separatorBefore, true, 'the cut group keeps its separator')
  assert.equal(actions[5].separatorBefore, true, 'the select-all group keeps its separator')
  assert.equal(actions[6].separatorBefore, true, '划词优化 is appended after the original groups')
})

test('the restored composer editing actions are safe when no browser DOM is present', async () => {
  const harness = await createClientHarness()
  const contribution = harness.menuRegistrations.find(entry => entry.target === 'promptOptimizer.selection')
  const actions = contribution.resolve({
    sessionId: 'session-1',
    hasSelection: true,
    selection: { start: 0, end: 2, text: '文本', draftRev: 1, detect: true },
    editable: true,
    editFlags: { undo: true, redo: true, cut: true, copy: true, paste: true, selectAll: true },
  }, new AbortController().signal)
  for (const action of actions.slice(0, 6)) await action.run()
})

test('restored composer editing actions refocus the composer and run the original editing commands', async () => {
  const exec = []
  let focused = 0
  const fakeInput = { focus() { focused += 1 }, actions: { insertText() { return true }, captureInsertion() { return null } } }
  const harness = await createClientHarness({
    document: {
      execCommand(command) { exec.push(command); return true },
      querySelector() { return null },
    },
    services: {
      sessions: { binding() { return { ctx: {} } } },
      conversation: { input: { for() { return fakeInput } } },
    },
  })
  const contribution = harness.menuRegistrations.find(entry => entry.target === 'promptOptimizer.selection')
  const actions = contribution.resolve({
    sessionId: 'session-1',
    hasSelection: true,
    selection: { start: 0, end: 2, text: '文本', draftRev: 1, detect: true },
    editable: true,
    editFlags: { undo: true, redo: true, cut: true, copy: true, paste: true, selectAll: true },
  }, new AbortController().signal)
  for (const action of actions.slice(0, 6)) await action.run()
  await settle()
  assert.equal(exec.join(','), 'undo,redo,cut,copy,paste')
  assert.equal(focused, 6, 'every original editing item returns focus to the composer before acting')
})

test('a settled selection result is rejected when the draft changed while the request was in flight', async () => {
  const harness = await createClientHarness()
  const draft = '请帮我写一份周报，并列出下周计划。'
  const start = draft.indexOf('写一份周报')
  let resolveOptimization
  const session = createSelectionSession(() => new Promise((resolve) => { resolveOptimization = resolve }), {
    draft, selection: { start, end: start + 5 },
  })
  harness.mount(session.props)

  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()
  session.state.draft = '用户已经改写的另一段草稿'
  session.state.draftRev += 1
  resolveOptimization({ ok: true, value: { ok: true, text: '不应覆盖' } })
  await settle()

  assert.equal(session.state.draft, '用户已经改写的另一段草稿')
  assert.equal(session.calls.insertText.length, 0)
  const feedback = findElement(harness.getTree(), byClass('dsh-prompt-optimizer-feedback'))
  assert.equal(feedback.props['data-level'], 'error')
  assert.equal(feedback.props.children, 'error.stale')
})

test('a DOM selection inside the composer is honored when the editor capture API is unavailable', async () => {
  const composer = {
    closest(selector) { return selector === '[data-composer-input]' ? composer : null },
  }
  const node = { closest(selector) { return composer.closest(selector) } }
  const harness = await createClientHarness({
    window: {
      getSelection() {
        return {
          isCollapsed: false,
          rangeCount: 1,
          anchorNode: node,
          focusNode: node,
          toString: () => '写一份周报',
        }
      },
    },
  })
  const draft = '请帮我写一份周报，并列出下周计划。'
  const state = { draft, draftRev: 2, phase: 'plain', attachmentIds: [], occurrences: [] }
  const calls = { setDraft: [] }
  const requests = []
  const props = {
    ...createProps(async (request) => {
      requests.push(request)
      return { ok: true, value: { ok: true, text: '写一份条理清晰的周报' } }
    }),
    useInput: selector => selector(state),
    inputActions: {
      setDraft(value) {
        calls.setDraft.push(value)
        state.draft = value
        state.draftRev += 1
      },
    },
  }
  harness.mount(props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()

  assert.equal(requests.length, 1)
  assert.equal(requests[0].text, '写一份周报')
  assert.equal(state.draft, '请帮我写一份条理清晰的周报，并列出下周计划。')
  assert.equal(calls.setDraft.length, 1)
})

test('a text selection outside the composer does not turn the logo into selection optimization', async () => {
  const outside = {
    closest() { return null },
  }
  const harness = await createClientHarness({
    window: {
      getSelection() {
        return {
          isCollapsed: false,
          rangeCount: 1,
          anchorNode: outside,
          focusNode: outside,
          toString: () => '助手回复里被划选的文字',
        }
      },
    },
  })
  const draft = '请帮我写一份周报，并列出下周计划。'
  const state = { draft, draftRev: 4, phase: 'plain', attachmentIds: [], occurrences: [] }
  const requests = []
  const props = {
    ...createProps(async (request) => {
      requests.push(request)
      return { ok: true, value: { ok: true, text: '整段优化' } }
    }),
    useInput: selector => selector(state),
    inputActions: {
      captureInsertion() { return { start: 3, end: 8, draftRev: state.draftRev } },
      setDraft(value) { state.draft = value; state.draftRev += 1 },
    },
  }
  harness.mount(props)
  await findElement(harness.getTree(), byClass('dsh-prompt-optimizer-button')).props.onClick()
  await settle()

  assert.equal(requests[0].text, draft)
  assert.equal(state.draft, '整段优化')
})
