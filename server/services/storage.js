const crypto = require('crypto');
const multer = require('multer');

const BUCKET_NAME = 'jnv-media';
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_MIME_BY_FOLDER = {
  notices: new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  marks: new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  resources: new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  gallery: new Set(['image/jpeg', 'image/png', 'image/webp']),
  hero: new Set(['image/jpeg', 'image/png', 'image/webp'])
};

const EXT_BY_MIME = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES }
});

let bucketReady = false;

async function ensureMediaBucket(adminClient) {
  if (bucketReady) return;
  const { data: buckets, error: listErr } = await adminClient.storage.listBuckets();
  if (listErr) {
    throw new Error(listErr.message || 'Unable to inspect Supabase Storage buckets.');
  }
  const exists = (buckets || []).some((b) => b.name === BUCKET_NAME);
  if (!exists) {
    const { error: createErr } = await adminClient.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: MAX_FILE_BYTES
    });
    if (createErr && !String(createErr.message || '').toLowerCase().includes('already')) {
      throw new Error(createErr.message || 'Unable to create media storage bucket.');
    }
  }
  bucketReady = true;
}

async function uploadMediaFile(adminClient, { folder, file }) {
  const safeFolder = Object.prototype.hasOwnProperty.call(ALLOWED_MIME_BY_FOLDER, folder)
    ? folder
    : 'notices';

  if (!file || !file.buffer) {
    const err = new Error('Please choose a file to upload.');
    err.status = 400;
    throw err;
  }

  const allowedSet = ALLOWED_MIME_BY_FOLDER[safeFolder];
  if (!allowedSet.has(file.mimetype)) {
    const allowedText = safeFolder === 'gallery' ? 'JPG, PNG, or WebP image' : 'PDF, JPG, PNG, or WebP file';
    const err = new Error(`Unsupported file type (${file.mimetype}). Please upload a ${allowedText}.`);
    err.status = 400;
    throw err;
  }

  await ensureMediaBucket(adminClient);

  const ext = EXT_BY_MIME[file.mimetype] || 'bin';
  const uniqueId = crypto.randomBytes(8).toString('hex');
  const objectPath = `${safeFolder}/${Date.now()}-${uniqueId}.${ext}`;

  const { error: uploadErr } = await adminClient.storage
    .from(BUCKET_NAME)
    .upload(objectPath, file.buffer, {
      contentType: file.mimetype,
      upsert: false
    });

  if (uploadErr) {
    throw new Error(uploadErr.message || 'Failed to upload file to storage.');
  }

  const { data: publicData } = adminClient.storage.from(BUCKET_NAME).getPublicUrl(objectPath);
  return {
    url: publicData.publicUrl,
    path: objectPath,
    mimeType: file.mimetype,
    size: file.size
  };
}

function createUploadHandler({ getAdminClient, allowedFolders }) {
  return [
    uploadMiddleware.single('file'),
    async (req, res, next) => {
      try {
        const folder = typeof req.body?.folder === 'string' ? req.body.folder.trim() : 'notices';
        if (allowedFolders && !allowedFolders.includes(folder)) {
          return res.status(403).json({ error: `You are not allowed to upload to ${folder}.` });
        }
        const adminClient = getAdminClient();
        const uploaded = await uploadMediaFile(adminClient, { folder, file: req.file });
        return res.status(201).json({ file: uploaded });
      } catch (err) {
        return next(err);
      }
    }
  ];
}

module.exports = {
  BUCKET_NAME,
  uploadMediaFile,
  createUploadHandler
};
