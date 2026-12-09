import Link from 'next/link';
import { buttonPrimary } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-sm font-medium text-accent">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">We couldn&rsquo;t find that page</h1>
      <p className="mt-2 text-sm text-muted">The asset or page may have been removed, or the link is wrong.</p>
      <Link href="/" className={`${buttonPrimary} mt-6`}>
        Back to Command Center
      </Link>
    </div>
  );
}
