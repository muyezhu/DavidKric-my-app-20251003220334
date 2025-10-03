import { NextRequest, NextResponse } from 'next/server';
import { parsePDFWithDocling, parsePDFFromURL, validateUnicodeSupport } from '@/lib/docling-service';

export const dynamic = 'force-dynamic';

/**
 * POST /api/docling/parse
 * Parses a PDF using Docling service
 * 
 * Body can contain either:
 * - url: URL of the PDF to parse
 * - file: Base64 encoded PDF file
 * 
 * Options:
 * - do_ocr: Enable OCR for scanned PDFs (default: false)
 * - format: Output format ('json', 'markdown', 'text') (default: 'json')
 * - page_numbers: Array of specific page numbers to parse
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, file, options = {} } = body;

    if (!url && !file) {
      return NextResponse.json(
        { error: 'Either "url" or "file" must be provided' },
        { status: 400 }
      );
    }

    let result;
    
    if (url) {
      // Parse from URL
      console.log('Parsing PDF from URL:', url);
      result = await parsePDFFromURL(url, options);
    } else {
      // Parse from base64 file
      console.log('Parsing PDF from uploaded file');
      const buffer = Buffer.from(file, 'base64');
      result = await parsePDFWithDocling(buffer, options);
    }

    // Validate Unicode support if content is available
    let unicodeValidation = null;
    if (result.content) {
      unicodeValidation = validateUnicodeSupport(result.content);
      console.log('Unicode validation:', unicodeValidation);
    }

    return NextResponse.json({
      success: true,
      data: result,
      unicodeValidation,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error in Docling parse route:', error);
    return NextResponse.json(
      { 
        error: 'Failed to parse PDF',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/docling/parse?url=<pdf-url>
 * Simple GET endpoint for parsing PDFs from URLs
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get('url');
  const format = request.nextUrl.searchParams.get('format') || 'json';
  const doOcr = request.nextUrl.searchParams.get('ocr') === 'true';
  
  if (!url) {
    return NextResponse.json(
      { error: 'URL parameter is required' },
      { status: 400 }
    );
  }

  try {
    const result = await parsePDFFromURL(url, {
      format: format as 'json' | 'markdown' | 'text',
      do_ocr: doOcr,
    });

    // Validate Unicode support if content is available
    let unicodeValidation = null;
    if (result.content) {
      unicodeValidation = validateUnicodeSupport(result.content);
    }

    return NextResponse.json({
      success: true,
      data: result,
      unicodeValidation,
      requestedUrl: url,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error in Docling GET route:', error);
    return NextResponse.json(
      { 
        error: 'Failed to parse PDF',
        details: error instanceof Error ? error.message : 'Unknown error',
        url,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}