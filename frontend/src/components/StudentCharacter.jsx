export function getStoredGender(user) {
  const metaGender = user?.user_metadata?.gender;
  if (metaGender === 'male' || metaGender === 'female') return metaGender;
  const saved = typeof window !== 'undefined' ? localStorage.getItem('ash_gender') : null;
  return saved === 'female' ? 'female' : 'male';
}

export function setStoredGender(gender) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('ash_gender', gender === 'female' ? 'female' : 'male');
  }
}

export default function StudentCharacter({ gender = 'male', variant = 'hero', className = '' }) {
  const isFemale = gender === 'female';
  const sizeClass =
    variant === 'avatar'
      ? 'h-full w-full'
      : variant === 'banner'
      ? 'h-32 w-32 sm:h-36 sm:w-36'
      : 'h-36 w-36 sm:h-40 sm:w-40';

  if (isFemale) {
    return (
      <svg
        viewBox="0 0 180 180"
        className={`${sizeClass} clay-float select-none drop-shadow-lg ${className}`}
        role="img"
        aria-label="Female student character"
      >
        <defs>
          <radialGradient id="fg-bg" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#ffe8d6" />
            <stop offset="100%" stopColor="#f8cbb0" />
          </radialGradient>
          <linearGradient id="fg-hoodie" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#b9d4c4" />
            <stop offset="100%" stopColor="#89b09c" />
          </linearGradient>
          <linearGradient id="fg-skin" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffe2cf" />
            <stop offset="100%" stopColor="#f5c2a3" />
          </linearGradient>
        </defs>
        <circle cx="90" cy="90" r="84" fill="url(#fg-bg)" />
        {/* Ponytail */}
        <path d="M122 68 C154 60, 158 102, 134 118 C126 108, 122 92, 122 68Z" fill="#5c3824" />
        {/* Back hair */}
        <ellipse cx="90" cy="76" rx="46" ry="42" fill="#6d432b" />
        {/* Sage hoodie shoulders */}
        <path d="M32 162 C36 124, 62 114, 90 114 C118 114, 144 124, 148 162 Z" fill="url(#fg-hoodie)" />
        {/* Hoodie collar */}
        <path d="M62 116 Q90 132 118 116 Q110 136 90 136 Q70 136 62 116Z" fill="#7aa08c" />
        {/* Drawstrings */}
        <line x1="80" y1="132" x2="80" y2="152" stroke="#f7f4ef" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="100" y1="132" x2="100" y2="152" stroke="#f7f4ef" strokeWidth="3.5" strokeLinecap="round" />
        {/* Neck */}
        <rect x="81" y="106" width="18" height="16" rx="8" fill="#efb898" />
        {/* Head */}
        <ellipse cx="90" cy="80" rx="35" ry="34" fill="url(#fg-skin)" />
        {/* Front hair bangs */}
        <path d="M54 76 C54 44, 126 42, 126 76 C116 58, 98 56, 86 64 C74 54, 60 60, 54 76Z" fill="#6d432b" />
        {/* Pink headphones band */}
        <path d="M52 76 C52 34, 128 34, 128 76" fill="none" stroke="#f4a8b8" strokeWidth="9" strokeLinecap="round" />
        {/* Headphone ear cups */}
        <rect x="44" y="68" width="15" height="28" rx="7.5" fill="#f291a7" />
        <rect x="121" y="68" width="15" height="28" rx="7.5" fill="#f291a7" />
        <rect x="47" y="73" width="5" height="18" rx="2.5" fill="#ffd2dc" />
        <rect x="128" y="73" width="5" height="18" rx="2.5" fill="#ffd2dc" />
        {/* Eyes */}
        <circle cx="76" cy="82" r="4.5" fill="#3a2518" />
        <circle cx="104" cy="82" r="4.5" fill="#3a2518" />
        <circle cx="77.5" cy="80.5" r="1.6" fill="#ffffff" />
        <circle cx="105.5" cy="80.5" r="1.6" fill="#ffffff" />
        {/* Blush */}
        <ellipse cx="67" cy="90" rx="6" ry="3.5" fill="#f4978e" opacity="0.55" />
        <ellipse cx="113" cy="90" rx="6" ry="3.5" fill="#f4978e" opacity="0.55" />
        {/* Smile */}
        <path d="M81 94 Q90 102 99 94" fill="none" stroke="#6d3d28" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 180"
      className={`${sizeClass} clay-float select-none drop-shadow-lg ${className}`}
      role="img"
      aria-label="Male student character"
    >
      <defs>
        <radialGradient id="ml-bg" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#e3f0ff" />
          <stop offset="100%" stopColor="#b8d4ff" />
        </radialGradient>
        <linearGradient id="ml-hoodie" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3b76f6" />
          <stop offset="100%" stopColor="#1e4fd6" />
        </linearGradient>
        <linearGradient id="ml-skin" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffe4cf" />
          <stop offset="100%" stopColor="#f3be9e" />
        </linearGradient>
      </defs>
      <circle cx="90" cy="90" r="84" fill="url(#ml-bg)" />
      {/* Royal blue hoodie shoulders */}
      <path d="M30 162 C34 122, 60 112, 90 112 C120 112, 146 122, 150 162 Z" fill="url(#ml-hoodie)" />
      {/* White inner tee */}
      <path d="M74 114 L90 144 L106 114 Z" fill="#f8fafc" />
      {/* Hoodie collar */}
      <path d="M62 114 Q74 134 86 128 L76 112Z" fill="#1842b8" />
      <path d="M118 114 Q106 134 94 128 L104 112Z" fill="#1842b8" />
      {/* Neck */}
      <rect x="81" y="104" width="18" height="16" rx="8" fill="#efb695" />
      {/* Ears */}
      <circle cx="55" cy="82" r="8" fill="#f5c2a3" />
      <circle cx="125" cy="82" r="8" fill="#f5c2a3" />
      {/* Head */}
      <ellipse cx="90" cy="79" rx="35" ry="34" fill="url(#ml-skin)" />
      {/* Messy brown hair */}
      <path
        d="M52 75 C48 42, 74 32, 92 36 C112 30, 134 44, 128 76 C122 60, 108 54, 96 60 C86 50, 72 56, 62 64 C56 64, 54 70, 52 75Z"
        fill="#5a3622"
      />
      <path d="M64 42 C68 28, 92 26, 102 38" fill="#6b422a" />
      {/* Eyebrows */}
      <path d="M68 72 Q76 68 83 72" fill="none" stroke="#4b2c1a" strokeWidth="3" strokeLinecap="round" />
      <path d="M97 72 Q104 68 112 72" fill="none" stroke="#4b2c1a" strokeWidth="3" strokeLinecap="round" />
      {/* Eyes */}
      <circle cx="76" cy="82" r="4.8" fill="#321f14" />
      <circle cx="104" cy="82" r="4.8" fill="#321f14" />
      <circle cx="77.8" cy="80.2" r="1.7" fill="#ffffff" />
      <circle cx="105.8" cy="80.2" r="1.7" fill="#ffffff" />
      {/* Blush */}
      <ellipse cx="67" cy="91" rx="5.5" ry="3" fill="#f4978e" opacity="0.45" />
      <ellipse cx="113" cy="91" rx="5.5" ry="3" fill="#f4978e" opacity="0.45" />
      {/* Smile */}
      <path d="M80 94 Q90 103 100 94" fill="none" stroke="#6b3c26" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}
