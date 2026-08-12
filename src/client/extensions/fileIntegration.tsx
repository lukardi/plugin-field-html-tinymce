import React, { useState, useRef, useMemo, useCallback, useEffect, RefObject } from "react";
import { Editor as EditorComponent } from '@tinymce/tinymce-react';
import { InitOptions } from "@tinymce/tinymce-react/lib/cjs/main/ts/components/Editor";
import { useAPIClient, useVariableOptions } from '@nocobase/client';
import { FilePicker, FilePickerProps } from '../components/FilePicker';
import { EditorTinyMCEProps } from "../components/EditorTinyMCE";
import { URL_PUBLIC_LIB, DEBUG, RESOURCE_NAME } from "../constants";

type BlobInfo = Parameters<Exclude<InitOptions['images_upload_handler'], undefined>>[0];

const extensionFileIntegration = (
  props: EditorTinyMCEProps,
  editorRef: RefObject<EditorComponent['editor']>,
  initOptions: InitOptions
) => {
  const { value, onChange, init = {}, initialValue, scope: variableOptions, fileCollection } = props;
  const apiClient = useAPIClient();
  const [filePickerProps, setFilePickerProps] = useState<FilePickerProps>({ active: false, fileCollection });

  const handlerFilePicker = useCallback((
    cb: (newUrl: string, meta?: {}) => void,
    currentUrl: string,
    meta: { fieldname: string, fieldtype: string }
  ) => {
    if (DEBUG) console.log(`EditorTinyMCE: handlerFilePicker`);

    setFilePickerProps({
      active: true,
      current: currentUrl,
      fileCollection,
      selectFile: (newUrl: string) => {
        cb(newUrl);
        setFilePickerProps({ active: false });
        editorRef.current?.focus();
      },
      onClose: () => {
        setFilePickerProps({ active: false });
        editorRef.current?.focus();
      }
    });
  }, []);

  const handlerUpload: (...args: any[]) => void = useCallback((blobInfo: BlobInfo, progress) => new Promise((resolve, reject) => {
    if (DEBUG) console.log(`EditorTinyMCE: handlerUpload`);

    const file = blobInfo.blob();
    const formData = new FormData();

    formData.append('file', file);
    if (fileCollection) {
      formData.append('fileCollection', fileCollection);
    }
    apiClient.request({
      url: `${RESOURCE_NAME}:upload`,
      method: 'post',
      data: formData,
    }).then(({ data }) => {
      if (!editorRef.current) return;

      if (!data) {
        editorRef.current.notificationManager.open({
          text: 'Response data is empty',
          type: 'error'
        });
        return;
      }

      if (DEBUG) console.log(`EditorTinyMCE: data`, data);

      resolve(data.url);
    }, (error) => {
      if (!editorRef.current) return;
      editorRef.current.notificationManager.open({
        text: error.message,
        type: 'error'
      });
    });
  }), [apiClient, fileCollection]);

  const renderFilePicker = () => {
    return !filePickerProps.active ? null : <FilePicker
      key={'filepicker'}
      {...filePickerProps}
    />;
  };

  Object.assign(initOptions, {
    // url
    convert_urls: false,
    relative_urls: false,
    // upload
    images_upload_base_path: '/',
    file_picker_types: 'file image media',
    file_picker_callback: handlerFilePicker,
    images_upload_handler: handlerUpload,
  });

  return { renderFilePicker };
};

export { extensionFileIntegration };