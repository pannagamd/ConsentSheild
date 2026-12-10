export type WalletErrorCode =
  | "NO_WALLET"
  | "USER_REJECTED"
  | "WRONG_CHAIN"
  | "TX_FAILED"
  | "TIMEOUT"
  | "PROVIDER_ERROR";

export class WalletError extends Error {
  code: WalletErrorCode;

  constructor(code: WalletErrorCode, message: string) {
    super(message);
    this.name = "WalletError";
    this.code = code;
  }
}

export interface UnsignedTransaction {
  to: string;
  data: string;
  value?: string;
  gas?: string;
}

export interface TransactionReceipt {
  transactionHash: string;
  blockNumber: string;
  status?: string;
}

interface Eip1193Provider {
  request: (args: {
    method: string;
    params?: unknown[] | Record<string, unknown>;
  }) => Promise<unknown>;
}

interface RpcErrorLike {
  code?: number;
  message?: string;
  data?: {
    originalError?: {
      code?: number;
    };
  };
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

const LOCAL_CHAIN_ID_HEX = "0x7a69";
const LOCAL_CHAIN_NAME = "ConsentShield Local";
const LOCAL_RPC_URL = "http://127.0.0.1:8545";
const RECEIPT_POLL_INTERVAL_MS = 1_000;
const RECEIPT_TIMEOUT_MS = 60_000;

function extractRpcCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const err = error as RpcErrorLike;
  if (typeof err.code === "number") return err.code;
  return err.data?.originalError?.code;
}

function extractRpcMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  return "Wallet request failed.";
}

export function normalizeChainIdHex(chainId: string | number): string {
  if (typeof chainId === "number") {
    return `0x${chainId.toString(16)}`.toLowerCase();
  }
  const trimmed = chainId.trim();
  if (/^0x/i.test(trimmed)) {
    return `0x${trimmed.slice(2).toLowerCase()}`;
  }
  const parsed = Number(trimmed);
  if (Number.isFinite(parsed)) {
    return `0x${parsed.toString(16)}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

export function getProvider(): Eip1193Provider {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new WalletError(
      "NO_WALLET",
      "No browser wallet found. Install MetaMask or another EIP-1193 wallet and try again."
    );
  }
  return window.ethereum;
}

export async function connectWallet(): Promise<string> {
  const provider = getProvider();
  try {
    const accounts = (await provider.request({
      method: "eth_requestAccounts",
    })) as string[] | undefined;

    const selected = accounts?.[0];
    if (!selected) {
      throw new WalletError(
        "USER_REJECTED",
        "No wallet account was selected. Unlock your wallet and approve the connection."
      );
    }
    return selected;
  } catch (error) {
    if (error instanceof WalletError) throw error;
    if (extractRpcCode(error) === 4001) {
      throw new WalletError(
        "USER_REJECTED",
        "Wallet connection was rejected. Approve the connection prompt to register consent."
      );
    }
    throw new WalletError("PROVIDER_ERROR", extractRpcMessage(error));
  }
}

export async function ensureChain(chainIdHex: string): Promise<void> {
  const provider = getProvider();
  const targetHex = normalizeChainIdHex(chainIdHex);

  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: targetHex }],
    });
  } catch (error) {
    const code = extractRpcCode(error);
    if (code === 4001) {
      throw new WalletError(
        "USER_REJECTED",
        "Network switch was rejected in your wallet. Switch to ConsentShield Local (chain 31337) and retry."
      );
    }

    if (code === 4902) {
      try {
        await provider.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: LOCAL_CHAIN_ID_HEX,
              chainName: LOCAL_CHAIN_NAME,
              rpcUrls: [LOCAL_RPC_URL],
              nativeCurrency: {
                name: "Ether",
                symbol: "ETH",
                decimals: 18,
              },
            },
          ],
        });
      } catch (addError) {
        if (extractRpcCode(addError) === 4001) {
          throw new WalletError(
            "USER_REJECTED",
            "Adding the ConsentShield Local network was rejected in your wallet."
          );
        }
        throw new WalletError(
          "WRONG_CHAIN",
          `Could not add network ${targetHex} (${LOCAL_CHAIN_NAME}). Switch your wallet network manually and try again.`
        );
      }
    } else {
      throw new WalletError(
        "WRONG_CHAIN",
        `Wallet is on the wrong network. Switch to ConsentShield Local (${targetHex}) and try again.`
      );
    }
  }

  const currentChain = (await provider.request({
    method: "eth_chainId",
  })) as string | undefined;

  if (!currentChain || normalizeChainIdHex(currentChain) !== targetHex) {
    throw new WalletError(
      "WRONG_CHAIN",
      `Wallet must be connected to chain ${targetHex} (${LOCAL_CHAIN_NAME}) before sending this transaction.`
    );
  }
}

export async function sendTransaction(
  tx: UnsignedTransaction,
  from: string
): Promise<string> {
  const provider = getProvider();
  try {
    const txHash = (await provider.request({
      method: "eth_sendTransaction",
      params: [{ ...tx, from }],
    })) as string | undefined;

    if (!txHash) {
      throw new WalletError(
        "TX_FAILED",
        "Wallet did not return a transaction hash."
      );
    }
    return txHash;
  } catch (error) {
    if (error instanceof WalletError) throw error;
    if (extractRpcCode(error) === 4001) {
      throw new WalletError(
        "USER_REJECTED",
        "Transaction signature was rejected in your wallet. Approve the transaction to register consent."
      );
    }
    throw new WalletError("TX_FAILED", extractRpcMessage(error));
  }
}

export async function waitForReceipt(
  txHash: string,
  signal?: AbortSignal
): Promise<TransactionReceipt> {
  const provider = getProvider();
  const startedAt = Date.now();

  while (Date.now() - startedAt < RECEIPT_TIMEOUT_MS) {
    if (signal?.aborted) {
      throw new WalletError("TIMEOUT", "Transaction confirmation was cancelled.");
    }

    const receipt = (await provider.request({
      method: "eth_getTransactionReceipt",
      params: [txHash],
    })) as TransactionReceipt | null;

    if (receipt) {
      if (receipt.status === "0x0") {
        throw new WalletError(
          "TX_FAILED",
          "The registration transaction reverted on-chain (this image hash may already be registered)."
        );
      }
      return receipt;
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, RECEIPT_POLL_INTERVAL_MS);
      signal?.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(
            new WalletError("TIMEOUT", "Transaction confirmation was cancelled.")
          );
        },
        { once: true }
      );
    });
  }

  throw new WalletError(
    "TIMEOUT",
    "Timed out after 60s waiting for transaction confirmation."
  );
}

export async function getBlockTimestamp(blockNumber: string): Promise<number> {
  const provider = getProvider();
  const block = (await provider.request({
    method: "eth_getBlockByNumber",
    params: [blockNumber, false],
  })) as { timestamp?: string } | null;

  if (!block?.timestamp) {
    return Math.floor(Date.now() / 1000);
  }

  const parsed = Number.parseInt(block.timestamp, 16);
  return Number.isFinite(parsed) ? parsed : Math.floor(Date.now() / 1000);
}
