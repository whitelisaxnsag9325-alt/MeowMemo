import React from 'react';
import { Globe, Layers, Server, Sparkles, Terminal } from 'lucide-react';
import { PlatformIconKey, PlatformMeta } from '../../types/project';

export const PlatformIcon: React.FC<{
  iconKey: PlatformIconKey;
  size?: number;
  className?: string;
}> = ({ iconKey, size = 18, className }) => {
  switch (iconKey) {
    case 'github':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
        </svg>
      );

    case 'tencent':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M17.8 18.2H7.2C4.55 18.2 2.4 16.15 2.4 13.6C2.4 11.35 4.08 9.48 6.3 9.1C7.05 6.4 9.55 4.5 12.5 4.5C15.95 4.5 18.75 7.12 18.95 10.45C20.5 10.95 21.6 12.38 21.6 14.08C21.6 16.36 19.9 18.2 17.8 18.2Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path
            d="M8.6 13.5L11.2 10.9L13.4 13.1L16.3 10.2"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'gitee':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2Zm4.78 14.22H9.03a.75.75 0 0 1-.75-.75V11.2c0-2.16 1.75-3.92 3.92-3.92h4.58a.5.5 0 0 1 .5.5v1.34a.5.5 0 0 1-.5.5h-4.58c-.87 0-1.58.71-1.58 1.58v2.68h4.24c.56 0 1.02-.46 1.02-1.02v-.46h-2.92a.5.5 0 0 1-.5-.5v-1.26a.5.5 0 0 1 .5-.5h4.34a.5.5 0 0 1 .5.5v2.76a2.82 2.82 0 0 1-2.52 2.82Z" />
        </svg>
      );

    case 'vercel':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 4L21.5 20H2.5L12 4Z" />
        </svg>
      );

    case 'cloudflare':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M17.4 17.5H6.8C4.7 17.5 3 15.85 3 13.8C3 11.95 4.38 10.42 6.18 10.16C6.95 7.75 9.2 6 11.88 6C15.05 6 17.65 8.48 17.83 11.6C19.6 11.85 21 13.38 21 15.22C21 16.5 19.45 17.5 17.4 17.5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 14.5H16.5"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'aliyun':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M7.2 7.5H4.8C3.8 7.5 3 8.3 3 9.3V14.7C3 15.7 3.8 16.5 4.8 16.5H7.2"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M16.8 7.5H19.2C20.2 7.5 21 8.3 21 9.3V14.7C21 15.7 20.2 16.5 19.2 16.5H16.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M8.5 12H15.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'server':
      return <Server size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
    case 'terminal':
      return <Terminal size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
    case 'globe':
    default:
      return <Globe size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
  }
};

export function getPlatformVars(platform: PlatformMeta): React.CSSProperties {
  return {
    '--platform-light': platform.accentLight,
    '--platform-dark': platform.accentDark,
  } as React.CSSProperties;
}
