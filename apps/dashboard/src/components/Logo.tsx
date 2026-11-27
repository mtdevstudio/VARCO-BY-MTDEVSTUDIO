import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Logo MTDevStudio: usa public/brand/logo.svg se presente, altrimenti il logotipo testuale. */
export function Logo({ variant = 'chiaro' }: { variant?: 'chiaro' | 'scuro' }) {
  const hasSvg = existsSync(join(process.cwd(), 'public', 'brand', 'logo.svg'));
  if (hasSvg) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/brand/logo.svg" alt="MTDevStudio" className="h-7 w-auto" />;
  }
  const color = variant === 'chiaro' ? 'text-white' : 'text-navy';
  return (
    <span className={`text-lg font-extrabold tracking-tight ${color}`}>
      MTDev<span className={variant === 'chiaro' ? 'text-oro' : 'text-[#8a5a00]'}>Studio</span>
    </span>
  );
}
