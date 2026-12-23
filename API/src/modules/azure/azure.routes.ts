import { Router } from "express";
import { getAzureApplicationMetricsController } from "./azure.controller.ts";

const azureRouter = Router();

azureRouter.get("/application/metrics", getAzureApplicationMetricsController);

export default azureRouter;
