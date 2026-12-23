import type { NextFunction, Request, Response } from "express";
import { AzureIntegrationError, getAzureVmMetrics } from "./azure.service.ts";

export async function getAzureApplicationMetricsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const resourceId = req.query.resourceId;
  if (typeof resourceId !== "string") {
    res.status(400).json({ status: "failed", error: "An Azure virtual machine resource ID is required." });
    return;
  }

  try {
    res.status(200).json(await getAzureVmMetrics(resourceId));
  } catch (error) {
    if (error instanceof AzureIntegrationError) {
      res.status(error.statusCode).json({ status: "failed", error: error.message });
      return;
    }
    next(error);
  }
}
