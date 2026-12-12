import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { populateExistingFolders, seedDefaultStorage } from './server/seed.ts';
import {
  createBucket,
  createFolder,
  deleteBucket,
  deleteFileObject,
  deleteFolder,
  getFileObjectById,
  getStorageRoot,
  getStorageSummary,
  inspectFileContent,
  listBucketItems,
  resolveSafeObjectPath,
  saveFileObject,
  searchObjects,
} from './server/storage.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB per file

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 20,
  },
});

function handleApiError(res: express.Response, error: unknown, fallbackStatus = 400) {
  const message =
    error instanceof Error ? error.message : 'Terjadi kesalahan pada server.';
  res.status(fallbackStatus).json({ error: message });
}

let seedPromise: Promise<unknown> | null = null;

async function ensureSeededOnce() {
  if (!seedPromise) {
    seedPromise = seedDefaultStorage(false).then((seedResult) => {
      console.log(
        `[EduCloud] Storage ready at ${getStorageRoot()} (${seedResult.buckets} buckets, ${seedResult.folders} folders, ${seedResult.files} files)`
      );
      return seedResult;
    });
  }
  return seedPromise;
}

export async function createApp(options: { mountStatic?: boolean } = {}) {
  await ensureSeededOnce();

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  // Health & diagnostic check for cloud platforms (Render/Railway/Cloud Run/Docker)
  app.get('/api/health', (_req, res) => {
    const summary = getStorageSummary();
    res.json({
      status: 'ok',
      service: 'educloud-bucket-storage',
      storageRoot: getStorageRoot(),
      totalBuckets: summary.buckets.length,
      totalFiles: summary.totalFiles,
      totalUsedBytes: summary.totalUsedBytes,
      timestamp: new Date().toISOString(),
    });
  });

  // Storage summary (all buckets + real-time capacity stats)
  app.get('/api/storage/summary', (_req, res) => {
    try {
      res.json(getStorageSummary());
    } catch (err) {
      handleApiError(res, err, 500);
    }
  });

  // Populate dummy files into all existing folders without deleting current data
  app.post('/api/storage/populate-dummy', async (_req, res) => {
    try {
      const result = await populateExistingFolders();
      res.json({
        message: `${result.addedFiles} file dummy berhasil ditambahkan ke folder yang tersedia.`,
        ...result,
        summary: getStorageSummary(),
      });
    } catch (err) {
      handleApiError(res, err, 500);
    }
  });

  // Reset to initial pre-seeded state (useful for demo/testing reset)
  app.post('/api/storage/reset-seed', async (_req, res) => {
    try {
      const result = await seedDefaultStorage(true);
      res.json({
        message: 'Data bawaan berhasil dipulihkan.',
        ...result,
        summary: getStorageSummary(),
      });
    } catch (err) {
      handleApiError(res, err, 500);
    }
  });

  // Create bucket
  app.post('/api/buckets', (req, res) => {
    try {
      const { name, description } = req.body as {
        name?: string;
        description?: string;
      };
      if (!name || typeof name !== 'string') {
        res.status(400).json({ error: 'Nama bucket wajib diisi.' });
        return;
      }
      const bucket = createBucket(name, typeof description === 'string' ? description : '');
      res.status(201).json({ bucket, summary: getStorageSummary() });
    } catch (err) {
      handleApiError(res, err, 400);
    }
  });

  // Delete bucket
  app.delete('/api/buckets/:bucketName', (req, res) => {
    try {
      const result = deleteBucket(req.params.bucketName);
      res.json({
        message: `Bucket "${req.params.bucketName}" berhasil dihapus.`,
        ...result,
        summary: getStorageSummary(),
      });
    } catch (err) {
      handleApiError(res, err, 404);
    }
  });

  // List folders and files in a bucket at optional ?path=...
  app.get('/api/buckets/:bucketName/items', (req, res) => {
    try {
      const folderPath = typeof req.query.path === 'string' ? req.query.path : '';
      const data = listBucketItems(req.params.bucketName, folderPath);
      res.json(data);
    } catch (err) {
      handleApiError(res, err, 404);
    }
  });

  // Create new folder inside bucket or sub-folder
  app.post('/api/buckets/:bucketName/folders', (req, res) => {
    try {
      const { parentPath, name } = req.body as {
        parentPath?: string;
        name?: string;
      };
      if (!name || typeof name !== 'string') {
        res.status(400).json({ error: 'Nama folder wajib diisi.' });
        return;
      }
      const folder = createFolder(
        req.params.bucketName,
        typeof parentPath === 'string' ? parentPath : '',
        name
      );
      res.status(201).json({ folder, summary: getStorageSummary() });
    } catch (err) {
      handleApiError(res, err, 400);
    }
  });

  // Delete folder inside bucket
  app.delete('/api/buckets/:bucketName/folders', (req, res) => {
    try {
      const folderPath =
        typeof req.query.path === 'string'
          ? req.query.path
          : (req.body as { path?: string } | undefined)?.path || '';
      const result = deleteFolder(req.params.bucketName, folderPath);
      res.json({
        message: 'Folder berhasil dihapus.',
        ...result,
        summary: getStorageSummary(),
      });
    } catch (err) {
      handleApiError(res, err, 400);
    }
  });

  // Upload files (multipart/form-data) to active bucket & folder
  app.post(
    '/api/buckets/:bucketName/upload',
    upload.array('files', 20),
    (req, res) => {
      try {
        const uploadedFiles = (req.files as Express.Multer.File[]) || [];
        if (uploadedFiles.length === 0) {
          res.status(400).json({ error: 'Tidak ada berkas yang dipilih untuk diunggah.' });
          return;
        }

        const folderPath =
          typeof req.body?.folderPath === 'string' ? req.body.folderPath : '';
        const allowOtherFormats = req.body?.allowOtherFormats === 'true';

        const saved = [];
        const errors: string[] = [];

        for (const file of uploadedFiles) {
          try {
            const record = saveFileObject({
              bucketName: req.params.bucketName,
              folderPath,
              originalName: file.originalname,
              buffer: file.buffer,
              mimeType: file.mimetype,
              allowOtherFormats,
            });
            saved.push(record);
          } catch (err) {
            errors.push(
              err instanceof Error ? err.message : `Gagal mengunggah ${file.originalname}`
            );
          }
        }

        if (saved.length === 0) {
          res.status(400).json({
            error: errors.join(' '),
            errors,
          });
          return;
        }

        res.status(201).json({
          uploaded: saved,
          errors,
          summary: getStorageSummary(),
        });
      } catch (err) {
        handleApiError(res, err, 400);
      }
    }
  );

  // Search files (and folders) by filename inside active bucket or across all buckets
  app.get('/api/search', (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const bucket =
        typeof req.query.bucket === 'string' ? req.query.bucket : 'ALL';
      const results = searchObjects(q, bucket);
      res.json(results);
    } catch (err) {
      handleApiError(res, err, 400);
    }
  });

  // Get object metadata + parsed preview (for DOCX/XLSX)
  app.get('/api/objects/:id/inspect', async (req, res) => {
    try {
      const file = getFileObjectById(req.params.id);
      if (!file) {
        res.status(404).json({ error: 'Objek file tidak ditemukan.' });
        return;
      }
      const preview = await inspectFileContent(file);
      res.json({ file, preview });
    } catch (err) {
      handleApiError(res, err, 500);
    }
  });

  // Safe inline preview stream for JPG and PDF
  app.get('/api/objects/:id/preview', (req, res) => {
    try {
      const file = getFileObjectById(req.params.id);
      if (!file) {
        res.status(404).json({ error: 'Objek file tidak ditemukan.' });
        return;
      }
      const absPath = resolveSafeObjectPath(file.diskRelativePath);
      if (!fs.existsSync(absPath)) {
        res.status(404).json({ error: 'Berkas fisik tidak ditemukan.' });
        return;
      }

      const ext = file.extension.toLowerCase();
      if (ext !== 'jpg' && ext !== 'jpeg' && ext !== 'pdf' && ext !== 'png') {
        res.status(415).json({ error: 'Format ini tidak mendukung pratinjau langsung.' });
        return;
      }

      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');
      fs.createReadStream(absPath).pipe(res);
    } catch (err) {
      handleApiError(res, err, 500);
    }
  });

  // Download file attachment
  app.get('/api/objects/:id/download', (req, res) => {
    try {
      const file = getFileObjectById(req.params.id);
      if (!file) {
        res.status(404).json({ error: 'Objek file tidak ditemukan.' });
        return;
      }
      const absPath = resolveSafeObjectPath(file.diskRelativePath);
      if (!fs.existsSync(absPath)) {
        res.status(404).json({ error: 'Berkas fisik tidak ditemukan.' });
        return;
      }

      const asciiFallback = file.name.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
      const encodedName = encodeURIComponent(file.name);
      res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
      );
      fs.createReadStream(absPath).pipe(res);
    } catch (err) {
      handleApiError(res, err, 500);
    }
  });

  // Delete object file
  app.delete('/api/objects/:id', (req, res) => {
    try {
      const removed = deleteFileObject(req.params.id);
      res.json({
        message: `File "${removed.name}" berhasil dihapus.`,
        removed,
        summary: getStorageSummary(),
      });
    } catch (err) {
      handleApiError(res, err, 404);
    }
  });

  // Multer error handler
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'Ukuran file melebihi batas maksimal 25 MB.' });
          return;
        }
        res.status(400).json({ error: `Kesalahan upload: ${err.message}` });
        return;
      }
      next(err);
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  const shouldMountStatic = options.mountStatic !== false;
  const isProd = process.env.NODE_ENV === 'production';

  if (shouldMountStatic) {
    if (!isProd) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

const isMainEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMainEntry && process.env.VERCEL !== '1') {
  createApp({ mountStatic: true })
    .then((app) => {
      const isProd = process.env.NODE_ENV === 'production';
      app.listen(PORT, '0.0.0.0', () => {
        console.log(
          `[EduCloud] Server running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`
        );
      });
    })
    .catch((err) => {
      console.error('[EduCloud] Fatal server error:', err);
      process.exit(1);
    });
}
