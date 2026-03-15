import { Router, type IRouter } from "express";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import {
  TrainModelsResponse,
  PredictSurvivalBody,
  PredictSurvivalResponse,
  GetModelStatusResponse,
  GetModelMetricsResponse,
  GetFeatureImportanceResponse,
  GetRocCurvesResponse,
  GetCorrelationDataResponse,
} from "@workspace/api-zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ML_SCRIPT = path.resolve(__dirname, "../ml/ml_server.py");

function runPython(args: string[], inputJson?: object): Promise<object> {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", [ML_SCRIPT, ...args], {
      env: process.env,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d: Buffer) => { stdout += d.toString(); });
    proc.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });

    if (inputJson) {
      proc.stdin.write(JSON.stringify(inputJson));
      proc.stdin.end();
    }

    proc.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Python process exited with code ${code}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error(`Failed to parse Python output: ${stdout.slice(0, 200)}`));
      }
    });
  });
}

const router: IRouter = Router();

router.post("/ml/train", async (_req, res): Promise<void> => {
  try {
    const result = await runPython(["train"]);
    res.json(TrainModelsResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.post("/ml/predict", async (req, res): Promise<void> => {
  const parsed = PredictSurvivalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const result = await runPython(["predict"], parsed.data);
    res.json(PredictSurvivalResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("not trained")) {
      res.status(503).json({ error: message });
    } else {
      res.status(500).json({ error: message });
    }
    return;
  }
});

router.get("/ml/status", async (_req, res): Promise<void> => {
  try {
    const result = await runPython(["status"]);
    res.json(GetModelStatusResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.get("/ml/metrics", async (_req, res): Promise<void> => {
  try {
    const result = await runPython(["metrics"]);
    res.json(GetModelMetricsResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("not trained")) {
      res.status(503).json({ error: message });
    } else {
      res.status(500).json({ error: message });
    }
    return;
  }
});

router.get("/ml/feature-importance", async (_req, res): Promise<void> => {
  try {
    const result = await runPython(["feature-importance"]);
    res.json(GetFeatureImportanceResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("not trained")) {
      res.status(503).json({ error: message });
    } else {
      res.status(500).json({ error: message });
    }
    return;
  }
});

router.get("/ml/roc-curves", async (_req, res): Promise<void> => {
  try {
    const result = await runPython(["roc-curves"]);
    res.json(GetRocCurvesResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("not trained")) {
      res.status(503).json({ error: message });
    } else {
      res.status(500).json({ error: message });
    }
    return;
  }
});

router.get("/ml/correlation", async (_req, res): Promise<void> => {
  try {
    const result = await runPython(["correlation"]);
    res.json(GetCorrelationDataResponse.parse(result));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("not trained")) {
      res.status(503).json({ error: message });
    } else {
      res.status(500).json({ error: message });
    }
    return;
  }
});

export default router;
