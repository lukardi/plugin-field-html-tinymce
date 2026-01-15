
import React, { useRef, useMemo } from 'react';
import { Card } from 'antd';
import { Editor as EditorComponent } from '@tinymce/tinymce-react';
import { BlockModel } from '@nocobase/client';
import { EditorTinyMCE } from '../components/EditorTinyMCE';
import { wrappedContent } from "../utils";
import { URL_PUBLIC_LIB, defaultToolbar } from "../constants";

export class TinyMCEBlockModel extends BlockModel {
    render() {
        const { liquid } = this.context;
        const refEditor = useRef<EditorComponent['editor']>(null);
        const targetHeight = 'auto';
        const metaTree = useMemo(() => () => this.context.getPropertyMetaTree?.(), [this.context]);

        console.log('test', {this: this, liquid, metaTree});

        if (!!this.props.editable === false) {
            return <Card style={{ minHeight: targetHeight || "100%" }}>
                <div className="mce-content-body"
                    style={{ ...this.props.style, height: '100%', overflowY: targetHeight ? 'auto' : 'null' }}
                    dangerouslySetInnerHTML={{ __html: this.props.content }}
                />
            </Card>;
        }

        return <div>
            <EditorTinyMCE
                editorRef={refEditor}
                toolbar={`${defaultToolbar} | code`}
                initialValue={this.getStepParams('htmlTinyMCEBlockSettings', 'editHTML').content}
                metaTree={metaTree}
                init={{
                    content_css: `${URL_PUBLIC_LIB}tinymce-block-edit.css`
                }}
                onChange={(newValue) => {
                    if (!refEditor.current) return;

                    const editor = refEditor.current;
                    const valueRaw = wrappedContent.create(
                        editor.getContent(),
                        editor.dom.getStyle(editor.getBody(), 'padding')
                    );

                    this.setProps({ ...this.props, content: valueRaw });
                    this.setStepParams('htmlTinyMCEBlockSettings', 'editHTML', {
                        editable: this.props.editable,
                        content: newValue
                    });
                }}
                disabled={!this.props.editable}
            />
        </div>;
    }
}

TinyMCEBlockModel.define({ label: 'HTML TinyMCE' });

// Add "Edit HTML" to menu

TinyMCEBlockModel.registerFlow({
    key: 'htmlTinyMCEBlockSettings',
    title: 'HTML TinyMCE Block Serrings',
    steps: {
        editHTML: {
            title: 'Edit HTML',
            uiMode: { type: 'switch', key: 'editable' },
            defaultParams: {
                editable: false,
                content: '<p>This is a <strong>demo</strong> text</p>'
            },
            handler(ctx, params) {
                ctx.model.setProps({ ...params, editable: params.editable });
            }
        }
    }
});
