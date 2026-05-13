import React, { useState, useEffect, useMemo } from "react";
import { Button, Drawer, Table, Tag, Space, Select, Pagination } from 'antd';
import { useForm as useFormFormily } from '@formily/react';
import { FieldContext } from '@formily/react';
import { Upload, useApp, useCompile, useRequest } from "@nocobase/client";
import { createRedirectUrl, getParam } from "../constants";
import { useT } from "../locale";

const DrawerCloseAnimationTime = 200;

export type FilePickerProps = {
  active?: boolean,
  current?: string,
  fileCollection?: string,
  urlStrategy?: 'tiny' | 'raw' | 'base64',
  selectFile?: (url: string) => void,
  onClose?: () => void
};

const imageToBase64 = (url: string) => {
  return new Promise<string>((resolve, reject) => {
    fetch(url)
      .then((res) => res.blob())
      .then((blob) => {
        const reader = new FileReader();

        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
  });
};

export const FilePicker = (props: FilePickerProps) => {
  const { current, selectFile, onClose, urlStrategy = 'tiny' } = props;
  const app = useApp();
  const compile = useCompile();
  const currentFileCollection = !current ? null : (new URLSearchParams(current.split('?').pop())).get(getParam['collectionKey']);
  const [fileCollection, setFileCollection] = useState(currentFileCollection || props.fileCollection || 'attachments');
  const [state, setStateRaw] = useState({
    hidden: true,
    open: false,
  });
  const setState = (data) => setStateRaw({ ...setState, ...data });
  const [pagination, setPaginationRaw] = useState({ current: 1, pageSize: 20, total: 0 });
  const setPagination = (newData: Partial<typeof pagination>) => {
    setPaginationRaw({ ...pagination, ...newData });
  };
  const { data: dataSet, refresh, loading } = useRequest<{ data: { id: number, filename: string, url: string }[] }>({
    resource: fileCollection,
    action: 'list',
    params: {
      page: pagination.current,
      pageSize: pagination.pageSize,
      sort: ['-id'],
    }
  }, {
    onSuccess: (response: any) => {
      if (response.meta) {
        setPagination({
          ...response.meta,
          total: response.meta.totalPage * response.meta.pageSize
        });
      }
    }
  });
  const { data: collectionSet } = useRequest<{ data: { id: number, name: string, title: string, storage: string, storageTitle: string }[] }>({
    resource: 'collections',
    action: 'list',
    params: {
      filter: {
        options: {
          template: 'file'
        }
      },
      //fields: ['name', 'title', 'storage'], // TODO how add 'storage' field
      paginate: false,
    },
  }, {
    onSuccess: (response: any) => {
      const fileManager = app.pm.get('@nocobase/plugin-file-manager') as any;

      (response.data || []).forEach((item: {storage: string} & any) => {
        item.storageTitle = compile(fileManager.getStorageType(item.storage).title);
      });
    }
  });

  const form = useFormFormily();
  const uploadFormField = useMemo(() => {
    return form.createObjectField({ name: `uploader` });
  }, []);

  useEffect(() => {
    setState({ hidden: false, open: true });
  }, []);

  useEffect(() => {
    refresh?.()
  }, [fileCollection, pagination.current, pagination.pageSize]);

  return <>
    {state.hidden ? null : <Drawer
      zIndex={2000}
      key={'drawer'}
      size={'large'}
      open={state.open}
      onClose={() => {
        setState({ open: false });
        setTimeout(onClose, DrawerCloseAnimationTime);
      }}
    >
      <div>
        {!current ? null : <div style={{ marginBottom: '1em' }}>
          <strong>Current url:</strong> <Tag>{current}</Tag>
        </div>}
        <Space style={{ marginBottom: '1em' }}>
          <FieldContext.Provider value={uploadFormField}>
            <Upload.Attachment
              action={`${fileCollection}:create`}
              multiple={true}
              onChange={(fileRecordList: any[]) => {
                if (fileRecordList.length === 1) {
                  switch (urlStrategy) {
                    case 'tiny': selectFile(createRedirectUrl(fileRecordList[0].id, fileCollection, fileRecordList[0].filename)); break;
                    case 'raw': selectFile(fileRecordList[0].url); break;
                  }
                } else {
                  refresh?.();
                }
              }}
            />
          </FieldContext.Provider>
          <Space
            direction={'vertical'}
            style={{
              marginLeft: '0.6em',
            }}
          >
            <label style={{ fontWeight: 'bold' }}>FileCollection</label>
            <Select
              defaultValue={fileCollection}
              style={{ width: 120 }}
              onChange={(newValue: string) => {
                setFileCollection(newValue);
              }}
              options={[{ value: 'attachments', label: 'Attachments', color: 'gray' }, ...(collectionSet?.data || []).map((item) => ({
                value: item.name, label: item.title
              }))]}
            />
            <pre>Storage: { collectionSet?.data.find((item) => item.name === fileCollection)?.storageTitle || '[Not set]' }</pre>
          </Space>
        </Space>

        {/* <pre>{JSON.stringify({
          pagination
        }, null, '  ')}</pre> */}

        <Table
          loading={loading}

          pagination={{
            ...pagination,
            showSizeChanger: true,
            onChange: (current, pageSize) => {
              setPagination({ current, pageSize });
            }
          }}

          dataSource={
            (dataSet?.data ? (Array.isArray(dataSet.data) ? dataSet.data : [dataSet.data]) : [])
              .map((item) => Object.assign(item, {
                accessUrl: createRedirectUrl(item.id, fileCollection, item.filename)
              })
            )
          }

          columns={[
            {
              title: 'Actions',
              key: 'select',
              render: (item) => {
                return <>
                  <Button
                    style={{margin: '0.2em 0'}}
                    danger={item.accessUrl === current}
                    key={`select-access-${item.id}`}
                    onClick={() => {
                      selectFile(item.accessUrl);
                      setState({ open: false });
                    }}
                  >Select</Button>
                  <Button
                    style={{
                      margin: '0.2em 0',
                      display: 'flex',
                      flexDirection: 'column',
                      lineHeight: 1.2,
                      height: 'auto',
                      padding: '0.2em 0.6em',
                      alignItems: 'start',
                    }}
                    danger={item.url === current}
                    key={`select-url-${item.id}`}
                    onClick={() => {
                      selectFile(item.url);
                      setState({ open: false });
                    }}
                  >
                    <span>Select</span>
                    <span>direct url</span>
                  </Button>
                </>
              },
            },
            {
              title: 'Preview',
              key: 'preview',
              render: (item) => ['.bmp', '.gif', '.png', '.apng', '.jpg', '.jpeg', '.jfif', '.pjpeg', '.pjp', '.webp', '.avif', '.svg'].includes(item.extname) ? <figure style={{
                display: 'flex',
                width: '120px',
                height: '120px',
                justifyContent: 'center',
                alignItems: 'center',
              }}>
                <img src={item.url} style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  display: 'flex',
                }} />
              </figure> : null
            },
            {
              title: 'File',
              key: 'file',
              render: (item) => <div key={`file-${item.id}`}>
                <div><strong>File name:</strong> {item.filename}</div>
                <div><strong>File ID:</strong> {item.id}</div>
                <div><strong>File size:</strong> {item.size}</div>
                <div><strong>Access url:</strong> <Tag>{item.accessUrl}</Tag></div>
                <div><strong>File url:</strong> <pre style={{ fontSize: '0.8em' }}>{item.url}</pre></div>
              </div>,
            },
          ]}
        />
      </div>
    </Drawer>}
  </>;
};
