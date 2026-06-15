import { useState } from 'react'
import RecordingsSidebar from './RecordingsSidebar'
import RecordingReview from './RecordingReview'

function getInitialRecId(): string | null {
  return new URLSearchParams(window.location.search).get('rec')
}

export default function ReviewApp() {
  const [selectedRecId, setSelectedRecId] = useState<string | null>(getInitialRecId)
  // Bump → remonta a sidebar para refletir título renomeado.
  const [sidebarKey, setSidebarKey] = useState(0)

  return (
    <main className="review-app">
      <RecordingsSidebar key={sidebarKey} selectedId={selectedRecId} onSelect={setSelectedRecId} />
      <div className="review-content">
        {selectedRecId ? (
          <RecordingReview
            key={selectedRecId}
            recId={selectedRecId}
            onChanged={() => setSidebarKey((k) => k + 1)}
            onDeleted={() => { setSelectedRecId(null); setSidebarKey((k) => k + 1) }}
          />
        ) : (
          <p role="status">Selecione uma gravação.</p>
        )}
      </div>
    </main>
  )
}
