/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { ISchema, useField, useFieldSchema } from '@formily/react';
import { SchemaSettingsModalItem, useDesignable } from '@nocobase/client';
import _ from 'lodash';
import React from 'react';
import { useTranslation } from 'react-i18next';

export const SchemaSettingsFileCollectionItem = function BlockTitleItem() {
  const field = useField();
  const fieldSchema = useFieldSchema();
  const { dn } = useDesignable();
  const { t } = useTranslation();

  return (
    <SchemaSettingsModalItem
      title={t('Set file collection')}
      schema={
        {
          type: 'object',
          title: t('Set file collection'),
          properties: {
            fileCollection: {
              type: 'string',
              'x-decorator': 'FormItem',
              'x-component': 'RemoteSelect',
              'x-component-props': {
                service: {
                  resource: 'collections',
                  params: {
                    filter: {
                      options: {
                        template: 'file'
                      }
                    }
                  },
                },
                manual: false,
                fieldNames: {
                  label: 'title',
                  value: 'name',
                },
              },
              default: fieldSchema?.['x-component-props']?.fileCollection || null,
            }
          }
        } as ISchema
      }
      onSubmit={({ fileCollection }) => {
        const componentProps = fieldSchema['x-component-props'] || {};
        componentProps.fileCollection = fileCollection;
  
        fieldSchema['x-component-props'] = componentProps;
        field.componentProps.fileCollection = fileCollection;

        dn.emit('patch', {
          schema: {
            ['x-uid']: fieldSchema['x-uid'],
            'x-component-props': fieldSchema['x-component-props'],
          },
        });
        dn.refresh();
      }}
    />
  );
};
