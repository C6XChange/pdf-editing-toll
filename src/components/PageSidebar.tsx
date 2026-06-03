type Props = {
  numPages: number
  activePage: number
  onPageClick: (pageIndex: number) => void
}

export function PageSidebar({ numPages, activePage, onPageClick }: Props) {
  if (numPages < 1) return null

  return (
    <nav className="page-sidebar" aria-label="Document pages">
      <div className="page-sidebar__label">Pages</div>
      <div className="page-sidebar__list">
        {Array.from({ length: numPages }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`page-sidebar__btn ${activePage === i ? 'page-sidebar__btn--active' : ''}`}
            onClick={() => onPageClick(i)}
            title={`Page ${i + 1}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </nav>
  )
}
