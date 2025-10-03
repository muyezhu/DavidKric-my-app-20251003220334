# Docling-Serve Integration Guide

This document describes the integration of Docling-serve for PDF parsing and text extraction in the Next.js application.

## Overview

Docling is an open-source toolkit for AI-driven document conversion that can extract structured text and layout information from PDFs. The integration provides:

- Text extraction from PDFs (including Unicode/Hebrew support)
- Optional OCR for scanned documents
- Multiple output formats (JSON, Markdown, Text)
- Page-by-page content extraction

## Prerequisites

1. **Docling-serve must be running** - Follow the [Docling-serve setup guide](https://github.com/DavidKric/docling-serve)
2. Configure the server URL in your environment variables

## Configuration

1. Copy the environment example file:
   ```bash
   cp .env.local.example .env.local
   ```

2. Update the Docling server URL:
   ```env
   DOCLING_SERVER_URL=http://localhost:5000
   ```

## API Endpoints

### 1. Parse PDF
**POST** `/api/docling/parse`

Parse a PDF from URL or file upload.

#### Request Body:
```json
{
  "url": "https://example.com/document.pdf",
  // OR
  "file": "base64_encoded_pdf_content",
  "options": {
    "format": "json",     // json | markdown | text
    "do_ocr": false,      // Enable OCR for scanned PDFs
    "page_numbers": [1, 2, 3]  // Optional: specific pages
  }
}
```

#### Response:
```json
{
  "success": true,
  "data": {
    "content": "Extracted text content...",
    "pages": [
      {
        "page_number": 1,
        "content": "Page 1 content..."
      }
    ],
    "metadata": {
      "num_pages": 10
    }
  },
  "unicodeValidation": {
    "hasUnicode": true,
    "hasHebrew": true,
    "unicodeBlocks": ["Hebrew", "Latin"]
  }
}
```

### 2. Parse PDF (GET)
**GET** `/api/docling/parse?url=<pdf_url>&format=json&ocr=false`

Simple GET endpoint for parsing PDFs from URLs.

### 3. Health Check
**GET** `/api/docling/health`

Check if Docling server is running and accessible.

## Usage Examples

### JavaScript/TypeScript
```typescript
// Parse PDF from URL
const response = await fetch('/api/docling/parse', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://example.com/document.pdf',
    options: { format: 'text' }
  })
});

const result = await response.json();
console.log(result.data.content);

// Parse uploaded PDF
const fileInput = document.querySelector('input[type="file"]');
const file = fileInput.files[0];
const base64 = await convertToBase64(file);

const response = await fetch('/api/docling/parse', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    file: base64,
    options: { format: 'json', do_ocr: true }
  })
});
```

### Testing

Run the test script to verify the integration:

```bash
# Install dependencies if needed
npm install

# Run the test script
npx tsx scripts/test-docling.ts
```

The test script will:
1. Check Docling server health
2. Parse sample PDFs from the public folder
3. Test Hebrew text support
4. Test OCR capabilities (if configured)

## Unicode and Hebrew Support

The integration includes Unicode validation to ensure proper text extraction for non-Latin scripts:

- Hebrew text (U+0590 to U+05FF) is properly detected and preserved
- Other Unicode blocks (Arabic, CJK) are also supported
- The API response includes Unicode validation results

## Error Handling

The integration includes comprehensive error handling:

- Connection errors to Docling server
- Invalid PDF files
- Missing parameters
- Server timeouts

All errors are logged to the console with detailed information for debugging.

## Performance Considerations

- Large PDFs may take time to process
- Consider implementing caching for frequently accessed PDFs
- Use page-specific extraction for large documents
- OCR processing is slower than regular text extraction

## Security

- PDFs are processed server-side only
- No PDF content is stored permanently
- URL validation is performed before fetching
- File size limits should be implemented for uploads

## Troubleshooting

1. **"Docling server is unhealthy"**
   - Ensure Docling-serve is running
   - Check the DOCLING_SERVER_URL in .env.local
   - Verify network connectivity

2. **"Failed to parse PDF"**
   - Check if the PDF is valid and not corrupted
   - Ensure the PDF URL is accessible
   - Check Docling server logs for detailed errors

3. **Hebrew text not detected**
   - Ensure the PDF contains actual text (not images)
   - Enable OCR if the PDF is scanned
   - Check the Unicode validation results