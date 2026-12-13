import type { Metadata } from 'next';
import { PipelineLista } from '@/features/pipeline-lista/pipeline-lista';

export const metadata: Metadata = { title: 'Pipeline' };

export default function PaginaPipeline() {
  return <PipelineLista />;
}
