import { forwardRef, type ElementType, type HTMLAttributes } from 'react';

export interface PanelProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
}

export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { as: Tag = 'div', className, children, ...rest },
  ref
) {
  return (
    <Tag ref={ref} className={`tk-panel${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </Tag>
  );
});
