from fastapi import FastAPI
from scalar_fastapi import add_scalar_reference

app = FastAPI(title="Verai API")

add_scalar_reference(app)


@app.get("/health")
async def health():
    return {"status": "ok"}