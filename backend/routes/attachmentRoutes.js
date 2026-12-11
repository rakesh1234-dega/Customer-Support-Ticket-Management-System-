const express = require('express');
const attachmentController = require('../controllers/attachmentController');
const { protect } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/:fileId', validateObjectId('fileId'), attachmentController.downloadAttachment);

module.exports = router;
