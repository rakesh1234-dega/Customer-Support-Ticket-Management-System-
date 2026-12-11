const express = require('express');
const settingsController = require('../controllers/settingsController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', settingsController.getSettings);
router.put('/', authorize(ROLES.ADMIN), settingsController.updateSettings);

module.exports = router;
