import { NextResponse } from 'next/server';

interface DoclingOptions {
  do_ocr?: boolean;
  format?: 'json' | 'markdown' | 'text';
  page_numbers?: number[];
  [key: string]: any;
}

interface DoclingResponse {
  content?: string;
  pages?: Array<{
    page_number: number;
    content: string;
    [key: string]: any;
  }>;
  metadata?: {
    num_pages?: number;
    [key: string]: any;
  };
  error?: string;
}

const DOCLING_SERVER_URL = process.env.DOCLING_SERVER_URL || 'http://localhost:5000';

/**
 * Sends a PDF to Docling-serve for parsing and returns structured output
 * @param pdfData - PDF file as ArrayBuffer or Buffer
 * @param options - Optional Docling parsing options
 * @returns Parsed PDF data from Docling
 */
export async function parsePDFWithDocling(
  pdfData: ArrayBuffer | Buffer,
  options: DoclingOptions = {}
): Promise<DoclingResponse> {
  try {
    console.log('Docling: Starting PDF parsing...');
    console.log('Docling server URL:', DOCLING_SERVER_URL);
    
    // Create form data
    const formData = new FormData();
    
    // Convert ArrayBuffer to Blob if needed
    const blob = pdfData instanceof ArrayBuffer 
      ? new Blob([pdfData], { type: 'application/pdf' })
      : new Blob([pdfData], { type: 'application/pdf' });
    
    formData.append('file', blob, 'document.pdf');
    
    // Add options as form fields
    Object.entries(options).forEach(([key, value]) => {
      if (value !== undefined) {
        formData.append(key, JSON.stringify(value));
      }
    });

    // Make request to Docling server
    const response = await fetch(`${DOCLING_SERVER_URL}/parse`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Docling: Server error:', response.status, errorText);
      throw new Error(`Docling server error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('Docling: Successfully parsed PDF');
    
    return result;
  } catch (error) {
    console.error('Docling: Error parsing PDF:', error);
    throw error;
  }
}

/**
 * Fetches a PDF from URL and parses it with Docling
 * @param pdfUrl - URL of the PDF to parse
 * @param options - Optional Docling parsing options
 * @returns Parsed PDF data from Docling
 */
export async function parsePDFFromURL(
  pdfUrl: string,
  options: DoclingOptions = {}
): Promise<DoclingResponse> {
  try {
    console.log('Docling: Fetching PDF from URL:', pdfUrl);
    
    // Fetch the PDF
    const response = await fetch(pdfUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/pdf,*/*',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch PDF: ${response.status} ${response.statusText}`);
    }

    const pdfBuffer = await response.arrayBuffer();
    console.log('Docling: Fetched PDF, size:', pdfBuffer.byteLength, 'bytes');
    
    // Parse with Docling
    return await parsePDFWithDocling(pdfBuffer, options);
  } catch (error) {
    console.error('Docling: Error fetching/parsing PDF from URL:', error);
    throw error;
  }
}

/**
 * Health check for Docling server
 * @returns Server status
 */
export async function checkDoclingHealth(): Promise<{ 
  status: 'healthy' | 'unhealthy'; 
  message?: string;
  version?: string;
}> {
  try {
    const response = await fetch(`${DOCLING_SERVER_URL}/health`, {
      method: 'GET',
    });

    if (response.ok) {
      const data = await response.json();
      return { 
        status: 'healthy',
        version: data.version,
        message: 'Docling server is running'
      };
    } else {
      return { 
        status: 'unhealthy',
        message: `Server returned status ${response.status}`
      };
    }
  } catch (error) {
    console.error('Docling: Health check failed:', error);
    return { 
      status: 'unhealthy',
      message: error instanceof Error ? error.message : 'Connection failed'
    };
  }
}

/**
 * Validates if the parsed content contains proper Unicode support (e.g., Hebrew text)
 * @param content - Text content to validate
 * @returns Validation result
 */
export function validateUnicodeSupport(content: string): {
  hasUnicode: boolean;
  hasHebrew: boolean;
  unicodeBlocks: string[];
} {
  const hebrewRegex = /[\u0590-\u05FF]/;
  const arabicRegex = /[\u0600-\u06FF]/;
  const cjkRegex = /[\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]/;
  
  const unicodeBlocks: string[] = [];
  
  if (hebrewRegex.test(content)) unicodeBlocks.push('Hebrew');
  if (arabicRegex.test(content)) unicodeBlocks.push('Arabic');
  if (cjkRegex.test(content)) unicodeBlocks.push('CJK');
  
  return {
    hasUnicode: unicodeBlocks.length > 0,
    hasHebrew: hebrewRegex.test(content),
    unicodeBlocks,
  };
}