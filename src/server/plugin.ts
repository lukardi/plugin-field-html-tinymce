import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import Application, { Plugin } from '@nocobase/server';
import { createRedirectUrl, getParam, NAMESPACE, RESOURCE_NAME as RESOURCE_MAIN } from './constant';
import { Context, Next } from '@nocobase/actions';
import * as tar from 'tar';
import { pipeline } from 'stream/promises';
import { Model } from '@nocobase/database';
import FileManagerPlugin, { AttachmentModel } from '@nocobase/plugin-file-manager';
import { koaMulter as multer } from '@nocobase/utils';
import { sha256 } from 'js-sha256';
import { CollectionRepository } from '@nocobase/plugin-data-source-main';
import { APIClient } from '@nocobase/client';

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
    const fileManager = this.app.pm.get(FileManagerPlugin);

    this.app.resourceManager.define({
      name: RESOURCE_MAIN,
      actions: {
        /**
         * /api/tinymce:file?id=123&cn=attachment -> soft redirect
         */
        file: async (context: Context, next: Next) => {
          const {
            [getParam['recordId']]: recordId,
            [getParam['collectionKey']]: collectionKey,
            [getParam['hash']]: hash
          } = context.action.params;

          try {
            const repo = this.db.getCollection(collectionKey).repository;
            const record = await repo.findOne({ filterByTk: recordId });

            if (!record) throw new Error('Not Found');
            if (hash !== sha256(record.filename)) throw new Error('Not Found');

            const url = await fileManager.getFileURL(record);

            context.redirect(url);
          } catch (error) {
            context.throw(404);
          }

          await next();
        },
        upload: async (context: Context, next: Next) => {
          context.withoutDataWrapping = true;

          const upload = multer({}).single('file');

          try {
            // NOTE: empty next and invoke after success
            await upload(context, () => {});
          } catch (err: any) {
            if (err.name === 'MulterError') {
              return context.throw(400, err);
            }

            context.logger.error(err);
            return context.throw(500, err);
          }

          const { file } = context;
          const { fileCollection, defaultStorage } = context.request.body as any;

          //console.dir({context, fileCollection, defaultStorage});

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
            const record: Model<AttachmentModel> = await fileManager.createFileRecord({
              collectionName: fileCollection || 'attachments',
              filePath: filePath,
              values: { meta: { tinyMCEUploader: true } }
            });

            record.url = createRedirectUrl(record.id, fileCollection || 'attachments', record.filename);
            context.body = record;
          } catch (error) {
            throw error;
          } finally {
            await fs.rm(filePath, { force: true });
          }

          await next();
        },
      },
    });

    this.app.acl.allow(RESOURCE_MAIN, ['upload'], 'loggedIn');
    this.app.acl.allow(RESOURCE_MAIN, ['file'], 'public');
  }

  async loadDbs() {
    const db = this.app.db;
    const collectionDir = path.join(__dirname, 'collections');

    for (let dirItem of await fs.readdir(collectionDir, { withFileTypes: true })) {
      if (dirItem.name.match(/\.(ts|js)$/) && !dirItem.name.includes('.d.ts')) {
        let schema = (await import(`./collections/${dirItem.name}`)).default;

        if (dirItem.name.match(/\.js$/)) {
          schema = schema.default;
        }

        if (!db.collections.has(schema.name)) {
          db.collection(schema);
        }
      }
    }

    const repo = this.db.getRepository<CollectionRepository>('collections');
    
    if (repo) {
      await repo.db2cm('tinymceTemplates');
    }
  }

  async install() {
    await this.loadDbs();
  }

  async load() {
    await this.loadDbs();
    await this.getTiny();
    await this.createResource();
  }

  async uploadFile(options: {
    file: File;
    fileCollectionName?: string;
    storageType?: string;
    /** 后面可能会废弃这个参数 */
    storageId?: number;
    storageRules?: {
      size: number;
    };
  }): Promise<{ errorMessage?: string; data?: any }> {
    const app: Application & { apiClient: APIClient } = this.app as any;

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
    } catch (error: any) {
      return {
        errorMessage: error.message,
      };
    }
  }
}

export default PluginFieldHtmlTinymceServer;
