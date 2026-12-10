import { spawn } from "child_process";
import { randomUUID } from "crypto";
import { existsSync } from "fs";
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { NextResponse } from "next/server";
import { sha256Bytes32 } from "@/lib/hash";

export const runtime = "nodejs";

interface CloakScriptOutput {
  before: { label: string; confidence: number };
  after: { label: string; confidence: number };
  outputPath?: string;
  error?: string;
}

function resolveCloakScriptPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "..", "ml", "cloak.py"),
    path.resolve(process.cwd(), "ml", "cloak.py"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("Could not locate ml/cloak.py.");
}

function runPythonCloak(
  scriptPath: string,
  inputPath: string,
  outputPath: string
): Promise<CloakScriptOutput> {
  const pythonBin = process.env.PYTHON_BIN?.trim() || "python";

  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin, [scriptPath, inputPath, outputPath], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Python cloaking process timed out."));
    }, 90_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to launch ${pythonBin}: ${err.message}`));
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      const trimmed = stdout.trim();
      if (code !== 0) {
        reject(
          new Error(
            stderr.trim() || trimmed || `cloak.py exited with code ${code}.`
          )
        );
        return;
      }

      try {
        const lastLine = trimmed.split(/\r?\n/).pop() ?? trimmed;
        const parsed = JSON.parse(lastLine) as CloakScriptOutput;
        if (parsed.error) {
          reject(new Error(parsed.error));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error(`Invalid JSON from cloak.py: ${trimmed}`));
      }
    });
  });
}

export async function POST(request: Request) {
  let workDir: string | null = null;

  try {
    const formData = await request.formData();
    const image = formData.get("image");

    if (!(image instanceof File)) {
      return NextResponse.json(
        { error: "Missing multipart form field 'image'." },
        { status: 400 }
      );
    }

    const scriptPath = resolveCloakScriptPath();
    workDir = path.join(os.tmpdir(), `consentshield-${randomUUID()}`);
    await mkdir(workDir, { recursive: true });

    const ext = path.extname(image.name) || ".png";
    const inputPath = path.join(workDir, `input${ext}`);
    const outputPath = path.join(workDir, "cloaked.png");

    const inputBuffer = Buffer.from(await image.arrayBuffer());
    await writeFile(inputPath, inputBuffer);

    const mlResult = await runPythonCloak(scriptPath, inputPath, outputPath);
    const cloakedBuffer = await readFile(outputPath);
    const hash = sha256Bytes32(cloakedBuffer);
    const dataUrl = `data:image/png;base64,${cloakedBuffer.toString("base64")}`;

    return NextResponse.json({
      image: dataUrl,
      imageUrl: dataUrl,
      before: mlResult.before,
      after: mlResult.after,
      original: mlResult.before,
      cloaked: mlResult.after,
      hash,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to cloak image.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
