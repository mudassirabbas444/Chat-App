const express = require('express');
const multer = require('multer');
const { storage } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');
const path = require('path');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB default
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,image/gif,video/mp4,video/quicktime,application/pdf').split(',');
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'), false);
    }
  }
});

router.post('/image', [
  verifyFirebaseToken,
  upload.single('image')
], async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided'
      });
    }

    const { uid } = req.user;
    const file = req.file;
    
    const timestamp = Date.now();
    const fileName = `images/${uid}/${timestamp}_${file.originalname}`;
    
    const fileRef = storage.bucket().file(fileName);
  
    await fileRef.save(file.buffer, {
      metadata: {
        contentType: file.mimetype,
        metadata: {
          uploadedBy: uid,
          originalName: file.originalname,
          uploadedAt: new Date().toISOString()
        }
      }
    });

    await fileRef.makePublic();

    const publicUrl = `https://storage.googleapis.com/${storage.bucket().name}/${fileName}`;

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: publicUrl,
        fileName: file.originalname,
        fileSize: file.size,
        mimeType: file.mimetype
      }
    });

  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while uploading image',
      error: error.message
    });
  }
});

router.post('/video', [
  verifyFirebaseToken,
  upload.single('video')
], async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No video file provided'
      });
    }

    const { uid } = req.user;
    const file = req.file;
    
    const timestamp = Date.now();
    const fileName = `videos/${uid}/${timestamp}_${file.originalname}`;
    
    const fileRef = storage.bucket().file(fileName);
    
    await fileRef.save(file.buffer, {
      metadata: {
        contentType: file.mimetype,
        metadata: {
          uploadedBy: uid,
          originalName: file.originalname,
          uploadedAt: new Date().toISOString()
        }
      }
    });

    await fileRef.makePublic();

    const publicUrl = `https://storage.googleapis.com/${storage.bucket().name}/${fileName}`;

    res.json({
      success: true,
      message: 'Video uploaded successfully',
      data: {
        url: publicUrl,
        fileName: file.originalname,
        fileSize: file.size,
        mimeType: file.mimetype
      }
    });

  } catch (error) {
    console.error('Video upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while uploading video',
      error: error.message
    });
  }
});

router.post('/file', [
  verifyFirebaseToken,
  upload.single('file')
], async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file provided'
      });
    }

    const { uid } = req.user;
    const file = req.file;
  
    const timestamp = Date.now();
    const fileName = `files/${uid}/${timestamp}_${file.originalname}`;
  
    const fileRef = storage.bucket().file(fileName);
    
    await fileRef.save(file.buffer, {
      metadata: {
        contentType: file.mimetype,
        metadata: {
          uploadedBy: uid,
          originalName: file.originalname,
          uploadedAt: new Date().toISOString()
        }
      }
    });

    await fileRef.makePublic();

    const publicUrl = `https://storage.googleapis.com/${storage.bucket().name}/${fileName}`;

    res.json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        url: publicUrl,
        fileName: file.originalname,
        fileSize: file.size,
        mimeType: file.mimetype
      }
    });

  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while uploading file',
      error: error.message
    });
  }
});

router.delete('/:fileName', verifyFirebaseToken, async (req, res) => {
  try {
    const { fileName } = req.params;
    const { uid } = req.user;

    const filePath = `${uid}/${fileName}`;
    
    const fileRef = storage.bucket().file(filePath);
    const [exists] = await fileRef.exists();
    
    if (!exists) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    const [metadata] = await fileRef.getMetadata();
    if (metadata.metadata.uploadedBy !== uid) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to delete this file'
      });
    }

    await fileRef.delete();

    res.json({
      success: true,
      message: 'File deleted successfully'
    });

  } catch (error) {
    console.error('File deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting file',
      error: error.message
    });
  }
});

router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large'
      });
    }
  }
  
  if (error.message === 'Invalid file type') {
    return res.status(400).json({
      success: false,
      message: 'Invalid file type'
    });
  }

  next(error);
});

module.exports = router; 