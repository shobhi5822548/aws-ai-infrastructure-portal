from fastapi import APIRouter, HTTPException

router = APIRouter()

@router.post("/resources/save", status_code=501)
def save_resource_request() -> None:
    raise HTTPException(status_code=501, detail="Request persistence is not implemented yet")

@router.get("/resources/{request_id}/config", status_code=501)
def get_resource_config(request_id: str) -> None:
    raise HTTPException(status_code=501, detail="Request lookup is not implemented yet")

@router.post("/provision/{request_id}", status_code=501)
def provision_request(request_id: str) -> None:
    raise HTTPException(status_code=501, detail="Provisioning enqueue is not implemented yet")

@router.get("/provision/{request_id}/status", status_code=501)
def get_provision_status(request_id: str) -> None:
    raise HTTPException(status_code=501, detail="Status lookup is not implemented yet")
