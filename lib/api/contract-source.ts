import source from "./contract-source.json";

export const apiContractSource = source;
export type ApiModuleName = keyof typeof source.modules;
export type ApiEndpointId = keyof typeof source.endpoints;
export type ApiEndpointDefinition = (typeof source.endpoints)[ApiEndpointId];

export function apiEndpointPath(id: ApiEndpointId) {
  return apiContractSource.endpoints[id].path;
}

export function apiEndpointBasePath(id: ApiEndpointId) {
  return apiEndpointPath(id).replace(/\[\/\{id\}\]$/, "");
}
