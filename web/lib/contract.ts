import { Contract, Interface, JsonRpcProvider, ZeroAddress } from "ethers";

export const CONSENT_REGISTRY_ABI = [
  "function records(bytes32) view returns (address owner, uint64 timestamp)",
  "function register(bytes32 h) external",
  "event Registered(bytes32 indexed hash, address indexed owner)",
] as const;

const registryInterface = new Interface(CONSENT_REGISTRY_ABI);

export interface ContractConfig {
  rpcUrl: string;
  contractAddress: string;
  chainIdHex: string;
}

function normalizeChainIdHex(raw: string | undefined): string {
  const value = (raw ?? "31337").trim();
  if (/^0x/i.test(value)) {
    return `0x${value.slice(2).toLowerCase()}`;
  }
  const num = Number(value);
  return Number.isFinite(num) ? `0x${num.toString(16)}` : "0x7a69";
}

export function getContractConfig(): ContractConfig {
  const rpcUrl = (process.env.RPC_URL ?? "http://127.0.0.1:8545").trim();
  const contractAddress = (process.env.CONTRACT_ADDRESS ?? "").trim();
  const chainIdHex = normalizeChainIdHex(process.env.CHAIN_ID);

  if (!contractAddress) {
    throw new Error(
      "CONTRACT_ADDRESS is not set in web/.env.local. Deploy ConsentRegistry.sol and add its address."
    );
  }

  return { rpcUrl, contractAddress, chainIdHex };
}

export function encodeRegisterCalldata(hashBytes32: string): {
  chainIdHex: string;
  to: string;
  data: string;
} {
  const { contractAddress, chainIdHex } = getContractConfig();
  const data = registryInterface.encodeFunctionData("register", [hashBytes32]);
  return {
    chainIdHex,
    to: contractAddress,
    data,
  };
}

export async function lookupConsentRecord(hashBytes32: string): Promise<{
  registered: boolean;
  owner: string | null;
  timestamp: number | null;
}> {
  const { rpcUrl, contractAddress } = getContractConfig();
  const provider = new JsonRpcProvider(rpcUrl);
  const contract = new Contract(contractAddress, CONSENT_REGISTRY_ABI, provider);

  const [owner, timestamp] = (await contract.records(hashBytes32)) as [
    string,
    bigint,
  ];

  const isRegistered = owner !== ZeroAddress;
  return {
    registered: isRegistered,
    owner: isRegistered ? owner : null,
    timestamp: isRegistered ? Number(timestamp) : null,
  };
}
