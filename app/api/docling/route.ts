import { NextRequest, NextResponse } from 'next/server';

import { convertPdfWithDocling, DoclingServiceError } from '@/lib/docling';

type JsonRecord = Record<string, unknown>;

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.includes('multipart/form-data')) {
    return NextResponse.json(
      { error: 'Content-Type must be multipart/form-data with a file field named "file".' },
      { status: 415 },
    );
  }

  const formData = await request.formData();
  const file = formData.get('file');

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing PDF file in "file" form field.' }, { status: 400 });
  }

  const baseUrlEntry = formData.get('baseUrl');
  const toFormatsEntry = formData.get('toFormats');
  const optionsEntry = formData.get('options');

  let baseUrl: string | undefined;
  if (typeof baseUrlEntry === 'string' && baseUrlEntry.trim().length > 0) {
    baseUrl = baseUrlEntry.trim();
  }

  let toFormats: string[] | undefined;
  if (typeof toFormatsEntry === 'string' && toFormatsEntry.trim().length > 0) {
    try {
      const parsed = JSON.parse(toFormatsEntry);
      if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
        toFormats = parsed;
      } else {
        toFormats = toFormatsEntry.split(',').map((value) => value.trim()).filter(Boolean);
      }
    } catch (error) {
      toFormats = toFormatsEntry.split(',').map((value) => value.trim()).filter(Boolean);
    }
  }

  let doclingOptions: JsonRecord | undefined;
  if (typeof optionsEntry === 'string' && optionsEntry.trim().length > 0) {
    try {
      doclingOptions = JSON.parse(optionsEntry) as JsonRecord;
    } catch (error) {
      return NextResponse.json({ error: 'Unable to parse options JSON.' }, { status: 400 });
    }
  }

  try {
    const result = await convertPdfWithDocling(file, {
      baseUrl,
      toFormats,
      doclingOptions,
    });

    return NextResponse.json({
      pages: result.pages,
      sections: result.sections,
      raw: result.raw,
      receivedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof DoclingServiceError) {
      return NextResponse.json(
        {
          error: error.message,
          status: error.status,
          details: error.details,
        },
        { status: error.status ?? 502 },
      );
    }

    console.error('Unexpected Docling integration error', error);
    return NextResponse.json(
      {
        error: 'Unexpected error while contacting Docling.',
      },
      { status: 500 },
    );
  }
}
