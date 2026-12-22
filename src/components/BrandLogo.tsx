interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export const TECHAI_LOGO_SRC = '/assets/aistudio/1788208300621_1__1a5ca9ae.png';

export function BrandLogo({ size = 'md', inverted = false }: BrandLogoProps) {
  const iconSize =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
  const textClass =
    size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[23px]' : 'text-[19px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <img
        src={TECHAI_LOGO_SRC}
        alt="TechAI"
        className={`${iconSize} object-contain shrink-0 ${
          inverted
            ? 'invert mix-blend-screen'
            : 'mix-blend-multiply dark:invert dark:mix-blend-screen'
        }`}
      />
      <span
        className={`font-display font-bold tracking-tight ${textClass} ${
          inverted ? 'text-white' : 'text-black dark:text-white'
        }`}
      >
        TechAI
      </span>
    </div>
  );
}

interface UserAvatarProps {
  name: string;
  photoURL?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function UserAvatar({ name, photoURL, size = 'md' }: UserAvatarProps) {
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'lg'
        ? 'w-12 h-12 text-base'
        : 'w-8 h-8 text-[13px]';
  const initial = (name || 'U').trim().charAt(0).toUpperCase();

  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover shrink-0 border border-black/15 dark:border-white/20`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full shrink-0 inline-flex items-center justify-center font-display font-semibold bg-black dark:bg-white text-white dark:text-black border border-black/10 dark:border-white/10 select-none`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
