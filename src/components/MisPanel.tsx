import { ReactNode, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface MisPanelProps {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  tools?: ReactNode;
  defaultCollapsed?: boolean;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function MisPanel({
  title,
  subtitle,
  badge,
  tools,
  defaultCollapsed = false,
  children,
  className = '',
  bodyClassName = '',
}: MisPanelProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <section className={`mis-panel ${className}`}>
      <div className="mis-panel-header">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
            className="p-0.5 rounded hover:bg-[var(--row-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <span className="mis-panel-title truncate">{title}</span>
          {badge}
          {subtitle && (
            <span className="text-[9.5px] text-[var(--text-muted)] truncate hidden sm:inline">
              · {subtitle}
            </span>
          )}
        </div>
        {tools && <div className="flex items-center gap-1.5 shrink-0">{tools}</div>}
      </div>
      {!collapsed && <div className={bodyClassName}>{children}</div>}
    </section>
  );
}
