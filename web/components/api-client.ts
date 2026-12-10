import {
  WalletError,
  connectWallet,
  ensureChain,
  getBlockTimestamp,
  normalizeChainIdHex,
  sendTransaction,
  waitForReceipt,
  type UnsignedTransaction,
} from "./wallet";

export interface ModelPrediction {
  label: string;
  confidence: number;
}

export interface CloakResponse {
  original: ModelPrediction;
  cloaked: ModelPrediction;
  imageUrl: string;
  hash: string;
  isMock?: boolean;
}

export interface RegisterResponse {
  txHash: string;
  owner: string;
  timestamp: number | string;
  isMock?: boolean;
}

export interface VerifyResponse {
  hash?: string;
  registered: boolean;
  owner: string | null;
  timestamp: number | string | null;
  isMock?: boolean;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const DEFAULT_CLOAK_TIMEOUT_MS = 90_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 45_000;
const MOCK_REGISTRY_STORAGE_KEY = "consentshield_mock_registry_v1";

interface MockRegistryEntry {
  owner: string;
  timestamp: number;
}

function clampConfidence(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  if (numeric > 1 && numeric <= 100) return numeric / 100;
  return Math.max(0, Math.min(1, numeric));
}

function isBackendUnavailableStatus(status: number): boolean {
  return status === 404 || status === 405 || status === 502 || status === 503;
}

function createTimedSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Request timed out while waiting for server."));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      error?: string;
      message?: string;
    };
    if (data.error) return data.error;
    if (data.message) return data.message;
  } catch {
    // Response was not JSON
  }
  return `Server responded with status ${response.status}.`;
}

async function computeFileSha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(digest);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      ""
    );
    return `0x${hex}`;
  }
  let acc = 0x811c9dc5;
  const view = new Uint8Array(buffer);
  for (let i = 0; i < view.length; i++) {
    acc ^= view[i];
    acc = Math.imul(acc, 0x01000193);
  }
  const chunk = (acc >>> 0).toString(16).padStart(8, "0");
  return `0x${chunk.repeat(8)}`;
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image bytes."));
    reader.readAsDataURL(file);
  });
}

function loadMockRegistry(): Record<string, MockRegistryEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(MOCK_REGISTRY_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, MockRegistryEntry>;
  } catch {
    return {};
  }
}

function saveMockRegistryEntry(hash: string, entry: MockRegistryEntry): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadMockRegistry();
    current[hash.toLowerCase()] = entry;
    window.sessionStorage.setItem(
      MOCK_REGISTRY_STORAGE_KEY,
      JSON.stringify(current)
    );
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

async function buildMockCloakResponse(file: File): Promise<CloakResponse> {
  const [imageUrl, hash] = await Promise.all([
    fileToDataUrl(file),
    computeFileSha256Hex(file),
  ]);

  const nameLower = file.name.toLowerCase();
  const original = nameLower.includes("dog") || nameLower.includes("retriever")
    ? { label: "golden retriever", confidence: 0.96 }
    : nameLower.includes("cat") || nameLower.includes("tabby")
      ? { label: "tabby cat", confidence: 0.94 }
      : { label: "studio portrait", confidence: 0.91 };

  const cloaked = nameLower.includes("dog") || nameLower.includes("retriever")
    ? { label: "bath towel", confidence: 0.43 }
    : nameLower.includes("cat") || nameLower.includes("tabby")
      ? { label: "window screen", confidence: 0.39 }
      : { label: "acoustic guitar", confidence: 0.37 };

  return {
    original,
    cloaked,
    imageUrl,
    hash,
    isMock: true,
  };
}

function buildMockRegisterResponse(hash: string): RegisterResponse {
  const suffix = hash.replace(/^0x/i, "").slice(0, 64).padEnd(64, "0");
  const entry: MockRegistryEntry = {
    owner: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    timestamp: Math.floor(Date.now() / 1000),
  };
  saveMockRegistryEntry(hash, entry);

  return {
    txHash: `0x${suffix}`,
    owner: entry.owner,
    timestamp: entry.timestamp,
    isMock: true,
  };
}

async function buildMockVerifyResponse(file: File): Promise<VerifyResponse> {
  const hash = await computeFileSha256Hex(file);
  const registry = loadMockRegistry();
  const found = registry[hash.toLowerCase()];

  if (found) {
    return {
      registered: true,
      owner: found.owner,
      timestamp: found.timestamp,
      isMock: true,
    };
  }

  if (file.name.toLowerCase().includes("registered")) {
    return {
      registered: true,
      owner: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
      timestamp: Math.floor(Date.now() / 1000) - 3600,
      isMock: true,
    };
  }

  return {
    hash,
    registered: false,
    owner: null,
    timestamp: null,
    isMock: true,
  };
}

interface RawCloakApiResponse {
  original?: Partial<ModelPrediction>;
  before?: Partial<ModelPrediction>;
  cloaked?: Partial<ModelPrediction>;
  after?: Partial<ModelPrediction>;
  imageUrl?: string;
  image?: string;
  hash?: string;
}

export async function cloakImage(
  file: File,
  externalSignal?: AbortSignal
): Promise<CloakResponse> {
  const formData = new FormData();
  formData.append("image", file);

  const { signal, didTimeout, cleanup } = createTimedSignal(
    DEFAULT_CLOAK_TIMEOUT_MS,
    externalSignal
  );

  try {
    const response = await fetch("/api/cloak", {
      method: "POST",
      body: formData,
      signal,
    });

    if (isBackendUnavailableStatus(response.status)) {
      return await buildMockCloakResponse(file);
    }

    if (!response.ok) {
      throw new ApiError(await readErrorMessage(response), response.status);
    }

    const data = (await response.json()) as RawCloakApiResponse;
    const beforePred = data.original ?? data.before;
    const afterPred = data.cloaked ?? data.after;
    return {
      original: {
        label: String(beforePred?.label ?? "unknown"),
        confidence: clampConfidence(beforePred?.confidence),
      },
      cloaked: {
        label: String(afterPred?.label ?? "unknown"),
        confidence: clampConfidence(afterPred?.confidence),
      },
      imageUrl: String(data.imageUrl ?? data.image ?? ""),
      hash: String(data.hash ?? ""),
      isMock: false,
    };
  } catch (error) {
    if (externalSignal?.aborted) {
      throw error;
    }
    if (didTimeout()) {
      throw new ApiError(
        "Cloaking request timed out while waiting for the server.",
        504
      );
    }
    if (error instanceof TypeError) {
      return await buildMockCloakResponse(file);
    }
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      error instanceof Error
        ? error.message
        : "Failed to cloak image. Please try again."
    );
  } finally {
    cleanup();
  }
}

interface RawRegisterApiResponse {
  hash?: string;
  chainId?: string | number;
  tx?: Partial<UnsignedTransaction>;
  transaction?: Partial<UnsignedTransaction>;
  to?: string;
  data?: string;
  value?: string;
  gas?: string;
}

function extractUnsignedTransaction(
  payload: RawRegisterApiResponse
): UnsignedTransaction {
  const candidate = payload.tx ?? payload.transaction ?? payload;
  const to = candidate?.to;
  const data = candidate?.data;

  if (typeof to !== "string" || !to || typeof data !== "string" || !data) {
    throw new ApiError(
      "Server returned an invalid unsigned transaction payload.",
      502
    );
  }

  return {
    to,
    data,
    ...(typeof candidate.value === "string" ? { value: candidate.value } : {}),
    ...(typeof candidate.gas === "string" ? { gas: candidate.gas } : {}),
  };
}

export async function registerConsent(
  hash: string,
  externalSignal?: AbortSignal
): Promise<RegisterResponse> {
  const { signal, didTimeout, cleanup } = createTimedSignal(
    DEFAULT_REQUEST_TIMEOUT_MS,
    externalSignal
  );

  let payload: RawRegisterApiResponse;
  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hash }),
      signal,
    });

    if (isBackendUnavailableStatus(response.status)) {
      return buildMockRegisterResponse(hash);
    }

    if (!response.ok) {
      throw new ApiError(await readErrorMessage(response), response.status);
    }

    payload = (await response.json()) as RawRegisterApiResponse;
  } catch (error) {
    if (externalSignal?.aborted) {
      throw error;
    }
    if (didTimeout()) {
      throw new ApiError(
        "Registration request timed out while waiting for the server.",
        504
      );
    }
    if (error instanceof TypeError) {
      return buildMockRegisterResponse(hash);
    }
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      error instanceof Error
        ? error.message
        : "Failed to prepare consent registration transaction."
    );
  } finally {
    cleanup();
  }

  const unsignedTx = extractUnsignedTransaction(payload);
  const chainIdHex = normalizeChainIdHex(payload.chainId ?? "0x7a69");

  const owner = await connectWallet();
  await ensureChain(chainIdHex);
  const txHash = await sendTransaction(unsignedTx, owner);
  const receipt = await waitForReceipt(txHash, externalSignal);
  const timestamp = await getBlockTimestamp(receipt.blockNumber);

  return {
    txHash,
    owner,
    timestamp,
    isMock: false,
  };
}

export async function verifyImage(
  file: File,
  externalSignal?: AbortSignal
): Promise<VerifyResponse> {
  const formData = new FormData();
  formData.append("image", file);

  const { signal, didTimeout, cleanup } = createTimedSignal(
    DEFAULT_REQUEST_TIMEOUT_MS,
    externalSignal
  );

  try {
    const response = await fetch("/api/verify", {
      method: "POST",
      body: formData,
      signal,
    });

    if (isBackendUnavailableStatus(response.status)) {
      return await buildMockVerifyResponse(file);
    }

    if (!response.ok) {
      throw new ApiError(await readErrorMessage(response), response.status);
    }

    const data = (await response.json()) as VerifyResponse;
    return {
      ...(typeof data.hash === "string" && data.hash ? { hash: data.hash } : {}),
      registered: Boolean(data.registered),
      owner: data.owner ?? null,
      timestamp: data.timestamp ?? null,
      isMock: false,
    };
  } catch (error) {
    if (externalSignal?.aborted) {
      throw error;
    }
    if (didTimeout()) {
      throw new ApiError(
        "Verification request timed out while waiting for the server.",
        504
      );
    }
    if (error instanceof TypeError) {
      return await buildMockVerifyResponse(file);
    }
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      error instanceof Error
        ? error.message
        : "Failed to verify image against the registry."
    );
  } finally {
    cleanup();
  }
}
