import { useState } from 'react'
import RecordingsSidebar from './RecordingsSidebar'
import RecordingReview from './RecordingReview'

function getInitialRecId(): string | null {
  return new URLSearchParams(window.location.search).get('rec')
}

export default function ReviewApp() {
  const [selectedRecId, setSelectedRecId] = useState<string | null>(getInitialRecId)

  return (
    <main className="review-app">
      <RecordingsSidebar selectedId={selectedRecId} onSelect={setSelectedRecId} />
      <div className="review-content">
        {selectedRecId ? (
          <RecordingReview key={selectedRecId} recId={selectedRecId} />
        ) : (
          <p role="status">Selecione uma gravação.</p>
        )}
      </div>
    </main>
  )
}
