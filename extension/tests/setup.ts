import '@testing-library/jest-dom'

// jsdom doesn't implement URL.createObjectURL/revokeObjectURL
globalThis.URL.createObjectURL = (blob: Blob) => `blob:mock/${(blob as Blob).type}`
globalThis.URL.revokeObjectURL = () => {}
