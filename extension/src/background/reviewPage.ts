export function buildReviewUrl(extensionId: string, recordingId: string): string {
  return `chrome-extension://${extensionId}/src/review/index.html?rec=${encodeURIComponent(recordingId)}`
}
