import type { ReactNode } from 'react';

interface MenuItemProps {
  onClick: () => void;
  children: ReactNode;
  right?: ReactNode;
  className?: string;
  disabled?: boolean;
}

export function MenuItem({
  onClick,
  children,
  right,
  className = '',
  disabled = false,
}: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-between w-full py-6 px-10 bg-transparent border-none rounded-none text-left ${disabled ? 'opacity-50 cursor-default' : 'cursor-pointer hover:bg-btn-bg'} ${className}`}
    >
      <span>{children}</span>
      {right}
    </button>
  );
}
