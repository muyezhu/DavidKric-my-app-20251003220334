import { NextRequest, NextResponse } from 'next/server';

/**
 * API route that sends a PDF to the Docling service and returns the parsed output.
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const doclingFormData = new FormData();
    doclingFormData.append('files', file);

    // The docling-serve is expected to be running on localhost:5001
    const doclingUrl = `${process.env.DOCLING_SERVE_URL}/v1alpha/convert/source`;

    const response = await fetch(doclingUrl, {
      method: 'POST',
      body: doclingFormData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        { error: 'Docling API request failed', details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}