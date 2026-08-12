//@ts-ignore
import pkg from "../../package.json";
import { TFuncKey, TOptions } from 'i18next';
import { sha256 } from 'js-sha256';

export function tval(text: TFuncKey | TFuncKey[], options?: TOptions) {
  if (options) {
    return `{{t(${JSON.stringify(text)}, ${JSON.stringify(options)})}}`;
  }
  return `{{t(${JSON.stringify(text)})}}`;
}

export const NAMESPACE = pkg.name;
export const NAMESPACE_BLOCK_STORAGE = `${NAMESPACE}-block.html-storage`;
export function generateNTemplate(key: string) {
  return tval(key, { ns: NAMESPACE })
}
export const RESOURCE_MAIN = 'tinymce';
export const RESOURCE_TEMPLATE = 'tinymceTemplate';
export const RESOURCE_NAME = RESOURCE_MAIN;

export const getParam = {
  recordId: 'id',
  collectionKey: 'cn',
  hash: 'h'
} as const;

export const createRedirectUrl = (id: number, collectionKey: string, filename: string) => {
  return `/api/${RESOURCE_MAIN}:file?${getParam['recordId']}=${id}&${getParam['collectionKey']}=${collectionKey}&${getParam['hash']}=${sha256(filename)}`;
};
