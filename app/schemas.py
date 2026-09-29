from pydantic import BaseModel, Field


class HealthOut(BaseModel):
    model_config = {"populate_by_name": True}

    status: str
    env: str
    trigger: str
    dispatch_enabled: bool = Field(alias="dispatchEnabled")
    makr_host: str = Field(alias="makrHost")
    production_dispatch_armed: bool = Field(alias="productionDispatchArmed")
    poller_enabled: bool = Field(alias="pollerEnabled")


class MappingOut(BaseModel):
    model_config = {"populate_by_name": True}

    toast_name: str = Field(alias="toastName")
    toast_item_guid: str = Field(alias="toastItemGuid")
    makr_shakr_recipe_id: str = Field(alias="makrShakrRecipeId")
    makr_shakr_name: str = Field(alias="makrShakrName")
    enabled: bool


class RequestOut(BaseModel):
    model_config = {"populate_by_name": True}

    id: int
    toast_order_guid: str = Field(alias="toastOrderGuid")
    selection_guid: str = Field(alias="selectionGuid")
    unit_index: int = Field(alias="unitIndex")
    toast_item_name: str = Field(alias="toastItemName")
    recipe_id: str | None = Field(alias="recipeId")
    status: str
    makr_drink_id: str | None = Field(alias="makrDrinkId")
    error: str | None
    attempts: int


class PollOut(BaseModel):
    model_config = {"populate_by_name": True}

    status: str
    processed_rows: int = Field(alias="processedRows")
    detail: str | None = None
