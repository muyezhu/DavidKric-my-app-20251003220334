'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText, CheckCircle, XCircle, Globe } from 'lucide-react';

interface DoclingResult {
  success: boolean;
  data?: {
    content?: string;
    pages?: Array<{
      page_number: number;
      content: string;
    }>;
    metadata?: {
      num_pages?: number;
    };
  };
  unicodeValidation?: {
    hasUnicode: boolean;
    hasHebrew: boolean;
    unicodeBlocks: string[];
  };
  error?: string;
  details?: string;
}

export function DoclingTestPanel() {
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'json' | 'markdown' | 'text'>('text');
  const [enableOcr, setEnableOcr] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DoclingResult | null>(null);
  const [healthStatus, setHealthStatus] = useState<'unknown' | 'healthy' | 'unhealthy'>('unknown');

  // Check Docling health
  const checkHealth = async () => {
    try {
      const response = await fetch('/api/docling/health');
      const data = await response.json();
      setHealthStatus(data.status);
    } catch (error) {
      setHealthStatus('unhealthy');
    }
  };

  // Parse PDF
  const parsePDF = async () => {
    if (!url && !file) {
      alert('Please provide a PDF URL or select a file');
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      let body: any = {
        options: {
          format,
          do_ocr: enableOcr,
        },
      };

      if (url) {
        body.url = url;
      } else if (file) {
        // Convert file to base64
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64String = reader.result as string;
            resolve(base64String.split(',')[1]);
          };
          reader.readAsDataURL(file);
        });
        body.file = base64;
      }

      const response = await fetch('/api/docling/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      setResult(data);
    } catch (error) {
      setResult({
        success: false,
        error: 'Failed to parse PDF',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  // Load sample PDF
  const loadSamplePDF = (filename: string) => {
    setUrl(`/sample-pdfs/${filename}`);
    setFile(null);
  };

  React.useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="space-y-4">
      {/* Health Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Docling Service Status
            <Button onClick={checkHealth} size="sm" variant="outline">
              Refresh
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            {healthStatus === 'healthy' && (
              <>
                <CheckCircle className="h-5 w-5 text-green-500" />
                <span className="text-green-600">Service is running</span>
              </>
            )}
            {healthStatus === 'unhealthy' && (
              <>
                <XCircle className="h-5 w-5 text-red-500" />
                <span className="text-red-600">Service is not available</span>
              </>
            )}
            {healthStatus === 'unknown' && (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Checking status...</span>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Input Options */}
      <Card>
        <CardHeader>
          <CardTitle>Parse PDF with Docling</CardTitle>
          <CardDescription>
            Extract text content from PDFs using Docling's AI-driven parser
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* URL Input */}
          <div className="space-y-2">
            <Label htmlFor="pdf-url">PDF URL</Label>
            <Input
              id="pdf-url"
              type="url"
              placeholder="https://example.com/document.pdf"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setFile(null);
              }}
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => loadSamplePDF('contract.pdf')}
              >
                Load Contract
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => loadSamplePDF('First_Set.pdf')}
              >
                Load First Set
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => loadSamplePDF('arxiv-2404-16130.pdf')}
              >
                Load ArXiv Paper
              </Button>
            </div>
          </div>

          {/* File Upload */}
          <div className="space-y-2">
            <Label htmlFor="pdf-file">Or Upload File</Label>
            <Input
              id="pdf-file"
              type="file"
              accept=".pdf"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setUrl('');
              }}
            />
          </div>

          {/* Options */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="format">Output Format</Label>
              <Select value={format} onValueChange={(v) => setFormat(v as any)}>
                <SelectTrigger id="format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                  <SelectItem value="markdown">Markdown</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="ocr"
                checked={enableOcr}
                onCheckedChange={setEnableOcr}
              />
              <Label htmlFor="ocr">Enable OCR (for scanned PDFs)</Label>
            </div>
          </div>

          {/* Parse Button */}
          <Button
            onClick={parsePDF}
            disabled={loading || (!url && !file)}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Parsing PDF...
              </>
            ) : (
              <>
                <FileText className="mr-2 h-4 w-4" />
                Parse PDF
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Results
              {result.success ? (
                <Badge variant="default">Success</Badge>
              ) : (
                <Badge variant="destructive">Error</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {result.success && result.data ? (
              <div className="space-y-4">
                {/* Metadata */}
                {result.data.metadata && (
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Pages: {result.data.metadata.num_pages}</span>
                    {result.unicodeValidation && (
                      <>
                        {result.unicodeValidation.hasHebrew && (
                          <Badge variant="outline">Hebrew Detected</Badge>
                        )}
                        {result.unicodeValidation.unicodeBlocks.map((block) => (
                          <Badge key={block} variant="outline">
                            <Globe className="mr-1 h-3 w-3" />
                            {block}
                          </Badge>
                        ))}
                      </>
                    )}
                  </div>
                )}

                {/* Content */}
                <ScrollArea className="h-[400px] w-full rounded-md border p-4">
                  <pre className="whitespace-pre-wrap text-sm">
                    {format === 'json'
                      ? JSON.stringify(result.data, null, 2)
                      : result.data.content || 'No content extracted'}
                  </pre>
                </ScrollArea>
              </div>
            ) : (
              <div className="rounded-md border border-red-200 bg-red-50 p-4">
                <p className="text-sm text-red-800">
                  {result.error || 'Failed to parse PDF'}
                  {result.details && (
                    <div className="mt-2 text-xs text-red-600">{result.details}</div>
                  )}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}