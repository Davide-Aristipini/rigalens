"""Describe the bounded streaming JSON routes without enabling a remote documentation UI."""

from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi

from .schemas import ModelsRequest, Report, ReviewRequest


def install_schema(api: FastAPI) -> None:
    def schema() -> dict:
        if api.openapi_schema is not None:
            return api.openapi_schema
        doc = get_openapi(
            title=api.title, version=api.version, description=api.description, routes=api.routes
        )
        models = doc.setdefault("components", {}).setdefault("schemas", {})
        models["Error"] = {
            "type": "object", "required": ["detail"],
            "properties": {"detail": {"type": "string"}},
        }
        doc["components"]["securitySchemes"] = {
            "TemporaryCloudKey": {
                "type": "apiKey", "in": "header", "name": "X-Provider-Key",
                "description": "Required for cloud providers. Must be absent for local providers.",
            },
        }
        requests = {
            "/api/models": ModelsRequest, "/api/review": ReviewRequest,
            "/api/export/json": Report, "/api/export/pdf": Report,
        }
        for path, model in requests.items():
            spec = model.model_json_schema(ref_template="#/components/schemas/{model}")
            models.update(spec.pop("$defs", {}))
            models[model.__name__] = spec
            operation = doc["paths"][path]["post"]
            operation["requestBody"] = {
                "required": True,
                "content": {"application/json": {"schema": {"$ref": f"#/components/schemas/{model.__name__}"}}},
            }
            if model is not Report:
                operation["security"] = [{}, {"TemporaryCloudKey": []}]
        for operations in doc["paths"].values():
            for method, operation in operations.items():
                if method in {"post", "delete"}:
                    operation["parameters"] = [{
                        "in": "header", "name": "X-Review-Client", "required": True,
                        "schema": {"type": "string", "const": "local"},
                    }]
                operation["responses"]["default"] = {
                    "description": "A sanitized request, provider or local storage error.",
                    "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Error"}}},
                }
        doc["paths"]["/api/export/json"]["post"]["responses"]["200"]["content"] = {
            "application/json": {"schema": {"$ref": "#/components/schemas/Report"}},
        }
        doc["paths"]["/api/export/pdf"]["post"]["responses"]["200"]["content"] = {
            "application/pdf": {"schema": {"type": "string", "format": "binary"}},
        }
        doc["paths"]["/api/review"]["post"]["responses"]["200"]["headers"] = {
            "X-History-Saved": {
                "description": "Present with value false when saving an opted-in report failed.",
                "schema": {"type": "string", "const": "false"},
            },
        }
        api.openapi_schema = doc
        return doc

    api.openapi = schema
