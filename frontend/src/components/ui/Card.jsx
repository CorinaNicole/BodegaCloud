
function Card({
  children,
  title,
  description,
  action,
  className = "",
  bodyClassName = "",
}) {
  return (
    <section
      className={`
        overflow-hidden rounded-xl
        border border-border
        bg-surface
        ${className}
      `}
    >
      {(title || description || action) && (
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            {title && (
              <h3 className="text-sm font-semibold text-text-primary">
                {title}
              </h3>
            )}

            {description && (
              <p className="mt-1 text-xs text-text-secondary">
                {description}
              </p>
            )}
          </div>

          {action && <div>{action}</div>}
        </div>
      )}

      <div className={`p-5 ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
}

export default Card;
