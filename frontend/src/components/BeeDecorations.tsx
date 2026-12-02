export default function BeeDecorations({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div className={`bee-decorations ${className}`} aria-hidden="true">
      <svg className="flying-bee bee-one" viewBox="0 0 36 28">
        <ellipse cx="16" cy="15" rx="9" ry="6" fill="#E5B54F" />
        <path d="M12 9v12M18 9v12M24 13h4" stroke="#252C20" strokeWidth="2" />
        <ellipse cx="12" cy="7" rx="5" ry="3" fill="#FFF8E8" transform="rotate(-28 12 7)" />
        <ellipse cx="21" cy="7" rx="5" ry="3" fill="#FFF8E8" transform="rotate(28 21 7)" />
        <circle cx="8" cy="15" r="1" fill="#252C20" />
      </svg>
      <svg className="flying-bee bee-two" viewBox="0 0 36 28">
        <ellipse cx="16" cy="15" rx="9" ry="6" fill="#E5B54F" />
        <path d="M12 9v12M18 9v12M24 13h4" stroke="#252C20" strokeWidth="2" />
        <ellipse cx="12" cy="7" rx="5" ry="3" fill="#FFF8E8" transform="rotate(-28 12 7)" />
        <ellipse cx="21" cy="7" rx="5" ry="3" fill="#FFF8E8" transform="rotate(28 21 7)" />
        <circle cx="8" cy="15" r="1" fill="#252C20" />
      </svg>
    </div>
  );
}
