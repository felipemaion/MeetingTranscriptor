from fastapi import FastAPI

app = FastAPI(title="MeetingTranscriptor API")


@app.get("/health")
def health():
    return {"status": "ok"}
