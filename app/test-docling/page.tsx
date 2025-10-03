import { DoclingTestPanel } from '@/components/pdf_viewer/DoclingTestPanel';

export default function TestDoclingPage() {
  return (
    <div className="container mx-auto py-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-8">Docling Integration Test</h1>
      <DoclingTestPanel />
    </div>
  );
}