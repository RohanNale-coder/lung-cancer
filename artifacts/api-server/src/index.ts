import app from "./app";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ML_SCRIPT = path.resolve(__dirname, "./ml/ml_server.py");

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Auto-train model on startup
function autoTrainModel(): Promise<void> {
  return new Promise((resolve) => {
    console.log("🤖 Auto-training ML model on startup...");
    
    const proc = spawn("python", [ML_SCRIPT, "train"], {
      env: process.env,
      stdio: "inherit",
    });

    proc.on("close", (code) => {
      if (code === 0) {
        console.log("✅ Model training complete!");
      } else {
        console.warn("⚠️ Model training returned code", code, "but continuing...");
      }
      resolve();
    });

    proc.on("error", (err) => {
      console.warn("⚠️ Could not start training:", err.message);
      resolve();
    });
  });
}

app.listen(port, async () => {
  console.log(`✨ Server listening on port ${port}`);
  
  // Start training in background after server starts
  try {
    await autoTrainModel();
  } catch (err) {
    console.error("Training error:", err);
  }
});
