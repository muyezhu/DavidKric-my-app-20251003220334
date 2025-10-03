#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DOCLING_SERVER_URL = process.env.DOCLING_SERVER_URL || 'http://localhost:5000';

console.log('=== Docling Integration Test ===');
console.log(`API Base URL: ${API_BASE_URL}`);
console.log(`Docling Server URL: ${DOCLING_SERVER_URL}`);
console.log('');

async function testHealthCheck() {
  console.log('1. Testing Docling health check...');
  try {
    const response = await fetch(`${API_BASE_URL}/api/docling/health`);
    const data = await response.json();
    console.log('Health check response:', JSON.stringify(data, null, 2));
    
    if (data.status === 'healthy') {
      console.log('Γ£à Docling server is healthy');
    } else {
      console.log('Γ¥î Docling server is unhealthy:', data.message);
    }
  } catch (error) {
    console.error('Γ¥î Health check failed:', error);
  }
  console.log('');
}

async function testPDFParsing(pdfPath: string, testName: string) {
  console.log(`2. Testing PDF parsing: ${testName}`);
  
  try {
    // Test with URL
    const urlResponse = await fetch(`${API_BASE_URL}/api/docling/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: pdfPath,
        options: {
          format: 'json',
          do_ocr: false
        }
      })
    });
    
    const result = await urlResponse.json();
    
    if (result.success) {
      console.log('Γ£à PDF parsed successfully');
      console.log('- Pages:', result.data.metadata?.num_pages || 'Unknown');
      
      if (result.unicodeValidation) {
        console.log('- Unicode validation:', result.unicodeValidation);
        if (result.unicodeValidation.hasHebrew) {
          console.log('  Γ£à Hebrew text detected');
        }
      }
      
      // Show first 200 characters of content
      if (result.data.content) {
        console.log('- Content preview:', result.data.content.substring(0, 200) + '...');
      }
    } else {
      console.log('Γ¥î PDF parsing failed:', result.error);
    }
  } catch (error) {
    console.error('Γ¥î Test failed:', error);
  }
  console.log('');
}

async function testLocalPDF(filename: string) {
  console.log(`3. Testing local PDF file: ${filename}`);
  
  try {
    const pdfPath = path.join(__dirname, '..', 'public', 'sample-pdfs', filename);
    const pdfBuffer = fs.readFileSync(pdfPath);
    const base64 = pdfBuffer.toString('base64');
    
    const response = await fetch(`${API_BASE_URL}/api/docling/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file: base64,
        options: {
          format: 'json',
          do_ocr: false
        }
      })
    });
    
    const result = await response.json();
    
    if (result.success) {
      console.log(`Γ£à Local PDF "${filename}" parsed successfully`);
      console.log('- File size:', pdfBuffer.length, 'bytes');
      console.log('- Pages:', result.data.metadata?.num_pages || 'Unknown');
      
      if (result.unicodeValidation) {
        console.log('- Unicode blocks detected:', result.unicodeValidation.unicodeBlocks.join(', ') || 'None');
      }
    } else {
      console.log('Γ¥î Local PDF parsing failed:', result.error);
    }
  } catch (error) {
    console.error('Γ¥î Test failed:', error);
  }
  console.log('');
}

async function testHebrewPDF() {
  console.log('4. Testing Hebrew PDF (if available)...');
  
  // This is a sample Hebrew PDF URL - replace with actual Hebrew PDF
  const hebrewPDFUrl = 'https://www.w3.org/WAI/WCAG21/Techniques/pdf/pdf-samples/hebrew-sample.pdf';
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/docling/parse?url=${encodeURIComponent(hebrewPDFUrl)}&format=text`);
    const result = await response.json();
    
    if (result.success) {
      console.log('Γ£à Hebrew PDF parsed successfully');
      if (result.unicodeValidation?.hasHebrew) {
        console.log('Γ£à Hebrew text properly detected');
        // Show some Hebrew content
        const hebrewMatch = result.data.content?.match(/[\u0590-\u05FF]+/);
        if (hebrewMatch) {
          console.log('- Sample Hebrew text:', hebrewMatch[0]);
        }
      } else {
        console.log('ΓÜá∩╕Å  No Hebrew text detected in the PDF');
      }
    } else {
      console.log('Γ¥î Hebrew PDF parsing failed:', result.error);
      console.log('   (This might be expected if the sample URL is not available)');
    }
  } catch (error) {
    console.error('Γ¥î Test failed:', error);
  }
  console.log('');
}

async function testOCR() {
  console.log('5. Testing OCR capability (optional)...');
  
  try {
    // Test with a scanned PDF that needs OCR
    const response = await fetch(`${API_BASE_URL}/api/docling/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.com/scanned-document.pdf', // Replace with actual scanned PDF
        options: {
          format: 'text',
          do_ocr: true
        }
      })
    });
    
    const result = await response.json();
    
    if (result.success) {
      console.log('Γ£à OCR processing completed');
      console.log('- Extracted text length:', result.data.content?.length || 0);
    } else {
      console.log('Γä╣∩╕Å  OCR test skipped or failed:', result.error);
      console.log('   (OCR is optional and requires specific setup)');
    }
  } catch (error) {
    console.log('Γä╣∩╕Å  OCR test skipped:', error.message);
  }
  console.log('');
}

// Run all tests
async function runTests() {
  console.log('Starting Docling integration tests...\n');
  
  // Check health first
  await testHealthCheck();
  
  // Test with sample PDFs from the public folder
  const samplePDFs = [
    'contract.pdf',
    'First_Set.pdf',
    'arxiv-2404-16130.pdf'
  ];
  
  for (const pdf of samplePDFs) {
    const localPath = path.join(__dirname, '..', 'public', 'sample-pdfs', pdf);
    if (fs.existsSync(localPath)) {
      await testLocalPDF(pdf);
    }
  }
  
  // Test Hebrew support
  await testHebrewPDF();
  
  // Test OCR (optional)
  await testOCR();
  
  console.log('=== Tests completed ===');
}

// Execute tests
runTests().catch(console.error);