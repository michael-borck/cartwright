// Web worker that runs the 6502.ts emulation core (MIT). Mirrors
// worker/src/rpc.ts and worker/src/main/stellerator.ts from the 6502.ts repo,
// which isn't published as a ready-made script on npm.
import { RpcProvider } from 'worker-rpc';
import * as backendModule from '6502.ts/lib/web/stella/service/worker/EmulationBackend';

// This CommonJS file only has a default export, which bundlers wrap in
// different ways; unwrap until we reach the class.
type BackendClass = typeof backendModule.default;
const unwrap = (m: unknown): BackendClass => {
  let v = m as { default?: unknown };
  while (typeof v !== 'function' && v && 'default' in v) v = v.default as { default?: unknown };
  return v as unknown as BackendClass;
};
const EmulationBackend = unwrap(backendModule);

declare function postMessage(message: unknown, transfer?: Transferable[]): void;

let port: MessagePort | null = null;
let portPending: MessagePort | null = null;

const rpc: RpcProvider = new RpcProvider((message: unknown, transfer?: Transferable[]) => {
  if (port) {
    port.postMessage(message, transfer ?? []);
  } else {
    postMessage(message, transfer);
  }
  if (portPending) {
    port = portPending;
    port.onmessage = (e: MessageEvent) => rpc.dispatch(e.data);
  }
  portPending = null;
});

rpc.error.addHandler((e: Error | undefined) => console.log(e ? e.message : 'unknown rpc error'));

self.onmessage = (e: MessageEvent) => {
  if (!port) rpc.dispatch(e.data);
};

rpc.registerRpcHandler('/use-port', (newPort: MessagePort) => {
  if (!(port || portPending)) {
    portPending = newPort;
    return Promise.resolve();
  }
  return Promise.reject('RPC already switched to message port');
});

new EmulationBackend(rpc).startup();
