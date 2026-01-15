import React from "react";
import {
  Plugin,
  SchemaSettings, SchemaComponentOptions, SchemaInitializerItem,
  SchemaSettingsBlockHeightItem,
  useSchemaInitializer, useSchemaInitializerItem,
  useDesignable,
  CompatibleSchemaInitializer,
  SchemaSettingsRenderEngine
} from '@nocobase/client';
import { useTranslation } from 'react-i18next';
import { HtmlTinyMceFieldInterface } from './HtmlTinyMceFieldInterface';
import { PicRightOutlined } from '@ant-design/icons';
import { useField } from '@formily/react';
import { EditorTinyMCE } from './components/EditorTinyMCE';
import { URL_PUBLIC_LIB } from "./constants";
import { TinyMCEBlockModel } from './model/BlockModel';

console.log('TINY');

export class PluginFieldHtmlTinymceClient extends Plugin {
  async load() {
    console.log(this.app);
    this.addFieldEditor();
    this.addDesignBlock();
  }

  addFieldEditor() {
    this.app.addComponents({ EditorTinyMCE });
    this.app.dataSourceManager.addFieldInterfaces([HtmlTinyMceFieldInterface]);
  }

  addDesignBlock() {
    this.flowEngine.registerModels({ TinyMCEBlockModel });
    this.injectStyles();
  }

  injectStyles() {
    if (!document.getElementById('tinymce-block-styles')) {
      document.head.appendChild(Object.assign(
        document.createElement('link'),
        {
          id: 'tinymce-block-styles',
          rel: 'stylesheet',
          href: `${URL_PUBLIC_LIB}tinymce-block.css?rand=${Date.now()}`
        }
      ));
    }
  };
}

export default PluginFieldHtmlTinymceClient;
