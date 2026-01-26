import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import Application, { Plugin } from '@nocobase/server';
import { NAMESPACE, RESOURCE_NAME } from './constant';
import { Context, Next } from '@nocobase/actions';
import * as tar from 'tar';
import { pipeline } from 'stream/promises';
import { Model } from '@nocobase/database';
import FileManagerPlugin, { AttachmentModel } from '@nocobase/plugin-file-manager';
import { koaMulter as multer } from '@nocobase/utils';

export class PluginFieldHtmlTinymceServer extends Plugin {
  async getTiny() {
    const DIR_TINY = path.join(__dirname, '../client/lib/tinymce-7.9.1');
    const npmTinyUrl = 'https://registry.npmjs.org/tinymce/-/tinymce-7.9.1.tgz';

    try { await fs.stat(DIR_TINY); } catch (error) {
      this.log.info('PluginFieldHtmlTinymce: TinyMCE not found, try download it');

      const response = await fetch(npmTinyUrl);

      if (!response.ok) {
        this.log.info('PluginFieldHtmlTinymce: TinyMCE download avaiable');
        throw new Error(`Fetch failed with status ${response.status}`);
      }

      try {
        await fs.mkdir(DIR_TINY);
        //@ts-ignore
        await pipeline(response.body, tar.x({ cwd: DIR_TINY, strip: 1 }));
        this.log.info('PluginFieldHtmlTinymce: TinyMCE has been downloaded');
      } catch (error) {
        this.log.error('PluginFieldHtmlTinymce: TinyMCE unpack failed', { error });
      }
    }
  }

  async createResource() {
    this.app.resourceManager.define({
      name: RESOURCE_NAME,
      actions: {
        upload: async (context: Context, next: Next) => {
          context.withoutDataWrapping = true;

          const upload = multer({}).single('file');

          try {
            // NOTE: empty next and invoke after success
            await upload(context, () => {});
          } catch (err) {
            if (err.name === 'MulterError') {
              return context.throw(400, err);
            }

            context.logger.error(err);
            return context.throw(500, err);
          }

          const { file } = context;
          const { fileCollection } = context.request.body as any;

          console.dir({context, fileCollection});

          if (!file) {
            return context.throw(400, 'file validation failed');
          }

          const { originalname: fileName, buffer: fileContent } = file;

          const randomDocumentId = crypto.randomBytes(16).toString('hex');
          const tempDirPathPrefix = path.join(os.tmpdir(), `${randomDocumentId}-`);
          let tempDirPath;

          try {
            tempDirPath = await fs.mkdtemp(tempDirPathPrefix);
          } catch (error) {
            throw new Error('Unable to create a temporary directory');
          }

          const safeFileName = Buffer.from(fileName, 'utf8').toString('latin1');
          const filePath = path.join(tempDirPath, safeFileName);

          await fs.writeFile(filePath, fileContent as any);
          
          const fileManager = this.app.pm.get(FileManagerPlugin);

          try {
            if (fileCollection) {
              const record: Model<AttachmentModel> = await fileManager.createFileRecord({
                collectionName: fileCollection,
                filePath: filePath,
                values: { meta: { tinyMCEUploader: true } }
              });

              record.url = await fileManager.getFileURL(record as any);
              context.body = record;
            } else {
              const storages = Array.from(fileManager.storagesCache.values());
              const storage = storages.find((item) => item.type === 'local');

              if (!storage) {
                throw new Error('Local storage is not avaiable');
              }

              const attachment: AttachmentModel = await fileManager.uploadFile({
                filePath: filePath,
                storageName: storage.name
              });

              attachment.url = await fileManager.getFileURL(attachment);
              context.body = attachment;
            }
          } catch (error) {
            throw error;
          } finally {
            await fs.rm(filePath, { force: true });
          }

          await next();
        },
      },
    });

    this.app.acl.allow(RESOURCE_NAME, ['upload'], 'loggedIn');
  }

  async load() {
    await this.getTiny();
    await this.createResource();
  }

  async uploadFile(options?: {
    file: File;
    fileCollectionName?: string;
    storageType?: string;
    /** 后面可能会废弃这个参数 */
    storageId?: number;
    storageRules?: {
      size: number;
    };
  }): Promise<{ errorMessage?: string; data?: any }> {
    const app: Application & { apiClient } = this.app as any;

    try {
      const formData = new FormData();

      formData.append('file', options.file);

      const res = await app.apiClient.request({
        url: `${options.fileCollectionName || 'attachments'}:create`,
        method: 'post',
        data: formData,
      });

      return {
        data: res.data?.data,
      };
    } catch (error) {
      return {
        errorMessage: error.message,
      };
    }
  }
}

export default PluginFieldHtmlTinymceServer;
