import pkg from '../../../package.json';
import { defineCollection } from '@nocobase/database';

export default defineCollection({
    name: 'tinymceTemplates',
    title: 'TinyMCE Templates',
    origin: pkg.name,
    dumpRules: 'required',
    migrationRules: ['overwrite', 'schema-only'],
    createdBy: true,
    updatedBy: true,
    fields: [
        {
            interface: 'input',
            type: 'text',
            name: 'name',
            deletable: false,
            uiSchema: {
                type: 'string',
                title: 'Name',
                'x-component': 'Input',
                'x-read-pretty': true,
            },
        },
        {
            interface: 'textarea',
            type: 'text',
            name: 'template',
            deletable: false,
            uiSchema: {
                type: 'string',
                title: 'Template',
                'x-component': 'Input.TextArea',
                'x-component-props': {
                    autoSize: {
                        minRows: 5,
                    },
                },
            },
        },
        {
            interface: 'json',
            type: 'json',
            name: 'Data',
            deletable: false,
            uiSchema: {
                type: "object",
                title: "Data",
                "x-component": "Input.JSON",
                "x-component-props": {
                    autoSize: {
                        minRows: 5
                    }
                },
            },
        },
        {
            type: 'boolean',
            name: 'isEnabled',
            deletable: false,
            default: true,
            uiSchema: {
                type: 'boolean',
                title: 'Enabled',
                'x-component': 'Switch',
                'x-read-pretty': true,
            },
        },

        // STANDARD 1.8
        {
            interface: 'integer',
            type: 'bigInt',
            name: 'id',
            deletable: false,
            primaryKey: true,
            autoIncrement: true,
            allowNull: false,
            uiSchema: {
                type: 'number',
                title: 'ID',
                'x-component': 'InputNumber',
                'x-read-pretty': true,
            },
        },
        {
            interface: 'createdAt',
            type: 'date',
            name: 'createdAt',
            deletable: false,
            uiSchema: {
                type: 'datetime',
                title: 'Created at',
                'x-component': 'DatePicker',
                'x-read-pretty': true,
            },
        },
        {
            interface: 'updatedAt',
            type: 'date',
            name: 'updatedAt',
            deletable: false,
            uiSchema: {
                type: 'datetime',
                title: 'Last updated at',
                'x-component': 'DatePicker',
                'x-read-pretty': true,
            },
        },
        {
            interface: 'integer',
            type: 'bigInt',
            name: 'createdById',
            deletable: false,
            uiSchema: {
                type: 'number',
                title: 'Created by Id',
                'x-component': 'InputNumber',
                'x-read-pretty': true,
            },
        },
        {
            interface: 'createdBy',
            type: 'belongsTo',
            name: 'createdBy',
            target: 'users',
            foreignKey: 'createdById',
            targetKey: 'id',
            deletable: false,
            uiSchema: {
                type: 'object',
                title: 'Created by',
                'x-component': 'AssociationField',
                'x-component-props': {
                    multiple: false,
                    fieldNames: {
                        label: 'nickname',
                        value: 'id',
                    },
                },
                'x-read-pretty': true,
            },
        },
        {
            interface: 'integer',
            type: 'bigInt',
            name: 'updatedById',
            deletable: false,
            uiSchema: {
                type: 'number',
                title: 'Last updated by Id',
                'x-component': 'InputNumber',
                'x-read-pretty': true,
            },
        },
        {
            interface: 'updatedBy',
            type: 'belongsTo',
            name: 'updatedBy',
            target: 'users',
            foreignKey: 'updatedById',
            targetKey: 'id',
            deletable: false,
            uiSchema: {
                type: 'object',
                title: 'Last updated by',
                'x-component': 'AssociationField',
                'x-component-props': {
                    multiple: false,
                    fieldNames: {
                        label: 'nickname',
                        value: 'id',
                    },
                },
                'x-read-pretty': true,
            },
        },
    ]
});
