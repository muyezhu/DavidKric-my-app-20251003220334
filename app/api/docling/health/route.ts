import { NextRequest, NextResponse } from 'next/server';
import { checkDoclingHealth } from '@/lib/docling-service';

export const dynamic = 'force-dynamic';

/**
 * GET /api/docling/health
 * Check if Docling server is running and accessible
 */
export async function GET(request: NextRequest) {
  try {
    const health = await checkDoclingHealth();
    
    return NextResponse.json({
      ...health,
      doclingServerUrl: process.env.DOCLING_SERVER_URL || 'http://localhost:5000',
      timestamp: new Date().toISOString(),
    }, {
      status: health.status === 'healthy' ? 200 : 503
    });
  } catch (error) {
    console.error('Error checking Docling health:', error);
    return NextResponse.json(
      {
        status: 'unhealthy',
        message: error instanceof Error ? error.message : 'Health check failed',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}