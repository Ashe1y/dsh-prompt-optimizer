/**
 * Local, bounded extraction of text from composer file attachments.
 *
 * Only bytes already read by the Host are passed here. Nothing in this module
 * sends data to a model or performs network access. Office and PDF parsing
 * uses the vendored officeparser slim bundle with OCR disabled: text and tables are extracted locally;
 * embedded images, charts, and image-only pages are reported as unparsed
 * visual content rather than silently treated as understood.
 */

export const MAX_ATTACHMENT_FILES = 8
export const MAX_FILE_ATTACHMENT_BYTES = 15 * 1024 * 1024
export const MAX_TEXT_ATTACHMENT_BYTES = 2 * 1024 * 1024
export const MAX_CHARS_PER_ATTACHMENT = 8_000
export const MAX_TOTAL_ATTACHMENT_CHARS = 20_000

const TEXT_EXTENSIONS = new Set([
  'txt', 'text', 'md', 'markdown', 'mdx', 'rst', 'adoc',
  'json', 'jsonc', 'json5', 'jsonl', 'ndjson', 'csv', 'tsv',
  'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'properties',
  'xml', 'xhtml', 'html', 'htm', 'css', 'scss', 'sass', 'less',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'mts', 'cts',
  'py', 'java', 'kt', 'kts', 'go', 'rs', 'rb', 'php',
  'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'cs', 'swift', 'scala',
  'lua', 'pl', 'pm', 'r', 'sql', 'sh', 'bash', 'zsh', 'fish',
  'ps1', 'bat', 'cmd', 'gradle', 'groovy', 'vue', 'svelte', 'astro',
  'tf', 'hcl', 'proto', 'graphql', 'gql',
])

const TEXT_BASENAMES = new Set([
  'dockerfile', 'makefile', 'license', 'licence', 'readme', 'changelog', '.env',
  '.gitignore', '.editorconfig', '.npmrc',
])

const DOCUMENT_FORMATS = new Map([
  ['pdf', 'pdf'],
  ['docx', 'docx'],
  ['xlsx', 'xlsx'],
  ['pptx', 'pptx'],
])

const AUDIO_EXTENSIONS = new Set([
  'aac', 'aiff', 'aif', 'alac', 'amr', 'ape', 'caf', 'flac', 'm4a', 'm4b',
  'mid', 'midi', 'mp3', 'mpga', 'oga', 'ogg', 'opus', 'ra', 'wav', 'wma',
])

const VIDEO_EXTENSIONS = new Set([
  '3g2', '3gp', 'avi', 'flv', 'm4v', 'mkv', 'mov', 'mp4', 'mpeg', 'mpg',
  'ogv', 'qt', 'ts', 'vob', 'webm', 'wmv', 'mts', 'm2ts',
])

const LEGACY_OFFICE_EXTENSIONS = new Set(['doc', 'xls', 'ppt', 'dot', 'xlt', 'pot', 'pps', 'rtf'])

/** Create an error whose attachmentCode maps to a localized client message. */
export function attachmentError(code, message) {
  const error = new Error(message)
  error.attachmentCode = code
  return error
}

function fileNameOf(name) {
  const value = typeof name === 'string' ? name : ''
  return value.split(/[\\/]/u).pop() || 'attachment'
}

function extensionOf(name) {
  const base = fileNameOf(name).toLowerCase()
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot + 1) : ''
}

function normalizeText(value) {
  return typeof value === 'string' ? value.replace(/\r\n?/gu, '\n').trim() : ''
}

function clipToStart(text, limit) {
  if (text.length <= limit) return text
  if (limit <= 0) return ''
  if (limit === 1) return '…'
  return `${text.slice(0, limit - 1).trimEnd()}…`
}

/** Classify one attachment by its file name without reading its bytes. */
export function classifyFileAttachment(name) {
  const base = fileNameOf(name).toLowerCase()
  const ext = extensionOf(name)
  if (TEXT_BASENAMES.has(base) || TEXT_EXTENSIONS.has(ext)) {
    return { kind: 'text', format: ext || 'text' }
  }
  const document = DOCUMENT_FORMATS.get(ext)
  if (document !== undefined) return { kind: 'document', format: document }
  if (AUDIO_EXTENSIONS.has(ext)) return { kind: 'unsupported', reason: 'audio' }
  if (VIDEO_EXTENSIONS.has(ext)) return { kind: 'unsupported', reason: 'video' }
  if (LEGACY_OFFICE_EXTENSIONS.has(ext)) return { kind: 'unsupported', reason: 'legacy-office' }
  return { kind: 'unsupported', reason: 'unknown' }
}

function unsupportedMessage(name, reason) {
  switch (reason) {
    case 'audio':
      return `Audio attachments are not supported (${name}). No speech-to-text capability is configured.`
    case 'video':
      return `Video attachments are not supported (${name}). No video or transcription capability is configured.`
    case 'legacy-office':
      return `Legacy binary Office files are not supported (${name}). Convert the file to .docx, .xlsx, or .pptx first.`
    default:
      return `This file type is not supported (${name}).`
  }
}

function attachmentBytesLimit(name) {
  const info = classifyFileAttachment(name)
  return info.kind === 'text' ? MAX_TEXT_ATTACHMENT_BYTES : MAX_FILE_ATTACHMENT_BYTES
}

export { attachmentBytesLimit }

function decodeText(bytes) {
  const b0 = bytes[0]
  const b1 = bytes[1]
  let order
  if (b0 === 0xff && b1 === 0xfe) order = ['utf-16le', 'utf-8', 'gb18030']
  else if (b0 === 0xfe && b1 === 0xff) order = ['utf-16be', 'utf-8', 'gb18030']
  else order = ['utf-8', 'gb18030']
  for (const encoding of order) {
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(bytes).replace(/^\uFEFF/u, '')
    } catch (_error) {
      // Try the next common text encoding.
    }
  }
  return null
}

/**
 * Check whether a decoded text file looks like binary data despite its name.
 * Legitimate tab/newline/form-feed characters are allowed.
 */
function looksBinary(text) {
  if (text.includes('\u0000')) return true
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0c) || code === 0x7f) return true
  }
  return false
}

function countVisualNodes(nodes) {
  let count = 0
  const visit = (node) => {
    if (node === null || typeof node !== 'object') return
    if (node.type === 'image' || node.type === 'chart') count += 1
    if (Array.isArray(node.children)) for (const child of node.children) visit(child)
  }
  for (const node of Array.isArray(nodes) ? nodes : []) visit(node)
  return count
}

function tidyCell(text) {
  return normalizeText(text).replace(/\t+/gu, ' ').replace(/\s*\n\s*/gu, ' ').trim()
}

/**
 * Render one officeparser AST node as plain text. Tables become tab-separated
 * rows; rows become tab-separated cells. Image and chart nodes contribute no
 * invented content (their count is reported separately).
 */
export function officeNodeText(node) {
  if (node === null || typeof node !== 'object') return ''
  const type = node.type
  if (type === 'image' || type === 'chart' || type === 'drawing' || type === 'break') return ''
  if (type === 'row') {
    const cells = Array.isArray(node.children) ? node.children : []
    const row = cells.map((cell) => {
      const text = normalizeText(cell?.text)
      return text === '' ? officeNodeText(cell) : tidyCell(text)
    }).join('\t')
    return row.replace(/\t+$/u, '').trim()
  }
  if (type === 'table') {
    const rows = Array.isArray(node.children) ? node.children : []
    return rows.map(row => officeNodeText(row)).filter(Boolean).join('\n')
  }
  const ownText = normalizeText(node.text)
  if (ownText !== '') return ownText
  if (Array.isArray(node.children)) {
    return node.children.map(child => officeNodeText(child)).filter(Boolean).join('\n')
  }
  return ''
}

function uniqueWarnings(...groups) {
  const seen = new Set()
  const result = []
  for (const group of groups) {
    for (const warning of Array.isArray(group) ? group : []) {
      let text
      if (typeof warning === 'string') text = warning
      else if (warning !== null && typeof warning === 'object') text = warning.message ?? warning.code ?? ''
      else text = ''
      text = normalizeText(String(text)).replace(/\s+/gu, ' ').slice(0, 400)
      if (text === '' || seen.has(text)) continue
      seen.add(text)
      result.push(text)
    }
  }
  return result
}

function extractPdfSections(ast) {
  const content = Array.isArray(ast.content) ? ast.content : []
  const pages = content.filter(node => node?.type === 'page')
  const sections = []
  const warnings = []
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    const number = Number.isInteger(page?.metadata?.pageNumber) ? page.metadata.pageNumber : index + 1
    const text = normalizeText(page?.text)
    if (text === '') {
      sections.push({
        source: `page ${number}`,
        text: '',
        note: 'No extractable text. This may be a scanned or image-only page; OCR was not applied.',
      })
      warnings.push(`Page ${number} has no extractable text; it may be scanned or image-only. OCR was not applied.`)
    } else {
      sections.push({ source: `page ${number}`, text })
    }
  }
  if (pages.length === 0) {
    const fallback = normalizeText(ast.text)
    if (fallback !== '') sections.push({ source: 'document', text: fallback })
  }
  return { sections, warnings }
}

function extractWorkbookSections(ast) {
  const content = Array.isArray(ast.content) ? ast.content : []
  const sections = []
  const warnings = []
  let sheetNumber = 0
  for (const node of content) {
    if (node?.type !== 'sheet') continue
    sheetNumber += 1
    const name = typeof node.metadata?.sheetName === 'string' && node.metadata.sheetName.trim() !== ''
      ? node.metadata.sheetName.trim()
      : `Sheet${sheetNumber}`
    const text = officeNodeText(node)
    if (text === '') {
      warnings.push(`Worksheet "${name}" has no extractable cell text.`)
      continue
    }
    sections.push({ source: `sheet: ${name}`, text })
  }
  return { sections, warnings }
}

function extractSlidesSections(ast) {
  const content = Array.isArray(ast.content) ? ast.content : []
  const sections = []
  const warnings = []
  let slideNumber = 0
  for (const node of content) {
    if (node?.type !== 'slide') continue
    slideNumber += 1
    const number = Number.isInteger(node.metadata?.slideNumber) ? node.metadata.slideNumber : slideNumber
    const text = officeNodeText(node)
    if (text === '') {
      warnings.push(`Slide ${number} has no extractable text; its visual content was not analyzed.`)
      continue
    }
    sections.push({ source: `slide ${number}`, text })
  }
  return { sections, warnings }
}

function parseErrorText(error) {
  const raw = error instanceof Error ? error.message : String(error)
  return raw.replace(/\s+/gu, ' ').trim().slice(0, 350)
}

async function extractDocument(name, format, bytes, signal) {
  let OfficeParser
  try {
    ({ OfficeParser } = await import('./vendor/officeparser.browser.slim.mjs'))
  } catch (error) {
    throw attachmentError('attachment-unavailable', `The local document parser could not be loaded: ${parseErrorText(error)}`)
  }
  let ast
  try {
    const options = {
      fileType: format,
      extractAttachments: true,
      ocr: false,
      allowRemoteAssets: false,
      includeRawContent: false,
      decompressionLimits: {
        maxUncompressedBytes: 80 * 1024 * 1024,
        maxZipEntries: 2_000,
        maxTableCells: 200_000,
        maxXmlElements: 500_000,
        maxRawContentLength: 1_000_000,
      },
      ...(signal === undefined ? {} : { abortSignal: signal }),
    }
    ast = await OfficeParser.parseOffice(bytes, options)
  } catch (error) {
    if (signal?.aborted) throw error
    const detail = parseErrorText(error)
    if (/password|encrypted/iu.test(detail)) {
      throw attachmentError('attachment-invalid', `The ${format.toUpperCase()} attachment "${name}" is encrypted or password-protected. Remove its password and try again. ${detail}`)
    }
    throw attachmentError('attachment-invalid', `Could not parse ${format.toUpperCase()} attachment "${name}": ${detail}`)
  }
  if (ast === null || typeof ast !== 'object') {
    throw attachmentError('attachment-invalid', `The parser returned no result for "${name}".`)
  }

  let sections
  let parseWarnings
  if (format === 'docx') {
    try {
      const converted = await ast.to('text')
      sections = normalizeText(converted?.value) === '' ? [] : [{ source: 'document', text: normalizeText(converted.value) }]
    } catch (error) {
      throw attachmentError('attachment-invalid', `Could not convert DOCX attachment "${name}" to text: ${parseErrorText(error)}`)
    }
    parseWarnings = Array.isArray(ast.warnings) ? ast.warnings : []
  } else if (format === 'pdf') {
    const extracted = extractPdfSections(ast)
    sections = extracted.sections
    parseWarnings = [...extracted.warnings, ...(Array.isArray(ast.warnings) ? ast.warnings : [])]
  } else if (format === 'xlsx') {
    const extracted = extractWorkbookSections(ast)
    sections = extracted.sections
    parseWarnings = [...extracted.warnings, ...(Array.isArray(ast.warnings) ? ast.warnings : [])]
  } else if (format === 'pptx') {
    const extracted = extractSlidesSections(ast)
    sections = extracted.sections
    parseWarnings = [...extracted.warnings, ...(Array.isArray(ast.warnings) ? ast.warnings : [])]
  } else {
    throw attachmentError('attachment-invalid', `No local parser is available for "${name}".`)
  }

  const text = sections.map(section => section.text).filter(Boolean).join('\n').trim()
  if (text === '') {
    const visuals = countVisualNodes(ast.content)
    throw attachmentError(
      'attachment-invalid',
      `No extractable text was found in "${name}".${visuals > 0 ? ' The document contains visual content.' : ''} Scanned documents, images, and charts are not OCR-processed.`,
    )
  }

  const warnings = uniqueWarnings(parseWarnings)
  const visuals = countVisualNodes(ast.content)
  if (visuals > 0) {
    warnings.push(`Contains ${visuals} embedded image(s) or chart(s) whose visual content was not analyzed. OCR/vision analysis is not enabled for document attachments.`)
  }
  return {
    name: fileNameOf(name),
    kind: format,
    sections,
    warnings,
    truncated: false,
  }
}

/**
 * Extract one attachment to bounded evidence with source labels.
 * @param {string} name file name used for type routing and provenance
 * @param {Uint8Array} bytes already-read file bytes
 * @param {AbortSignal} [signal] cancellation for parsers that support it
 */
export async function extractFileAttachment(name, bytes, signal) {
  if (!(bytes instanceof Uint8Array)) throw attachmentError('attachment-invalid', `No bytes were supplied for "${fileNameOf(name)}".`)
  if (signal?.aborted) throw signal.reason ?? new Error('Optimization cancelled')
  const info = classifyFileAttachment(name)
  const displayName = fileNameOf(name)
  if (info.kind === 'unsupported') {
    throw attachmentError('attachment-unsupported', unsupportedMessage(displayName, info.reason))
  }
  if (info.kind === 'text') {
    if (bytes.byteLength > MAX_TEXT_ATTACHMENT_BYTES) {
      throw attachmentError('attachment-too-large', `Text attachment "${displayName}" exceeds the ${MAX_TEXT_ATTACHMENT_BYTES} byte limit.`)
    }
    const text = decodeText(bytes)
    if (text === null || looksBinary(text)) {
      throw attachmentError('attachment-invalid', `The text attachment "${displayName}" is not readable UTF-8, UTF-16, or GB18030 text.`)
    }
    const normalized = normalizeText(text)
    if (normalized === '') {
      throw attachmentError('attachment-invalid', `Text attachment "${displayName}" is empty.`)
    }
    return {
      name: displayName,
      kind: 'text',
      sections: [{ source: extensionOf(displayName) || 'file', text: normalized }],
      warnings: [],
      truncated: false,
    }
  }
  if (bytes.byteLength > MAX_FILE_ATTACHMENT_BYTES) {
    throw attachmentError('attachment-too-large', `Attachment "${displayName}" exceeds the ${MAX_FILE_ATTACHMENT_BYTES} byte limit.`)
  }
  return extractDocument(displayName, info.format, bytes, signal)
}

/**
 * Apply per-file and aggregate character limits to extracted evidence.
 * Truncation and omitted sections are represented explicitly, never by silently
 * returning a shorter list with no indication.
 * @param {any[]} entries extracted attachment evidence in attachment order
 */
export function limitAttachmentEvidence(entries, options = {}) {
  const maxFileChars = options.maxFileChars ?? MAX_CHARS_PER_ATTACHMENT
  const maxTotalChars = options.maxTotalChars ?? MAX_TOTAL_ATTACHMENT_CHARS
  let remainingTotal = Math.max(0, maxTotalChars)
  const result = []
  for (const entry of Array.isArray(entries) ? entries : []) {
    const rawSections = Array.isArray(entry.sections) ? entry.sections : []
    const fileLimit = Math.min(maxFileChars, remainingTotal)
    const sections = []
    let used = 0
    let truncated = entry.truncated === true
    let omittedSections = 0
    let stoppedByLimit = false
    for (let index = 0; index < rawSections.length; index += 1) {
      const section = rawSections[index]
      if (stoppedByLimit) {
        omittedSections += 1
        continue
      }
      const original = typeof section.text === 'string' ? section.text : ''
      if (original === '') {
        sections.push({ source: section.source, text: '', ...(section.note ? { note: section.note } : {}) })
        continue
      }
      const room = fileLimit - used
      if (room <= 0) {
        omittedSections += 1
        truncated = true
        stoppedByLimit = true
        continue
      }
      let text = original
      let sectionTruncated = false
      if (text.length > room) {
        text = clipToStart(text, room)
        sectionTruncated = true
        truncated = true
        stoppedByLimit = true
      }
      used += text.length
      sections.push({
        source: section.source,
        text,
        ...(sectionTruncated ? { truncated: true } : {}),
        ...(section.note ? { note: section.note } : {}),
      })
    }
    const warnings = [...(Array.isArray(entry.warnings) ? entry.warnings : [])]
    if (truncated && entry.truncated !== true) {
      warnings.push('Attachment content was truncated because it exceeded the text extraction limit.')
    }
    if (omittedSections > 0) {
      warnings.push(`${omittedSections} section(s) were omitted because the text extraction limit was reached.`)
    }
    remainingTotal = Math.max(0, remainingTotal - used)
    result.push({
      ...entry,
      sections,
      warnings,
      truncated,
      chars: used,
      omittedSections,
    })
  }
  return result
}
