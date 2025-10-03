import { Buffer } from 'node:buffer';

type Primitive = string | number | boolean;

type DoclingRawDocument = {
  md_content?: string | null;
  json_content?: unknown;
  html_content?: string | null;
  text_content?: string | null;
  doctags_content?: string | null;
};

export interface DoclingConvertResponse {
  document?: DoclingRawDocument;
  status?: string;
  processing_time?: number;
  timings?: Record<string, unknown>;
  errors?: unknown[];
}

export interface DoclingPageText {
  pageNumber: number;
  text: string;
}

export interface DoclingSectionText {
  id: string;
  title?: string;
  level?: number;
  text: string;
}

export interface DoclingTextExtraction {
  raw: DoclingConvertResponse;
  pages: DoclingPageText[];
  sections: DoclingSectionText[];
}

type DoclingFileInput =
  | File
  | Blob
  | Buffer
  | ArrayBuffer
  | Uint8Array
  | { arrayBuffer: () => Promise<ArrayBuffer> };

export interface DoclingClientOptions {
  /**
   * Base URL of the Docling Serve instance.
   * Defaults to the value of DOCLING_SERVE_URL or http://127.0.0.1:5001.
   */
  baseUrl?: string;
  /**
   * Additional request options forwarded to fetch.
   */
  requestInit?: Omit<RequestInit, 'method' | 'body'>;
  /**
   * Extra options sent to Docling under the `options` key.
   */
  doclingOptions?: Record<string, unknown>;
  /**
   * Desired output formats. Defaults to ['json', 'text'].
   */
  toFormats?: string[];
}

export class DoclingServiceError extends Error {
  constructor(message: string, readonly status?: number, readonly details?: unknown) {
    super(message);
    this.name = 'DoclingServiceError';
  }
}

const DEFAULT_BASE_URL = process.env.DOCLING_SERVE_URL ?? 'http://127.0.0.1:5001';

export async function convertPdfWithDocling(
  file: DoclingFileInput,
  options: DoclingClientOptions = {},
): Promise<DoclingTextExtraction> {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const { blob, filename } = await normalizeInputFile(file);

  const formData = new FormData();
  formData.append('files', blob, filename);

  const doclingOptions: Record<string, unknown> = { ...(options.doclingOptions ?? {}) };
  if (!('to_formats' in doclingOptions) && options.toFormats) {
    doclingOptions.to_formats = options.toFormats;
  }
  if (!('to_formats' in doclingOptions)) {
    doclingOptions.to_formats = ['json', 'text'];
  }

  formData.append('parameters', JSON.stringify({ options: doclingOptions }));

  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/v1alpha/convert/file`, {
    method: 'POST',
    body: formData,
    ...(options.requestInit ?? {}),
  });

  if (!response.ok) {
    let details: unknown;
    try {
      details = await response.json();
    } catch (error) {
      details = await response.text();
    }
    throw new DoclingServiceError(
      `Docling request failed with status ${response.status}`,
      response.status,
      details,
    );
  }

  const payload = (await response.json()) as DoclingConvertResponse;
  const pages = extractPages(payload.document);
  const sections = extractSections(payload.document);

  return {
    raw: payload,
    pages,
    sections,
  };
}

async function normalizeInputFile(input: DoclingFileInput): Promise<{ blob: Blob; filename: string }> {
  const fallbackName = 'document.pdf';

  if (input instanceof Blob) {
    const filename = typeof (input as File).name === 'string' && (input as File).name
      ? (input as File).name
      : fallbackName;
    return { blob: input, filename };
  }

  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(input)) {
    return { blob: new Blob([input]), filename: fallbackName };
  }

  if (input instanceof ArrayBuffer) {
    return { blob: new Blob([input]), filename: fallbackName };
  }

  if (ArrayBuffer.isView(input)) {
    return { blob: new Blob([input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength)]), filename: fallbackName };
  }

  if (typeof input === 'object' && input && 'arrayBuffer' in input && typeof input.arrayBuffer === 'function') {
    const buffer = await input.arrayBuffer();
    return { blob: new Blob([buffer]), filename: fallbackName };
  }

  throw new TypeError('Unsupported file input provided to convertPdfWithDocling');
}

function extractPages(document?: DoclingRawDocument): DoclingPageText[] {
  if (!document) return [];
  const pages: DoclingPageText[] = [];
  const jsonContent = document.json_content;

  const pageNodes = resolvePages(jsonContent);
  if (pageNodes.length > 0) {
    pageNodes.forEach((pageNode, index) => {
      const text = mergeTextSegments(collectTextSegments(pageNode));
      if (text) {
        const pageNumber = resolvePageNumber(pageNode, index + 1);
        pages.push({ pageNumber, text });
      }
    });
  }

  if (pages.length === 0 && typeof document.text_content === 'string') {
    const segments = document.text_content.split(/\f+/);
    segments.forEach((segment, index) => {
      const text = segment.trim();
      if (text) {
        pages.push({ pageNumber: index + 1, text });
      }
    });
  }

  return pages;
}

function extractSections(document?: DoclingRawDocument): DoclingSectionText[] {
  if (!document) return [];
  const jsonContent = document.json_content;
  const sectionNodes = resolveSections(jsonContent);
  const sections: DoclingSectionText[] = [];
  let autoId = 0;

  const walk = (section: unknown): void => {
    if (!isObject(section)) return;

    const id = typeof section.id === 'string' && section.id.length > 0
      ? section.id
      : `section-${++autoId}`;
    const level = typeof section.level === 'number'
      ? section.level
      : typeof section.depth === 'number'
        ? section.depth
        : undefined;

    const title = resolveTitle(section);
    const contentCandidates = collectSectionContent(section);
    const text = mergeTextSegments(contentCandidates.flatMap((candidate) => collectTextSegments(candidate)));

    if (text) {
      sections.push({ id, level, title, text });
    }

    const children = Array.isArray(section.children)
      ? section.children
      : Array.isArray((section as { sections?: unknown[] }).sections)
        ? (section as { sections?: unknown[] }).sections!
        : [];

    children.forEach((child) => walk(child));
  };

  sectionNodes.forEach((section) => walk(section));

  return sections;
}

function resolveTitle(section: Record<string, unknown>): string | undefined {
  if (typeof section.title === 'string') return section.title.trim();
  if (isObject(section.title)) {
    const titleSegments = collectTextSegments(section.title);
    const merged = mergeTextSegments(titleSegments);
    if (merged) return merged;
  }

  if (typeof section.heading === 'string') return section.heading.trim();
  if (isObject(section.heading)) {
    const headingSegments = collectTextSegments(section.heading);
    const merged = mergeTextSegments(headingSegments);
    if (merged) return merged;
  }

  return undefined;
}

function collectSectionContent(section: Record<string, unknown>): unknown[] {
  const contentFields: unknown[] = [];
  if (Array.isArray(section.content)) contentFields.push(...section.content);
  if (Array.isArray((section as { contents?: unknown[] }).contents)) {
    contentFields.push(...((section as { contents?: unknown[] }).contents ?? []));
  }
  if (Array.isArray((section as { paragraphs?: unknown[] }).paragraphs)) {
    contentFields.push(...((section as { paragraphs?: unknown[] }).paragraphs ?? []));
  }
  if (contentFields.length === 0) {
    contentFields.push(section);
  }
  return contentFields;
}

function resolvePageNumber(pageNode: unknown, fallback: number): number {
  if (isObject(pageNode)) {
    const candidates: Primitive[] = [
      pageNode.page_number,
      pageNode.pageNumber,
      pageNode.number,
      pageNode.page,
      pageNode.index,
    ].filter((value): value is Primitive => typeof value === 'number' || typeof value === 'string');

    for (const candidate of candidates) {
      const parsed = typeof candidate === 'string' ? parseInt(candidate, 10) : candidate;
      if (!Number.isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return fallback;
}

function resolvePages(jsonContent: unknown): unknown[] {
  if (!jsonContent) return [];
  if (Array.isArray((jsonContent as { pages?: unknown[] }).pages)) {
    return (jsonContent as { pages?: unknown[] }).pages ?? [];
  }
  if (isObject(jsonContent) && isObject((jsonContent as { document?: unknown }).document)) {
    const document = (jsonContent as { document?: unknown }).document as { pages?: unknown[] };
    if (Array.isArray(document.pages)) {
      return document.pages ?? [];
    }
  }
  if (Array.isArray(jsonContent)) {
    return jsonContent.flatMap((item) => resolvePages(item));
  }
  return [];
}

function resolveSections(jsonContent: unknown): unknown[] {
  if (!jsonContent) return [];
  if (Array.isArray((jsonContent as { sections?: unknown[] }).sections)) {
    return (jsonContent as { sections?: unknown[] }).sections ?? [];
  }
  if (isObject(jsonContent) && isObject((jsonContent as { document?: unknown }).document)) {
    const document = (jsonContent as { document?: unknown }).document as { sections?: unknown[] };
    if (Array.isArray(document.sections)) {
      return document.sections ?? [];
    }
  }
  if (Array.isArray(jsonContent)) {
    return jsonContent.flatMap((item) => resolveSections(item));
  }
  return [];
}

function collectTextSegments(value: unknown, visited = new WeakSet<object>()): string[] {
  if (typeof value === 'string') {
    return [value];
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return [String(value)];
  }

  if (!value || typeof value !== 'object') {
    return [];
  }

  if (visited.has(value)) {
    return [];
  }

  visited.add(value);

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectTextSegments(item, visited));
  }

  const result: string[] = [];
  const obj = value as Record<string, unknown>;
  const preferredKeys = [
    'text',
    'value',
    'content',
    'caption',
    'title',
    'label',
    'alt',
  ];

  preferredKeys.forEach((key) => {
    const field = obj[key];
    if (typeof field === 'string') {
      result.push(field);
    }
  });

  Object.values(obj).forEach((field) => {
    if (field && (typeof field === 'object' || Array.isArray(field))) {
      result.push(...collectTextSegments(field, visited));
    } else if (typeof field === 'string' || typeof field === 'number' || typeof field === 'boolean') {
      result.push(String(field));
    }
  });

  return result;
}

function mergeTextSegments(segments: string[]): string {
  const normalized: string[] = [];
  segments.forEach((segment) => {
    const cleaned = segment.replace(/[\t\r]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return;
    if (normalized.length === 0 || normalized[normalized.length - 1] !== cleaned) {
      normalized.push(cleaned);
    }
  });
  return normalized.join('\n');
}

function isObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
