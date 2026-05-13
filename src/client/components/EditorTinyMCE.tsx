import React, { useState, useRef, useMemo, useCallback, useEffect } from "react";
import {
  useAPIClient, useVariableOptions
} from '@nocobase/client';
import { Popover } from 'antd';
import { Editor as EditorComponent } from '@tinymce/tinymce-react';
import { defaultMenu, defaultToolbar, RESOURCE_NAME, toolbarList, toolbarMap } from "../constants";
import { FilePicker, FilePickerProps } from './FilePicker';
import { URL_PUBLIC_LIB, isDev } from "../constants";
import { wrappedContent } from "../utils";
import { InitOptions } from "@tinymce/tinymce-react/lib/cjs/main/ts/components/Editor";

const DEBUG = isDev();

const convertToText = (content: string) => {
  let temp = document.createElement('div');

  try {
    temp.innerHTML = content;
    return temp.innerText?.replace(/[\n\r]/g, '') || '';
  } finally {
    temp.remove();
  }
}

const getContentWidth = (element: HTMLElement) => {
  if (element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    const contentWidth = range.getBoundingClientRect().width;
    return contentWidth;
  }
};

function reactElementTextContent(element: React.ReactElement): string {
  if (React.isValidElement(element)) {
    if (element?.props['children']) {
      if (Array.isArray(element.props['children'])) {
        return element.props['children'].map(reactElementTextContent).join('');
      }
      return reactElementTextContent(element.props['children']);
    }
  }

  return `${element}`;
}

const generateFormat = (title, t, style) => {
  return {
    selector: '*',
    title, items: [
      ...[0, 0.25, 0.5, 1, 1.5, 3].map((e, i) => (
        { title: `${t}-${i}`, selector: '*', styles: { [style]: e + 'em' } }
      )),
    ]
  };
};

export const EditorTinyMCE = (props: {
  fileCollection?: string,
  inline?: boolean,
  height?: string,
  toolbar: string,
  apiKey?: string,
  value?: string,
  initialValue?: string,
  onChange: (value: string) => void,
  disabled?: boolean,
  readOnly?: boolean,
  ellipsis?: boolean,
  children?: React.JSX.Element,
  init?: { [key: string]: any },
  editorRef?: React.MutableRefObject<EditorComponent['editor']>,
  scope?: ReturnType<typeof useVariableOptions>
}) => {
  const { value, onChange, init = {}, initialValue, scope: variableOptions, fileCollection } = props;
  let { disabled, readOnly, inline } = props;
  const toolbar = props.toolbar || defaultToolbar;
  const [text, setText] = useState('');
  const [popoverVisible, setPopoverVisible] = useState(false);
  const [ellipsis, setEllipsis] = useState(!!props.ellipsis);
  const refPreview = useRef<HTMLDivElement>(null);
  const editorRef = useRef<EditorComponent['editor']>(null);
  const apiClient = useAPIClient();
  const [filePickerProps, setFilePickerProps] = useState<FilePickerProps>({ active: false, fileCollection });

  const isOverflowTooltip = useCallback(() => {
    if (!refPreview.current) return false;
    const contentWidth = getContentWidth(refPreview.current);
    const offsetWidth = refPreview.current?.offsetWidth;
    return contentWidth > offsetWidth;
  }, [refPreview]);

  //#region Handlers

  if (DEBUG) console.log(`EditorTinyMCE: render`, { props });

  const handlerContantChange = useCallback((content: string, editor: EditorComponent['editor']) => {
    if (DEBUG) console.log(`EditorTinyMCE: handlerContantChange`, content);

    if (onChange) {
      const { padding } = wrappedContent.extract(content);

      if (!padding) {
        const currentPadding = editor.dom.getStyle(editor.getBody(), 'padding');
        const newContent = wrappedContent.create(content, currentPadding);

        if (value !== newContent) {
          onChange(newContent);
        }
      }
    }
  }, []);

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

  const handlerUpload: InitOptions['images_upload_handler'] = useCallback((blobInfo, progress) => new Promise((resolve, reject) => {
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
      editorRef.current.notificationManager.open({
        text: error.message,
        type: 'error'
      });
    });
  }), [apiClient, fileCollection]);

  //#endregion
  //#region Setup

  const initPropPlugins = useMemo(() => {
    if (DEBUG) console.log(`EditorTinyMCE: initPropPlugins`);

    const listOfPlugins = toolbar
      .match(/\w+/g)                                                    // split
      .map(item => toolbarMap[item]?.plugin)                            // get plugin name
      .filter(item => item);                                            // rm nullish

    listOfPlugins.push('code', 'preview', 'searchreplace', 'visualblocks');

    return listOfPlugins.filter((item, index, array) => array.indexOf(item) === index); // rm duplicates
  }, [toolbar]);

  const editorSetup = useCallback<InitOptions['setup']>((editor: EditorComponent['editor']) => {
    if (DEBUG) console.log(`EditorTinyMCE: editorSetup`);

    toolbarList.forEach((item) => {
      if (item.setup) item.setup(editor);
    });

    if (init.setup) {
      if (DEBUG) console.log(`EditorTinyMCE: editorSetup: external setup`);
      init.setup(editor);
    };

    if (variableOptions) {
      if (DEBUG) console.log(`EditorTinyMCE: editorSetup: setup variableOptions`, variableOptions);

      class VariableItem {
        // Label, key

        value: string;
        key: string;
        label: any;
        disabled?: boolean;
        _label: string;

        getId() { return `nocoVar[${this.getPathKey()}]`; }
        getKey() { return this.value; }
        getPathKey() {
          return (this._parent ? this._parent.getPathKey() + '.' : '') + this.getKey();
        }
        getLabel() {
          if (!this._label) {
            if (React.isValidElement<any>(this.label)) {
              this._label = reactElementTextContent(this.label);
            } else {
              this._label = this.label;
            }
          }

          return this._label;
        }
        isEnabled() { return !this.disabled }

        // Subitems

        isLeaf?: boolean;
        loadChildren?: (item: VariableItem) => void | Promise<void>;
        children?: any[];
        _parent: VariableItem = null;
        _isLoading = false;

        hasChildren() {
          if (this.isLeaf) return false;

          if ('children' in this) return true;
          else if ('loadChildren' in this) return true;

          return false;
        }

        isLoading() { return this._isLoading; }
        prepareChildren(parent: VariableItem = null) {
          if (Array.isArray(this.children)) {
            for (let child of this.children) {
              Object.setPrototypeOf(child, VariableItem.prototype);
              child._parent = parent;
            }
          }
        }
        prepareChildrenCallback(callback?: (item: VariableItem) => void) {
          if (typeof this.loadChildren === 'function' && !this._isLoading) {
            this._isLoading = true;

            const result = this.loadChildren(this);

            if (result && result?.then) {
              result.then(() => {
                delete this.loadChildren;
                this._isLoading = false;
                this.prepareChildren(this);
                callback?.(this);
              });
            } else {
              delete this.loadChildren;
              this._isLoading = false;
              this.prepareChildren(this);
              callback?.(this);
            }
          } else {
            this.prepareChildren(this);
            callback?.(this);
          }
        }
      }

      const parseVariableItem = (item: VariableItem) => {
        Object.setPrototypeOf(item, VariableItem.prototype);

        if (item.hasChildren()) {
          item.prepareChildrenCallback((item: VariableItem) => {
            const submenuItems = [];

            if (item.children)
              for (let child of item.children) {
                const childId = parseVariableItem(child);

                submenuItems.push(childId);
              }

            if (submenuItems.length === 0) {
              submenuItems.push({
                type: 'togglemenuitem',
                text: item.isLoading() ? 'Loading ...' : 'No items',
                enabled: false,
                onAction: () => null,
              });
            }

            editor.ui.registry.addNestedMenuItem(item.getId(), {
              type: 'nestedmenuitem',
              text: item.getLabel(),
              enabled: item.isEnabled(),
              getSubmenuItems: () => submenuItems
            });
          });
        } else {
          editor.ui.registry.addMenuItem(item.getId(), {
            type: 'menuitem',
            text: item.getLabel(),
            enabled: item.isEnabled(),
            onAction: () => editor.insertContent(`{{${item.getPathKey()}}}`)
          });
        }

        return item.getId();
      };

      const firetLevelMenu = variableOptions.map((item: any) => parseVariableItem(item));

      // Add variable Btn

      editor.ui.registry.addIcon('nocobaseVariables', `<span style='font-size: 1.6em; font-weight: bold; font-style: italic; font-family: "New York", "Times New Roman", Times, serif;'>x</span>`);
      editor.ui.registry.addMenuButton('nocobaseVariables', {
        icon: 'nocobaseVariables',
        tooltip: 'Nocobase Variables',
        fetch: (callback, context, api) => callback(firetLevelMenu),
      });
    }

    // Add content margin

    editor.addCommand('contentMargin', () => {
      const oldValue = editor.dom.getStyle(editor.getBody(), 'padding');
      const newValue = prompt('Margin value', oldValue || '20px');
      editor.dom.setStyle(editor.getBody(), 'padding', newValue);
      handlerContantChange(editor.getContent(), editor);
    });

    editor.ui.registry.addMenuItem('contentMargin', {
      text: 'Page margin',
      onAction: () => editor.execCommand('contentMargin'),
      context: 'any'
    });
  }, []);

  useEffect(() => {
    const editor = editorRef.current;

    if (editor) {
      const { content, padding } = wrappedContent.extract(value);

      if (content.trim() !== editor.getContent().trim()) {
        if (padding) {
          editor.dom.setStyle(editor.getBody(), 'padding', padding);
        }

        editor.setContent(content);
      }
    }

    if (ellipsis) {
      setText(convertToText(value || ''));
    }
  }, [value, ellipsis]);

  //#endregion

  if (disabled != false) {
    if (DEBUG) console.log(`EditorTinyMCE: render content`);

    if (ellipsis) {
      return <Popover
        open={popoverVisible}
        onOpenChange={(visible: boolean) => {
          setPopoverVisible(ellipsis && visible);
        }}
        content={<div style={{ maxWidth: 500, maxHeight: 400, overflowY: 'auto' }}>
          <div
            className="mce-content-body mce-content-preview"
            dangerouslySetInnerHTML={{ __html: value }}
          />
        </div>}
      >
        <div
          ref={refPreview}
          style={{
            overflow: 'hidden',
            overflowWrap: 'break-word',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            wordBreak: 'break-all',
          }}
          onMouseEnter={(e) => {
            const el = e.target as any;
            const isShowTooltips = isOverflowTooltip();
            if (isShowTooltips) {
              setEllipsis(el.scrollWidth >= el.clientWidth);
            }
          }}
        >
          {text}
        </div>
      </Popover>
    }

    return <div className="mce-content-body" dangerouslySetInnerHTML={{ __html: value }} />;
  }

  const initProps: InitOptions = {
    height: props.height || '500px',
    language: 'pl',
    menubar: true,
    menu: {
      ...defaultMenu,
      view: { ...defaultMenu.view, items: defaultMenu.view.items + ' | contentMargin' }
    },
    plugins: initPropPlugins,
    setup: editorSetup,
    protect: [
      /<!--[\s\S]*?-->/g,
    ],
    toolbar: `${variableOptions ? 'nocobaseVariables | ' : ''}${toolbar}`.split("\n"),
    style_formats_merge: true,
    style_formats: [
      {
        title: 'Margin', items: [
          generateFormat('All', 'm', 'margin'),
          generateFormat('Top', 'mt', 'marginTop'),
          generateFormat('Left', 'ml', 'marginLeft'),
          generateFormat('Right', 'mr', 'marginRight'),
          generateFormat('Bottom', 'mb', 'marginBottom'),
          {
            //@ts-ignore
            title: 'Special', items: [
              { title: `mx-auto`, selector: '*', styles: { marginLeft: 'auto', marginRight: 'auto' } },
            ]
          }
        ]
      },
      {
        title: 'Padding', items: [
          generateFormat('All', 'p', 'padding'),
          generateFormat('Top', 'pt', 'paddingTop'),
          generateFormat('Left', 'pl', 'paddingLeft'),
          generateFormat('Right', 'pr', 'paddingRight'),
          generateFormat('Bottom', 'pb', 'paddingBottom'),
        ]
      },
    ],
    // url
    convert_urls: false,
    relative_urls: false,
    // upload
    images_upload_base_path: '/',
    file_picker_types: 'file image media',
    file_picker_callback: handlerFilePicker,
    images_upload_handler: handlerUpload,
    automatic_uploads: false,
    paste_data_images: true,
    // override
    ...init,
  };

  if (DEBUG) console.log(`EditorTinyMCE: render editor`);

  return <>
    <EditorComponent
      key={'editor'}
      licenseKey={'gpl'}
      // Resoureces
      tinymceScriptSrc={[
        `${URL_PUBLIC_LIB}tinymce-7.9.1/tinymce.min.js`,
        `${URL_PUBLIC_LIB}langs-7.9.1/pl.js`
      ]}
      // Setup
      init={initProps}
      onInit={(event, editor) => {
        if (DEBUG) console.log(`EditorTinyMCE: onInit <EditorComponent />`);

        const initRefs = () => {
          editorRef.current = editor;

          if (props.editorRef) {
            props.editorRef.current = editor;
          }
        };
        const loadContent = () => {
          const initialContent = initialValue || value;

          if (initialContent) {
            const { content, padding } = wrappedContent.extract(initialContent);

            if (DEBUG) console.log(`EditorTinyMCE: parse initialContent`, content, padding);

            setTimeout(() => {
              if (padding) {
                editor.dom.setStyle(editor.getBody(), 'padding', padding);
              }

              editor.setContent(content);
            });
          }
        };

        initRefs();
        loadContent();
      }}
      onEditorChange={handlerContantChange}
      // Mode
      disabled={disabled}
      readonly={readOnly}
      inline={inline}
    />
    {!filePickerProps.active ? null : <FilePicker
      key={'filepicker'}
      {...filePickerProps}
    />}
    {inline ? <style key={'inline-style'}>{`.tox.tox-tinymce-inline { z-index: 100 }`}</style> : null}
  </>
};
