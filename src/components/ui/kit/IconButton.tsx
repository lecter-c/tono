import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { KitSize, KitVariant } from './Button';

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'aria-pressed'> {
  label: string;
  pressed?: boolean;
  variant?: KitVariant;
  size?: KitSize;
  shape?: 'round';
  children: ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, pressed, variant = 'ghost', size = 'md', shape, className, children, title, type = 'button', ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={title ?? label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      className={`tk-icon${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {children}
    </button>
  );
});
